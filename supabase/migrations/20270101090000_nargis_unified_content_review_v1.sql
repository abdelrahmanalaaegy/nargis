-- Unified merchant content-review requests v1.
-- Existing published rows and media remain public until one atomic admin decision.
-- Catalog item approval remains governed by catalog-rules-v1; this workflow does not
-- replace or bypass its automated moderation engine.
create schema if not exists nargis_private;

create table if not exists nargis_private.content_review_requests (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null,
  attempt_no integer not null check (attempt_no > 0),
  business_id uuid not null references public.businesses(id) on delete restrict,
  owner_id uuid not null references auth.users(id) on delete restrict,
  entity_type text not null check (entity_type in ('business','offer')),
  operation text not null check (operation in ('create','update')),
  entity_id uuid not null,
  base_revision bigint not null check (base_revision > 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  assets jsonb not null default '{}'::jsonb check (jsonb_typeof(assets) = 'object'),
  status text not null default 'pending' check (status in ('pending','approved','rejected','superseded')),
  rejection_reason text check (rejection_reason is null or char_length(rejection_reason) between 5 and 500),
  idempotency_key text not null check (char_length(idempotency_key) between 16 and 100),
  submitted_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users(id) on delete set null,
  unique(owner_id,idempotency_key),
  unique(case_id,attempt_no)
);

create index if not exists content_review_requests_owner_history_idx
  on nargis_private.content_review_requests(owner_id,submitted_at desc,id desc);
create index if not exists content_review_requests_admin_queue_idx
  on nargis_private.content_review_requests(submitted_at,id)
  where status='pending';
create unique index if not exists content_review_requests_one_pending_entity_idx
  on nargis_private.content_review_requests(entity_type,entity_id)
  where status='pending';

create table if not exists nargis_private.content_review_audit (
  id bigint generated always as identity primary key,
  request_id uuid not null references nargis_private.content_review_requests(id) on delete restrict,
  case_id uuid not null,
  attempt_no integer not null,
  reviewer_id uuid not null references auth.users(id) on delete restrict,
  decision text not null check (decision in ('approved','rejected')),
  reason text,
  base_revision bigint not null,
  created_at timestamptz not null default now()
);
create index if not exists content_review_audit_case_idx
  on nargis_private.content_review_audit(case_id,created_at desc,id desc);

alter table nargis_private.content_review_requests enable row level security;
alter table nargis_private.content_review_audit enable row level security;
revoke all on nargis_private.content_review_requests,nargis_private.content_review_audit from public,anon,authenticated;
revoke all on sequence nargis_private.content_review_audit_id_seq from public,anon,authenticated;

create or replace function public.merchant_submit_content_review_v1(
  p_entity_type text,
  p_entity_id uuid,
  p_payload jsonb,
  p_assets jsonb,
  p_idempotency_key text,
  p_expected_revision bigint
) returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_owner uuid := auth.uid();
  v_business uuid;
  v_revision bigint;
  v_status text;
  v_deleted timestamptz;
  v_case uuid;
  v_attempt integer;
  v_operation text;
  v_last_status text;
  v_request nargis_private.content_review_requests%rowtype;
  v_allowed text[];
  v_image text;
begin
  perform nargis_private.require_active_session();
  if v_owner is null then raise exception 'authentication required' using errcode='42501'; end if;
  if p_entity_type is null or p_entity_type not in ('business','offer')
     or p_entity_id is null
     or p_payload is null or jsonb_typeof(p_payload)<>'object'
     or p_assets is null or jsonb_typeof(p_assets)<>'object'
     or p_expected_revision is null or p_expected_revision<1
     or p_idempotency_key is null or char_length(p_idempotency_key) not between 16 and 100 then
    raise exception 'invalid review submission' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text||':'||p_idempotency_key,0));

  select * into v_request from nargis_private.content_review_requests
    where owner_id=v_owner and idempotency_key=p_idempotency_key;
  if found then
    return jsonb_build_object('state','submitted','request_id',v_request.id,'case_id',v_request.case_id,
      'attempt_no',v_request.attempt_no,'status',v_request.status,'duplicate',true);
  end if;

  if p_entity_type='business' then
    v_allowed:=array['name','description','category_id','subcategory_id','area_id','public_phone',
      'contact_consent','public_location','hours_text','service_mode','social_links','mall_place_id','directory_section_ids'];
    select b.id,b.review_revision,b.status,b.deleted_at
      into v_business,v_revision,v_status,v_deleted
      from public.businesses b
      where b.id=p_entity_id and b.owner_id=v_owner
      for update;
  else
    v_allowed:=array['title','description','price','old_price','starts_at','ends_at','until_sold_out'];
    select o.business_id,o.review_revision,o.status,o.merchant_deleted_at
      into v_business,v_revision,v_status,v_deleted
      from public.offers o join public.businesses b on b.id=o.business_id
      where o.id=p_entity_id and b.owner_id=v_owner
        and b.status='approved' and b.deleted_at is null
      for update of o;
  end if;
  if v_business is null then raise exception 'content not found or not owned' using errcode='42501'; end if;
  if v_status='suspended' or v_deleted is not null then
    raise exception 'content is not editable' using errcode='42501';
  end if;
  if v_revision<>p_expected_revision then
    raise exception 'content changed; refresh before submitting' using errcode='40001';
  end if;
  if exists(select 1 from jsonb_object_keys(p_payload) as k(key) where not (k.key=any(v_allowed))) then
    raise exception 'unsupported content fields' using errcode='22023';
  end if;
  if exists(select 1 from jsonb_object_keys(p_assets) as k(key)
    where not (k.key=any(case when p_entity_type='business' then array['cover','card'] else array['image_b64'] end))) then
    raise exception 'unsupported media fields' using errcode='22023';
  end if;
  if p_payload='{}'::jsonb and p_assets='{}'::jsonb then raise exception 'empty review submission' using errcode='22023'; end if;
  if octet_length(p_assets::text)>270000 then raise exception 'media payload too large' using errcode='22023'; end if;

  if p_entity_type='business' then
    if p_payload ? 'name' and char_length(btrim(p_payload->>'name')) not between 2 and 40 then
      raise exception 'invalid business name' using errcode='22023';
    end if;
    if p_payload ? 'description' and char_length(btrim(p_payload->>'description')) not between 5 and 500 then
      raise exception 'invalid business description' using errcode='22023';
    end if;
    if p_payload ? 'public_phone' and (p_payload->>'public_phone') !~ '^01[0125][0-9]{8}$' then
      raise exception 'invalid public phone' using errcode='22023';
    end if;
    if p_payload ? 'area_id' and not exists(select 1 from public.areas a where a.id=p_payload->>'area_id') then
      raise exception 'invalid area' using errcode='22023';
    end if;
    if p_payload ? 'category_id' and not exists(select 1 from public.categories c where c.id=p_payload->>'category_id' and c.business_enabled) then
      raise exception 'invalid category' using errcode='22023';
    end if;
    if p_payload ? 'subcategory_id' and p_payload->>'subcategory_id' is not null
      and not exists(select 1 from public.business_subcategories s
        where s.id=(p_payload->>'subcategory_id')::uuid and s.enabled
          and s.category_id=coalesce(p_payload->>'category_id',
            (select category_id from public.businesses where id=p_entity_id))) then
      raise exception 'invalid specialty' using errcode='22023';
    end if;
    if p_payload ? 'contact_consent' and p_payload->'contact_consent'<>'true'::jsonb then
      raise exception 'public contact consent is required' using errcode='22023';
    end if;
    if p_payload ? 'service_mode' and (jsonb_typeof(p_payload->'service_mode') is distinct from 'string' or char_length(p_payload->>'service_mode') not between 1 and 40) then
      raise exception 'invalid service mode' using errcode='22023';
    end if;
    if p_payload ? 'social_links' and jsonb_typeof(p_payload->'social_links') is distinct from 'object' then
      raise exception 'invalid social links' using errcode='22023';
    end if;
    if p_payload ? 'directory_section_ids' then
      if jsonb_typeof(p_payload->'directory_section_ids') is distinct from 'array' then
        raise exception 'invalid directory selection' using errcode='22023';
      end if;
      if jsonb_array_length(p_payload->'directory_section_ids') not between 1 and 3 then
        raise exception 'invalid directory selection' using errcode='22023';
      end if;
      if exists(select 1 from jsonb_array_elements(p_payload->'directory_section_ids') as x(value)
        where jsonb_typeof(x.value) is distinct from 'string' or btrim(x.value#>>'{}')='') then
        raise exception 'invalid directory selection' using errcode='22023';
      end if;
      if (select count(distinct x.section_id) from jsonb_array_elements_text(p_payload->'directory_section_ids') as x(section_id))
        <> jsonb_array_length(p_payload->'directory_section_ids') then
        raise exception 'duplicate directory selection' using errcode='22023';
      end if;
      if not (coalesce(p_payload->>'category_id',(select category_id from public.businesses where id=p_entity_id))
        = any(array(select jsonb_array_elements_text(p_payload->'directory_section_ids')))) then
        raise exception 'primary directory is required' using errcode='22023';
      end if;
      if exists(select 1 from jsonb_array_elements_text(p_payload->'directory_section_ids') as x(section_id)
        where not exists(select 1 from public.app_sections s where s.id=x.section_id and s.is_enabled)) then
        raise exception 'directory is unavailable' using errcode='22023';
      end if;
      if exists(select 1 from jsonb_array_elements_text(p_payload->'directory_section_ids') as x(section_id)
        where x.section_id<>coalesce(p_payload->>'category_id',(select category_id from public.businesses where id=p_entity_id))
          and not exists(select 1 from public.business_subcategory_directory_sections m
            where m.subcategory_id=coalesce(nullif(p_payload->>'subcategory_id','')::uuid,(select subcategory_id from public.businesses where id=p_entity_id)) and m.section_id=x.section_id)) then
        raise exception 'unrelated directory selection' using errcode='22023';
      end if;
    end if;
    foreach v_image in array array['cover','card'] loop
      if p_assets ? v_image and (jsonb_typeof(p_assets->v_image)<>'string'
        or length(p_assets->>v_image) not between 16 and 128000
        or (p_assets->>v_image) !~ '^(/9j/[A-Za-z0-9+/]*={0,2}|UklGR[A-Za-z0-9+/]*={0,2})$') then
        raise exception 'invalid business image' using errcode='22023';
      end if;
    end loop;
  else
    if p_payload ? 'title' and char_length(btrim(p_payload->>'title')) not between 2 and 50 then
      raise exception 'invalid offer title' using errcode='22023';
    end if;
    if p_payload ? 'description' and char_length(btrim(p_payload->>'description')) not between 5 and 140 then
      raise exception 'invalid offer description' using errcode='22023';
    end if;
    if p_payload ? 'price' and ((p_payload->>'price')::numeric<0 or (p_payload->>'price')::numeric>9999999999) then
      raise exception 'invalid offer price' using errcode='22023';
    end if;
    if p_assets ? 'image_b64' and (jsonb_typeof(p_assets->'image_b64')<>'string'
      or length(p_assets->>'image_b64') not between 16 and 128000
      or (p_assets->>'image_b64') !~ '^(/9j/[A-Za-z0-9+/]*={0,2}|UklGR[A-Za-z0-9+/]*={0,2})$') then
      raise exception 'invalid offer image' using errcode='22023';
    end if;
  end if;

  -- Multiple edits submitted before the decision join the same pending request.
  -- The entity row is already locked above, so concurrent submissions serialize here.
  select * into v_request from nargis_private.content_review_requests
    where entity_type=p_entity_type and entity_id=p_entity_id and status='pending'
    for update;
  if found then
    if v_request.base_revision<>v_revision then
      raise exception 'content changed while review was pending' using errcode='40001';
    end if;
    update nargis_private.content_review_requests set
      payload=payload||p_payload,assets=assets||p_assets
    where id=v_request.id;
    return jsonb_build_object('state','submitted','request_id',v_request.id,'case_id',v_request.case_id,
      'attempt_no',v_request.attempt_no,'status','pending','duplicate',false,'merged',true);
  end if;

  select case_id,attempt_no+1,operation,status into v_case,v_attempt,v_operation,v_last_status
    from nargis_private.content_review_requests
    where entity_type=p_entity_type and entity_id=p_entity_id
    order by attempt_no desc limit 1;
  if v_last_status not in ('rejected','superseded') then v_case:=null; end if;
  if v_case is null then
    v_case:=gen_random_uuid();v_attempt:=1;
    v_operation:=case when v_status in ('pending','rejected') then 'create' else 'update' end;
  end if;

  insert into nargis_private.content_review_requests(
    case_id,attempt_no,business_id,owner_id,entity_type,operation,entity_id,base_revision,payload,assets,idempotency_key
  ) values (
    v_case,v_attempt,v_business,v_owner,p_entity_type,v_operation,p_entity_id,v_revision,p_payload,p_assets,p_idempotency_key
  ) returning * into v_request;

  return jsonb_build_object('state','submitted','request_id',v_request.id,'case_id',v_case,
    'attempt_no',v_attempt,'status','pending','duplicate',false);
end
$function$;

create or replace function nargis_private.content_review_business_labels_v1(
  p_business_id uuid,p_payload jsonb default null
) returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $labels$
declare
  b public.businesses%rowtype;
  v_category text;
  v_subcategory uuid;
  v_area text;
  v_mall uuid;
  v_sections text[];
begin
  select * into b from public.businesses where id=p_business_id;
  if not found then return '{}'::jsonb; end if;
  v_category:=case when p_payload ? 'category_id' then p_payload->>'category_id' else b.category_id end;
  v_subcategory:=case when p_payload ? 'subcategory_id' then nullif(p_payload->>'subcategory_id','')::uuid else b.subcategory_id end;
  v_area:=case when p_payload ? 'area_id' then p_payload->>'area_id' else b.area_id end;
  v_mall:=case when p_payload ? 'mall_place_id' then nullif(p_payload->>'mall_place_id','')::uuid else b.mall_place_id end;
  if p_payload ? 'directory_section_ids' then
    select coalesce(array_agg(x.section_id),'{}'::text[]) into v_sections
    from jsonb_array_elements_text(p_payload->'directory_section_ids') as x(section_id);
  else
    select coalesce(array_agg(d.section_id order by d.section_id),'{}'::text[]) into v_sections
    from public.business_directory_sections d where d.business_id=p_business_id;
  end if;
  return jsonb_build_object(
    'category_id',coalesce((select c.name from public.categories c where c.id=v_category),v_category),
    'subcategory_id',case when v_subcategory is null then 'بدون تخصص'
      else coalesce((select s.name from public.business_subcategories s where s.id=v_subcategory),'تخصص محدد') end,
    'area_id',coalesce((select a.name from public.areas a where a.id=v_area),v_area),
    'directory_section_ids',coalesce((select jsonb_agg(coalesce(s.name,section_rows.section_id) order by section_rows.section_id)
      from unnest(v_sections) as section_rows(section_id) left join public.app_sections s on s.id=section_rows.section_id),'[]'::jsonb),
    'mall_place_id',case when v_mall is null then 'لا يوجد' else 'مول محدد' end
  );
end
$labels$;

create or replace function public.admin_content_review_feed_v1(p_limit integer default 25,p_offset integer default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare v_rows jsonb;
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null or not exists(select 1 from public.admin_members a where a.user_id=auth.uid()) then
    raise exception 'admin required' using errcode='42501';
  end if;
  select coalesce(jsonb_agg(item order by item->>'submitted_at' desc,item->>'request_id'), '[]'::jsonb)
  into v_rows
  from (
    select jsonb_build_object(
      'request_id',r.id,'case_id',r.case_id,'attempt_no',r.attempt_no,'entity_type',r.entity_type,'operation',r.operation,
      'entity_id',r.entity_id,'business_id',r.business_id,'owner_id',r.owner_id,'owner_name',(select p.display_name from public.profiles p where p.id=r.owner_id),'status',r.status,
      'base_revision',r.base_revision,'payload',r.payload,'assets',r.assets,'rejection_reason',r.rejection_reason,
      'submitted_at',r.submitted_at,
      'current_labels',case when r.operation='create' then '{}'::jsonb else nargis_private.content_review_business_labels_v1(r.entity_id,null) end,
      'payload_labels',nargis_private.content_review_business_labels_v1(r.entity_id,r.payload),
      'previous_attempts',(select coalesce(jsonb_agg(jsonb_build_object('attempt_no',p.attempt_no,'status',p.status,'rejection_reason',p.rejection_reason,'submitted_at',p.submitted_at,'decided_at',p.decided_at) order by p.attempt_no),'[]'::jsonb) from nargis_private.content_review_requests p where p.case_id=r.case_id and p.id<>r.id),
      'current_assets',case when r.attempt_no<>(select max(p.attempt_no) from nargis_private.content_review_requests p where p.case_id=r.case_id) then '{}'::jsonb when r.operation='create' then '{}'::jsonb when r.entity_type='business' then
        (select coalesce(jsonb_object_agg(p.photo_kind,p.image_b64),'{}'::jsonb) from public.entity_photos p
          where p.business_id=r.entity_id and p.photo_kind in ('cover','card') and p.status='approved')
        else (select case when p.image_b64 is null then '{}'::jsonb else jsonb_build_object('image_b64',p.image_b64) end
          from public.listing_photos_v5 p where p.offer_id=r.entity_id and p.status='approved') end,
      'current_labels',case when r.attempt_no<>(select max(p.attempt_no) from nargis_private.content_review_requests p where p.case_id=r.case_id) or r.operation='create' then '{}'::jsonb else nargis_private.content_review_business_labels_v1(r.entity_id,null) end,
    'payload_labels',nargis_private.content_review_business_labels_v1(r.entity_id,r.payload),
    'current',case when r.attempt_no<>(select max(p.attempt_no) from nargis_private.content_review_requests p where p.case_id=r.case_id) then null when r.operation='create' then null when r.entity_type='business' then
        (select jsonb_build_object('name',b.name,'description',b.description,'category_id',b.category_id,
          'subcategory_id',b.subcategory_id,'area_id',b.area_id,'public_phone',b.public_phone,
          'public_location',b.public_location,'hours_text',b.hours_text,'service_mode',b.service_mode,
          'social_links',b.social_links,'mall_place_id',b.mall_place_id,'directory_section_ids',(select coalesce(array_agg(d.section_id order by d.section_id),'{}'::text[]) from public.business_directory_sections d where d.business_id=b.id),'status',b.status)
         from public.businesses b where b.id=r.entity_id)
        else
        (select jsonb_build_object('title',o.title,'description',o.description,'price',o.price,
          'old_price',o.old_price,'starts_at',o.starts_at,'ends_at',o.ends_at,'until_sold_out',o.until_sold_out,
          'status',o.status)
         from public.offers o where o.id=r.entity_id)
      end
    ) as item
    from nargis_private.content_review_requests r
    where r.status='pending'
      and exists(select 1 from public.businesses b where b.id=r.business_id and b.deleted_at is null and b.status<>'suspended')
      and (r.entity_type<>'offer' or exists(select 1 from public.offers o where o.id=r.entity_id and o.merchant_deleted_at is null and o.status<>'suspended'))
    order by r.submitted_at desc,r.id
    limit greatest(1,least(coalesce(p_limit,25),25)) offset greatest(0,coalesce(p_offset,0))
  ) q;
  return v_rows;
end
$function$;

create or replace function public.merchant_content_review_feed_v1()
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare v_rows jsonb;
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null then raise exception 'authentication required' using errcode='42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'request_id',r.id,'case_id',r.case_id,'attempt_no',r.attempt_no,'entity_type',r.entity_type,
    'entity_id',r.entity_id,'business_id',r.business_id,'base_revision',r.base_revision,'operation',r.operation,
    'status',r.status,'payload',r.payload,'assets',case when r.attempt_no=(select max(p.attempt_no) from nargis_private.content_review_requests p where p.case_id=r.case_id) then r.assets else '{}'::jsonb end,
    'rejection_reason',r.rejection_reason,'submitted_at',r.submitted_at,'decided_at',r.decided_at,
    'current',case when r.attempt_no<>(select max(p.attempt_no) from nargis_private.content_review_requests p where p.case_id=r.case_id) then null when r.operation='create' then null when r.entity_type='business' then
      (select jsonb_build_object('name',b.name,'description',b.description,'category_id',b.category_id,
        'subcategory_id',b.subcategory_id,'area_id',b.area_id,'public_phone',b.public_phone,
        'public_location',b.public_location,'hours_text',b.hours_text,'service_mode',b.service_mode,
        'social_links',b.social_links,'mall_place_id',b.mall_place_id,'directory_section_ids',(select coalesce(array_agg(d.section_id order by d.section_id),'{}'::text[]) from public.business_directory_sections d where d.business_id=b.id),'status',b.status)
       from public.businesses b where b.id=r.entity_id)
      else (select jsonb_build_object('title',o.title,'description',o.description,'price',o.price,
        'old_price',o.old_price,'starts_at',o.starts_at,'ends_at',o.ends_at,'until_sold_out',o.until_sold_out,
        'status',o.status) from public.offers o where o.id=r.entity_id) end,
    'current_assets',case when r.attempt_no<>(select max(p.attempt_no) from nargis_private.content_review_requests p where p.case_id=r.case_id) then '{}'::jsonb when r.operation='create' then '{}'::jsonb when r.entity_type='business' then
      (select coalesce(jsonb_object_agg(p.photo_kind,p.image_b64),'{}'::jsonb) from public.entity_photos p
        where p.business_id=r.entity_id and p.photo_kind in ('cover','card') and p.status='approved')
      else (select case when p.image_b64 is null then '{}'::jsonb else jsonb_build_object('image_b64',p.image_b64) end
        from public.listing_photos_v5 p where p.offer_id=r.entity_id) end
  ) order by r.submitted_at desc,r.id desc),'[]'::jsonb)
  into v_rows
  from (select * from nargis_private.content_review_requests where owner_id=auth.uid() order by submitted_at desc,id desc limit 50) r;

  -- Catalog items keep their automated rules engine; expose its decisions in the same merchant
  -- history without creating a manual admin approval path.
  select v_rows || coalesce(jsonb_agg(jsonb_build_object(
    'request_id','auto-'||a.id::text,'case_id',null,'attempt_no',1,'entity_type','catalog_auto',
    'entity_id',a.catalog_item_id,'business_id',a.business_id,'status',a.decision,
    'payload',jsonb_build_object('reason_code',a.reason_code,'reason',a.reason,'engine_version',a.engine_version),
    'assets','{}'::jsonb,'rejection_reason',a.reason,'submitted_at',a.created_at,'decided_at',a.created_at,
    'current',null,'current_assets','{}'::jsonb
  ) order by a.created_at desc),'[]'::jsonb)
  into v_rows
  from (
    select a.* from nargis_private.catalog_item_auto_review_audit a
    join public.businesses b on b.id=a.business_id
    where b.owner_id=auth.uid()
    order by a.created_at desc,a.id desc limit 50
  ) a;
  return v_rows;
end
$function$;

create or replace function public.admin_decide_content_review_v1(
  p_request_id uuid,p_decision text,p_reason text default null,p_expected_revision bigint default null
) returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  r nargis_private.content_review_requests%rowtype;
  b public.businesses%rowtype;
  o public.offers%rowtype;
  v_image text;
  v_kind text;
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null or not exists(select 1 from public.admin_members a where a.user_id=auth.uid()) then
    raise exception 'admin required' using errcode='42501';
  end if;
  if p_request_id is null or p_decision not in ('approved','rejected') then
    raise exception 'invalid decision' using errcode='22023';
  end if;
  if p_decision='rejected' and (p_reason is null or char_length(btrim(p_reason)) not between 10 and 500) then
    raise exception 'rejection reason required (5-500 characters)' using errcode='22023';
  end if;

  select * into r from nargis_private.content_review_requests where id=p_request_id for update;
  if not found then return jsonb_build_object('state','not_found'); end if;
  if r.status<>'pending' then return jsonb_build_object('state','already_decided','status',r.status); end if;
  if p_expected_revision is null or p_expected_revision<>r.base_revision then
    return jsonb_build_object('state','stale');
  end if;

  if r.entity_type='business' then
    select * into b from public.businesses where id=r.entity_id for update;
    if not found or b.owner_id<>r.owner_id or b.deleted_at is not null then return jsonb_build_object('state','not_found'); end if;
    if b.status='suspended' then return jsonb_build_object('state','unavailable'); end if;
    if b.review_revision<>r.base_revision then return jsonb_build_object('state','stale'); end if;
    if p_decision='approved' then
      update public.businesses set
        name=coalesce(r.payload->>'name',b.name),
        description=coalesce(r.payload->>'description',b.description),
        category_id=coalesce(r.payload->>'category_id',b.category_id),
        subcategory_id=case when r.payload ? 'subcategory_id' then nullif(r.payload->>'subcategory_id','')::uuid else b.subcategory_id end,
        area_id=coalesce(r.payload->>'area_id',b.area_id),
        public_phone=coalesce(r.payload->>'public_phone',b.public_phone),
        contact_consent=coalesce((r.payload->>'contact_consent')::boolean,b.contact_consent),
        public_location=case when r.payload ? 'public_location' then nullif(r.payload->>'public_location','') else b.public_location end,
        hours_text=case when r.payload ? 'hours_text' then nullif(r.payload->>'hours_text','') else b.hours_text end,
        service_mode=coalesce(r.payload->>'service_mode',b.service_mode),
        social_links=coalesce(r.payload->'social_links',b.social_links),
        mall_place_id=case when r.payload ? 'mall_place_id' then nullif(r.payload->>'mall_place_id','')::uuid else b.mall_place_id end,
        status='approved',review_reason=null
      where id=b.id;
      if r.payload ? 'directory_section_ids' then
        delete from public.business_directory_sections where business_id=b.id;
        insert into public.business_directory_sections(business_id,section_id)
        select b.id,x.section_id from jsonb_array_elements_text(r.payload->'directory_section_ids') as x(section_id);
      end if;
      foreach v_kind in array array['cover','card'] loop
        if r.assets ? v_kind then
          select image_b64 into v_image from public.entity_photos
            where business_id=b.id and photo_kind=v_kind
            order by created_at desc,id desc limit 1 for update;
          if found then
            update public.entity_photos set image_b64=r.assets->>v_kind,status='approved',review_reason=null
              where id=(select id from public.entity_photos where business_id=b.id and photo_kind=v_kind order by created_at desc,id desc limit 1);
          else
            insert into public.entity_photos(business_id,photo_kind,image_b64,status)
              values(b.id,v_kind,r.assets->>v_kind,'approved');
          end if;
        end if;
      end loop;
    else
      if b.status='pending' then update public.businesses set status='rejected',review_reason=btrim(p_reason) where id=b.id; end if;
    end if;
  else
    select * into o from public.offers where id=r.entity_id for update;
    if not found or o.business_id<>r.business_id then return jsonb_build_object('state','not_found'); end if;
    if o.review_revision<>r.base_revision then return jsonb_build_object('state','stale'); end if;
    if p_decision='approved' then
      update public.offers set
        title=coalesce(r.payload->>'title',o.title),
        description=coalesce(r.payload->>'description',o.description),
        price=coalesce((r.payload->>'price')::numeric,o.price),
        old_price=case when r.payload ? 'old_price' then nullif(r.payload->>'old_price','')::numeric else o.old_price end,
        starts_at=coalesce((r.payload->>'starts_at')::timestamptz,o.starts_at),
        ends_at=case when r.payload ? 'ends_at' then nullif(r.payload->>'ends_at','')::timestamptz else o.ends_at end,
        until_sold_out=coalesce((r.payload->>'until_sold_out')::boolean,o.until_sold_out),
        status='approved'
      where id=o.id;
      if r.assets ? 'image_b64' then
        insert into public.listing_photos_v5(offer_id,image_b64,status)
          values(o.id,r.assets->>'image_b64','approved')
        on conflict(offer_id) do update set image_b64=excluded.image_b64,status='approved',review_reason=null;
      end if;
    else
      if o.status='pending' then update public.offers set status='rejected',review_reason=btrim(p_reason) where id=o.id; end if;
    end if;
  end if;

  update nargis_private.content_review_requests set
    status=p_decision,
    rejection_reason=case when p_decision='rejected' then btrim(p_reason) else null end,
    decided_at=now(),decided_by=auth.uid()
  where id=r.id;
  insert into nargis_private.content_review_audit(
    request_id,case_id,attempt_no,reviewer_id,decision,reason,base_revision
  ) values(r.id,r.case_id,r.attempt_no,auth.uid(),p_decision,
    case when p_decision='rejected' then btrim(p_reason) else null end,r.base_revision);

  return jsonb_build_object('state','saved','request_id',r.id,'decision',p_decision,
    'case_id',r.case_id,'attempt_no',r.attempt_no);
end
$function$;


create or replace function public.merchant_create_business_review_v1(
  p_payload jsonb,p_assets jsonb,p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_owner uuid:=auth.uid();
  v_business uuid;
  v_request nargis_private.content_review_requests%rowtype;
  v_result jsonb;
begin
  perform nargis_private.require_active_session();
  if v_owner is null then raise exception 'authentication required' using errcode='42501'; end if;
  if p_payload is null or jsonb_typeof(p_payload)<>'object' or p_assets is null
    or jsonb_typeof(p_assets)<>'object' or p_idempotency_key is null
    or char_length(p_idempotency_key) not between 16 and 100 then
    raise exception 'invalid business create request' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text||':'||p_idempotency_key,0));
  select * into v_request from nargis_private.content_review_requests
    where owner_id=v_owner and idempotency_key=p_idempotency_key;
  if found then
    return jsonb_build_object('state','submitted','business_id',v_request.entity_id,
      'request_id',v_request.id,'case_id',v_request.case_id,'attempt_no',v_request.attempt_no,'duplicate',true);
  end if;
  insert into public.businesses(
    owner_id,name,description,category_id,subcategory_id,area_id,public_phone,contact_consent,
    public_location,hours_text,service_mode,social_links,mall_place_id,status
  ) values (
    v_owner,p_payload->>'name',p_payload->>'description',p_payload->>'category_id',
    nullif(p_payload->>'subcategory_id','')::uuid,p_payload->>'area_id',p_payload->>'public_phone',
    coalesce((p_payload->>'contact_consent')::boolean,false),
    nullif(p_payload->>'public_location',''),nullif(p_payload->>'hours_text',''),
    coalesce(p_payload->>'service_mode','contact'),coalesce(p_payload->'social_links','{}'::jsonb),
    nullif(p_payload->>'mall_place_id','')::uuid,'pending'
  ) returning id into v_business;
  v_result:=public.merchant_submit_content_review_v1(
    'business',v_business,p_payload,p_assets,p_idempotency_key,1
  );
  return v_result||jsonb_build_object('business_id',v_business);
end
$function$;

create or replace function public.merchant_create_offer_review_v1(
  p_business_id uuid,p_payload jsonb,p_assets jsonb,p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_owner uuid:=auth.uid();
  v_offer uuid;
  v_request nargis_private.content_review_requests%rowtype;
  v_result jsonb;
begin
  perform nargis_private.require_active_session();
  if v_owner is null or p_business_id is null then raise exception 'authentication required' using errcode='42501'; end if;
  if p_payload is null or jsonb_typeof(p_payload)<>'object' or p_assets is null
    or jsonb_typeof(p_assets)<>'object' or p_idempotency_key is null
    or char_length(p_idempotency_key) not between 16 and 100 then
    raise exception 'invalid offer create request' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text||':'||p_idempotency_key,0));
  select * into v_request from nargis_private.content_review_requests
    where owner_id=v_owner and idempotency_key=p_idempotency_key;
  if found then
    return jsonb_build_object('state','submitted','entity_id',v_request.entity_id,
      'request_id',v_request.id,'case_id',v_request.case_id,'attempt_no',v_request.attempt_no,'duplicate',true);
  end if;
  if not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=v_owner
    and b.status='approved' and b.deleted_at is null) then
    raise exception 'approved owned business required' using errcode='42501';
  end if;
  insert into public.offers(
    business_id,title,description,price,old_price,starts_at,ends_at,until_sold_out,status
  ) values (
    p_business_id,p_payload->>'title',p_payload->>'description',(p_payload->>'price')::numeric,
    nullif(p_payload->>'old_price','')::numeric,(p_payload->>'starts_at')::timestamptz,
    nullif(p_payload->>'ends_at','')::timestamptz,coalesce((p_payload->>'until_sold_out')::boolean,false),'pending'
  ) returning id into v_offer;
  v_result:=public.merchant_submit_content_review_v1(
    'offer',v_offer,p_payload,p_assets,p_idempotency_key,1
  );
  return v_result||jsonb_build_object('entity_id',v_offer,'business_id',p_business_id);
end
$function$;

revoke all on function nargis_private.content_review_business_labels_v1(uuid,jsonb) from public,anon,authenticated;
revoke all on function public.merchant_submit_content_review_v1(text,uuid,jsonb,jsonb,text,bigint) from public,anon,authenticated;
revoke all on function public.admin_content_review_feed_v1(integer,integer) from public,anon,authenticated;
revoke all on function public.merchant_content_review_feed_v1() from public,anon,authenticated;
revoke all on function public.admin_decide_content_review_v1(uuid,text,text,bigint) from public,anon,authenticated;
revoke all on function public.merchant_create_business_review_v1(jsonb,jsonb,text) from public,anon,authenticated;
revoke all on function public.merchant_create_offer_review_v1(uuid,jsonb,jsonb,text) from public,anon,authenticated;
grant execute on function public.merchant_submit_content_review_v1(text,uuid,jsonb,jsonb,text,bigint) to authenticated;
grant execute on function public.admin_content_review_feed_v1(integer,integer) to authenticated;
grant execute on function public.merchant_content_review_feed_v1() to authenticated;
grant execute on function public.admin_decide_content_review_v1(uuid,text,text,bigint) to authenticated;
grant execute on function public.merchant_create_business_review_v1(jsonb,jsonb,text) to authenticated;
grant execute on function public.merchant_create_offer_review_v1(uuid,jsonb,jsonb,text) to authenticated;

-- Automated catalog moderation remains the only approval path for catalog_items.
