-- Preserve product-linked moderation reports when a merchant removes a catalog item.
alter table public.catalog_items
 add column if not exists merchant_deleted_at timestamptz;

-- Product removal is a reversible soft-delete; do not allow direct owner DELETE,
-- which would cascade and erase linked reports.
revoke delete on public.catalog_items from authenticated;
drop policy if exists catalog_items_owner_delete on public.catalog_items;

-- A removed item cannot receive new or replacement public photos.
drop policy if exists listing_photo_insert_v5 on public.listing_photos_v5;
create policy listing_photo_insert_v5 on public.listing_photos_v5
for insert to authenticated
with check (
 status='approved' and (
  exists(
   select 1 from public.catalog_items c join public.businesses b on b.id=c.business_id
   where c.id=catalog_id and c.status in ('pending','approved')
     and c.merchant_deleted_at is null
     and b.status='approved' and b.deleted_at is null and b.owner_id=(select auth.uid())
  )
  or exists(
   select 1 from public.offers o join public.businesses b on b.id=o.business_id
   where o.id=offer_id and o.status='approved' and b.status='approved'
     and b.deleted_at is null and b.owner_id=(select auth.uid())
  )
 )
);

drop policy if exists listing_photo_update_v5 on public.listing_photos_v5;
create policy listing_photo_update_v5 on public.listing_photos_v5
for update to authenticated
using (
 exists(select 1 from public.admin_members where user_id=(select auth.uid()))
 or (
  status='approved' and (
   exists(
    select 1 from public.catalog_items c join public.businesses b on b.id=c.business_id
    where c.id=catalog_id and c.status in ('pending','approved')
      and c.merchant_deleted_at is null
      and b.status='approved' and b.deleted_at is null and b.owner_id=(select auth.uid())
   )
   or exists(
    select 1 from public.offers o join public.businesses b on b.id=o.business_id
    where o.id=offer_id and o.status='approved' and b.status='approved'
      and b.deleted_at is null and b.owner_id=(select auth.uid())
   )
  )
 )
)
with check (
 exists(select 1 from public.admin_members where user_id=(select auth.uid()))
 or (
  status='approved' and review_reason is null and (
   exists(
    select 1 from public.catalog_items c join public.businesses b on b.id=c.business_id
    where c.id=catalog_id and c.status in ('pending','approved')
      and c.merchant_deleted_at is null
      and b.status='approved' and b.deleted_at is null and b.owner_id=(select auth.uid())
   )
   or exists(
    select 1 from public.offers o join public.businesses b on b.id=o.business_id
    where o.id=offer_id and o.status='approved' and b.status='approved'
      and b.deleted_at is null and b.owner_id=(select auth.uid())
   )
  )
 )
);
