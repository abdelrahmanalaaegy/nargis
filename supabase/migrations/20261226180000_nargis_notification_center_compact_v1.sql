begin;

-- Notification preferences are no longer user-selectable. Keep the legacy RPC
-- compatible, but normalize all categories to enabled and never pause delivery.
create or replace function public.save_notification_delivery_preferences_v3(
  p_role text, p_muted_categories text[], p_push_enabled boolean
) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null
     or p_role not in ('resident','business','control')
     or not nargis_private.push_role_origin_allowed_v1(p_role)
     or not nargis_private.push_role_member_allowed_v1(p_role)
  then raise exception 'invalid notification role' using errcode='42501'; end if;

  insert into public.notification_delivery_preferences_v3
    (user_id,app_role,muted_categories,push_enabled,updated_at)
  values(auth.uid(),p_role,'{}'::text[],true,now())
  on conflict(user_id,app_role) do update
    set muted_categories='{}'::text[],push_enabled=true,updated_at=now();
  return true;
end $$;
revoke all on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  from public,anon,authenticated;
grant execute on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  to authenticated;

-- Legacy account-notice push enqueue keeps role and area targeting but no longer
-- filters categories or device delivery by retired in-app preferences.
create or replace function nargis_growth_private.legacy_notice_push_v1()
returns trigger language plpgsql security definer set search_path='' as $notify1$
declare target_role text; target_category text; target_area text;
begin
  target_role:=case
    when new.entity_type in ('businesses','business_verifications','catalog_items','entity_photos','offers','loyalty_programs','group_campaigns','request_replies') then 'business'
    when new.entity_type in ('reply_received','community_posts','reports') then 'resident'
    else null end;
  target_category:=case
    when new.entity_type in ('businesses','business_verifications') then 'business_status'
    when new.entity_type in ('catalog_items','entity_photos') then 'catalog'
    when new.entity_type='offers' then 'offers'
    when new.entity_type='loyalty_programs' then 'loyalty'
    when new.entity_type='group_campaigns' then 'group_buying'
    when new.entity_type in ('request_replies','reply_received') then 'replies'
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
  where s.user_id=new.recipient_id and s.app_role=target_role
  on conflict(subscription_id,source_key) do nothing;
  return new;
end $notify1$;
revoke all on function nargis_growth_private.legacy_notice_push_v1() from public,anon,authenticated;

-- Smart notice push enqueue follows the same rule: subscriptions are selected
-- only for the exact recipient and app role; area and role guards remain intact.
create or replace function nargis_growth_private.push_enqueue_v1()
returns trigger language plpgsql security definer set search_path='' as $$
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
  where s.user_id=new.recipient_id and s.app_role=new.app_role
  on conflict(subscription_id,source_key) do nothing;
  return new;
end $$;
revoke all on function nargis_growth_private.push_enqueue_v1() from public,anon,authenticated;

-- Mark all currently visible smart notices read in one scoped server operation.
create or replace function nargis_growth_private.mark_all_smart_notices_read_v1(p_role text)
returns integer language plpgsql security definer set search_path='' as $$
declare smart_affected integer:=0; account_affected integer:=0;
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null or p_role not in ('resident','business','control')
     or not nargis_private.push_role_origin_allowed_v1(p_role)
     or not nargis_private.push_role_member_allowed_v1(p_role)
  then return 0; end if;

  update public.smart_notice_inbox_v1 n
    set is_read=true,opened_at=coalesce(n.opened_at,now())
  where n.recipient_id=auth.uid()
    and n.app_role=p_role
    and n.available_at<=now()
    and n.is_read=false
    and (
      n.target_area_id is null or p_role='control'
      or (p_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=auth.uid() and p.area_id=n.target_area_id
      ))
      or (p_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=auth.uid() and b.area_id=n.target_area_id and b.deleted_at is null
      ))
    );
  get diagnostics smart_affected=row_count;

  if p_role='resident' then
    update public.account_notices set is_read=true
    where recipient_id=auth.uid() and is_read=false
      and entity_type in ('reply_received','community_posts','reports');
    get diagnostics account_affected=row_count;
  elsif p_role='business' then
    update public.account_notices set is_read=true
    where recipient_id=auth.uid() and is_read=false
      and entity_type in ('businesses','catalog_items','offers','business_verifications',
        'loyalty_programs','group_campaigns','request_replies','entity_photos');
    get diagnostics account_affected=row_count;
  end if;
  return coalesce(smart_affected,0)+coalesce(account_affected,0);
end $$;
revoke all on function nargis_growth_private.mark_all_smart_notices_read_v1(text)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.mark_all_smart_notices_read_v1(text)
  to authenticated;

create or replace function public.mark_all_smart_notices_read_v1(p_role text)
returns integer language sql security definer set search_path='' as $$
  select nargis_growth_private.mark_all_smart_notices_read_v1(p_role)
$$;
revoke all on function public.mark_all_smart_notices_read_v1(text)
  from public,anon,authenticated;
grant execute on function public.mark_all_smart_notices_read_v1(text)
  to authenticated;

commit;
