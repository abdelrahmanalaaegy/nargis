-- Merchant catalog maintenance: preserve publication state on owner edits,
-- allow owners to remove their own catalog items/photos, and attach photos
-- before a pending item is approved. No data rewrite.
grant delete on public.catalog_items, public.listing_photos_v5 to authenticated;

drop policy if exists catalog_items_owner_update on public.catalog_items;
create policy catalog_items_owner_update on public.catalog_items
for update to authenticated
using (
 status <> 'suspended'
 and exists(
  select 1 from public.businesses b
  where b.id=business_id and b.owner_id=(select auth.uid()) and b.status='approved' and b.deleted_at is null
 )
)
with check (
 status in ('pending','approved')
 and exists(
  select 1 from public.businesses b
  where b.id=business_id and b.owner_id=(select auth.uid()) and b.status='approved' and b.deleted_at is null
 )
);

create or replace function nargis_private.preserve_catalog_item_owner_status()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public, nargis_private
as $$
begin
 if exists(select 1 from public.businesses b where b.id=old.business_id and b.owner_id=(select auth.uid()))
    and not exists(select 1 from public.admin_members a where a.user_id=(select auth.uid())) then
  new.status := old.status;
 end if;
 return new;
end;
$$;

drop trigger if exists preserve_catalog_item_owner_status on public.catalog_items;
create trigger preserve_catalog_item_owner_status
before update of status on public.catalog_items
for each row execute function nargis_private.preserve_catalog_item_owner_status();

drop policy if exists catalog_items_owner_delete on public.catalog_items;
create policy catalog_items_owner_delete on public.catalog_items
for delete to authenticated
using (
 status <> 'suspended'
 and exists(
  select 1 from public.businesses b
  where b.id=business_id and b.owner_id=(select auth.uid()) and b.status='approved' and b.deleted_at is null
 )
);

drop policy if exists listing_photo_insert_v5 on public.listing_photos_v5;
create policy listing_photo_insert_v5 on public.listing_photos_v5
for insert to authenticated
with check (
 status='approved' and (
  exists(
   select 1 from public.catalog_items c join public.businesses b on b.id=c.business_id
   where c.id=catalog_id and c.status in ('pending','approved') and b.status='approved'
     and b.deleted_at is null and b.owner_id=(select auth.uid())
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
    where c.id=catalog_id and c.status in ('pending','approved') and b.status='approved'
      and b.deleted_at is null and b.owner_id=(select auth.uid())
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
    where c.id=catalog_id and c.status in ('pending','approved') and b.status='approved'
      and b.deleted_at is null and b.owner_id=(select auth.uid())
   )
   or exists(
    select 1 from public.offers o join public.businesses b on b.id=o.business_id
    where o.id=offer_id and o.status='approved' and b.status='approved'
      and b.deleted_at is null and b.owner_id=(select auth.uid())
   )
  )
 )
);

drop policy if exists listing_photo_owner_delete_v5 on public.listing_photos_v5;
create policy listing_photo_owner_delete_v5 on public.listing_photos_v5
for delete to authenticated
using (
 exists(
  select 1 from public.catalog_items c join public.businesses b on b.id=c.business_id
  where c.id=catalog_id and b.owner_id=(select auth.uid())
 )
 or exists(
  select 1 from public.offers o join public.businesses b on b.id=o.business_id
  where o.id=offer_id and b.owner_id=(select auth.uid())
 )
);
