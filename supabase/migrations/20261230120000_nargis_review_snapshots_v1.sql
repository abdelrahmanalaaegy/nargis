begin;

-- Review snapshots are immutable evidence of the exact submission reviewed.
-- This migration is committed to Git only; it is not applied to any hosted project.
create table if not exists public.moderation_review_snapshots_v1 (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('businesses','catalog_items','offers','entity_photos','listing_photos_v5')),
  entity_id uuid not null,
  review_revision bigint not null check (review_revision > 0),
  before_data jsonb,
  after_data jsonb not null,
  changed_fields text[] not null default '{}',
  before_images jsonb not null default '[]'::jsonb,
  after_images jsonb not null default '[]'::jsonb,
  submitted_at timestamptz not null default now(),
  unique (entity_type, entity_id, review_revision),
  check (jsonb_typeof(before_images) = 'array'),
  check (jsonb_typeof(after_images) = 'array')
);

alter table public.moderation_review_snapshots_v1 enable row level security;
revoke all on public.moderation_review_snapshots_v1 from public, anon, authenticated;
grant select on public.moderation_review_snapshots_v1 to authenticated;
drop policy if exists moderation_review_snapshots_admin_read_v1 on public.moderation_review_snapshots_v1;
create policy moderation_review_snapshots_admin_read_v1
  on public.moderation_review_snapshots_v1
  for select to authenticated
  using (exists (
    select 1 from public.admin_members a
    where a.user_id = (select auth.uid())
  ));

-- Snapshot history is sensitive review evidence: admin membership alone is not
-- sufficient when the caller's device session has been revoked.
create policy moderation_review_snapshots_active_session_guard_v1
  on public.moderation_review_snapshots_v1
  as restrictive
  for select to authenticated
  using (nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif(((select auth.jwt())->>'session_id'),'')::uuid)
  ));

create index if not exists moderation_review_snapshots_entity_v1_idx
  on public.moderation_review_snapshots_v1(entity_type, entity_id, submitted_at desc);

create or replace function nargis_private.capture_review_snapshot_v1()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $function$
declare
  v_entity_type text := tg_table_name;
  v_entity_id uuid;
  v_before jsonb;
  v_after jsonb;
  v_before_images jsonb := '[]'::jsonb;
  v_after_images jsonb := '[]'::jsonb;
  v_changed text[] := '{}';
  v_revision bigint;
begin
  if tg_op = 'INSERT' then
    v_entity_id := new.id;
    v_before := null;
    v_after := to_jsonb(new);
    if coalesce(new.status,'') <> 'pending' then return new; end if;
  else
    v_entity_id := new.id;
    v_before := to_jsonb(old);
    v_after := to_jsonb(new);
    if coalesce(new.status,'') <> 'pending' then return new; end if;
    if old.status = 'pending'
       and (v_before - array['review_revision','updated_at','created_at','status'])
         = (v_after - array['review_revision','updated_at','created_at','status']) then
      return new;
    end if;
  end if;

  if v_entity_type in ('entity_photos','listing_photos_v5') then
    -- Keep image bytes in the dedicated before/after image arrays, not duplicated
    -- inside the row JSON. This preserves the exact image submitted for review.
    if tg_op = 'UPDATE' then
      v_before := to_jsonb(old) - 'image_b64';
      v_before_images := jsonb_build_array(jsonb_build_object(
        'id',old.id,'status',old.status,'photo_kind',to_jsonb(old)->'photo_kind',
        'image_b64',old.image_b64
      ));
    else
      v_before := null;
    end if;
    v_after := to_jsonb(new) - 'image_b64';
    v_after_images := jsonb_build_array(jsonb_build_object(
      'id',new.id,'status',new.status,'photo_kind',to_jsonb(new)->'photo_kind',
      'image_b64',new.image_b64
    ));
  end if;

  v_revision := coalesce(new.review_revision, 1);
  select coalesce(array_agg(k order by k), '{}')
    into v_changed
  from (
    select key as k
    from jsonb_each(coalesce(v_after,'{}'::jsonb))
    where key not in ('review_revision','updated_at','created_at','status')
      and (v_before is null or v_before->key is distinct from v_after->key)
  ) changed;

  if v_entity_type = 'businesses' then
    if tg_op = 'UPDATE' then
      select coalesce(jsonb_agg(jsonb_build_object(
        'id',p.id,'status',p.status,'image_b64',p.image_b64
      ) order by p.created_at,p.id),'[]'::jsonb)
      into v_before_images
      from public.entity_photos p
      where p.business_id = v_entity_id and p.status in ('approved','pending');
    end if;
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'photo_kind',p.photo_kind,'status',p.status,'image_b64',p.image_b64
    ) order by p.created_at,p.id),'[]'::jsonb)
    into v_after_images
    from public.entity_photos p
    where p.business_id = v_entity_id and p.status in ('approved','pending');
  elsif v_entity_type = 'catalog_items' then
    if tg_op = 'UPDATE' then
      select coalesce(jsonb_agg(jsonb_build_object(
        'id',p.id,'status',p.status,'image_b64',p.image_b64
      ) order by p.id),'[]'::jsonb)
      into v_before_images
      from public.listing_photos_v5 p
      where p.catalog_id = v_entity_id;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'status',p.status,'image_b64',p.image_b64
    ) order by p.id),'[]'::jsonb)
    into v_after_images
    from public.listing_photos_v5 p
    where p.catalog_id = v_entity_id;
  elsif v_entity_type = 'offers' then
    if tg_op = 'UPDATE' then
      select coalesce(jsonb_agg(jsonb_build_object(
        'id',p.id,'status',p.status,'image_b64',p.image_b64
      ) order by p.id),'[]'::jsonb)
      into v_before_images
      from public.listing_photos_v5 p
      where p.offer_id = v_entity_id;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'status',p.status,'image_b64',p.image_b64
    ) order by p.id),'[]'::jsonb)
    into v_after_images
    from public.listing_photos_v5 p
    where p.offer_id = v_entity_id;
  end if;

  insert into public.moderation_review_snapshots_v1(
    entity_type, entity_id, review_revision, before_data, after_data,
    changed_fields, before_images, after_images
  ) values (
    v_entity_type, v_entity_id, v_revision, v_before, v_after,
    v_changed, v_before_images, v_after_images
  )
  on conflict (entity_type, entity_id, review_revision) do nothing;

  return new;
end
$function$;

revoke all on function nargis_private.capture_review_snapshot_v1() from public, anon, authenticated;

drop trigger if exists nargis_review_snapshot_v1 on public.businesses;
create trigger nargis_review_snapshot_v1
  after insert or update on public.businesses
  for each row execute function nargis_private.capture_review_snapshot_v1();

drop trigger if exists nargis_review_snapshot_v1 on public.catalog_items;
create trigger nargis_review_snapshot_v1
  after insert or update on public.catalog_items
  for each row execute function nargis_private.capture_review_snapshot_v1();

drop trigger if exists nargis_review_snapshot_v1 on public.offers;
create trigger nargis_review_snapshot_v1
  after insert or update on public.offers
  for each row execute function nargis_private.capture_review_snapshot_v1();

drop trigger if exists nargis_review_snapshot_v1 on public.entity_photos;
create trigger nargis_review_snapshot_v1
  after insert or update on public.entity_photos
  for each row execute function nargis_private.capture_review_snapshot_v1();

drop trigger if exists nargis_review_snapshot_v1 on public.listing_photos_v5;
create trigger nargis_review_snapshot_v1
  after insert or update on public.listing_photos_v5
  for each row execute function nargis_private.capture_review_snapshot_v1();


-- Listing photos must pass moderation too; they are not auto-approved on upload.
alter table public.listing_photos_v5
  alter column status set default 'pending';
alter table public.listing_photos_v5
  drop constraint if exists listing_photos_v5_status_check;
alter table public.listing_photos_v5
  add constraint listing_photos_v5_status_check
  check (status in ('pending','approved','rejected','suspended'));

drop policy if exists listing_photo_insert_v5 on public.listing_photos_v5;
create policy listing_photo_insert_v5
  on public.listing_photos_v5 for insert to authenticated
  with check (
    status='pending'
    and (
      exists(
        select 1 from public.catalog_items c
        join public.businesses b on b.id=c.business_id
        where c.id=catalog_id and c.status in ('pending','approved','rejected')
          and c.merchant_deleted_at is null and c.admin_deleted_at is null
          and b.status='approved' and b.deleted_at is null
          and b.owner_id=(select auth.uid())
      )
      or exists(
        select 1 from public.offers o
        join public.businesses b on b.id=o.business_id
        where o.id=offer_id and o.status in ('pending','approved','rejected')
          and b.status='approved' and b.deleted_at is null
          and b.owner_id=(select auth.uid())
      )
    )
  );

drop policy if exists listing_photo_update_v5 on public.listing_photos_v5;
create policy listing_photo_update_v5
  on public.listing_photos_v5 for update to authenticated
  using (
    exists(select 1 from public.admin_members where user_id=(select auth.uid()))
    or (
      status in ('approved','rejected','pending')
      and (
        exists(select 1 from public.catalog_items c join public.businesses b on b.id=c.business_id
          where c.id=catalog_id and c.status in ('pending','approved','rejected') and b.status='approved'
            and b.owner_id=(select auth.uid()))
        or exists(select 1 from public.offers o join public.businesses b on b.id=o.business_id
          where o.id=offer_id and o.status in ('pending','approved','rejected') and b.status='approved'
            and b.owner_id=(select auth.uid()))
      )
    )
  )
  with check (
    exists(select 1 from public.admin_members where user_id=(select auth.uid()))
    or (
      status='pending' and review_reason is null
      and (
        exists(select 1 from public.catalog_items c join public.businesses b on b.id=c.business_id
          where c.id=catalog_id and c.status in ('pending','approved','rejected') and b.status='approved'
            and b.owner_id=(select auth.uid()))
        or exists(select 1 from public.offers o join public.businesses b on b.id=o.business_id
          where o.id=offer_id and o.status in ('pending','approved','rejected') and b.status='approved'
            and b.owner_id=(select auth.uid()))
      )
    )
  );

drop trigger if exists nargis_admin_queue_notice_v3 on public.listing_photos_v5;
create trigger nargis_admin_queue_notice_v3
  after insert or update of status on public.listing_photos_v5
  for each row execute function nargis_growth_private.admin_queue_notice_v3();



create or replace function nargis_growth_private.admin_listing_photo_queue_notice_v1()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  admin record;
  v_event text;
begin
  if coalesce(new.status,'') <> 'pending' then return new; end if;
  if tg_op='UPDATE' and old.status is not distinct from new.status then return new; end if;
  v_event := 'admin:listing_photos_v5:'||new.id::text||':'||new.status||':'||coalesce(new.review_revision,1)::text;
  for admin in select user_id from public.admin_members loop
    insert into public.smart_notice_inbox_v1(
      recipient_id,app_role,event_key,title,body,destination,sound,available_at,category
    ) values (
      admin.user_id,'control',v_event,'صورة منتج أو عرض تحتاج المراجعة',
      'توجد صورة جديدة تحتاج إلى مراجعة الإدارة.','#listing-photo-review/0/pending',true,now(),'catalog'
    )
    on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
  end loop;
  return new;
end
$function$;
revoke all on function nargis_growth_private.admin_listing_photo_queue_notice_v1() from public,anon,authenticated;
drop trigger if exists nargis_admin_queue_notice_v3 on public.listing_photos_v5;
drop trigger if exists nargis_admin_listing_photo_queue_notice_v1 on public.listing_photos_v5;
create trigger nargis_admin_listing_photo_queue_notice_v1
  after insert or update of status on public.listing_photos_v5
  for each row execute function nargis_growth_private.admin_listing_photo_queue_notice_v1();

create or replace function public.admin_queue_counts()
returns table(entity_type text,total bigint)
language sql stable security invoker set search_path=''
as $function$
  select q.* from (
    select 'businesses'::text,count(*) from public.businesses where status='pending'
    union all select 'catalog_items'::text,count(*) from public.catalog_items where status='pending'
    union all select 'offers'::text,count(*) from public.offers where status='pending'
    union all select 'community_posts'::text,count(*) from public.community_posts where status='pending'
    union all select 'request_replies'::text,count(*) from public.request_replies where status='pending'
    union all select 'business_verifications'::text,count(*) from public.business_verifications where status='pending'
    union all select 'reports'::text,count(*) from public.reports where status='pending'
    union all select 'loyalty_programs'::text,count(*) from public.loyalty_programs where status='pending'
    union all select 'group_campaigns'::text,count(*) from public.group_campaigns where status='pending'
    union all select 'entity_photos'::text,count(*) from public.entity_photos where status='pending'
    union all select 'listing_photos_v5'::text,count(*) from public.listing_photos_v5 where status='pending'
    union all select 'moderation_appeals'::text,count(*) from public.moderation_appeals where status='pending'
    union all select 'account_requests'::text,count(*) from public.account_requests where status='pending'
  ) q
  where exists(select 1 from public.admin_members where user_id=(select auth.uid()))
$function$;
revoke all on function public.admin_queue_counts() from public,anon,authenticated;
grant execute on function public.admin_queue_counts() to authenticated;




-- Business activity images used to publish immediately; hold new/replaced
-- card and cover images for the existing admin photo-review queue instead.
create or replace function nargis_private.force_business_photo_pending_v1()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.business_id is not null
     and auth.uid() is not null
     and not exists(select 1 from public.admin_members a where a.user_id=auth.uid()) then
    new.status := 'pending';
    new.review_reason := null;
  end if;
  return new;
end
$function$;
revoke all on function nargis_private.force_business_photo_pending_v1() from public,anon,authenticated;
drop trigger if exists nargis_force_business_photo_pending_v1 on public.entity_photos;
create trigger nargis_force_business_photo_pending_v1
  before insert or update of image_b64,status on public.entity_photos
  for each row execute function nargis_private.force_business_photo_pending_v1();

drop policy if exists photos_owner_insert_direct_business_v2 on public.entity_photos;
create policy photos_owner_insert_direct_business_v2
  on public.entity_photos for insert to authenticated
  with check (
    (business_id is not null and post_id is null
      and photo_kind in ('card','cover') and status='pending'
      and exists(select 1 from public.businesses b where b.id=entity_photos.business_id
        and b.owner_id=(select auth.uid()) and b.status<>'suspended' and b.deleted_at is null))
    or
    (business_id is null and post_id is not null and status='pending'
      and exists(select 1 from public.community_posts p where p.id=entity_photos.post_id
        and p.author_id=(select auth.uid()) and p.status<>'suspended' and not p.closed
        and p.expires_at>now()))
  );

drop policy if exists nargis_deep_update_auth on public.entity_photos;
create policy nargis_deep_update_auth
  on public.entity_photos for update to authenticated
  using (
    exists(select 1 from public.admin_members a where a.user_id=(select auth.uid()))
    or (status<>'suspended' and (
      exists(select 1 from public.businesses b where b.id=entity_photos.business_id
        and b.owner_id=(select auth.uid()) and b.status<>'suspended' and b.deleted_at is null)
      or exists(select 1 from public.community_posts p where p.id=entity_photos.post_id
        and p.author_id=(select auth.uid()) and p.status<>'suspended' and not p.closed
        and p.expires_at>now())
    ))
  )
  with check (
    exists(select 1 from public.admin_members a where a.user_id=(select auth.uid()))
    or (business_id is not null and post_id is null and photo_kind in ('card','cover')
      and status='pending'
      and exists(select 1 from public.businesses b where b.id=entity_photos.business_id
        and b.owner_id=(select auth.uid()) and b.status<>'suspended' and b.deleted_at is null))
    or (business_id is null and post_id is not null and status='pending'
      and exists(select 1 from public.community_posts p where p.id=entity_photos.post_id
        and p.author_id=(select auth.uid()) and p.status<>'suspended' and not p.closed
        and p.expires_at>now()))
  );

-- Deliver the exact rejection reason to the merchant's in-app notification inbox.
create or replace function nargis_growth_private.merchant_moderation_rejection_notice_v1()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner uuid;
  v_business uuid;
  v_title text;
  v_destination text;
  v_focus text;
  v_entity_label text;
  v_event text;
begin
  if coalesce(new.status,'') <> 'rejected' then return new; end if;
  if tg_op='UPDATE' and old.status is not distinct from new.status
     and old.review_reason is not distinct from new.review_reason then
    return new;
  end if;

  if tg_table_name='businesses' then
    v_owner := new.owner_id;
    v_title := 'مطلوب تعديل بيانات النشاط';
    v_entity_label := 'النشاط';
    v_focus := case
      when coalesce(new.review_reason,'') ilike '%صورة%' then 'image'
      when coalesce(new.review_reason,'') ilike '%اسم%' then 'name'
      when coalesce(new.review_reason,'') ilike '%وصف%' then 'description'
      when coalesce(new.review_reason,'') ilike '%تصنيف%' then 'category_id'
      when coalesce(new.review_reason,'') ilike '%تواصل%' then 'public_phone'
      else 'name' end;
    v_destination := '#edit/'||new.id::text||'/'||v_focus;
  elsif tg_table_name='catalog_items' then
    select b.owner_id into v_owner from public.businesses b
    where b.id=new.business_id and b.deleted_at is null;
    v_title := 'مطلوب تعديل بيانات المنتج';
    v_entity_label := 'المنتج';
    v_focus := case
      when coalesce(new.review_reason,'') ilike '%اسم%' then 'name'
      when coalesce(new.review_reason,'') ilike '%وصف%' then 'description'
      when coalesce(new.review_reason,'') ilike '%سعر%' then 'price'
      when coalesce(new.review_reason,'') ilike '%تصنيف%' then 'kind'
      else 'name' end;
    v_destination := '#item/catalog_items/'||new.business_id::text||'/'||new.id::text||'/'||v_focus;
  elsif tg_table_name='offers' then
    select b.owner_id into v_owner from public.businesses b
    where b.id=new.business_id and b.deleted_at is null;
    v_title := 'مطلوب تعديل بيانات العرض';
    v_entity_label := 'العرض';
    v_focus := case
      when coalesce(new.review_reason,'') ilike '%صورة%' then 'image'
      when coalesce(new.review_reason,'') ilike '%اسم%' then 'title'
      when coalesce(new.review_reason,'') ilike '%وصف%' then 'description'
      when coalesce(new.review_reason,'') ilike '%سعر%' then 'price'
      else 'title' end;
    v_destination := '#item/offers/'||new.business_id::text||'/'||new.id::text||'/'||v_focus;
  elsif tg_table_name='entity_photos' and new.business_id is not null then
    select b.owner_id into v_owner from public.businesses b
    where b.id=new.business_id and b.deleted_at is null;
    v_title := 'مطلوب تعديل صورة النشاط';
    v_entity_label := 'صورة النشاط';
    v_destination := '#photo/business/'||new.business_id::text||'/'||new.photo_kind;
  elsif tg_table_name='listing_photos_v5' then
    if new.catalog_id is not null then
      select b.owner_id,c.business_id into v_owner,v_business
      from public.catalog_items c join public.businesses b on b.id=c.business_id
      where c.id=new.catalog_id and b.deleted_at is null;
      v_destination := '#item/catalog_items/'||v_business::text||'/'||new.catalog_id::text||'/image';
    else
      select b.owner_id,o.business_id into v_owner,v_business
      from public.offers o join public.businesses b on b.id=o.business_id
      where o.id=new.offer_id and b.deleted_at is null;
      v_destination := '#item/offers/'||v_business::text||'/'||new.offer_id::text||'/image';
    end if;
    v_title := 'مطلوب تعديل صورة المنتج أو العرض';
    v_entity_label := 'الصورة';
  else
    return new;
  end if;

  if v_owner is null then return new; end if;
  v_event := 'merchant-rejection:'||tg_table_name||':'||new.id::text||':'||coalesce(new.review_revision,1)::text;
  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,event_key,title,body,destination,sound,available_at,category
  ) values (
    v_owner,'business',v_event,v_title,
    coalesce(nullif(btrim(new.review_reason),''),'يرجى مراجعة بيانات '||v_entity_label||' وتعديلها قبل إعادة الإرسال.'),
    v_destination,true,now(),'moderation'
  )
  on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
  return new;
end
$function$;
revoke all on function nargis_growth_private.merchant_moderation_rejection_notice_v1() from public,anon,authenticated;

drop trigger if exists nargis_merchant_rejection_notice_v1 on public.businesses;
create trigger nargis_merchant_rejection_notice_v1
  after insert or update of status on public.businesses
  for each row execute function nargis_growth_private.merchant_moderation_rejection_notice_v1();
drop trigger if exists nargis_merchant_rejection_notice_v1 on public.catalog_items;
create trigger nargis_merchant_rejection_notice_v1
  after insert or update of status on public.catalog_items
  for each row execute function nargis_growth_private.merchant_moderation_rejection_notice_v1();
drop trigger if exists nargis_merchant_rejection_notice_v1 on public.offers;
create trigger nargis_merchant_rejection_notice_v1
  after insert or update of status on public.offers
  for each row execute function nargis_growth_private.merchant_moderation_rejection_notice_v1();
drop trigger if exists nargis_merchant_rejection_notice_v1 on public.entity_photos;
create trigger nargis_merchant_rejection_notice_v1
  after insert or update of status on public.entity_photos
  for each row execute function nargis_growth_private.merchant_moderation_rejection_notice_v1();
drop trigger if exists nargis_merchant_rejection_notice_v1 on public.listing_photos_v5;
create trigger nargis_merchant_rejection_notice_v1
  after insert or update of status on public.listing_photos_v5
  for each row execute function nargis_growth_private.merchant_moderation_rejection_notice_v1();

commit;
