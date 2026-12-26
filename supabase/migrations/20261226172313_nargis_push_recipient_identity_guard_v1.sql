begin;

-- Carry the server-resolved recipient identity with every queued Push job.
-- The Service Worker compares this identity with its origin-local IndexedDB
-- binding before showing anything, so delayed messages cannot cross accounts.

create or replace function nargis_growth_private.push_enqueue_v1()
returns trigger
language plpgsql
security definer
set search_path=''
as $function$
begin
  insert into nargis_growth_private.push_jobs_v1
    (subscription_id,source_key,notice_id,payload,available_at)
  select s.id,'smart:'||new.id,new.id,
    jsonb_build_object(
      'id',new.id,
      'recipient_user_id',new.recipient_id,
      'recipient_role',new.app_role,
      'title',new.title,
      'body',new.body,
      'destination',new.destination,
      'target_area_id',new.target_area_id,
      'sound',new.sound,
      'image_path',new.image_path
    ),new.available_at
  from nargis_growth_private.push_subscriptions_v1 s
  left join public.notification_delivery_preferences_v3 p
    on p.user_id=s.user_id and p.app_role=s.app_role
  where s.user_id=new.recipient_id and s.app_role=new.app_role
    and coalesce(p.push_enabled,true)
    and (new.category='system' or not (new.category=any(coalesce(p.muted_categories,'{}'::text[]))))
  on conflict(subscription_id,source_key) do nothing;
  return new;
end
$function$;

create or replace function nargis_growth_private.legacy_notice_push_v1()
returns trigger
language plpgsql
security definer
set search_path=''
as $function$
declare target_role text; target_category text; target_area text;
begin
  target_role:=case
    when new.entity_type in ('businesses','business_verifications') then 'business'
    when new.entity_type in ('catalog_items','entity_photos') then 'business'
    when new.entity_type='offers' then 'business'
    when new.entity_type='loyalty_programs' then 'business'
    when new.entity_type='group_campaigns' then 'business'
    when new.entity_type='request_replies' then 'business'
    when new.entity_type='reply_received' then 'resident'
    when new.entity_type in ('community_posts','reports') then 'resident'
    else null end;
  target_category:=case
    when new.entity_type in ('businesses','business_verifications') then 'business_status'
    when new.entity_type in ('catalog_items','entity_photos') then 'catalog'
    when new.entity_type='offers' then 'offers'
    when new.entity_type='loyalty_programs' then 'loyalty'
    when new.entity_type='group_campaigns' then 'group_buying'
    when new.entity_type='request_replies' then 'replies'
    when new.entity_type='reply_received' then 'replies'
    when new.entity_type='community_posts' then 'requests'
    when new.entity_type='reports' then 'reports'
    else 'system' end;
  if target_role is null then return new; end if;

  if new.entity_type in ('community_posts','reply_received') then
    select area_id into target_area from public.community_posts where id=new.entity_id;
  elsif new.entity_type='reports' then
    select coalesce(p.area_id,b.area_id,bo.area_id,bc.area_id) into target_area
    from public.reports r
    left join public.community_posts p on p.id=r.post_id
    left join public.businesses b on b.id=r.business_id
    left join public.offers o on o.id=r.offer_id
    left join public.businesses bo on bo.id=o.business_id
    left join public.catalog_items ci on ci.id=r.catalog_id
    left join public.businesses bc on bc.id=ci.business_id
    where r.id=new.entity_id;
  elsif new.entity_type in ('businesses','business_verifications') then
    select area_id into target_area from public.businesses where id=new.entity_id;
  elsif new.entity_type='catalog_items' then
    select b.area_id into target_area from public.catalog_items i join public.businesses b on b.id=i.business_id where i.id=new.entity_id;
  elsif new.entity_type='entity_photos' then
    select coalesce(b.area_id,p.area_id) into target_area from public.entity_photos ep
      left join public.businesses b on b.id=ep.business_id
      left join public.community_posts p on p.id=ep.post_id
      where ep.id=new.entity_id;
  elsif new.entity_type='offers' then
    select b.area_id into target_area from public.offers o join public.businesses b on b.id=o.business_id where o.id=new.entity_id;
  elsif new.entity_type='request_replies' then
    select b.area_id into target_area from public.request_replies rr join public.businesses b on b.id=rr.business_id where rr.id=new.entity_id;
  elsif new.entity_type='loyalty_programs' then
    select b.area_id into target_area from public.loyalty_programs lp join public.businesses b on b.id=lp.business_id where lp.id=new.entity_id;
  elsif new.entity_type='group_campaigns' then
    select b.area_id into target_area from public.group_campaigns gc join public.businesses b on b.id=gc.business_id where gc.id=new.entity_id;
  end if;

  insert into nargis_growth_private.push_jobs_v1(subscription_id,source_key,payload,available_at)
  select s.id,'legacy:'||new.id,
    jsonb_build_object(
      'id','legacy:'||new.id,
      'recipient_user_id',s.user_id,
      'recipient_role',s.app_role,
      'title',case when new.entity_type='reply_received' then 'رد جديد على طلبك' else 'تحديث من النرجس' end,
      'body','افتح الإشعارات لمراجعة التفاصيل.',
      'destination','#notices',
      'sound',true,
      'category',target_category,
      'target_area_id',case when target_area in ('n1','n2') then target_area else null end
    ),now()
  from nargis_growth_private.push_subscriptions_v1 s
  left join public.notification_delivery_preferences_v3 p
    on p.user_id=s.user_id and p.app_role=s.app_role
  where s.user_id=new.recipient_id and s.app_role=target_role
    and coalesce(p.push_enabled,true)
    and (target_category='system' or not(target_category=any(coalesce(p.muted_categories,'{}'::text[]))))
  on conflict(subscription_id,source_key) do nothing;
  return new;
end
$function$;

commit;
