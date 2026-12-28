-- Merchant offer lifecycle controls. This migration is applied only by CI until separately approved.
-- Merchant controls are deliberately separate from the moderation status.
alter table public.offers
  add column if not exists merchant_enabled boolean not null default true,
  add column if not exists until_sold_out boolean not null default false,
  add column if not exists merchant_deleted_at timestamptz;

alter table public.offers alter column ends_at drop not null;
alter table public.offers drop constraint if exists offers_ends_at_check;
alter table public.offers
  add constraint offers_end_mode_v1_check
  check (
    (until_sold_out and ends_at is null)
    or
    (not until_sold_out and ends_at is not null and ends_at > starts_at)
  );

create index if not exists offers_merchant_lifecycle_v1_idx
  on public.offers (business_id, merchant_deleted_at, merchant_enabled);

-- Keep moderation decisions server-owned. A merchant may edit copy and lifecycle fields,
-- but cannot promote, reject, suspend, or otherwise rewrite the moderation status.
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
  select coalesce(pg_catalog.current_setting('request.jwt.claim.role', true),'') = 'service_role'
    or exists (
      select 1 from public.admin_members a
      where a.user_id = (select auth.uid())
    )
  into v_is_admin;

  if tg_op = 'INSERT' then
    if not v_is_admin then
      new.status := 'pending';
      new.merchant_enabled := true;
      new.merchant_deleted_at := null;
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
      new.status := 'pending';
    else
      new.status := old.status;
    end if;
    new.business_id := old.business_id;
    if new.merchant_deleted_at is distinct from old.merchant_deleted_at
       and new.merchant_deleted_at is not null then
      new.merchant_deleted_at := coalesce(old.merchant_deleted_at, pg_catalog.now());
    end if;
  end if;

  if new.until_sold_out then
    new.ends_at := null;
  elsif new.ends_at is null or new.ends_at <= new.starts_at then
    raise exception 'offer end must be after its start unless until_sold_out is enabled' using errcode='23514';
  end if;

  return new;
end;
$offer_lifecycle$;

revoke all on function nargis_private.guard_merchant_offer_lifecycle_v1() from public, anon;
grant execute on function nargis_private.guard_merchant_offer_lifecycle_v1() to authenticated;
drop trigger if exists guard_merchant_offer_lifecycle_v1 on public.offers;
create trigger guard_merchant_offer_lifecycle_v1
before insert or update on public.offers
for each row execute function nargis_private.guard_merchant_offer_lifecycle_v1();

drop policy if exists offers_public on public.offers;
create policy offers_public on public.offers
for select to anon, authenticated
using (
  status = 'approved'
  and merchant_enabled
  and merchant_deleted_at is null
  and starts_at <= now()
  and (until_sold_out or ends_at > now())
  and exists (
    select 1 from public.businesses b
    where b.id = business_id
      and b.status = 'approved'
      and not b.paused
      and b.deleted_at is null
  )
);

drop policy if exists offers_owner_update on public.offers;
create policy offers_owner_update on public.offers
for update to authenticated
using (
  merchant_deleted_at is null
  and status <> 'suspended'
  and exists (
    select 1 from public.businesses b
    where b.id = business_id
      and b.owner_id = (select auth.uid())
      and b.status = 'approved'
      and b.deleted_at is null
  )
)
with check (
  status <> 'suspended'
  and exists (
    select 1 from public.businesses b
    where b.id = business_id
      and b.owner_id = (select auth.uid())
      and b.status = 'approved'
      and b.deleted_at is null
  )
);

grant insert (business_id, title, description, price, old_price, starts_at, ends_at, until_sold_out)
on public.offers to authenticated;

grant update (title, description, price, old_price, starts_at, ends_at,
              merchant_enabled, until_sold_out, merchant_deleted_at)
on public.offers to authenticated;

-- Public offer photos follow the same lifecycle as their parent offer.
drop policy if exists listing_photo_public_v5 on public.listing_photos_v5;
create policy listing_photo_public_v5 on public.listing_photos_v5
for select to anon, authenticated
using (
  status = 'approved'
  and (
    exists (
      select 1 from public.catalog_items c
      join public.businesses b on b.id = c.business_id
      where c.id = catalog_id
        and c.status = 'approved'
        and c.available
        and c.merchant_deleted_at is null
        and c.admin_deleted_at is null
        and b.status = 'approved'
        and not b.paused
        and b.deleted_at is null
    )
    or exists (
      select 1 from public.offers o
      join public.businesses b on b.id = o.business_id
      where o.id = offer_id
        and o.status = 'approved'
        and o.merchant_enabled
        and o.merchant_deleted_at is null
        and o.starts_at <= now()
        and (o.until_sold_out or o.ends_at > now())
        and b.status = 'approved'
        and not b.paused
        and b.deleted_at is null
    )
  )
);

-- A merchant cannot manage a photo after deleting its parent offer.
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
      or exists (
        select 1 from public.offers o
        join public.businesses b on b.id=o.business_id
        where o.id=p_offer_id
          and o.status in ('pending','approved','rejected')
          and o.merchant_deleted_at is null
          and b.status='approved'
          and b.deleted_at is null
          and b.owner_id=(select auth.uid())
      )
    );
$function$;

revoke all on function nargis_private.can_manage_listing_photo_parent_v1(uuid,uuid) from public, anon;
grant execute on function nargis_private.can_manage_listing_photo_parent_v1(uuid,uuid) to authenticated;
