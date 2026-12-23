-- Evaluate listing-photo parent ownership outside nested catalog/business RLS.
-- The authenticated table policies still gate every write; this narrowly scoped
-- SECURITY DEFINER predicate only confirms ownership and parent publication state.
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
        select 1
        from public.catalog_items c
        join public.businesses b on b.id=c.business_id
        where c.id=p_catalog_id
          and c.status in ('pending','approved','rejected')
          and c.merchant_deleted_at is null
          and b.status='approved'
          and b.deleted_at is null
          and b.owner_id=(select auth.uid())
      )
      or exists(
        select 1
        from public.offers o
        join public.businesses b on b.id=o.business_id
        where o.id=p_offer_id
          and o.status='approved'
          and b.status='approved'
          and b.deleted_at is null
          and b.owner_id=(select auth.uid())
      )
    );
$function$;

revoke all on function nargis_private.can_manage_listing_photo_parent_v1(uuid,uuid) from public, anon;
grant execute on function nargis_private.can_manage_listing_photo_parent_v1(uuid,uuid) to authenticated;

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
