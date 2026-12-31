-- Smart Ads V2: evaluate public campaign eligibility once, without recursively invoking
-- the public RLS policies on businesses, directory sections, offers, and creatives.
begin;

create or replace function nargis_ads_private.is_campaign_public_v2(p_campaign_id uuid)
returns boolean
language sql
stable
security definer
set search_path=''
set row_security=off
as $function$
 select exists(
  select 1
  from public.ad_campaigns_v1 c
  where c.id=p_campaign_id
    and c.enabled
    and c.approval_status='approved'
    and c.payment_status='confirmed'
    and c.starts_at<=now()
    and c.ends_at>now()
    and (
      c.business_id is null
      or exists(
        select 1
        from nargis_public_lookup.visible_business_ids v
        where v.business_id=c.business_id
      )
    )
    and case c.target_kind
      when 'business' then exists(
        select 1
        from nargis_public_lookup.visible_business_ids v
        where v.business_id=c.target_value::uuid
      )
      when 'product' then exists(
        select 1
        from public.catalog_items i
        join nargis_public_lookup.visible_business_ids v on v.business_id=i.business_id
        where i.id=c.target_value::uuid
          and i.status='approved'
          and i.available
      )
      when 'offer' then exists(
        select 1
        from public.offers o
        join nargis_public_lookup.visible_business_ids v on v.business_id=o.business_id
        where o.id=c.target_value::uuid
          and o.status='approved'
          and o.starts_at<=now()
          and o.ends_at>now()
          and exists(
            select 1 from public.app_sections s
            where s.id='offers' and s.is_enabled
          )
      )
      when 'post' then exists(
        select 1
        from public.community_posts p
        where p.id=c.target_value::uuid
          and p.status='approved'
          and not p.closed
          and p.expires_at>now()
          and (p.contact_phone is null or p.contact_consent)
          and p.kind<>'urgent_service'
          and exists(
            select 1
            from public.app_sections s
            where s.id=case p.kind
              when 'request' then 'requests'
              when 'urgent_service' then 'requests'
              when 'news' then 'news'
              when 'lost' then 'lost'
              when 'found' then 'lost'
              when 'used' then 'used'
              when 'job' then 'jobs'
              when 'initiative' then 'community'
              else null
            end
            and s.is_enabled
          )
      )
      when 'external' then true
      else false
    end
 );
$function$;

revoke all on function nargis_ads_private.is_campaign_public_v2(uuid) from public;
grant usage on schema nargis_ads_private to anon,authenticated;
grant execute on function nargis_ads_private.is_campaign_public_v2(uuid) to anon,authenticated;

-- Remove the older policies that recursively evaluate campaign and business RLS.
drop policy if exists ad_campaign_public_v1 on public.ad_campaigns_v1;
drop policy if exists ad_campaigns_v1_read_authenticated_v3 on public.ad_campaigns_v1;
drop policy if exists ad_creative_public_v1 on public.ad_creatives_v1;
drop policy if exists ad_creatives_v1_read_authenticated_v3 on public.ad_creatives_v1;

-- These generic restrictive guards duplicate visibility checks below and add
-- another nested business lookup; the new helper subsumes their deleted checks.
drop policy if exists nargis_business_not_deleted_anon_v1 on public.ad_campaigns_v1;
drop policy if exists nargis_business_not_deleted_auth_v1 on public.ad_campaigns_v1;
drop policy if exists nargis_business_not_deleted_anon_v1 on public.ad_creatives_v1;
drop policy if exists nargis_business_not_deleted_auth_v1 on public.ad_creatives_v1;

create policy ad_campaign_public_fast_v2
on public.ad_campaigns_v1
for select to anon
using(nargis_ads_private.is_campaign_public_v2(id));

create policy ad_campaigns_v1_read_authenticated_fast_v2
on public.ad_campaigns_v1
for select to authenticated
using(
  nargis_ads_private.is_campaign_public_v2(id)
  or exists(select 1 from public.admin_members a where a.user_id=(select auth.uid()))
);

create policy ad_creative_public_fast_v2
on public.ad_creatives_v1
for select to anon
using(nargis_ads_private.is_campaign_public_v2(campaign_id));

create policy ad_creatives_v1_read_authenticated_fast_v2
on public.ad_creatives_v1
for select to authenticated
using(
  nargis_ads_private.is_campaign_public_v2(campaign_id)
  or exists(select 1 from public.admin_members a where a.user_id=(select auth.uid()))
);

-- Listing-photo reads had the same recursive policy chain. Keep public visibility
-- and authenticated owner/admin access in one non-recursive eligibility function.
create or replace function nargis_ads_private.can_read_listing_photo_v2(p_photo_id uuid)
returns boolean
language sql
stable
security definer
set search_path=''
set row_security=off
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

revoke all on function nargis_ads_private.can_read_listing_photo_v2(uuid) from public;
grant execute on function nargis_ads_private.can_read_listing_photo_v2(uuid) to anon,authenticated;

drop policy if exists listing_photo_public_v5 on public.listing_photos_v5;
drop policy if exists listing_photos_v5_read_authenticated_v3 on public.listing_photos_v5;
drop policy if exists nargis_listing_photo_deleted_business_guard_anon_v1 on public.listing_photos_v5;
drop policy if exists nargis_listing_photo_deleted_business_guard_auth_v1 on public.listing_photos_v5;

create policy listing_photo_public_fast_v2
on public.listing_photos_v5
for select to anon
using(nargis_ads_private.can_read_listing_photo_v2(id));

create policy listing_photos_v5_read_authenticated_fast_v2
on public.listing_photos_v5
for select to authenticated
using(nargis_ads_private.can_read_listing_photo_v2(id));

commit;
