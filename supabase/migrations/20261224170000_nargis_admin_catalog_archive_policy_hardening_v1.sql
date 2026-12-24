-- Tighten merchant-side update and photo paths after adding the admin archive marker.
-- Admins retain their existing update path; archived items remain read-only to merchants.

drop policy if exists catalog_items_owner_update on public.catalog_items;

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
