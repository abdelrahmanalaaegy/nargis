-- Admin-controlled reversible archive for catalog items.
-- Keep the catalog row, linked reports, photo records, and automated-review history intact.

alter table public.catalog_items
  add column if not exists admin_deleted_at timestamptz,
  add column if not exists admin_deleted_by uuid references auth.users(id) on delete set null,
  add column if not exists admin_deleted_reason text,
  add column if not exists admin_deleted_previous_status text,
  add column if not exists admin_deleted_previous_available boolean;

alter table public.catalog_items
  drop constraint if exists catalog_items_admin_deleted_reason_length,
  add constraint catalog_items_admin_deleted_reason_length
    check (admin_deleted_reason is null or char_length(btrim(admin_deleted_reason)) between 5 and 500),
  drop constraint if exists catalog_items_admin_deleted_previous_status_check,
  add constraint catalog_items_admin_deleted_previous_status_check
    check (admin_deleted_previous_status is null or admin_deleted_previous_status in ('pending','approved','rejected','suspended'));

create index if not exists catalog_items_admin_archive_idx
  on public.catalog_items (admin_deleted_at, created_at desc)
  where admin_deleted_at is not null;

create table if not exists nargis_private.catalog_item_admin_archive_audit (
  id bigint generated always as identity primary key,
  catalog_item_id uuid not null,
  business_id uuid not null,
  actor_id uuid,
  action text not null check (action in ('archive','restore')),
  reason text not null check (char_length(btrim(reason)) between 5 and 500),
  previous_status text not null,
  new_status text not null,
  previous_available boolean not null,
  new_available boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists catalog_item_admin_archive_audit_item_idx
  on nargis_private.catalog_item_admin_archive_audit (catalog_item_id, created_at desc);

alter table nargis_private.catalog_item_admin_archive_audit enable row level security;
revoke all on nargis_private.catalog_item_admin_archive_audit from public, anon, authenticated;

-- Merchants may neither edit nor re-publish an item archived by administration.
drop policy if exists catalog_items_owner_insert on public.catalog_items;
create policy catalog_items_owner_insert on public.catalog_items
for insert to authenticated
with check (
  status in ('pending','approved','rejected')
  and admin_deleted_at is null
  and admin_deleted_by is null
  and admin_deleted_reason is null
  and exists (
    select 1 from public.businesses b
    where b.id=business_id and b.owner_id=(select auth.uid())
      and b.status='approved' and b.deleted_at is null
  )
);

drop policy if exists catalog_items_owner_update on public.catalog_items;
create policy catalog_items_owner_update on public.catalog_items
for update to authenticated
using (
  status <> 'suspended'
  and admin_deleted_at is null
  and exists (
    select 1 from public.businesses b
    where b.id=business_id and b.owner_id=(select auth.uid())
      and b.status='approved' and b.deleted_at is null
  )
)
with check (
  status in ('pending','approved','rejected')
  and admin_deleted_at is null
  and admin_deleted_by is null
  and admin_deleted_reason is null
  and exists (
    select 1 from public.businesses b
    where b.id=business_id and b.owner_id=(select auth.uid())
      and b.status='approved' and b.deleted_at is null
  )
);

-- This older permissive policy is OR-combined with catalog_items_owner_update;
-- replace its owner branch as well so it cannot bypass the archive lock.
drop policy if exists catalog_items_owner_update on public.catalog_items;
drop policy if exists nargis_deep_update_auth on public.catalog_items;
create policy nargis_deep_update_auth on public.catalog_items
for update to authenticated
using (
  exists(select 1 from public.admin_members a where a.user_id=(select auth.uid()))
  or (
    status <> 'suspended' and admin_deleted_at is null
    and exists (
      select 1 from public.businesses b
      where b.id=business_id and b.owner_id=(select auth.uid())
        and b.status='approved' and b.deleted_at is null
    )
  )
)
with check (
  exists(select 1 from public.admin_members a where a.user_id=(select auth.uid()))
  or (
    status in ('pending','approved','rejected')
    and admin_deleted_at is null
    and admin_deleted_by is null
    and admin_deleted_reason is null
    and exists (
      select 1 from public.businesses b
      where b.id=business_id and b.owner_id=(select auth.uid())
        and b.status='approved' and b.deleted_at is null
    )
  )
);

-- Keep archived rows visible only to administrators; merchants retain access to
-- their own active rows, and the public still sees only approved/available rows.
drop policy if exists catalog_items_authenticated_read on public.catalog_items;
create policy catalog_items_authenticated_read on public.catalog_items
for select to authenticated
using (
  exists(select 1 from public.admin_members a where a.user_id=(select auth.uid()))
  or (
    status='approved' and available
    and exists (
      select 1
      from public.businesses b
      join public.business_directory_sections m on m.business_id=b.id
      join public.app_sections s on s.id=m.section_id and s.is_enabled
      where b.id=catalog_items.business_id
        and b.status='approved' and b.admin_deleted_at is null
        and (not b.admin_paused or (b.admin_paused_until is not null and b.admin_paused_until<=now()))
        and not b.paused
    )
  )
  or exists (
    select 1 from public.businesses b
    where b.id=catalog_items.business_id
      and b.owner_id=(select auth.uid())
      and catalog_items.admin_deleted_at is null
      and catalog_items.merchant_deleted_at is null
  )
);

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
  if p_scope not in ('active','archived','all') then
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
  if p_catalog_item_id is null or p_action not in ('archive','restore')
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

revoke all on function nargis_private.admin_catalog_archive_feed_v1(text,text,integer,integer) from public,anon,authenticated;
revoke all on function nargis_private.admin_catalog_archive_decide_v1(uuid,text,text,bigint) from public,anon,authenticated;
grant execute on function nargis_private.admin_catalog_archive_feed_v1(text,text,integer,integer) to authenticated;
grant execute on function nargis_private.admin_catalog_archive_decide_v1(uuid,text,text,bigint) to authenticated;


-- Public-schema RPC wrappers are the only client entry points. The implementation
-- remains in the private schema and performs its own membership/session checks.
create or replace function public.admin_catalog_archive_feed_v1(
  p_scope text default 'active',
  p_search text default null,
  p_limit integer default 100,
  p_offset integer default 0
)
returns jsonb
language sql
security definer
set search_path = ''
as $function$
  select nargis_private.admin_catalog_archive_feed_v1(p_scope,p_search,p_limit,p_offset);
$function$;

create or replace function public.admin_catalog_archive_decide_v1(
  p_catalog_item_id uuid,
  p_action text,
  p_reason text,
  p_expected_revision bigint
)
returns jsonb
language sql
security definer
set search_path = ''
as $function$
  select nargis_private.admin_catalog_archive_decide_v1(
    p_catalog_item_id,p_action,p_reason,p_expected_revision
  );
$function$;

revoke all on function public.admin_catalog_archive_feed_v1(text,text,integer,integer) from public,anon;
revoke all on function public.admin_catalog_archive_decide_v1(uuid,text,text,bigint) from public,anon;
grant execute on function public.admin_catalog_archive_feed_v1(text,text,integer,integer) to authenticated;
grant execute on function public.admin_catalog_archive_decide_v1(uuid,text,text,bigint) to authenticated;


-- Also block merchant photo writes against admin-archived catalog items.
create or replace function nargis_private.can_manage_listing_photo_parent_v1(
  p_catalog_id uuid,
  p_offer_id uuid
)
returns boolean
language sql
stable
security definer
set search_path to ''
set row_security to 'off'
as $function$
  select auth.uid() is not null
    and num_nonnulls(p_catalog_id,p_offer_id)=1
    and (
      exists(
        select 1 from public.catalog_items c
        join public.businesses b on b.id=c.business_id
        where c.id=p_catalog_id
          and c.status in ('pending','approved','rejected')
          and c.merchant_deleted_at is null
          and c.admin_deleted_at is null
          and b.status='approved'
          and b.deleted_at is null
          and b.owner_id=(select auth.uid())
      )
      or exists(
        select 1 from public.offers o
        join public.businesses b on b.id=o.business_id
        where o.id=p_offer_id and o.status='approved'
          and b.status='approved' and b.deleted_at is null
          and b.owner_id=(select auth.uid())
      )
    );
$function$;
