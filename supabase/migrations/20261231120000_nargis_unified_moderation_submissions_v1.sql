begin;

-- One moderation group per logical entity; each resubmission is an immutable attempt.
create table if not exists public.moderation_submission_groups_v1 (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('businesses','catalog_items','offers')),
  entity_id uuid,
  business_id uuid references public.businesses(id) on delete set null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  current_attempt_no integer not null default 0 check (current_attempt_no >= 0),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists moderation_submission_group_entity_v1_uidx
  on public.moderation_submission_groups_v1(entity_type,entity_id)
  where entity_id is not null;
create index if not exists moderation_submission_group_owner_v1_idx
  on public.moderation_submission_groups_v1(owner_id,updated_at desc);

create table if not exists public.moderation_submissions_v1 (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.moderation_submission_groups_v1(id) on delete restrict,
  attempt_no integer not null check (attempt_no > 0),
  entity_type text not null check (entity_type in ('businesses','catalog_items','offers')),
  entity_id uuid,
  business_id uuid references public.businesses(id) on delete set null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  proposed_data jsonb not null check (jsonb_typeof(proposed_data)='object'),
  proposed_photos jsonb not null default '{}'::jsonb check (jsonb_typeof(proposed_photos)='object'),
  previous_data jsonb,
  previous_photos jsonb not null default '[]'::jsonb check (jsonb_typeof(previous_photos)='array'),
  auto_review_status text check (auto_review_status in ('approved','pending','rejected')),
  auto_review_reason text,
  rejection_reason text check (rejection_reason is null or char_length(rejection_reason)<=500),
  submitted_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users(id) on delete set null,
  unique(group_id,attempt_no)
);
create index if not exists moderation_submissions_queue_v1_idx
  on public.moderation_submissions_v1(status,submitted_at,id);
create index if not exists moderation_submissions_owner_v1_idx
  on public.moderation_submissions_v1(owner_id,submitted_at desc);

alter table public.moderation_submission_groups_v1 enable row level security;
alter table public.moderation_submissions_v1 enable row level security;
revoke all on public.moderation_submission_groups_v1,public.moderation_submissions_v1 from public,anon,authenticated;
grant select on public.moderation_submission_groups_v1,public.moderation_submissions_v1 to authenticated;

drop policy if exists moderation_submission_groups_owner_read_v1 on public.moderation_submission_groups_v1;
create policy moderation_submission_groups_owner_read_v1
  on public.moderation_submission_groups_v1 for select to authenticated
  using (owner_id=(select auth.uid()));
drop policy if exists moderation_submission_groups_admin_read_v1 on public.moderation_submission_groups_v1;
create policy moderation_submission_groups_admin_read_v1
  on public.moderation_submission_groups_v1 for select to authenticated
  using (exists(select 1 from public.admin_members a where a.user_id=(select auth.uid())));
drop policy if exists moderation_submissions_owner_read_v1 on public.moderation_submissions_v1;
create policy moderation_submissions_owner_read_v1
  on public.moderation_submissions_v1 for select to authenticated
  using (owner_id=(select auth.uid()));
drop policy if exists moderation_submissions_admin_read_v1 on public.moderation_submissions_v1;
create policy moderation_submissions_admin_read_v1
  on public.moderation_submissions_v1 for select to authenticated
  using (exists(select 1 from public.admin_members a where a.user_id=(select auth.uid())));

-- Owner/admin history reads must also be bound to the currently active device session.
-- Keep this policy RESTRICTIVE so it ANDs with the permissive owner/admin policies above.
drop policy if exists moderation_submission_groups_active_session_guard_v1 on public.moderation_submission_groups_v1;
create policy moderation_submission_groups_active_session_guard_v1
  on public.moderation_submission_groups_v1
  as restrictive for select to authenticated
  using (nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif(((select auth.jwt())->>'session_id'),'')::uuid)
  ));

drop policy if exists moderation_submissions_active_session_guard_v1 on public.moderation_submissions_v1;
create policy moderation_submissions_active_session_guard_v1
  on public.moderation_submissions_v1
  as restrictive for select to authenticated
  using (nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif(((select auth.jwt())->>'session_id'),'')::uuid)
  ));

-- A single pure rules engine is shared by the catalog trigger and submission intake.
create or replace function nargis_private.evaluate_catalog_item_proposal_v1(
  p_business_id uuid,
  p_name text,
  p_kind text,
  p_description text,
  p_price numeric,
  p_exclude_id uuid default null
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $function$
declare
  v_text text;
  v_normalized_name text;
  v_duplicate boolean := false;
  v_decision text := 'approved';
  v_reason_code text := null;
  v_reason text := null;
begin
  v_text:=lower(coalesce(p_name,'')||' '||coalesce(p_description,''));
  v_normalized_name:=lower(regexp_replace(btrim(coalesce(p_name,'')),'[^[:alnum:]ء-ي]+','','g'));

  if char_length(btrim(coalesce(p_name,''))) not between 2 and 100
     or char_length(coalesce(p_description,'')) > 500
     or coalesce(p_kind,'') not in ('product','menu','service')
     or (p_price is not null and (p_price < 0 or p_price > 9999999999)) then
    v_decision:='rejected';
    v_reason_code:='invalid_fields';
    v_reason:='بيانات المنتج غير مكتملة أو تتجاوز الحدود المسموح بها. راجع الاسم والوصف والنوع والسعر ثم أعد الإرسال.';
  elsif v_text ~ '(cocaine|heroin|methamphetamine|fentanyl|firearm|ammunition|explosive|مخدرات|كوكايين|هيروين|ميثامفيتامين|فنتانيل|سلاح ناري|ذخيرة|متفجرات)' then
    v_decision:='rejected';
    v_reason_code:='prohibited_content';
    v_reason:='المحتوى يتضمن سلعة أو خدمة غير مسموح بعرضها على المنصة. احذف هذا المحتوى وعدّل بيانات المنتج قبل إعادة الإرسال.';
  else
    select exists(
      select 1 from public.catalog_items c
      where c.business_id=p_business_id
        and c.kind=p_kind
        and c.id is distinct from p_exclude_id
        and c.merchant_deleted_at is null
        and c.status <> 'rejected'
        and lower(regexp_replace(btrim(c.name),'[^[:alnum:]ء-ي]+','','g'))=v_normalized_name
    ) into v_duplicate;
    if v_duplicate then
      v_decision:='pending';
      v_reason_code:='possible_duplicate';
      v_reason:='قد يكون هذا المنتج مكررًا داخل نشاطك. سيُراجع تلقائيًا قبل ظهوره للعملاء.';
    end if;
  end if;

  return jsonb_build_object(
    'decision',v_decision,
    'reason_code',v_reason_code,
    'reason',v_reason,
    'engine_version','catalog-rules-v1'
  );
end
$function$;
revoke all on function nargis_private.evaluate_catalog_item_proposal_v1(uuid,text,text,text,numeric,uuid) from public,anon,authenticated;

-- Preserve the existing trigger contract, but delegate its rules to the reusable evaluator.
create or replace function nargis_private.auto_review_catalog_item_v1()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $function$
declare
  v_result jsonb;
  v_should_evaluate boolean := false;
begin
  if (select auth.uid()) is null
     or exists(select 1 from public.admin_members a where a.user_id=(select auth.uid())) then
    return new;
  end if;

  if tg_op='INSERT' then
    v_should_evaluate:=true;
  elsif tg_op='UPDATE'
     and old.status in ('approved','pending','rejected')
     and (new.name is distinct from old.name
       or new.kind is distinct from old.kind
       or new.description is distinct from old.description
       or new.price is distinct from old.price) then
    v_should_evaluate:=true;
  else
    new.review_reason:=old.review_reason;
    new.review_reason_code:=old.review_reason_code;
    new.review_engine_version:=old.review_engine_version;
    new.review_decided_at:=old.review_decided_at;
    return new;
  end if;

  if not v_should_evaluate then return new; end if;
  v_result:=nargis_private.evaluate_catalog_item_proposal_v1(
    new.business_id,new.name,new.kind,new.description,new.price,new.id
  );
  new.status:=v_result->>'decision';
  new.review_reason:=v_result->>'reason';
  new.review_reason_code:=v_result->>'reason_code';
  new.review_engine_version:=v_result->>'engine_version';
  new.review_decided_at:=case when new.status in ('approved','rejected') then now() else null end;

  insert into nargis_private.catalog_item_auto_review_audit
    (catalog_item_id,business_id,decision,reason_code,reason,engine_version,actor_id)
  values
    (new.id,new.business_id,new.status,new.review_reason_code,new.review_reason,new.review_engine_version,(select auth.uid()));
  return new;
end
$function$;
revoke all on function nargis_private.auto_review_catalog_item_v1() from public,anon,authenticated;

create or replace function nargis_private.moderation_current_data_snapshot_v1(
  p_entity_type text,p_entity_id uuid
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $function$
declare v jsonb;
begin
  if p_entity_id is null then return null; end if;
  if p_entity_type='businesses' then
    select jsonb_build_object(
      'name',b.name,'description',b.description,'category_id',b.category_id,'area_id',b.area_id,
      'public_phone',b.public_phone,'contact_consent',b.contact_consent,
      'public_location',b.public_location,'hours_text',b.hours_text,'service_mode',b.service_mode,
      'subcategory_id',b.subcategory_id,'social_links',b.social_links,'mall_place_id',b.mall_place_id,'directory_section_ids',(select coalesce(jsonb_agg(m.section_id order by m.section_id),'[]'::jsonb) from public.business_directory_sections m where m.business_id=b.id),'status',b.status,
      'paused',b.paused,'deleted_at',b.deleted_at,'admin_deleted_at',b.admin_deleted_at
    ) into v from public.businesses b where b.id=p_entity_id;
  elsif p_entity_type='catalog_items' then
    select jsonb_build_object(
      'name',c.name,'kind',c.kind,'description',c.description,'price',c.price,
      'available',c.available,'status',c.status,
      'merchant_deleted_at',c.merchant_deleted_at,'admin_deleted_at',c.admin_deleted_at
    ) into v from public.catalog_items c where c.id=p_entity_id;
  elsif p_entity_type='offers' then
    select jsonb_build_object(
      'title',o.title,'description',o.description,'price',o.price,'old_price',o.old_price,
      'starts_at',o.starts_at,'ends_at',o.ends_at,'until_sold_out',o.until_sold_out,'status',o.status,
      'merchant_enabled',o.merchant_enabled,'merchant_deleted_at',o.merchant_deleted_at
    ) into v from public.offers o where o.id=p_entity_id;
  end if;
  return v;
end
$function$;
revoke all on function nargis_private.moderation_current_data_snapshot_v1(text,uuid) from public,anon,authenticated;

create or replace function nargis_private.moderation_current_photo_snapshot_v1(
  p_entity_type text,p_entity_id uuid
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $function$
declare v jsonb;
begin
  if p_entity_id is null then return '[]'::jsonb; end if;
  if p_entity_type='businesses' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'photo_kind',p.photo_kind,'status',p.status,'image_b64',p.image_b64
    ) order by p.photo_kind,p.created_at,p.id),'[]'::jsonb)
    into v from public.entity_photos p where p.business_id=p_entity_id;
  elsif p_entity_type='catalog_items' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'status',p.status,'image_b64',p.image_b64
    ) order by p.id),'[]'::jsonb)
    into v from public.listing_photos_v5 p where p.catalog_id=p_entity_id;
  elsif p_entity_type='offers' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'status',p.status,'image_b64',p.image_b64
    ) order by p.id),'[]'::jsonb)
    into v from public.listing_photos_v5 p where p.offer_id=p_entity_id;
  else
    v:='[]'::jsonb;
  end if;
  return coalesce(v,'[]'::jsonb);
end
$function$;
revoke all on function nargis_private.moderation_current_photo_snapshot_v1(text,uuid) from public,anon,authenticated;

-- Internal apply function: every row and image write is part of the caller's transaction.
create or replace function nargis_private.apply_moderation_submission_v1(
  p_submission_id uuid,p_auto_approval boolean default false
) returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $function$
declare
  s public.moderation_submissions_v1%rowtype;
  g public.moderation_submission_groups_v1%rowtype;
  v_entity_id uuid;
  v_business_id uuid;
  v_photo record;
  v_photo_id uuid;
  v_image text;
  v_kind text;
  v_status text;
  v_until boolean;
begin
  perform nargis_private.require_active_session();
  select * into s from public.moderation_submissions_v1 where id=p_submission_id for update;
  if not found or s.status<>'pending' then
    raise exception 'submission is not pending' using errcode='55000';
  end if;
  select * into g from public.moderation_submission_groups_v1 where id=s.group_id for update;
  if not found then raise exception 'submission group not found' using errcode='P0002'; end if;
  if g.current_attempt_no<>s.attempt_no or g.status<>'pending' then
    raise exception 'submission attempt is no longer current' using errcode='40001';
  end if;

  if p_auto_approval and (
    s.entity_type<>'catalog_items'
    or s.auto_review_status<>'approved'
    or s.proposed_photos<>'{}'::jsonb
  ) then
    raise exception 'automatic approval is not allowed for this submission' using errcode='42501';
  end if;

  if s.entity_id is not null then
    if nargis_private.moderation_current_data_snapshot_v1(s.entity_type,s.entity_id) is distinct from s.previous_data
       or nargis_private.moderation_current_photo_snapshot_v1(s.entity_type,s.entity_id) is distinct from s.previous_photos then
      raise exception 'published data or photos changed; refresh and resubmit' using errcode='40001';
    end if;
  end if;

  v_entity_id:=s.entity_id;
  v_business_id:=s.business_id;

  if s.entity_type='businesses' then
    if v_entity_id is null then
      insert into public.businesses(
        owner_id,name,description,category_id,area_id,public_phone,contact_consent,status,
        public_location,hours_text,service_mode,subcategory_id,social_links,mall_place_id
      ) values (
        s.owner_id,btrim(s.proposed_data->>'name'),btrim(s.proposed_data->>'description'),
        s.proposed_data->>'category_id',s.proposed_data->>'area_id',s.proposed_data->>'public_phone',
        coalesce((s.proposed_data->>'contact_consent')::boolean,false),'approved',
        nullif(btrim(s.proposed_data->>'public_location'),''),
        nullif(btrim(s.proposed_data->>'hours_text'),''),
        coalesce(s.proposed_data->>'service_mode','contact'),
        nullif(s.proposed_data->>'subcategory_id','')::uuid,
        coalesce(s.proposed_data->'social_links','{}'::jsonb),
        nullif(s.proposed_data->>'mall_place_id','')::uuid
      ) returning id into v_entity_id;
      v_business_id:=v_entity_id;
    else
      update public.businesses set
        name=coalesce(s.proposed_data->>'name',name),
        description=coalesce(s.proposed_data->>'description',description),
        category_id=coalesce(s.proposed_data->>'category_id',category_id),
        area_id=coalesce(s.proposed_data->>'area_id',area_id),
        public_phone=coalesce(s.proposed_data->>'public_phone',public_phone),
        contact_consent=case when s.proposed_data ? 'contact_consent' then (s.proposed_data->>'contact_consent')::boolean else contact_consent end,
        public_location=case when s.proposed_data ? 'public_location' then nullif(btrim(s.proposed_data->>'public_location'),'') else public_location end,
        hours_text=case when s.proposed_data ? 'hours_text' then nullif(btrim(s.proposed_data->>'hours_text'),'') else hours_text end,
        service_mode=coalesce(s.proposed_data->>'service_mode',service_mode),
        subcategory_id=case when s.proposed_data ? 'subcategory_id' then nullif(s.proposed_data->>'subcategory_id','')::uuid else subcategory_id end,
        social_links=case when s.proposed_data ? 'social_links' then s.proposed_data->'social_links' else social_links end,
        mall_place_id=case when s.proposed_data ? 'mall_place_id' then nullif(s.proposed_data->>'mall_place_id','')::uuid else mall_place_id end
      where id=v_entity_id and owner_id=s.owner_id;
      if not found then raise exception 'business not found or not owned' using errcode='42501'; end if;
      v_business_id:=v_entity_id;
    end if;

    if s.proposed_data ? 'directory_section_ids' then
      delete from public.business_directory_sections m
      where m.business_id=v_business_id
        and exists(select 1 from public.app_sections a where a.id=m.section_id and a.is_enabled);
      insert into public.business_directory_sections(business_id,section_id)
      select v_business_id,x from jsonb_array_elements_text(s.proposed_data->'directory_section_ids') x
      on conflict do nothing;
    end if;

    for v_photo in select key,value from jsonb_each(s.proposed_photos) loop
      v_kind:=v_photo.key;
      if v_kind not in ('cover','card') then raise exception 'unsupported business photo kind' using errcode='22023'; end if;
      if jsonb_typeof(v_photo.value)='null' then
        delete from public.entity_photos where business_id=v_business_id and photo_kind=v_kind;
      else
        v_image:=v_photo.value #>> '{}';
        select id into v_photo_id from public.entity_photos
          where business_id=v_business_id and photo_kind=v_kind and status='approved'
          order by created_at desc,id desc limit 1 for update;
        if v_photo_id is null then
          insert into public.entity_photos(business_id,photo_kind,image_b64,status)
          values(v_business_id,v_kind,v_image,'approved');
        else
          update public.entity_photos set image_b64=v_image,status='approved'
          where id=v_photo_id;
        end if;
      end if;
      v_photo_id:=null;
    end loop;

  elsif s.entity_type='catalog_items' then
    if v_entity_id is null then
      insert into public.catalog_items(
        business_id,kind,name,description,price,available,status,review_reason,review_reason_code,review_engine_version,review_decided_at
      ) values (
        v_business_id,s.proposed_data->>'kind',btrim(s.proposed_data->>'name'),
        coalesce(s.proposed_data->>'description',''),
        nullif(s.proposed_data->>'price','')::numeric,
        coalesce((s.proposed_data->>'available')::boolean,true),
        case when p_auto_approval then 'pending' else 'approved' end,
        null,null,case when p_auto_approval then null else 'catalog-rules-v1' end,
        case when p_auto_approval then null else now() end
      ) returning id,status into v_entity_id,v_status;
    else
      update public.catalog_items set
        kind=coalesce(s.proposed_data->>'kind',kind),
        name=coalesce(s.proposed_data->>'name',name),
        description=coalesce(s.proposed_data->>'description',description),
        price=case when s.proposed_data ? 'price' then nullif(s.proposed_data->>'price','')::numeric else price end,
        available=case when s.proposed_data ? 'available' then (s.proposed_data->>'available')::boolean else available end,
        status=case
          when not p_auto_approval then 'approved'
          when (s.proposed_data ? 'name' and s.proposed_data->>'name' is distinct from name)
            or (s.proposed_data ? 'kind' and s.proposed_data->>'kind' is distinct from kind)
            or (s.proposed_data ? 'description' and s.proposed_data->>'description' is distinct from description)
            or (s.proposed_data ? 'price' and nullif(s.proposed_data->>'price','')::numeric is distinct from price)
          then 'pending'
          else status
        end,
        review_reason=case when p_auto_approval then review_reason else null end,
        review_reason_code=case when p_auto_approval then review_reason_code else null end,
        review_engine_version=case when p_auto_approval then review_engine_version else 'catalog-rules-v1' end,
        review_decided_at=case when p_auto_approval then review_decided_at else now() end
      where id=v_entity_id and business_id=v_business_id
      returning status into v_status;
      if not found then raise exception 'catalog item not found' using errcode='P0002'; end if;
    end if;
    if p_auto_approval and v_status<>'approved' then
      raise exception 'catalog automatic review changed during application' using errcode='40001';
    end if;

    if s.proposed_photos ? 'image' then
      if jsonb_typeof(s.proposed_photos->'image')='null' then
        delete from public.listing_photos_v5 where catalog_id=v_entity_id;
      else
        v_image:=s.proposed_photos->>'image';
        insert into public.listing_photos_v5(catalog_id,image_b64,status,review_reason)
        values(v_entity_id,v_image,'approved',null)
        on conflict(catalog_id) do update
          set image_b64=excluded.image_b64,status='approved',review_reason=null;
      end if;
    end if;

  elsif s.entity_type='offers' then
    v_until:=false;
    if v_entity_id is not null then select until_sold_out into v_until from public.offers where id=v_entity_id; end if;
    if s.proposed_data ? 'until_sold_out' then v_until:=(s.proposed_data->>'until_sold_out')::boolean; end if;
    if v_entity_id is null then
      insert into public.offers(
        business_id,title,description,price,old_price,starts_at,ends_at,until_sold_out,status
      ) values (
        v_business_id,btrim(s.proposed_data->>'title'),btrim(s.proposed_data->>'description'),
        (s.proposed_data->>'price')::numeric,
        nullif(s.proposed_data->>'old_price','')::numeric,
        coalesce((s.proposed_data->>'starts_at')::timestamptz,now()),
        case when v_until then null else (s.proposed_data->>'ends_at')::timestamptz end,
        v_until,'approved'
      ) returning id into v_entity_id;
    else
      update public.offers set
        title=coalesce(s.proposed_data->>'title',title),
        description=coalesce(s.proposed_data->>'description',description),
        price=case when s.proposed_data ? 'price' then (s.proposed_data->>'price')::numeric else price end,
        old_price=case when s.proposed_data ? 'old_price' then nullif(s.proposed_data->>'old_price','')::numeric else old_price end,
        starts_at=case when s.proposed_data ? 'starts_at' then (s.proposed_data->>'starts_at')::timestamptz else starts_at end,
        until_sold_out=v_until,
        ends_at=case when v_until then null when s.proposed_data ? 'ends_at' then (s.proposed_data->>'ends_at')::timestamptz else ends_at end,
        status='approved'
      where id=v_entity_id and business_id=v_business_id;
      if not found then raise exception 'offer not found' using errcode='P0002'; end if;
    end if;

    if s.proposed_photos ? 'image' then
      if jsonb_typeof(s.proposed_photos->'image')='null' then
        delete from public.listing_photos_v5 where offer_id=v_entity_id;
      else
        v_image:=s.proposed_photos->>'image';
        insert into public.listing_photos_v5(offer_id,image_b64,status,review_reason)
        values(v_entity_id,v_image,'approved',null)
        on conflict(offer_id) do update
          set image_b64=excluded.image_b64,status='approved',review_reason=null;
      end if;
    end if;
  end if;

  update public.moderation_submissions_v1
    set entity_id=v_entity_id,business_id=v_business_id,status='approved',
        decided_at=now(),decided_by=case when p_auto_approval then null else (select auth.uid()) end
    where id=s.id;
  update public.moderation_submission_groups_v1
    set entity_id=v_entity_id,business_id=v_business_id,status='approved',
        updated_at=now()
    where id=s.group_id;
  return v_entity_id;
end
$function$;
revoke all on function nargis_private.apply_moderation_submission_v1(uuid,boolean) from public,anon,authenticated;

create or replace function public.submit_moderation_submission_v1(
  p_entity_type text,
  p_entity_id uuid,
  p_business_id uuid,
  p_group_id uuid,
  p_proposed_data jsonb,
  p_proposed_photos jsonb default '{}'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $function$
declare
  v_owner uuid := (select auth.uid());
  v_business_id uuid := p_business_id;
  v_group public.moderation_submission_groups_v1%rowtype;
  v_attempt public.moderation_submissions_v1%rowtype;
  v_previous_data jsonb;
  v_previous_photos jsonb := '[]'::jsonb;
  v_auto jsonb;
  v_auto_status text;
  v_status text := 'pending';
  v_reason text;
  v_attempt_no integer;
  v_group_id uuid;
  v_attempt_id uuid;
  v_entity_id uuid := p_entity_id;
  v_key text;
  v_value jsonb;
begin
  perform nargis_private.require_active_session();
  if v_owner is null then raise exception 'authentication required' using errcode='42501'; end if;
  if p_entity_type is null or p_entity_type not in ('businesses','catalog_items','offers')
     or p_proposed_data is null or jsonb_typeof(p_proposed_data)<>'object'
     or p_proposed_photos is null or jsonb_typeof(p_proposed_photos)<>'object' then
    raise exception 'invalid submission payload' using errcode='22023';
  end if;

  if p_entity_type='businesses' then
    if exists(select 1 from jsonb_object_keys(p_proposed_data) as keys(key) where key not in (
      'name','description','category_id','area_id','public_phone','contact_consent',
      'public_location','hours_text','service_mode','subcategory_id','social_links','mall_place_id','directory_section_ids'
    )) then raise exception 'unsupported business fields' using errcode='22023'; end if;
    if p_proposed_data ? 'directory_section_ids' and (
      jsonb_typeof(p_proposed_data->'directory_section_ids')<>'array'
      or jsonb_array_length(p_proposed_data->'directory_section_ids') not between 1 and 3
      or exists(select 1 from jsonb_array_elements_text(p_proposed_data->'directory_section_ids') x
        where not exists(select 1 from public.app_sections s where s.id=x and s.is_enabled))
    ) then raise exception 'invalid directory section selection' using errcode='22023'; end if;
    if p_entity_id is null then
      if p_business_id is not null then raise exception 'new business cannot have a business id' using errcode='22023'; end if;
      if char_length(btrim(coalesce(p_proposed_data->>'name',''))) not between 2 and 80
         or char_length(btrim(coalesce(p_proposed_data->>'description',''))) not between 5 and 500
         or coalesce(p_proposed_data->>'public_phone','') !~ '^01[0125][0-9]{8}$'
         or coalesce((p_proposed_data->>'contact_consent')::boolean,false) is not true
         or coalesce(p_proposed_data->>'area_id','') not in ('n1','n2') then
        raise exception 'invalid new business fields' using errcode='22023';
      end if;
      v_business_id:=null;
    else
      select b.id into v_business_id from public.businesses b
        where b.id=p_entity_id and b.owner_id=v_owner and b.deleted_at is null
        for update;
      if not found then raise exception 'business not found or not owned' using errcode='42501'; end if;
      if p_business_id is not null and p_business_id<>p_entity_id then
        raise exception 'business id does not match entity id' using errcode='22023';
      end if;
    end if;
  else
    if p_business_id is null then raise exception 'business id required' using errcode='22023'; end if;
    perform 1 from public.businesses b
      where b.id=p_business_id and b.owner_id=v_owner and b.status='approved'
        and b.deleted_at is null and b.admin_deleted_at is null
      for update;
    if not found then raise exception 'business not found or not owned' using errcode='42501'; end if;
    if p_entity_type='catalog_items' then
      if exists(select 1 from jsonb_object_keys(p_proposed_data) as keys(key) where key not in ('name','kind','description','price','available')) then
        raise exception 'unsupported catalog fields' using errcode='22023';
      end if;
      if p_entity_id is not null then
        perform 1 from public.catalog_items c
          where c.id=p_entity_id and c.business_id=p_business_id
            and c.status<>'suspended' and c.merchant_deleted_at is null and c.admin_deleted_at is null
          for update;
        if not found then raise exception 'catalog item not found or unavailable' using errcode='42501'; end if;
      end if;
    else
      if exists(select 1 from jsonb_object_keys(p_proposed_data) as keys(key) where key not in (
        'title','description','price','old_price','starts_at','ends_at','until_sold_out'
      )) then raise exception 'unsupported offer fields' using errcode='22023'; end if;
      if p_entity_id is not null then
        perform 1 from public.offers o
          where o.id=p_entity_id and o.business_id=p_business_id
            and o.status<>'suspended' and o.merchant_deleted_at is null
          for update;
        if not found then raise exception 'offer not found or unavailable' using errcode='42501'; end if;
      end if;
    end if;
  end if;

  if p_entity_type='businesses' then
    if exists(select 1 from jsonb_object_keys(p_proposed_photos) as keys(key) where key not in ('cover','card')) then
      raise exception 'unsupported business photo kind' using errcode='22023';
    end if;
  else
    if exists(select 1 from jsonb_object_keys(p_proposed_photos) as keys(key) where key<>'image') then
      raise exception 'unsupported listing photo kind' using errcode='22023';
    end if;
  end if;
  for v_key,v_value in select key,value from jsonb_each(p_proposed_photos) loop
    if jsonb_typeof(v_value) not in ('string','null') then
      raise exception 'invalid photo payload' using errcode='22023';
    end if;
    if jsonb_typeof(v_value)='string' then
      v_reason:=v_value #>> '{}';
      if char_length(v_reason) not between 16 and 128000 or char_length(v_reason)%4<>0
         or not (v_reason ~ '^/9j/[A-Za-z0-9+/]*={0,2}$' or v_reason ~ '^UklGR[A-Za-z0-9+/]*={0,2}$') then
        raise exception 'invalid photo encoding or size' using errcode='22023';
      end if;
    end if;
  end loop;

  if p_entity_id is not null then
    v_previous_data:=nargis_private.moderation_current_data_snapshot_v1(p_entity_type,p_entity_id);
    if v_previous_data is null then raise exception 'entity not found' using errcode='P0002'; end if;
    v_previous_photos:=nargis_private.moderation_current_photo_snapshot_v1(p_entity_type,p_entity_id);
  end if;

  if p_group_id is not null then
    select * into v_group from public.moderation_submission_groups_v1
      where id=p_group_id and owner_id=v_owner for update;
    if not found then raise exception 'submission group not found or not owned' using errcode='42501'; end if;
    if v_group.entity_type<>p_entity_type
       or v_group.entity_id is distinct from p_entity_id
       or v_group.business_id is distinct from v_business_id then
      raise exception 'submission group does not match entity' using errcode='22023';
    end if;
  elsif p_entity_id is not null then
    select * into v_group from public.moderation_submission_groups_v1
      where entity_type=p_entity_type and entity_id=p_entity_id and owner_id=v_owner
      for update;
  end if;

  if v_group.id is null then
    insert into public.moderation_submission_groups_v1(entity_type,entity_id,business_id,owner_id,status,current_attempt_no)
    values(p_entity_type,p_entity_id,v_business_id,v_owner,'pending',0)
    returning * into v_group;
  elsif v_group.status='pending' then
    raise exception 'a submission for this entity is already pending' using errcode='55000';
  end if;

  v_attempt_no:=v_group.current_attempt_no+1;
  if p_entity_type='catalog_items' then
    v_auto:=nargis_private.evaluate_catalog_item_proposal_v1(
      v_business_id,p_proposed_data->>'name',p_proposed_data->>'kind',
      p_proposed_data->>'description',nullif(p_proposed_data->>'price','')::numeric,p_entity_id
    );
    v_auto_status:=v_auto->>'decision';
    if v_auto_status='rejected' then
      v_status:='rejected';
      v_reason:=v_auto->>'reason';
    end if;
  end if;

  update public.moderation_submission_groups_v1
    set current_attempt_no=v_attempt_no,status=v_status,updated_at=now()
    where id=v_group.id;
  insert into public.moderation_submissions_v1(
    group_id,attempt_no,entity_type,entity_id,business_id,owner_id,status,
    proposed_data,proposed_photos,previous_data,previous_photos,
    auto_review_status,auto_review_reason,rejection_reason,decided_at
  ) values (
    v_group.id,v_attempt_no,p_entity_type,p_entity_id,v_business_id,v_owner,v_status,
    p_proposed_data,p_proposed_photos,v_previous_data,v_previous_photos,
    v_auto_status,v_auto->>'reason',v_reason,case when v_status='rejected' then now() else null end
  ) returning * into v_attempt;

  if v_status='pending' and p_entity_type='catalog_items'
     and v_auto_status='approved' and p_proposed_photos='{}'::jsonb then
    perform nargis_private.apply_moderation_submission_v1(v_attempt.id,true);
  end if;

  select * into v_attempt from public.moderation_submissions_v1 where id=v_attempt.id;
  return jsonb_build_object(
    'submission_id',v_attempt.id,'group_id',v_attempt.group_id,
    'attempt_no',v_attempt.attempt_no,'entity_type',v_attempt.entity_type,
    'entity_id',v_attempt.entity_id,'status',v_attempt.status,
    'auto_review_status',v_attempt.auto_review_status,
    'auto_review_reason',v_attempt.auto_review_reason,
    'rejection_reason',v_attempt.rejection_reason
  );
end
$function$;

create or replace function public.decide_moderation_submission_v1(
  p_submission_id uuid,p_decision text,p_rejection_reason text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $function$
declare
  s public.moderation_submissions_v1%rowtype;
  v_entity_id uuid;
begin
  perform nargis_private.require_active_session();
  if (select auth.uid()) is null or not exists(
    select 1 from public.admin_members a where a.user_id=(select auth.uid())
  ) then raise exception 'admin membership required' using errcode='42501'; end if;
  if p_submission_id is null or p_decision is null or p_decision not in ('approve','reject') then
    raise exception 'invalid moderation decision' using errcode='22023';
  end if;
  select * into s from public.moderation_submissions_v1 where id=p_submission_id for update;
  if not found or s.status<>'pending' then raise exception 'submission is not pending' using errcode='55000'; end if;

  if p_decision='reject' then
    if char_length(btrim(coalesce(p_rejection_reason,''))) not between 1 and 500 then
      raise exception 'rejection reason is required' using errcode='22023';
    end if;
    update public.moderation_submissions_v1
      set status='rejected',rejection_reason=btrim(p_rejection_reason),
          decided_at=now(),decided_by=(select auth.uid())
      where id=p_submission_id;
    update public.moderation_submission_groups_v1
      set status='rejected',updated_at=now()
      where id=s.group_id;
    return jsonb_build_object('submission_id',p_submission_id,'status','rejected');
  end if;

  v_entity_id:=nargis_private.apply_moderation_submission_v1(p_submission_id,false);
  return jsonb_build_object('submission_id',p_submission_id,'status','approved','entity_id',v_entity_id);
end
$function$;

revoke all on function public.submit_moderation_submission_v1(text,uuid,uuid,uuid,jsonb,jsonb) from public,anon;
revoke all on function public.decide_moderation_submission_v1(uuid,text,text) from public,anon;
grant execute on function public.submit_moderation_submission_v1(text,uuid,uuid,uuid,jsonb,jsonb) to authenticated;
grant execute on function public.decide_moderation_submission_v1(uuid,text,text) to authenticated;

commit;
