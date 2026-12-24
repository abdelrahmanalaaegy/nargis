-- Reject NULL action/scope values explicitly; SQL three-valued logic must not
-- let a NULL action fall through into the restore branch.

create or replace function nargis_private.admin_catalog_archive_feed_v1(
  p_scope text default 'active',
  p_search text default null,
  p_limit integer default 100,
  p_offset integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_session uuid := nullif((select auth.jwt())->>'session_id','')::uuid;
  v_result jsonb;
begin
  if v_actor is null or not exists(select 1 from public.admin_members a where a.user_id=v_actor) then
    return jsonb_build_object('state','unauthorized');
  end if;
  if not nargis_private.is_account_access_allowed(v_actor,v_session) then
    return jsonb_build_object('state','session_blocked');
  end if;
  if p_scope is null or p_scope not in ('active','archived','all') then
    raise exception 'invalid archive scope';
  end if;

  select jsonb_build_object(
    'state','ready',
    'items',coalesce((
      select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id)
      from (
        select c.id,c.business_id,b.name as business_name,c.kind,c.name,c.description,
          c.price,c.available,c.status,c.review_reason,c.review_reason_code,
          c.review_decided_at,c.created_at,c.review_revision,c.admin_deleted_at,
          c.admin_deleted_by,c.admin_deleted_reason,
          (select count(*) from public.reports r where r.catalog_id=c.id) as report_count,
          (select count(*) from nargis_private.catalog_item_auto_review_audit a where a.catalog_item_id=c.id) as auto_review_count
        from public.catalog_items c
        join public.businesses b on b.id=c.business_id
        where (p_scope='all' or (p_scope='archived' and c.admin_deleted_at is not null)
          or (p_scope='active' and c.admin_deleted_at is null))
          and (nullif(btrim(coalesce(p_search,'')),'') is null
            or c.name ilike '%'||btrim(p_search)||'%'
            or b.name ilike '%'||btrim(p_search)||'%')
        order by c.created_at desc,c.id
        limit least(greatest(coalesce(p_limit,100),1),200)
        offset greatest(coalesce(p_offset,0),0)
      ) x
    ),'[]'::jsonb),
    'audit',coalesce((
      select jsonb_agg(to_jsonb(a) order by a.created_at desc,a.id desc)
      from (
        select id,catalog_item_id,business_id,actor_id,action,reason,
          previous_status,new_status,previous_available,new_available,created_at
        from nargis_private.catalog_item_admin_archive_audit
        order by created_at desc,id desc limit 100
      ) a
    ),'[]'::jsonb),
    'counts',jsonb_build_object(
      'active',(select count(*) from public.catalog_items where admin_deleted_at is null),
      'archived',(select count(*) from public.catalog_items where admin_deleted_at is not null)
    )
  ) into v_result;
  return v_result;
end;
$function$;

create or replace function nargis_private.admin_catalog_archive_decide_v1(
  p_catalog_item_id uuid,
  p_action text,
  p_reason text,
  p_expected_revision bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_session uuid := nullif((select auth.jwt())->>'session_id','')::uuid;
  v_item public.catalog_items%rowtype;
  v_new_status text;
  v_new_available boolean;
begin
  if v_actor is null or not exists(select 1 from public.admin_members a where a.user_id=v_actor) then
    return jsonb_build_object('state','unauthorized');
  end if;
  if not nargis_private.is_account_access_allowed(v_actor,v_session) then
    return jsonb_build_object('state','session_blocked');
  end if;
  if p_catalog_item_id is null or p_action is null or p_action not in ('archive','restore')
     or p_reason is null or char_length(btrim(p_reason)) not between 5 and 500
     or p_expected_revision is null then
    raise exception 'invalid archive decision';
  end if;

  select * into v_item
  from public.catalog_items
  where id=p_catalog_item_id
  for update;

  if not found then return jsonb_build_object('state','not_found'); end if;
  if v_item.review_revision<>p_expected_revision then
    return jsonb_build_object('state','stale','current_revision',v_item.review_revision);
  end if;
  if p_action='archive' and v_item.admin_deleted_at is not null then
    return jsonb_build_object('state','already_archived');
  end if;
  if p_action='restore' and v_item.admin_deleted_at is null then
    return jsonb_build_object('state','not_archived');
  end if;

  if p_action='archive' then
    v_new_status:=v_item.status;
    v_new_available:=false;
    update public.catalog_items set
      admin_deleted_at=now(),
      admin_deleted_by=v_actor,
      admin_deleted_reason=btrim(p_reason),
      admin_deleted_previous_status=v_item.status,
      admin_deleted_previous_available=v_item.available,
      available=false,
      review_revision=review_revision+1
    where id=p_catalog_item_id;
  else
    v_new_status:=case when v_item.admin_deleted_previous_status in ('pending','approved','rejected','suspended')
      then v_item.admin_deleted_previous_status else v_item.status end;
    v_new_available:=coalesce(v_item.admin_deleted_previous_available,false);
    update public.catalog_items set
      status=v_new_status,
      available=v_new_available,
      admin_deleted_at=null,
      admin_deleted_by=null,
      admin_deleted_reason=null,
      admin_deleted_previous_status=null,
      admin_deleted_previous_available=null,
      review_revision=review_revision+1
    where id=p_catalog_item_id;
  end if;

  insert into nargis_private.catalog_item_admin_archive_audit(
    catalog_item_id,business_id,actor_id,action,reason,
    previous_status,new_status,previous_available,new_available
  ) values (
    v_item.id,v_item.business_id,v_actor,p_action,btrim(p_reason),
    v_item.status,v_new_status,v_item.available,v_new_available
  );

  return jsonb_build_object('state','saved','action',p_action,
    'catalog_item_id',p_catalog_item_id,'new_revision',v_item.review_revision+1);
end;
$function$;
