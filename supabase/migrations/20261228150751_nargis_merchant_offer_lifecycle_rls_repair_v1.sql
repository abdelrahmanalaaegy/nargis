-- Repair the merchant offer lifecycle migration after PR #267 and PR #268.
-- This is an additive migration: it does not rewrite or remove old migrations.

create or replace function nargis_private.enforce_merchant_offer_copy_limits_v1()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public, nargis_private
as $offer_copy_limits$
begin
  -- Only the actual service_role database role bypasses merchant copy limits.
  if current_user='service_role' then
    return new;
  end if;
  if tg_op='INSERT' or new.title is distinct from old.title then
    if char_length(trim(new.title)) not between 2 and 50 then
      raise exception 'offer title must contain between 2 and 50 characters' using errcode='23514';
    end if;
  end if;
  if tg_op='INSERT' or new.description is distinct from old.description then
    if char_length(new.description) not between 5 and 140 then
      raise exception 'offer description must contain between 5 and 140 characters' using errcode='23514';
    end if;
  end if;
  return new;
end
$offer_copy_limits$;

drop trigger if exists enforce_merchant_offer_copy_limits_v1 on public.offers;
create trigger enforce_merchant_offer_copy_limits_v1
before insert or update of title, description on public.offers
for each row execute function nargis_private.enforce_merchant_offer_copy_limits_v1();

-- Normalize legacy rows that already have no end date. This preserves them as
-- intentionally open-ended offers instead of deleting or rewriting them.
update public.offers
set until_sold_out = true
where ends_at is null
  and until_sold_out is distinct from true;
update public.offers
set ends_at = null
where until_sold_out=true
  and ends_at is not null;

-- Drop only known offer end constraints, including the actual production name.
do $repair_offer_end_constraint$
begin
  if exists (
    select 1 from pg_constraint
    where conrelid='public.offers'::regclass
      and conname='offers_check1'
  ) then
    alter table public.offers drop constraint offers_check1;
  end if;

  if exists (
    select 1 from pg_constraint
    where conrelid='public.offers'::regclass
      and conname='offers_ends_at_check'
  ) then
    alter table public.offers drop constraint offers_ends_at_check;
  end if;

  if exists (
    select 1 from pg_constraint
    where conrelid='public.offers'::regclass
      and conname='offers_end_mode_v1_check'
  ) then
    alter table public.offers drop constraint offers_end_mode_v1_check;
  end if;
end
$repair_offer_end_constraint$;

alter table public.offers
  add constraint offers_end_mode_v1_check
  check (
    (until_sold_out and ends_at is null)
    or
    (not until_sold_out and ends_at is not null and ends_at > starts_at)
  );

-- Lifecycle guard. It remains server-owned and cannot restore a soft-deleted row.
create or replace function nargis_private.guard_merchant_offer_lifecycle_v1()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = 'off'
as $offer_lifecycle$
declare
  v_is_admin boolean;
begin
  -- SECURITY DEFINER changes current_user to the function owner. Do not
  -- trust request.jwt.claim.role here: it is a request GUC, not the database
  -- role, and can be spoofed by SQL executed inside an authenticated session.
  -- PostgREST's SET ROLE is reflected by the protected PostgreSQL role GUC;
  -- session_user also covers a direct service_role database connection.
  select coalesce(pg_catalog.current_setting('role', true),'') = 'service_role'
    or session_user = 'service_role'
    or exists (
      select 1 from public.admin_members a
      where a.user_id=(select auth.uid())
    )
  into v_is_admin;

  if tg_op='INSERT' then
    if not v_is_admin then
      new.status='pending';
      new.merchant_enabled=true;
      new.merchant_deleted_at=null;
    end if;
  elsif not v_is_admin then
    if old.merchant_deleted_at is not null then
      raise exception 'deleted offers cannot be changed by the merchant' using errcode='42501';
    end if;
    if new.title is distinct from old.title
       or new.description is distinct from old.description
       or new.price is distinct from old.price
       or new.old_price is distinct from old.old_price
       or new.starts_at is distinct from old.starts_at
       or (
         new.ends_at is distinct from old.ends_at
         and new.until_sold_out is not distinct from old.until_sold_out
       ) then
      new.status='pending';
    else
      new.status=old.status;
    end if;
    new.business_id=old.business_id;
    if new.merchant_deleted_at is distinct from old.merchant_deleted_at
       and new.merchant_deleted_at is not null then
      new.merchant_deleted_at := coalesce(old.merchant_deleted_at, pg_catalog.now());
    end if;
  end if;

  if new.until_sold_out then
    new.ends_at=null;
  elsif new.ends_at is null or new.ends_at<=new.starts_at then
    raise exception 'offer end must be after its start unless until_sold_out is enabled' using errcode='23514';
  end if;

  return new;
end
$offer_lifecycle$;

-- Trigger functions are invoked by PostgreSQL's trigger machinery; client roles
-- do not need direct EXECUTE access to this SECURITY DEFINER function.
revoke all on function nargis_private.guard_merchant_offer_lifecycle_v1()
  from public, anon, authenticated, service_role;

drop trigger if exists guard_merchant_offer_lifecycle_v1 on public.offers;
drop trigger if exists zz_guard_merchant_offer_lifecycle_v1 on public.offers;
-- Run after nargis_v5_publication_guard so the merchant lifecycle decision
-- remains final when both BEFORE UPDATE triggers are installed.
create trigger zz_guard_merchant_offer_lifecycle_v1
before insert or update on public.offers
for each row execute function nargis_private.guard_merchant_offer_lifecycle_v1();

-- Replace every historically used offer SELECT policy name. The public policy
-- is intentionally the only public visibility policy and is additive with RLS.
drop policy if exists offers_public on public.offers;
drop policy if exists offers_read_v2 on public.offers;
drop policy if exists offers_anon_read on public.offers;
drop policy if exists offers_authenticated_read on public.offers;
drop policy if exists nargis_deep_select_auth on public.offers;

create policy offers_public on public.offers
for select to anon, authenticated
using (
  status='approved'
  and merchant_enabled
  and merchant_deleted_at is null
  and starts_at<=now()
  and (until_sold_out or ends_at>now())
  and exists (
    select 1
    from nargis_public_lookup.visible_business_ids v
    where v.business_id=offers.business_id
  )
  and exists (
    select 1
    from public.app_sections s
    where s.id='offers'
      and s.is_enabled
  )
);

-- The publication guard sets approved on INSERT, then the lifecycle guard
-- (which runs later by trigger name) sets the final owner-created row to pending.
-- RLS WITH CHECK observes that final row, so this policy must require pending.
drop policy if exists offers_owner_insert on public.offers;
create policy offers_owner_insert on public.offers
for insert to authenticated
with check (
  status='pending'
  and exists (
    select 1 from public.businesses b
    where b.id=offers.business_id
      and b.owner_id=(select auth.uid())
      and b.status='approved'
      and b.deleted_at is null
      and b.admin_deleted_at is null
  )
);

drop policy if exists offers_owner_read on public.offers;
create policy offers_owner_read on public.offers
for select to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id=offers.business_id
      and b.owner_id=(select auth.uid())
      and b.deleted_at is null
      and b.admin_deleted_at is null
  )
);

drop policy if exists offers_admin_read on public.offers;
create policy offers_admin_read on public.offers
for select to authenticated
using (
  exists (
    select 1 from public.admin_members a
    where a.user_id=(select auth.uid())
  )
);

drop policy if exists offers_owner_update on public.offers;
create policy offers_owner_update on public.offers
for update to authenticated
using (
  merchant_deleted_at is null
  and status<> 'suspended'
  and exists (
    select 1 from public.businesses b
    where b.id=offers.business_id
      and b.owner_id=(select auth.uid())
      and b.status='approved'
      and b.deleted_at is null
      and b.admin_deleted_at is null
  )
)
with check (
  status<> 'suspended'
  and exists (
    select 1 from public.businesses b
    where b.id=offers.business_id
      and b.owner_id=(select auth.uid())
      and b.status='approved'
      and b.deleted_at is null
      and b.admin_deleted_at is null
  )
);

-- The legacy deep policy was permissive and duplicated the explicit owner/admin
-- policies below. Drop it instead of maintaining a second authorization path.
drop policy if exists nargis_deep_update_auth on public.offers;

drop policy if exists offers_admin_update on public.offers;
create policy offers_admin_update on public.offers
for update to authenticated
using (
  exists (
    select 1 from public.admin_members a
    where a.user_id=(select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.admin_members a
    where a.user_id=(select auth.uid())
  )
);

-- Public photo visibility follows the offer lifecycle and does not weaken
-- the existing product/catalog branch.
drop policy if exists listing_photo_public_v5 on public.listing_photos_v5;
drop policy if exists listing_photo_public_fast_v2 on public.listing_photos_v5;
drop policy if exists listing_photos_v5_read_authenticated_v3 on public.listing_photos_v5;
drop policy if exists listing_photos_v5_read_authenticated_fast_v2 on public.listing_photos_v5;
drop policy if exists listing_photo_owner_read_v5 on public.listing_photos_v5;

create policy listing_photo_public_v5 on public.listing_photos_v5
for select to anon
using (
  status='approved'
  and (
    exists (
      select 1 from public.catalog_items c
      join nargis_public_lookup.visible_business_ids v on v.business_id=c.business_id
      where c.id=catalog_id
        and c.status='approved'
        and c.available
        and c.merchant_deleted_at is null
        and c.admin_deleted_at is null
    )
    or exists (
      select 1 from public.offers o
      join nargis_public_lookup.visible_business_ids v on v.business_id=o.business_id
      where o.id=offer_id
        and o.status='approved'
        and o.merchant_enabled
        and o.merchant_deleted_at is null
        and o.starts_at<=now()
        and (o.until_sold_out or o.ends_at>now())
        and exists (
          select 1
          from public.app_sections s
          where s.id='offers' and s.is_enabled
        )
    )
  )
);

-- Owner photo predicate also applies pending/rejected moderation and soft delete.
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
      exists (
        select 1
        from public.catalog_items c
        join public.businesses b on b.id=c.business_id
        where c.id=p_catalog_id
          and c.status in ('pending','approved','rejected')
          and c.merchant_deleted_at is null
          and c.admin_deleted_at is null
          and b.status='approved'
          and b.admin_deleted_at is null
          and b.deleted_at is null
          and b.owner_id=(select auth.uid())
      )
      or exists (
        select 1
        from public.offers o
        join public.businesses b on b.id=o.business_id
        where o.id=p_offer_id
          and o.status in ('pending','approved','rejected')
          and o.merchant_deleted_at is null
          and b.status='approved'
          and b.admin_deleted_at is null
          and b.deleted_at is null
          and b.owner_id=(select auth.uid())
      )
    );
$function$;

revoke all on function nargis_private.can_manage_listing_photo_parent_v1(uuid,uuid) from public, anon;
grant execute on function nargis_private.can_manage_listing_photo_parent_v1(uuid,uuid) to authenticated;

drop policy if exists listing_photo_owner_insert_v1 on public.listing_photos_v5;
drop policy if exists listing_photo_insert_v5 on public.listing_photos_v5;
create policy listing_photo_insert_v5 on public.listing_photos_v5
for insert to authenticated
with check (
  status='approved'
  and nargis_private.can_manage_listing_photo_parent_v1(catalog_id,offer_id)
);

drop policy if exists listing_photo_update_v5 on public.listing_photos_v5;
create policy listing_photo_update_v5 on public.listing_photos_v5
for update to authenticated
using (
  exists(select 1 from public.admin_members where user_id=(select auth.uid()))
  or (
    status='approved'
    and nargis_private.can_manage_listing_photo_parent_v1(catalog_id,offer_id)
  )
)
with check (
  exists(select 1 from public.admin_members where user_id=(select auth.uid()))
  or (
    status='approved'
    and review_reason is null
    and nargis_private.can_manage_listing_photo_parent_v1(catalog_id,offer_id)
  )
);

-- Keep the private ad/photo reader aligned with offer lifecycle visibility.
create or replace function nargis_ads_private.can_read_listing_photo_v2(p_photo_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
set row_security to 'off'
as $function$
 select exists(
  select 1
  from public.listing_photos_v5 lp
  where lp.id=p_photo_id
    and (
      (
        lp.status='approved'
        and (
          exists (
            select 1 from public.catalog_items c
            join nargis_public_lookup.visible_business_ids v on v.business_id=c.business_id
            where c.id=lp.catalog_id
              and c.status='approved'
              and c.available
              and c.merchant_deleted_at is null
              and c.admin_deleted_at is null
          )
          or exists (
            select 1 from public.offers o
            join nargis_public_lookup.visible_business_ids v on v.business_id=o.business_id
            where o.id=lp.offer_id
              and o.status='approved'
              and o.merchant_enabled
              and o.merchant_deleted_at is null
              and o.starts_at<=now()
              and (o.until_sold_out or o.ends_at>now())
              and exists (
                select 1 from public.app_sections s
                where s.id='offers' and s.is_enabled
              )
          )
        )
      )
      or (
        auth.uid() is not null
        and (
          exists(select 1 from public.admin_members a where a.user_id=(select auth.uid()))
          or exists (
            select 1 from public.catalog_items c
            join public.businesses b on b.id=c.business_id
            where c.id=lp.catalog_id
              and c.admin_deleted_at is null
              and c.merchant_deleted_at is null
              and b.owner_id=(select auth.uid())
              and b.deleted_at is null
              and b.admin_deleted_at is null
          )
          or exists (
            select 1 from public.offers o
            join public.businesses b on b.id=o.business_id
            where o.id=lp.offer_id
              and o.merchant_deleted_at is null
              and b.owner_id=(select auth.uid())
              and b.deleted_at is null
              and b.admin_deleted_at is null
          )
        )
      )
    )
 );
$function$;

revoke all on function nargis_ads_private.can_read_listing_photo_v2(uuid) from public;
grant execute on function nargis_ads_private.can_read_listing_photo_v2(uuid) to anon, authenticated;

create policy listing_photos_v5_read_authenticated_fast_v2
on public.listing_photos_v5
for select to authenticated
using (
  nargis_ads_private.can_read_listing_photo_v2(id)
  or (
    status='approved'
    and nargis_private.can_manage_listing_photo_parent_v1(catalog_id,offer_id)
  )
);

-- Notifications must recognize until-sold-out offers and keep event keys unique.
create or replace function nargis_growth_private.favorite_offer_v1()
returns trigger
language plpgsql
security definer
set search_path=''
as $function$
declare r record;
begin
  if new.status<> 'approved'
     or new.starts_at>now()
     or (not new.until_sold_out and (new.ends_at is null or new.ends_at<=now()))
     or new.merchant_enabled is distinct from true
     or new.merchant_deleted_at is not null
  then
    return new;
  end if;
  -- Suppress only edits to an offer that was already publicly eligible.
  -- A paused, soft-deleted, not-yet-started, or expired offer may become
  -- eligible again and must pass through this notification path.
  if tg_op='UPDATE'
     and old.status='approved'
     and old.starts_at<=now()
     and (old.until_sold_out or old.ends_at>now())
     and old.merchant_enabled is distinct from false
     and old.merchant_deleted_at is null
  then
    return new;
  end if;
  for r in
    select distinct f.user_id
    from public.favorites f
    join public.businesses b on b.id=f.business_id
    join nargis_public_lookup.visible_business_ids v on v.business_id=b.id
    join public.app_sections section on section.id='offers' and section.is_enabled
    where f.business_id=new.business_id
      and f.created_at<=new.created_at
      and f.user_id<>b.owner_id
    order by f.user_id
    limit 300
  loop
    perform nargis_growth_private.auto_notice_v1(
      r.user_id,'resident','offer:'||new.id,'عرض جديد من محلاتك المفضلة',
      'فيه عرض جديد من نشاط أضفته للمفضلة. افتح التطبيق وشوف التفاصيل.',
      '#offers-ui',greatest(now(),new.starts_at)
    );
  end loop;
  return new;
end
$function$;

revoke all on function nargis_growth_private.favorite_offer_v1() from public,anon,authenticated;

-- Re-fire when public eligibility changes, not only when moderation status changes.
drop trigger if exists growth_favorite_offer_v1 on public.offers;
create trigger growth_favorite_offer_v1
after insert or update of status, starts_at, ends_at, until_sold_out, merchant_enabled, merchant_deleted_at
on public.offers
for each row execute function nargis_growth_private.favorite_offer_v1();

create or replace function nargis_growth_private.personal_interest_new_offer_v1()
returns trigger
language plpgsql
security definer
set search_path=''
as $function$
declare r record; v_business public.businesses%rowtype;
begin
  if new.status<> 'approved'
     or new.starts_at>now()
     or (not new.until_sold_out and (new.ends_at is null or new.ends_at<=now()))
     or new.merchant_enabled is distinct from true
     or new.merchant_deleted_at is not null
  then
    return new;
  end if;
  -- Match favorite_offer_v1: skip only when the old row was already
  -- publicly eligible. Reactivation after pause or soft-delete must proceed.
  if tg_op='UPDATE'
     and old.status='approved'
     and old.starts_at<=now()
     and (old.until_sold_out or old.ends_at>now())
     and old.merchant_enabled is distinct from false
     and old.merchant_deleted_at is null
  then
    return new;
  end if;
  select b.* into v_business
  from public.businesses b
  join nargis_public_lookup.visible_business_ids v on v.business_id=b.id
  join public.app_sections section on section.id='offers' and section.is_enabled
  where b.id=new.business_id;
  if v_business.id is null then
    return new;
  end if;
  for r in
    select distinct s.user_id
    from nargis_growth_private.personal_search_signals_v1 s
    join public.profiles p on p.id=s.user_id and p.area_id=s.area_id
    where s.area_id=v_business.area_id
      and s.last_interacted_at>=now()-interval '30 days'
      and nargis_growth_private.personal_interest_category_v1(s.topic)=v_business.category_id
      and s.user_id is distinct from v_business.owner_id
    order by s.user_id
    limit 300
  loop
    perform nargis_growth_private.queue_personal_interest_notice_v1(
      r.user_id,'personal-offer:'||new.id,'offer',new.id,
      'عرض جديد يناسب اهتمامك',
      'ظهر عرض جديد في منطقتك ضمن مجال بحثت عنه وتفاعلت مع نتائجه.',
      '#listing/offer/'||new.id
    );
  end loop;
  return new;
end
$function$;

revoke all on function nargis_growth_private.personal_interest_new_offer_v1()
  from public,anon,authenticated;

-- Include merchant visibility/deletion transitions so reactivation is observable.
drop trigger if exists personal_interest_new_offer_v1 on public.offers;
create trigger personal_interest_new_offer_v1
after insert or update of status, starts_at, ends_at, until_sold_out, merchant_enabled, merchant_deleted_at
on public.offers
for each row execute function nargis_growth_private.personal_interest_new_offer_v1();
