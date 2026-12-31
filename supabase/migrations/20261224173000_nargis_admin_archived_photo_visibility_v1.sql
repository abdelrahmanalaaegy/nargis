-- Ensure archived catalog photos are no longer readable by the public or merchant owner.
-- Admin members retain access for moderation and evidence review.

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
          exists(
            select 1
            from public.catalog_items c
            join nargis_public_lookup.visible_business_ids v on v.business_id=c.business_id
            where c.id=lp.catalog_id
              and c.status='approved'
              and c.available
              and c.admin_deleted_at is null
          )
          or exists(
            select 1
            from public.offers o
            join nargis_public_lookup.visible_business_ids v on v.business_id=o.business_id
            where o.id=lp.offer_id
              and o.status='approved'
              and o.starts_at<=now()
              and o.ends_at>now()
              and exists(
                select 1 from public.app_sections s
                where s.id='offers' and s.is_enabled
              )
          )
        )
      )
      or (
        auth.uid() is not null
        and (
          exists(
            select 1 from public.admin_members a
            where a.user_id=(select auth.uid())
          )
          or exists(
            select 1
            from public.catalog_items c
            join public.businesses b on b.id=c.business_id
            where c.id=lp.catalog_id
              and c.admin_deleted_at is null
              and b.owner_id=(select auth.uid())
              and b.deleted_at is null
          )
          or exists(
            select 1
            from public.offers o
            join public.businesses b on b.id=o.business_id
            where o.id=lp.offer_id
              and b.owner_id=(select auth.uid())
              and b.deleted_at is null
          )
        )
      )
    )
 );
$function$;
