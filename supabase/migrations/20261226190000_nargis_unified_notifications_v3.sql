begin;

-- Expand the existing durable notification pipeline to the control app.
alter table nargis_growth_private.push_subscriptions_v1
  drop constraint push_subscriptions_v1_app_role_check;
alter table nargis_growth_private.push_subscriptions_v1
  add constraint push_subscriptions_v1_app_role_check
  check (app_role in ('resident','business','control'));

alter table public.smart_notice_inbox_v1
  drop constraint smart_notice_inbox_v1_app_role_check;
alter table public.smart_notice_inbox_v1
  add constraint smart_notice_inbox_v1_app_role_check
  check (app_role in ('resident','business','control'));

alter table public.notice_preferences_v2
  drop constraint notice_preferences_v2_app_role_check;
alter table public.notice_preferences_v2
  add constraint notice_preferences_v2_app_role_check
  check (app_role in ('resident','business','control'));

-- Inbox category and target area are immutable delivery context, not user input.
alter table public.smart_notice_inbox_v1
  add column category text not null default 'system',
  add column target_area_id text;
alter table public.smart_notice_inbox_v1
  add constraint smart_notice_inbox_v1_category_check
  check (category in (
    'requests','replies','business_status','catalog','offers','ads',
    'loyalty','group_buying','moderation','reports','system','marketing'
  )),
  add constraint smart_notice_inbox_v1_target_area_check
  check (target_area_id is null or target_area_id in ('n1','n2'));

-- Backfill the delivery context for existing scheduled and automatic notices.
update public.smart_notice_inbox_v1
set category='marketing'
where purpose='marketing' and category='system';

update public.smart_notice_inbox_v1 n
set target_area_id=b.area
from public.smart_broadcasts_v1 b
where n.broadcast_id=b.id and b.area in ('n1','n2') and n.target_area_id is null;

update public.smart_notice_inbox_v1 n
set target_area_id=p.area_id
from public.community_posts p
where n.event_key ~ '^request:[0-9a-fA-F-]{36}(n.event_key,9)::uuid
  and p.area_id in ('n1','n2')
  and n.target_area_id is null;

update public.smart_notice_inbox_v1 n
set target_area_id=b.area_id
from public.offers o join public.businesses b on b.id=o.business_id
where n.event_key ~ '^offer:[0-9a-fA-F-]{36}(n.event_key,7)::uuid
  and b.area_id in ('n1','n2')
  and n.target_area_id is null;

update public.smart_notice_inbox_v1 n
set target_area_id=b.area_id
from public.ad_campaigns_v1 c join public.businesses b on b.id=c.business_id
where n.event_key ~ '^expiry:[0-9a-fA-F-]{36}(n.event_key,8)::uuid
  and b.area_id in ('n1','n2')
  and n.target_area_id is null;

-- Per-account, per-app delivery preferences. Core system/security notices
-- are never muted; inbox persistence is independent from push opt-in.
create table public.notification_delivery_preferences_v3 (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  app_role text not null check (app_role in ('resident','business','control')),
  muted_categories text[] not null default '{}',
  push_enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, app_role),
  constraint notification_delivery_preferences_v3_categories_check check (
    cardinality(muted_categories) <= 30
    and array_position(muted_categories, null) is null
    and muted_categories <@ array[
      'requests','replies','business_status','catalog','offers','ads',
      'loyalty','group_buying','moderation','reports','marketing'
    ]::text[]
  )
);
alter table public.notification_delivery_preferences_v3 enable row level security;
revoke all on public.notification_delivery_preferences_v3 from public, anon, authenticated;
grant select on public.notification_delivery_preferences_v3 to authenticated;
grant insert(user_id,app_role,muted_categories,push_enabled,updated_at),
      update(muted_categories,push_enabled,updated_at)
  on public.notification_delivery_preferences_v3 to authenticated;

create policy notification_delivery_preferences_v3_read
  on public.notification_delivery_preferences_v3 for select to authenticated
  using (user_id = (select auth.uid()));
create policy notification_delivery_preferences_v3_insert
  on public.notification_delivery_preferences_v3 for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      (app_role='resident' and exists(select 1 from public.profiles p where p.id=auth.uid()))
      or (app_role='business' and exists(select 1 from public.businesses b where b.owner_id=auth.uid() and b.deleted_at is null))
      or (app_role='control' and exists(select 1 from public.admin_members a where a.user_id=auth.uid()))
    )
  );
create policy notification_delivery_preferences_v3_update
  on public.notification_delivery_preferences_v3 for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      (app_role='resident' and exists(select 1 from public.profiles p where p.id=auth.uid()))
      or (app_role='business' and exists(select 1 from public.businesses b where b.owner_id=auth.uid() and b.deleted_at is null))
      or (app_role='control' and exists(select 1 from public.admin_members a where a.user_id=auth.uid()))
    )
  );
create policy notification_delivery_preferences_v3_session_guard
  on public.notification_delivery_preferences_v3 as restrictive for all to authenticated
  using ((select nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif((select auth.jwt())->>'session_id','')::uuid)
  )))
  with check ((select nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif((select auth.jwt())->>'session_id','')::uuid)
  )));

create function public.save_notification_delivery_preferences_v3(
  p_role text, p_muted_categories text[], p_push_enabled boolean
) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null
     or p_role not in ('resident','business','control')
     or p_muted_categories is null
     or p_push_enabled is null
     or cardinality(p_muted_categories)>30
     or array_position(p_muted_categories,null) is not null
     or not (p_muted_categories <@ array[
       'requests','replies','business_status','catalog','offers','ads',
       'loyalty','group_buying','moderation','reports','marketing'
     ]::text[])
  then raise exception 'invalid notification preferences' using errcode='22023'; end if;

  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid())
    then raise exception 'resident profile required' using errcode='42501'; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null)
    then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid())
    then raise exception 'admin membership required' using errcode='42501'; end if;

  insert into public.notification_delivery_preferences_v3
    (user_id,app_role,muted_categories,push_enabled,updated_at)
  values(auth.uid(),p_role,p_muted_categories,p_push_enabled,now())
  on conflict(user_id,app_role) do update
    set muted_categories=excluded.muted_categories,
        push_enabled=excluded.push_enabled,
        updated_at=now();
  return true;
end $$;
revoke all on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  from public,anon,authenticated;
grant execute on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  to authenticated;

-- Inbox visibility follows the user's current area. Historical records remain
-- stored, but a notification targeted to a previous area is no longer visible.
alter policy smart_notice_read_v1 on public.smart_notice_inbox_v1
  using (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  );
alter policy smart_notice_mark_v1 on public.smart_notice_inbox_v1
  using (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  )
  with check (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  );

-- The existing automatic events now receive explicit categories and area scope.
create or replace function nargis_growth_private.auto_notice_v1(
  p_user uuid,p_role text,p_key text,p_title text,p_body text,p_dest text,p_at timestamptz default now()
) returns void language plpgsql security definer set search_path='' as $$
declare
  v_area text;
  v_category text;
  v_entity uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text||':'||p_role,1));
  if (
    select count(*) from public.smart_notice_inbox_v1 n
    where n.recipient_id=p_user and n.app_role=p_role and n.event_key is not null
      and timezone('Africa/Cairo',n.available_at)::date=timezone('Africa/Cairo',p_at)::date
  )>=3 then return; end if;

  v_category:=case
    when p_key like 'request:%' then 'requests'
    when p_key like 'offer:%' then 'offers'
    when p_key like 'expiry:%' then 'ads'
    else 'system'
  end;
  if p_key like 'request:%' then
    v_entity:=substr(p_key,9)::uuid;
    select area_id into v_area from public.community_posts where id=v_entity;
  elsif p_key like 'offer:%' then
    v_entity:=substr(p_key,7)::uuid;
    select b.area_id into v_area from public.offers o join public.businesses b on b.id=o.business_id where o.id=v_entity;
  elsif p_key like 'expiry:%' then
    v_entity:=substr(p_key,8)::uuid;
    select b.area_id into v_area from public.ad_campaigns_v1 c join public.businesses b on b.id=c.business_id where c.id=v_entity;
  end if;

  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,event_key,title,body,destination,available_at,category,target_area_id
  ) values(
    p_user,p_role,p_key,p_title,p_body,p_dest,p_at,v_category,
    case when v_area in ('n1','n2') then v_area else null end
  )
  on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
end $$;
revoke all on function nargis_growth_private.auto_notice_v1(uuid,text,text,text,text,text,timestamptz)
  from public,anon,authenticated;

-- Manual broadcasts preserve their exact audience area in each inbox row.
create or replace function nargis_growth_private.broadcast_v2(
  p_audience text,p_area text,p_category text,p_title text,p_body text,p_sound boolean,
  p_destination text,p_send_at timestamptz,p_preview boolean,p_purpose text,p_image_path text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); cid uuid; n integer; people integer; devices integer; v_target uuid; v_at timestamptz;
begin
  perform nargis_private.require_active_session();
  if not nargis_growth_private.notice_can_send_v2()
    then raise exception 'broadcast permission required' using errcode='42501'; end if;
  if p_preview is null then raise exception 'explicit preview or send decision required' using errcode='22023'; end if;
  if p_audience is null or p_audience not in ('all','resident','business')
     or p_area is null or p_area not in ('all','n1','n2')
     or p_purpose is null or p_purpose not in ('general','marketing')
     or (p_category is not null and (
       (p_audience<>'business' and not(p_audience='resident' and p_purpose='marketing'))
       or not exists(select 1 from public.categories where id=p_category and business_enabled)
     ))
  then raise exception 'invalid audience'; end if;

  if p_destination is null then raise exception 'invalid destination' using errcode='22023'; end if;
  if p_destination not in ('#notices','#home','#offers-ui','#mine','#growth') then
    if p_destination !~ '^#(listing/(offer|product)|store|post)/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
       or p_audience<>'resident'
      then raise exception 'invalid destination' using errcode='22023'; end if;
    if p_destination not like '#post/%' and p_purpose<>'marketing'
      then raise exception 'marketing consent required' using errcode='22023'; end if;
    v_target:=regexp_replace(p_destination,'^.*/','')::uuid;
    v_at:=greatest(coalesce(p_send_at,now()),now());
    if not (case
      when p_destination like '#listing/offer/%' then exists(
        select 1 from public.offers o join public.businesses b on b.id=o.business_id
        where o.id=v_target and o.status='approved' and b.status='approved' and not b.paused
          and o.starts_at<=now() and o.ends_at>v_at
      )
      when p_destination like '#listing/product/%' then exists(
        select 1 from public.catalog_items i join public.businesses b on b.id=i.business_id
        where i.id=v_target and i.status='approved' and i.available and b.status='approved' and not b.paused
      )
      when p_destination like '#store/%' then exists(
        select 1 from public.businesses b where b.id=v_target and b.status='approved' and not b.paused
      )
      when p_destination like '#post/%' then exists(
        select 1 from public.community_posts p where p.id=v_target and p.status='approved' and not p.closed and p.expires_at>v_at
      )
      else false end)
    then raise exception 'destination unavailable' using errcode='22023'; end if;
  end if;

  select count(*),count(distinct recipient_id) into n,people
    from nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose);
  select count(*) into devices
    from nargis_growth_private.push_subscriptions_v1 s
    join nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose) a
      on a.recipient_id=s.user_id and a.app_role=s.app_role;
  if p_preview then return jsonb_build_object('recipients',n,'people',people,'devices',devices); end if;
  if n=0 then raise exception 'empty audience'; end if;
  if p_send_at is null or p_send_at<now()-interval '1 minute' or p_send_at>now()+interval '30 days'
    then raise exception 'invalid schedule'; end if;
  if p_image_path is not null and not exists(
    select 1 from nargis_growth_private.notice_images_v2 i
    join storage.objects o on o.bucket_id='nargis-notice-images-v2' and o.name=i.path
    where i.path=p_image_path and i.owner_id=uid
  ) then raise exception 'image unavailable'; end if;

  perform pg_advisory_xact_lock(20261210);
  if exists(
    select 1 from public.smart_broadcasts_v1
    where title=btrim(p_title) and body=btrim(p_body) and audience=p_audience and area=p_area
      and category_id is not distinct from p_category and purpose=p_purpose and created_at>now()-interval '1 hour'
  ) then raise exception 'duplicate broadcast'; end if;

  insert into public.smart_broadcasts_v1(
    created_by,title,body,audience,area,category_id,sound,destination,send_at,recipient_count,purpose,image_path
  ) values(
    uid,btrim(p_title),btrim(p_body),p_audience,p_area,p_category,p_sound,p_destination,
    greatest(p_send_at,now()),n,p_purpose,p_image_path
  ) returning id into cid;

  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,broadcast_id,title,body,destination,sound,available_at,
    purpose,category_id,image_path,category,target_area_id
  )
  select
    a.recipient_id,a.app_role,cid,btrim(p_title),btrim(p_body),
    case when a.app_role='business' and p_destination in ('#home','#offers-ui') then '#mine'
         when a.app_role='resident' and p_destination in ('#mine','#growth') then '#home'
         else p_destination end,
    p_sound,greatest(p_send_at,now()),p_purpose,p_category,p_image_path,
    case when p_purpose='marketing' then 'marketing' else 'system' end,
    case when p_area in ('n1','n2') then p_area else null end
  from nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose) a;
  get diagnostics n=row_count;
  update public.smart_broadcasts_v1 set recipient_count=n where id=cid;
  return jsonb_build_object('id',cid,'recipients',n,'people',people,'devices',devices);
end $$;
revoke all on function nargis_growth_private.broadcast_v2(text,text,text,text,text,boolean,text,timestamptz,boolean,text,text)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.broadcast_v2(text,text,text,text,text,boolean,text,timestamptz,boolean,text,text)
  to authenticated;

-- Re-registering an endpoint can only attach it to the current account and role.
-- A merchant may opt in while their business is pending so they can receive its
-- approval decision; audience broadcasts still use the existing approved filters.
create or replace function nargis_growth_private.push_register_v1(
  p_role text,p_endpoint text,p_p256dh text,p_auth text,p_enable boolean
) returns boolean
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); n integer;
begin
  perform nargis_private.require_active_session();
  if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
  if p_role is null or p_role not in ('resident','business','control')
     or p_endpoint is null or char_length(p_endpoint)>2048
     or p_endpoint !~ '^https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|[a-z0-9-]+[.]push[.]apple[.]com|[a-z0-9-]+[.]notify[.]windows[.]net)/[^[:space:]]+$'
     or p_enable is null
  then raise exception 'invalid subscription' using errcode='22023'; end if;

  perform pg_advisory_xact_lock(hashtextextended(uid::text||':'||p_role,20261210));
  perform pg_advisory_xact_lock(hashtextextended(p_endpoint,0));

  if not p_enable then
    delete from nargis_growth_private.push_subscriptions_v1
      where endpoint=p_endpoint and user_id=uid and app_role=p_role;
    return true;
  end if;

  if p_role='resident' and not exists(select 1 from public.profiles where id=uid)
    then raise exception 'profile required' using errcode='42501'; end if;
  if p_role='business' and not exists(
    select 1 from public.businesses where owner_id=uid and deleted_at is null
  ) then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists(
    select 1 from public.admin_members where user_id=uid
  ) then raise exception 'admin membership required' using errcode='42501'; end if;
  if not exists(select 1 from nargis_growth_private.push_config_v1)
    then raise exception 'push not initialized'; end if;
  if p_p256dh is null or p_auth is null
     or p_p256dh !~ '^[A-Za-z0-9_-]{87}$'
     or p_auth !~ '^[A-Za-z0-9_-]{22}$'
    then raise exception 'invalid keys' using errcode='22023'; end if;

  delete from nargis_growth_private.push_subscriptions_v1
    where endpoint=p_endpoint and (user_id<>uid or app_role<>p_role);
  if not exists(select 1 from nargis_growth_private.push_subscriptions_v1 where endpoint=p_endpoint) then
    select count(*) into n from nargis_growth_private.push_subscriptions_v1
      where user_id=uid and app_role=p_role;
    if n>=5 then raise exception 'device limit'; end if;
  end if;

  insert into nargis_growth_private.push_subscriptions_v1
    (user_id,app_role,endpoint,p256dh,auth_key)
  values(uid,p_role,p_endpoint,p_p256dh,p_auth)
  on conflict(endpoint) do update
    set user_id=excluded.user_id,app_role=excluded.app_role,
        p256dh=excluded.p256dh,auth_key=excluded.auth_key,updated_at=clock_timestamp();
  return true;
end $$;
revoke all on function nargis_growth_private.push_register_v1(text,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.push_register_v1(text,text,text,text,boolean)
  to authenticated;

create or replace function public.push_register_v1(
  p_role text,p_endpoint text,p_p256dh text default null,
  p_auth text default null,p_enable boolean default true
) returns boolean language sql security invoker set search_path='' as $$
  select nargis_growth_private.push_register_v1(p_role,p_endpoint,p_p256dh,p_auth,p_enable)
$$;
revoke all on function public.push_register_v1(text,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function public.push_register_v1(text,text,text,text,boolean)
  to authenticated;

create or replace function nargis_growth_private.open_smart_notice_v2(p_id uuid,p_role text)
returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null or p_role is null or p_role not in ('resident','business','control')
    then return false; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid())
    then return false; end if;
  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid())
    then return false; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null)
    then return false; end if;
  update public.smart_notice_inbox_v1
    set opened_at=coalesce(opened_at,now()),is_read=true
    where id=p_id and recipient_id=auth.uid() and app_role=p_role and available_at<=now()
      and (
        target_area_id is null or p_role='control'
        or (p_role='resident' and exists(
          select 1 from public.profiles p where p.id=auth.uid() and p.area_id=target_area_id
        ))
        or (p_role='business' and exists(
          select 1 from public.businesses b where b.owner_id=auth.uid() and b.area_id=target_area_id and b.deleted_at is null
        ))
      );
  get diagnostics n=row_count;
  return n=1;
end $$;
revoke all on function nargis_growth_private.open_smart_notice_v2(uuid,text)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.open_smart_notice_v2(uuid,text)
  to authenticated;
create or replace function public.open_smart_notice_v2(p_id uuid,p_role text)
returns boolean language sql security invoker set search_path='' as $$
  select nargis_growth_private.open_smart_notice_v2(p_id,p_role)
$$;
revoke all on function public.open_smart_notice_v2(uuid,text)
  from public,anon,authenticated;
grant execute on function public.open_smart_notice_v2(uuid,text)
  to authenticated;

-- A read receipt must not cancel an independent device-delivery attempt.
alter table nargis_growth_private.push_jobs_v1
  drop constraint push_jobs_v1_attempts_check;
alter table nargis_growth_private.push_jobs_v1
  add constraint push_jobs_v1_attempts_check check (attempts between 0 and 8);

create or replace function nargis_growth_private.push_enqueue_v1()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into nargis_growth_private.push_jobs_v1
    (subscription_id,source_key,notice_id,payload,available_at)
  select s.id,'smart:'||new.id,new.id,
    jsonb_build_object(
      'id',new.id,'title',new.title,'body',new.body,
      'destination',new.destination,'sound',new.sound,'image_path',new.image_path
    ),new.available_at
  from nargis_growth_private.push_subscriptions_v1 s
  left join public.notification_delivery_preferences_v3 p
    on p.user_id=s.user_id and p.app_role=s.app_role
  where s.user_id=new.recipient_id and s.app_role=new.app_role
    and coalesce(p.push_enabled,true)
    and (new.category='system' or not (new.category=any(coalesce(p.muted_categories,'{}'::text[]))))
  on conflict(subscription_id,source_key) do nothing;
  return new;
end $$;

create or replace function public.push_worker_claim_v1(p_limit integer default 30)
returns table(job_id uuid,lease_token uuid,endpoint text,p256dh text,auth_key text,payload jsonb)
language plpgsql security invoker set search_path='' as $$
begin
  -- Expire old jobs and jobs whose target area is no longer the user's area.
  update nargis_growth_private.push_jobs_v1 j set state='dead',finished_at=now(),
    lease_token=null,lease_until=null
  where j.state in ('pending','leased')
    and (
      j.available_at<now()-interval '7 days'
      or (j.attempts>=8 and coalesce(j.lease_until,now())<=now())
      or exists(
        select 1 from public.smart_notice_inbox_v1 n
        where n.id=j.notice_id and n.target_area_id is not null
          and (
            (n.app_role='resident' and not exists(
              select 1 from public.profiles p where p.id=n.recipient_id and p.area_id=n.target_area_id
            ))
            or (n.app_role='business' and not exists(
              select 1 from public.businesses b where b.owner_id=n.recipient_id
                and b.area_id=n.target_area_id and b.deleted_at is null
            ))
          )
      )
    );

  return query
  with due as (
    select j.id from nargis_growth_private.push_jobs_v1 j
    join nargis_growth_private.push_subscriptions_v1 s on s.id=j.subscription_id
    where j.available_at<=now() and j.next_attempt<=now() and j.attempts<8
      and (j.state='pending' or (j.state='leased' and j.lease_until<=now()))
      and not exists(
        select 1 from public.smart_notice_inbox_v1 n
        where n.id=j.notice_id and n.target_area_id is not null
          and (
            (n.app_role='resident' and not exists(
              select 1 from public.profiles p where p.id=n.recipient_id and p.area_id=n.target_area_id
            ))
            or (n.app_role='business' and not exists(
              select 1 from public.businesses b where b.owner_id=n.recipient_id
                and b.area_id=n.target_area_id and b.deleted_at is null
            ))
          )
      )
    order by j.available_at,j.id
    for update of j skip locked
    limit greatest(1,least(coalesce(p_limit,30),30))
  ), claimed as (
    update nargis_growth_private.push_jobs_v1 j
      set state='leased',attempts=j.attempts+1,lease_token=gen_random_uuid(),
          lease_until=now()+interval '3 minutes'
    from due where j.id=due.id returning j.*
  )
  select c.id,c.lease_token,s.endpoint,s.p256dh,s.auth_key,c.payload
  from claimed c join nargis_growth_private.push_subscriptions_v1 s on s.id=c.subscription_id;
end $$;
revoke all on function public.push_worker_claim_v1(integer) from public,anon,authenticated;
grant execute on function public.push_worker_claim_v1(integer) to service_role;

create or replace function public.push_worker_finish_v1(p_id uuid,p_lease uuid,p_code integer)
returns boolean language plpgsql security invoker set search_path='' as $$
declare job record;
begin
  select * into job from nargis_growth_private.push_jobs_v1
  where id=p_id and lease_token=p_lease and state='leased' for update;
  if not found then return false; end if;

  if p_code in (404,410) then
    update nargis_growth_private.push_jobs_v1
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
    delete from nargis_growth_private.push_subscriptions_v1
      where id=job.subscription_id
        and updated_at<=job.lease_until-interval '3 minutes';
  elsif p_code between 200 and 299 then
    update nargis_growth_private.push_jobs_v1
      set state='sent',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
  elsif job.attempts>=8 or p_code in (400,401,403,413) then
    update nargis_growth_private.push_jobs_v1
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
  else
    update nargis_growth_private.push_jobs_v1
      set state='pending',
          next_attempt=now()+make_interval(mins=>power(2,least(job.attempts,8))::integer),
          lease_token=null,lease_until=null
      where id=p_id;
  end if;
  return true;
end $$;
revoke all on function public.push_worker_finish_v1(uuid,uuid,integer)
  from public,anon,authenticated;
grant execute on function public.push_worker_finish_v1(uuid,uuid,integer)
  to service_role;

create or replace function nargis_growth_private.kick_push_worker_v1()
returns bigint language plpgsql security definer set search_path='' as $$
declare worker_token text; worker_url text; request_id bigint;
begin
  if exists(select 1 from nargis_growth_private.push_config_v1)
     and not exists(
       select 1 from nargis_growth_private.push_jobs_v1
       where available_at<=now() and next_attempt<=now() and attempts<8
         and (state='pending' or (state='leased' and lease_until<=now()))
     ) then return null; end if;

  select decrypted_secret into worker_token from vault.decrypted_secrets
    where name='nargis-smart-push-worker-v1';
  if worker_token is null then raise exception 'worker token missing'; end if;
  select decrypted_secret into worker_url from vault.decrypted_secrets
    where name='nargis-smart-push-function-url-v1';
  if worker_url is null or worker_url !~ '^https://[a-z0-9-]+[.]supabase[.]co/functions/v1/nargis-smart-push-v1$'
    then raise exception 'push worker endpoint is not configured for this environment'; end if;

  select net.http_post(
    url:=worker_url,
    headers:=jsonb_build_object('Content-Type','application/json','X-Nargis-Worker',worker_token),
    body:='{}'::jsonb,timeout_milliseconds:=90000
  ) into request_id;
  return request_id;
end $$;

-- New moderation work is delivered to admins only, never to resident/merchant
-- subscriptions. The event key makes inserts and status transitions idempotent.
create function nargis_growth_private.admin_queue_notice_v3()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  v_title text;
  v_body text;
  v_destination text;
  v_category text:='moderation';
  v_event text;
  admin record;
begin
  if coalesce(new.status,'') not in ('pending','submitted','new') then return new; end if;
  if tg_op='UPDATE' and old.status is not distinct from new.status then return new; end if;

  case tg_table_name
    when 'businesses' then
      v_title:='نشاط جديد يحتاج المراجعة';
      v_destination:='#moderate/businesses/pending/0';
    when 'reports' then
      v_title:='بلاغ جديد يحتاج المراجعة';
      v_destination:='#moderate/reports/pending/0';
      v_category:='reports';
    when 'business_verifications' then
      v_title:='طلب توثيق جديد';
      v_destination:='#moderate/business_verifications/pending/0';
    when 'moderation_appeals' then
      v_title:='اعتراض جديد يحتاج المراجعة';
      v_destination:='#request-admin/moderation_appeals/pending/0';
    when 'account_requests' then
      v_title:='طلب حساب جديد يحتاج الإجراء';
      v_destination:='#request-admin/account_requests/pending/0';
    when 'community_posts' then
      v_title:='منشور جديد يحتاج المراجعة';
      v_destination:='#moderate/community_posts/all/0';
    when 'request_replies' then
      v_title:='رد جديد يحتاج المراجعة';
      v_destination:='#moderate/request_replies/all/0';
    when 'ad_merchant_requests_v2' then
      v_title:='طلب إعلان جديد من تاجر';
      v_destination:='#ads-admin';
    else return new;
  end case;

  v_event:='admin:'||tg_table_name||':'||new.id::text||':'||new.status;
  v_body:='يوجد عنصر جديد في قائمة الإدارة. افتح الإشعارات لمراجعته.';
  for admin in select user_id from public.admin_members loop
    insert into public.smart_notice_inbox_v1(
      recipient_id,app_role,event_key,title,body,destination,sound,available_at,category
    ) values(
      admin.user_id,'control',v_event,v_title,v_body,v_destination,true,now(),v_category
    )
    on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
  end loop;
  return new;
end $$;
revoke all on function nargis_growth_private.admin_queue_notice_v3() from public,anon,authenticated;

drop trigger if exists nargis_admin_queue_notice_v3 on public.businesses;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.businesses
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.reports;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.reports
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.business_verifications;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.business_verifications
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.moderation_appeals;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.moderation_appeals
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.account_requests;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.account_requests
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.community_posts;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.community_posts
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.request_replies;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.request_replies
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.ad_merchant_requests_v2;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.ad_merchant_requests_v2
  for each row execute function nargis_growth_private.admin_queue_notice_v3();

-- Cancel queued device deliveries as soon as a resident changes area or all of
-- a merchant's businesses leave the area that a notice targeted.
create function nargis_growth_private.cancel_stale_area_push_v3()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='profiles' and old.area_id is distinct from new.area_id then
    update nargis_growth_private.push_jobs_v1 j
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
    from public.smart_notice_inbox_v1 n
    where j.notice_id=n.id and n.recipient_id=new.id and n.app_role='resident'
      and n.target_area_id is not null and n.target_area_id is distinct from new.area_id
      and j.state in ('pending','leased');
  elsif tg_table_name='businesses' and old.area_id is distinct from new.area_id then
    update nargis_growth_private.push_jobs_v1 j
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
    from public.smart_notice_inbox_v1 n
    where j.notice_id=n.id and n.recipient_id=new.owner_id and n.app_role='business'
      and n.target_area_id is not null
      and not exists(
        select 1 from public.businesses b where b.owner_id=new.owner_id
          and b.area_id=n.target_area_id and b.deleted_at is null
      )
      and j.state in ('pending','leased');
  end if;
  return new;
end $$;
revoke all on function nargis_growth_private.cancel_stale_area_push_v3() from public,anon,authenticated;
drop trigger if exists nargis_cancel_stale_area_push_v3 on public.profiles;
create trigger nargis_cancel_stale_area_push_v3 after update of area_id on public.profiles
  for each row execute function nargis_growth_private.cancel_stale_area_push_v3();
drop trigger if exists nargis_cancel_stale_area_push_v3 on public.businesses;
create trigger nargis_cancel_stale_area_push_v3 after update of area_id on public.businesses
  for each row execute function nargis_growth_private.cancel_stale_area_push_v3();

-- Exact unread count for the active app role; the same RLS area rules apply.
create function public.notification_unread_count_v3(p_role text)
returns integer language plpgsql security invoker set search_path='' as $
declare v_smart integer:=0; v_account integer:=0;
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null or p_role not in ('resident','business','control') then return 0; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid()) then return 0; end if;
  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid()) then return 0; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null) then return 0; end if;

  select count(*)::integer into v_smart
  from public.smart_notice_inbox_v1
  where recipient_id=auth.uid() and app_role=p_role and is_read=false and available_at<=now();

  if p_role='resident' then
    select count(*)::integer into v_account from public.account_notices
    where recipient_id=auth.uid() and is_read=false
      and entity_type in ('reply_received','community_posts');
  elsif p_role='business' then
    select count(*)::integer into v_account from public.account_notices
    where recipient_id=auth.uid() and is_read=false
      and entity_type in ('businesses','catalog_items','offers','business_verifications',
        'loyalty_programs','group_campaigns','request_replies','entity_photos');
  end if;
  return coalesce(v_smart,0)+coalesce(v_account,0);
end $;
revoke all on function public.notification_unread_count_v3(text) from public,anon,authenticated;
grant execute on function public.notification_unread_count_v3(text) to authenticated;

commit;

  and p.id=substr(n.event_key,9)::uuid
  and p.area_id in ('n1','n2')
  and n.target_area_id is null;

update public.smart_notice_inbox_v1 n
set target_area_id=b.area_id
from public.offers o join public.businesses b on b.id=o.business_id
where n.event_key like 'offer:%'
  and o.id=substr(n.event_key,7)::uuid
  and b.area_id in ('n1','n2')
  and n.target_area_id is null;

update public.smart_notice_inbox_v1 n
set target_area_id=b.area_id
from public.ad_campaigns_v1 c join public.businesses b on b.id=c.business_id
where n.event_key like 'expiry:%'
  and c.id=substr(n.event_key,8)::uuid
  and b.area_id in ('n1','n2')
  and n.target_area_id is null;

-- Per-account, per-app delivery preferences. Core system/security notices
-- are never muted; inbox persistence is independent from push opt-in.
create table public.notification_delivery_preferences_v3 (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  app_role text not null check (app_role in ('resident','business','control')),
  muted_categories text[] not null default '{}',
  push_enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, app_role),
  constraint notification_delivery_preferences_v3_categories_check check (
    cardinality(muted_categories) <= 30
    and array_position(muted_categories, null) is null
    and muted_categories <@ array[
      'requests','replies','business_status','catalog','offers','ads',
      'loyalty','group_buying','moderation','reports','marketing'
    ]::text[]
  )
);
alter table public.notification_delivery_preferences_v3 enable row level security;
revoke all on public.notification_delivery_preferences_v3 from public, anon, authenticated;
grant select on public.notification_delivery_preferences_v3 to authenticated;
grant insert(user_id,app_role,muted_categories,push_enabled,updated_at),
      update(muted_categories,push_enabled,updated_at)
  on public.notification_delivery_preferences_v3 to authenticated;

create policy notification_delivery_preferences_v3_read
  on public.notification_delivery_preferences_v3 for select to authenticated
  using (user_id = (select auth.uid()));
create policy notification_delivery_preferences_v3_insert
  on public.notification_delivery_preferences_v3 for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      (app_role='resident' and exists(select 1 from public.profiles p where p.id=auth.uid()))
      or (app_role='business' and exists(select 1 from public.businesses b where b.owner_id=auth.uid() and b.deleted_at is null))
      or (app_role='control' and exists(select 1 from public.admin_members a where a.user_id=auth.uid()))
    )
  );
create policy notification_delivery_preferences_v3_update
  on public.notification_delivery_preferences_v3 for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      (app_role='resident' and exists(select 1 from public.profiles p where p.id=auth.uid()))
      or (app_role='business' and exists(select 1 from public.businesses b where b.owner_id=auth.uid() and b.deleted_at is null))
      or (app_role='control' and exists(select 1 from public.admin_members a where a.user_id=auth.uid()))
    )
  );
create policy notification_delivery_preferences_v3_session_guard
  on public.notification_delivery_preferences_v3 as restrictive for all to authenticated
  using ((select nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif((select auth.jwt())->>'session_id','')::uuid)
  )))
  with check ((select nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif((select auth.jwt())->>'session_id','')::uuid)
  )));

create function public.save_notification_delivery_preferences_v3(
  p_role text, p_muted_categories text[], p_push_enabled boolean
) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null
     or p_role not in ('resident','business','control')
     or p_muted_categories is null
     or p_push_enabled is null
     or cardinality(p_muted_categories)>30
     or array_position(p_muted_categories,null) is not null
     or not (p_muted_categories <@ array[
       'requests','replies','business_status','catalog','offers','ads',
       'loyalty','group_buying','moderation','reports','marketing'
     ]::text[])
  then raise exception 'invalid notification preferences' using errcode='22023'; end if;

  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid())
    then raise exception 'resident profile required' using errcode='42501'; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null)
    then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid())
    then raise exception 'admin membership required' using errcode='42501'; end if;

  insert into public.notification_delivery_preferences_v3
    (user_id,app_role,muted_categories,push_enabled,updated_at)
  values(auth.uid(),p_role,p_muted_categories,p_push_enabled,now())
  on conflict(user_id,app_role) do update
    set muted_categories=excluded.muted_categories,
        push_enabled=excluded.push_enabled,
        updated_at=now();
  return true;
end $$;
revoke all on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  from public,anon,authenticated;
grant execute on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  to authenticated;

-- Inbox visibility follows the user's current area. Historical records remain
-- stored, but a notification targeted to a previous area is no longer visible.
alter policy smart_notice_read_v1 on public.smart_notice_inbox_v1
  using (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  );
alter policy smart_notice_mark_v1 on public.smart_notice_inbox_v1
  using (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  )
  with check (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  );

-- The existing automatic events now receive explicit categories and area scope.
create or replace function nargis_growth_private.auto_notice_v1(
  p_user uuid,p_role text,p_key text,p_title text,p_body text,p_dest text,p_at timestamptz default now()
) returns void language plpgsql security definer set search_path='' as $$
declare
  v_area text;
  v_category text;
  v_entity uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text||':'||p_role,1));
  if (
    select count(*) from public.smart_notice_inbox_v1 n
    where n.recipient_id=p_user and n.app_role=p_role and n.event_key is not null
      and timezone('Africa/Cairo',n.available_at)::date=timezone('Africa/Cairo',p_at)::date
  )>=3 then return; end if;

  v_category:=case
    when p_key like 'request:%' then 'requests'
    when p_key like 'offer:%' then 'offers'
    when p_key like 'expiry:%' then 'ads'
    else 'system'
  end;
  if p_key like 'request:%' then
    v_entity:=substr(p_key,9)::uuid;
    select area_id into v_area from public.community_posts where id=v_entity;
  elsif p_key like 'offer:%' then
    v_entity:=substr(p_key,7)::uuid;
    select b.area_id into v_area from public.offers o join public.businesses b on b.id=o.business_id where o.id=v_entity;
  elsif p_key like 'expiry:%' then
    v_entity:=substr(p_key,8)::uuid;
    select b.area_id into v_area from public.ad_campaigns_v1 c join public.businesses b on b.id=c.business_id where c.id=v_entity;
  end if;

  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,event_key,title,body,destination,available_at,category,target_area_id
  ) values(
    p_user,p_role,p_key,p_title,p_body,p_dest,p_at,v_category,
    case when v_area in ('n1','n2') then v_area else null end
  )
  on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
end $$;
revoke all on function nargis_growth_private.auto_notice_v1(uuid,text,text,text,text,text,timestamptz)
  from public,anon,authenticated;

-- Manual broadcasts preserve their exact audience area in each inbox row.
create or replace function nargis_growth_private.broadcast_v2(
  p_audience text,p_area text,p_category text,p_title text,p_body text,p_sound boolean,
  p_destination text,p_send_at timestamptz,p_preview boolean,p_purpose text,p_image_path text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); cid uuid; n integer; people integer; devices integer; v_target uuid; v_at timestamptz;
begin
  perform nargis_private.require_active_session();
  if not nargis_growth_private.notice_can_send_v2()
    then raise exception 'broadcast permission required' using errcode='42501'; end if;
  if p_preview is null then raise exception 'explicit preview or send decision required' using errcode='22023'; end if;
  if p_audience is null or p_audience not in ('all','resident','business')
     or p_area is null or p_area not in ('all','n1','n2')
     or p_purpose is null or p_purpose not in ('general','marketing')
     or (p_category is not null and (
       (p_audience<>'business' and not(p_audience='resident' and p_purpose='marketing'))
       or not exists(select 1 from public.categories where id=p_category and business_enabled)
     ))
  then raise exception 'invalid audience'; end if;

  if p_destination is null then raise exception 'invalid destination' using errcode='22023'; end if;
  if p_destination not in ('#notices','#home','#offers-ui','#mine','#growth') then
    if p_destination !~ '^#(listing/(offer|product)|store|post)/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
       or p_audience<>'resident'
      then raise exception 'invalid destination' using errcode='22023'; end if;
    if p_destination not like '#post/%' and p_purpose<>'marketing'
      then raise exception 'marketing consent required' using errcode='22023'; end if;
    v_target:=regexp_replace(p_destination,'^.*/','')::uuid;
    v_at:=greatest(coalesce(p_send_at,now()),now());
    if not (case
      when p_destination like '#listing/offer/%' then exists(
        select 1 from public.offers o join public.businesses b on b.id=o.business_id
        where o.id=v_target and o.status='approved' and b.status='approved' and not b.paused
          and o.starts_at<=now() and o.ends_at>v_at
      )
      when p_destination like '#listing/product/%' then exists(
        select 1 from public.catalog_items i join public.businesses b on b.id=i.business_id
        where i.id=v_target and i.status='approved' and i.available and b.status='approved' and not b.paused
      )
      when p_destination like '#store/%' then exists(
        select 1 from public.businesses b where b.id=v_target and b.status='approved' and not b.paused
      )
      when p_destination like '#post/%' then exists(
        select 1 from public.community_posts p where p.id=v_target and p.status='approved' and not p.closed and p.expires_at>v_at
      )
      else false end)
    then raise exception 'destination unavailable' using errcode='22023'; end if;
  end if;

  select count(*),count(distinct recipient_id) into n,people
    from nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose);
  select count(*) into devices
    from nargis_growth_private.push_subscriptions_v1 s
    join nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose) a
      on a.recipient_id=s.user_id and a.app_role=s.app_role;
  if p_preview then return jsonb_build_object('recipients',n,'people',people,'devices',devices); end if;
  if n=0 then raise exception 'empty audience'; end if;
  if p_send_at is null or p_send_at<now()-interval '1 minute' or p_send_at>now()+interval '30 days'
    then raise exception 'invalid schedule'; end if;
  if p_image_path is not null and not exists(
    select 1 from nargis_growth_private.notice_images_v2 i
    join storage.objects o on o.bucket_id='nargis-notice-images-v2' and o.name=i.path
    where i.path=p_image_path and i.owner_id=uid
  ) then raise exception 'image unavailable'; end if;

  perform pg_advisory_xact_lock(20261210);
  if exists(
    select 1 from public.smart_broadcasts_v1
    where title=btrim(p_title) and body=btrim(p_body) and audience=p_audience and area=p_area
      and category_id is not distinct from p_category and purpose=p_purpose and created_at>now()-interval '1 hour'
  ) then raise exception 'duplicate broadcast'; end if;

  insert into public.smart_broadcasts_v1(
    created_by,title,body,audience,area,category_id,sound,destination,send_at,recipient_count,purpose,image_path
  ) values(
    uid,btrim(p_title),btrim(p_body),p_audience,p_area,p_category,p_sound,p_destination,
    greatest(p_send_at,now()),n,p_purpose,p_image_path
  ) returning id into cid;

  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,broadcast_id,title,body,destination,sound,available_at,
    purpose,category_id,image_path,category,target_area_id
  )
  select
    a.recipient_id,a.app_role,cid,btrim(p_title),btrim(p_body),
    case when a.app_role='business' and p_destination in ('#home','#offers-ui') then '#mine'
         when a.app_role='resident' and p_destination in ('#mine','#growth') then '#home'
         else p_destination end,
    p_sound,greatest(p_send_at,now()),p_purpose,p_category,p_image_path,
    case when p_purpose='marketing' then 'marketing' else 'system' end,
    case when p_area in ('n1','n2') then p_area else null end
  from nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose) a;
  get diagnostics n=row_count;
  update public.smart_broadcasts_v1 set recipient_count=n where id=cid;
  return jsonb_build_object('id',cid,'recipients',n,'people',people,'devices',devices);
end $$;
revoke all on function nargis_growth_private.broadcast_v2(text,text,text,text,text,boolean,text,timestamptz,boolean,text,text)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.broadcast_v2(text,text,text,text,text,boolean,text,timestamptz,boolean,text,text)
  to authenticated;

-- Re-registering an endpoint can only attach it to the current account and role.
-- A merchant may opt in while their business is pending so they can receive its
-- approval decision; audience broadcasts still use the existing approved filters.
create or replace function nargis_growth_private.push_register_v1(
  p_role text,p_endpoint text,p_p256dh text,p_auth text,p_enable boolean
) returns boolean
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); n integer;
begin
  perform nargis_private.require_active_session();
  if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
  if p_role is null or p_role not in ('resident','business','control')
     or p_endpoint is null or char_length(p_endpoint)>2048
     or p_endpoint !~ '^https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|[a-z0-9-]+[.]push[.]apple[.]com|[a-z0-9-]+[.]notify[.]windows[.]net)/[^[:space:]]+$'
     or p_enable is null
  then raise exception 'invalid subscription' using errcode='22023'; end if;

  perform pg_advisory_xact_lock(hashtextextended(uid::text||':'||p_role,20261210));
  perform pg_advisory_xact_lock(hashtextextended(p_endpoint,0));

  if not p_enable then
    delete from nargis_growth_private.push_subscriptions_v1
      where endpoint=p_endpoint and user_id=uid and app_role=p_role;
    return true;
  end if;

  if p_role='resident' and not exists(select 1 from public.profiles where id=uid)
    then raise exception 'profile required' using errcode='42501'; end if;
  if p_role='business' and not exists(
    select 1 from public.businesses where owner_id=uid and deleted_at is null
  ) then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists(
    select 1 from public.admin_members where user_id=uid
  ) then raise exception 'admin membership required' using errcode='42501'; end if;
  if not exists(select 1 from nargis_growth_private.push_config_v1)
    then raise exception 'push not initialized'; end if;
  if p_p256dh is null or p_auth is null
     or p_p256dh !~ '^[A-Za-z0-9_-]{87}$'
     or p_auth !~ '^[A-Za-z0-9_-]{22}$'
    then raise exception 'invalid keys' using errcode='22023'; end if;

  delete from nargis_growth_private.push_subscriptions_v1
    where endpoint=p_endpoint and (user_id<>uid or app_role<>p_role);
  if not exists(select 1 from nargis_growth_private.push_subscriptions_v1 where endpoint=p_endpoint) then
    select count(*) into n from nargis_growth_private.push_subscriptions_v1
      where user_id=uid and app_role=p_role;
    if n>=5 then raise exception 'device limit'; end if;
  end if;

  insert into nargis_growth_private.push_subscriptions_v1
    (user_id,app_role,endpoint,p256dh,auth_key)
  values(uid,p_role,p_endpoint,p_p256dh,p_auth)
  on conflict(endpoint) do update
    set user_id=excluded.user_id,app_role=excluded.app_role,
        p256dh=excluded.p256dh,auth_key=excluded.auth_key,updated_at=clock_timestamp();
  return true;
end $$;
revoke all on function nargis_growth_private.push_register_v1(text,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.push_register_v1(text,text,text,text,boolean)
  to authenticated;

create or replace function public.push_register_v1(
  p_role text,p_endpoint text,p_p256dh text default null,
  p_auth text default null,p_enable boolean default true
) returns boolean language sql security invoker set search_path='' as $$
  select nargis_growth_private.push_register_v1(p_role,p_endpoint,p_p256dh,p_auth,p_enable)
$$;
revoke all on function public.push_register_v1(text,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function public.push_register_v1(text,text,text,text,boolean)
  to authenticated;

create or replace function nargis_growth_private.open_smart_notice_v2(p_id uuid,p_role text)
returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null or p_role is null or p_role not in ('resident','business','control')
    then return false; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid())
    then return false; end if;
  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid())
    then return false; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null)
    then return false; end if;
  update public.smart_notice_inbox_v1
    set opened_at=coalesce(opened_at,now()),is_read=true
    where id=p_id and recipient_id=auth.uid() and app_role=p_role and available_at<=now()
      and (
        target_area_id is null or p_role='control'
        or (p_role='resident' and exists(
          select 1 from public.profiles p where p.id=auth.uid() and p.area_id=target_area_id
        ))
        or (p_role='business' and exists(
          select 1 from public.businesses b where b.owner_id=auth.uid() and b.area_id=target_area_id and b.deleted_at is null
        ))
      );
  get diagnostics n=row_count;
  return n=1;
end $$;
revoke all on function nargis_growth_private.open_smart_notice_v2(uuid,text)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.open_smart_notice_v2(uuid,text)
  to authenticated;
create or replace function public.open_smart_notice_v2(p_id uuid,p_role text)
returns boolean language sql security invoker set search_path='' as $$
  select nargis_growth_private.open_smart_notice_v2(p_id,p_role)
$$;
revoke all on function public.open_smart_notice_v2(uuid,text)
  from public,anon,authenticated;
grant execute on function public.open_smart_notice_v2(uuid,text)
  to authenticated;

-- A read receipt must not cancel an independent device-delivery attempt.
alter table nargis_growth_private.push_jobs_v1
  drop constraint push_jobs_v1_attempts_check;
alter table nargis_growth_private.push_jobs_v1
  add constraint push_jobs_v1_attempts_check check (attempts between 0 and 8);

create or replace function nargis_growth_private.push_enqueue_v1()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into nargis_growth_private.push_jobs_v1
    (subscription_id,source_key,notice_id,payload,available_at)
  select s.id,'smart:'||new.id,new.id,
    jsonb_build_object(
      'id',new.id,'title',new.title,'body',new.body,
      'destination',new.destination,'sound',new.sound,'image_path',new.image_path
    ),new.available_at
  from nargis_growth_private.push_subscriptions_v1 s
  left join public.notification_delivery_preferences_v3 p
    on p.user_id=s.user_id and p.app_role=s.app_role
  where s.user_id=new.recipient_id and s.app_role=new.app_role
    and coalesce(p.push_enabled,true)
    and (new.category='system' or not (new.category=any(coalesce(p.muted_categories,'{}'::text[]))))
  on conflict(subscription_id,source_key) do nothing;
  return new;
end $$;

create or replace function public.push_worker_claim_v1(p_limit integer default 30)
returns table(job_id uuid,lease_token uuid,endpoint text,p256dh text,auth_key text,payload jsonb)
language plpgsql security invoker set search_path='' as $$
begin
  -- Expire old jobs and jobs whose target area is no longer the user's area.
  update nargis_growth_private.push_jobs_v1 j set state='dead',finished_at=now(),
    lease_token=null,lease_until=null
  where j.state in ('pending','leased')
    and (
      j.available_at<now()-interval '7 days'
      or (j.attempts>=8 and coalesce(j.lease_until,now())<=now())
      or exists(
        select 1 from public.smart_notice_inbox_v1 n
        where n.id=j.notice_id and n.target_area_id is not null
          and (
            (n.app_role='resident' and not exists(
              select 1 from public.profiles p where p.id=n.recipient_id and p.area_id=n.target_area_id
            ))
            or (n.app_role='business' and not exists(
              select 1 from public.businesses b where b.owner_id=n.recipient_id
                and b.area_id=n.target_area_id and b.deleted_at is null
            ))
          )
      )
    );

  return query
  with due as (
    select j.id from nargis_growth_private.push_jobs_v1 j
    join nargis_growth_private.push_subscriptions_v1 s on s.id=j.subscription_id
    where j.available_at<=now() and j.next_attempt<=now() and j.attempts<8
      and (j.state='pending' or (j.state='leased' and j.lease_until<=now()))
      and not exists(
        select 1 from public.smart_notice_inbox_v1 n
        where n.id=j.notice_id and n.target_area_id is not null
          and (
            (n.app_role='resident' and not exists(
              select 1 from public.profiles p where p.id=n.recipient_id and p.area_id=n.target_area_id
            ))
            or (n.app_role='business' and not exists(
              select 1 from public.businesses b where b.owner_id=n.recipient_id
                and b.area_id=n.target_area_id and b.deleted_at is null
            ))
          )
      )
    order by j.available_at,j.id
    for update of j skip locked
    limit greatest(1,least(coalesce(p_limit,30),30))
  ), claimed as (
    update nargis_growth_private.push_jobs_v1 j
      set state='leased',attempts=j.attempts+1,lease_token=gen_random_uuid(),
          lease_until=now()+interval '3 minutes'
    from due where j.id=due.id returning j.*
  )
  select c.id,c.lease_token,s.endpoint,s.p256dh,s.auth_key,c.payload
  from claimed c join nargis_growth_private.push_subscriptions_v1 s on s.id=c.subscription_id;
end $$;
revoke all on function public.push_worker_claim_v1(integer) from public,anon,authenticated;
grant execute on function public.push_worker_claim_v1(integer) to service_role;

create or replace function public.push_worker_finish_v1(p_id uuid,p_lease uuid,p_code integer)
returns boolean language plpgsql security invoker set search_path='' as $$
declare job record;
begin
  select * into job from nargis_growth_private.push_jobs_v1
  where id=p_id and lease_token=p_lease and state='leased' for update;
  if not found then return false; end if;

  if p_code in (404,410) then
    update nargis_growth_private.push_jobs_v1
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
    delete from nargis_growth_private.push_subscriptions_v1
      where id=job.subscription_id
        and updated_at<=job.lease_until-interval '3 minutes';
  elsif p_code between 200 and 299 then
    update nargis_growth_private.push_jobs_v1
      set state='sent',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
  elsif job.attempts>=8 or p_code in (400,401,403,413) then
    update nargis_growth_private.push_jobs_v1
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
  else
    update nargis_growth_private.push_jobs_v1
      set state='pending',
          next_attempt=now()+make_interval(mins=>power(2,least(job.attempts,8))::integer),
          lease_token=null,lease_until=null
      where id=p_id;
  end if;
  return true;
end $$;
revoke all on function public.push_worker_finish_v1(uuid,uuid,integer)
  from public,anon,authenticated;
grant execute on function public.push_worker_finish_v1(uuid,uuid,integer)
  to service_role;

create or replace function nargis_growth_private.kick_push_worker_v1()
returns bigint language plpgsql security definer set search_path='' as $$
declare worker_token text; worker_url text; request_id bigint;
begin
  if exists(select 1 from nargis_growth_private.push_config_v1)
     and not exists(
       select 1 from nargis_growth_private.push_jobs_v1
       where available_at<=now() and next_attempt<=now() and attempts<8
         and (state='pending' or (state='leased' and lease_until<=now()))
     ) then return null; end if;

  select decrypted_secret into worker_token from vault.decrypted_secrets
    where name='nargis-smart-push-worker-v1';
  if worker_token is null then raise exception 'worker token missing'; end if;
  select decrypted_secret into worker_url from vault.decrypted_secrets
    where name='nargis-smart-push-function-url-v1';
  if worker_url is null or worker_url !~ '^https://[a-z0-9-]+[.]supabase[.]co/functions/v1/nargis-smart-push-v1$'
    then raise exception 'push worker endpoint is not configured for this environment'; end if;

  select net.http_post(
    url:=worker_url,
    headers:=jsonb_build_object('Content-Type','application/json','X-Nargis-Worker',worker_token),
    body:='{}'::jsonb,timeout_milliseconds:=90000
  ) into request_id;
  return request_id;
end $$;

-- New moderation work is delivered to admins only, never to resident/merchant
-- subscriptions. The event key makes inserts and status transitions idempotent.
create function nargis_growth_private.admin_queue_notice_v3()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  v_title text;
  v_body text;
  v_destination text;
  v_category text:='moderation';
  v_event text;
  admin record;
begin
  if coalesce(new.status,'') not in ('pending','submitted','new') then return new; end if;
  if tg_op='UPDATE' and old.status is not distinct from new.status then return new; end if;

  case tg_table_name
    when 'businesses' then
      v_title:='نشاط جديد يحتاج المراجعة';
      v_destination:='#moderate/businesses/pending/0';
    when 'reports' then
      v_title:='بلاغ جديد يحتاج المراجعة';
      v_destination:='#moderate/reports/pending/0';
      v_category:='reports';
    when 'business_verifications' then
      v_title:='طلب توثيق جديد';
      v_destination:='#moderate/business_verifications/pending/0';
    when 'moderation_appeals' then
      v_title:='اعتراض جديد يحتاج المراجعة';
      v_destination:='#request-admin/moderation_appeals/pending/0';
    when 'account_requests' then
      v_title:='طلب حساب جديد يحتاج الإجراء';
      v_destination:='#request-admin/account_requests/pending/0';
    when 'community_posts' then
      v_title:='منشور جديد يحتاج المراجعة';
      v_destination:='#moderate/community_posts/all/0';
    when 'request_replies' then
      v_title:='رد جديد يحتاج المراجعة';
      v_destination:='#moderate/request_replies/all/0';
    when 'ad_merchant_requests_v2' then
      v_title:='طلب إعلان جديد من تاجر';
      v_destination:='#ads-admin';
    else return new;
  end case;

  v_event:='admin:'||tg_table_name||':'||new.id::text||':'||new.status;
  v_body:='يوجد عنصر جديد في قائمة الإدارة. افتح الإشعارات لمراجعته.';
  for admin in select user_id from public.admin_members loop
    insert into public.smart_notice_inbox_v1(
      recipient_id,app_role,event_key,title,body,destination,sound,available_at,category
    ) values(
      admin.user_id,'control',v_event,v_title,v_body,v_destination,true,now(),v_category
    )
    on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
  end loop;
  return new;
end $$;
revoke all on function nargis_growth_private.admin_queue_notice_v3() from public,anon,authenticated;

drop trigger if exists nargis_admin_queue_notice_v3 on public.businesses;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.businesses
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.reports;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.reports
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.business_verifications;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.business_verifications
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.moderation_appeals;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.moderation_appeals
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.account_requests;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.account_requests
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.community_posts;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.community_posts
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.request_replies;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.request_replies
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.ad_merchant_requests_v2;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.ad_merchant_requests_v2
  for each row execute function nargis_growth_private.admin_queue_notice_v3();

-- Cancel queued device deliveries as soon as a resident changes area or all of
-- a merchant's businesses leave the area that a notice targeted.
create function nargis_growth_private.cancel_stale_area_push_v3()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='profiles' and old.area_id is distinct from new.area_id then
    update nargis_growth_private.push_jobs_v1 j
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
    from public.smart_notice_inbox_v1 n
    where j.notice_id=n.id and n.recipient_id=new.id and n.app_role='resident'
      and n.target_area_id is not null and n.target_area_id is distinct from new.area_id
      and j.state in ('pending','leased');
  elsif tg_table_name='businesses' and old.area_id is distinct from new.area_id then
    update nargis_growth_private.push_jobs_v1 j
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
    from public.smart_notice_inbox_v1 n
    where j.notice_id=n.id and n.recipient_id=new.owner_id and n.app_role='business'
      and n.target_area_id is not null
      and not exists(
        select 1 from public.businesses b where b.owner_id=new.owner_id
          and b.area_id=n.target_area_id and b.deleted_at is null
      )
      and j.state in ('pending','leased');
  end if;
  return new;
end $$;
revoke all on function nargis_growth_private.cancel_stale_area_push_v3() from public,anon,authenticated;
drop trigger if exists nargis_cancel_stale_area_push_v3 on public.profiles;
create trigger nargis_cancel_stale_area_push_v3 after update of area_id on public.profiles
  for each row execute function nargis_growth_private.cancel_stale_area_push_v3();
drop trigger if exists nargis_cancel_stale_area_push_v3 on public.businesses;
create trigger nargis_cancel_stale_area_push_v3 after update of area_id on public.businesses
  for each row execute function nargis_growth_private.cancel_stale_area_push_v3();

commit;

  and o.id=substr(n.event_key,7)::uuid
  and b.area_id in ('n1','n2')
  and n.target_area_id is null;

update public.smart_notice_inbox_v1 n
set target_area_id=b.area_id
from public.ad_campaigns_v1 c join public.businesses b on b.id=c.business_id
where n.event_key like 'expiry:%'
  and c.id=substr(n.event_key,8)::uuid
  and b.area_id in ('n1','n2')
  and n.target_area_id is null;

-- Per-account, per-app delivery preferences. Core system/security notices
-- are never muted; inbox persistence is independent from push opt-in.
create table public.notification_delivery_preferences_v3 (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  app_role text not null check (app_role in ('resident','business','control')),
  muted_categories text[] not null default '{}',
  push_enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, app_role),
  constraint notification_delivery_preferences_v3_categories_check check (
    cardinality(muted_categories) <= 30
    and array_position(muted_categories, null) is null
    and muted_categories <@ array[
      'requests','replies','business_status','catalog','offers','ads',
      'loyalty','group_buying','moderation','reports','marketing'
    ]::text[]
  )
);
alter table public.notification_delivery_preferences_v3 enable row level security;
revoke all on public.notification_delivery_preferences_v3 from public, anon, authenticated;
grant select on public.notification_delivery_preferences_v3 to authenticated;
grant insert(user_id,app_role,muted_categories,push_enabled,updated_at),
      update(muted_categories,push_enabled,updated_at)
  on public.notification_delivery_preferences_v3 to authenticated;

create policy notification_delivery_preferences_v3_read
  on public.notification_delivery_preferences_v3 for select to authenticated
  using (user_id = (select auth.uid()));
create policy notification_delivery_preferences_v3_insert
  on public.notification_delivery_preferences_v3 for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      (app_role='resident' and exists(select 1 from public.profiles p where p.id=auth.uid()))
      or (app_role='business' and exists(select 1 from public.businesses b where b.owner_id=auth.uid() and b.deleted_at is null))
      or (app_role='control' and exists(select 1 from public.admin_members a where a.user_id=auth.uid()))
    )
  );
create policy notification_delivery_preferences_v3_update
  on public.notification_delivery_preferences_v3 for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      (app_role='resident' and exists(select 1 from public.profiles p where p.id=auth.uid()))
      or (app_role='business' and exists(select 1 from public.businesses b where b.owner_id=auth.uid() and b.deleted_at is null))
      or (app_role='control' and exists(select 1 from public.admin_members a where a.user_id=auth.uid()))
    )
  );
create policy notification_delivery_preferences_v3_session_guard
  on public.notification_delivery_preferences_v3 as restrictive for all to authenticated
  using ((select nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif((select auth.jwt())->>'session_id','')::uuid)
  )))
  with check ((select nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif((select auth.jwt())->>'session_id','')::uuid)
  )));

create function public.save_notification_delivery_preferences_v3(
  p_role text, p_muted_categories text[], p_push_enabled boolean
) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null
     or p_role not in ('resident','business','control')
     or p_muted_categories is null
     or p_push_enabled is null
     or cardinality(p_muted_categories)>30
     or array_position(p_muted_categories,null) is not null
     or not (p_muted_categories <@ array[
       'requests','replies','business_status','catalog','offers','ads',
       'loyalty','group_buying','moderation','reports','marketing'
     ]::text[])
  then raise exception 'invalid notification preferences' using errcode='22023'; end if;

  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid())
    then raise exception 'resident profile required' using errcode='42501'; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null)
    then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid())
    then raise exception 'admin membership required' using errcode='42501'; end if;

  insert into public.notification_delivery_preferences_v3
    (user_id,app_role,muted_categories,push_enabled,updated_at)
  values(auth.uid(),p_role,p_muted_categories,p_push_enabled,now())
  on conflict(user_id,app_role) do update
    set muted_categories=excluded.muted_categories,
        push_enabled=excluded.push_enabled,
        updated_at=now();
  return true;
end $$;
revoke all on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  from public,anon,authenticated;
grant execute on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  to authenticated;

-- Inbox visibility follows the user's current area. Historical records remain
-- stored, but a notification targeted to a previous area is no longer visible.
alter policy smart_notice_read_v1 on public.smart_notice_inbox_v1
  using (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  );
alter policy smart_notice_mark_v1 on public.smart_notice_inbox_v1
  using (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  )
  with check (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  );

-- The existing automatic events now receive explicit categories and area scope.
create or replace function nargis_growth_private.auto_notice_v1(
  p_user uuid,p_role text,p_key text,p_title text,p_body text,p_dest text,p_at timestamptz default now()
) returns void language plpgsql security definer set search_path='' as $$
declare
  v_area text;
  v_category text;
  v_entity uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text||':'||p_role,1));
  if (
    select count(*) from public.smart_notice_inbox_v1 n
    where n.recipient_id=p_user and n.app_role=p_role and n.event_key is not null
      and timezone('Africa/Cairo',n.available_at)::date=timezone('Africa/Cairo',p_at)::date
  )>=3 then return; end if;

  v_category:=case
    when p_key like 'request:%' then 'requests'
    when p_key like 'offer:%' then 'offers'
    when p_key like 'expiry:%' then 'ads'
    else 'system'
  end;
  if p_key like 'request:%' then
    v_entity:=substr(p_key,9)::uuid;
    select area_id into v_area from public.community_posts where id=v_entity;
  elsif p_key like 'offer:%' then
    v_entity:=substr(p_key,7)::uuid;
    select b.area_id into v_area from public.offers o join public.businesses b on b.id=o.business_id where o.id=v_entity;
  elsif p_key like 'expiry:%' then
    v_entity:=substr(p_key,8)::uuid;
    select b.area_id into v_area from public.ad_campaigns_v1 c join public.businesses b on b.id=c.business_id where c.id=v_entity;
  end if;

  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,event_key,title,body,destination,available_at,category,target_area_id
  ) values(
    p_user,p_role,p_key,p_title,p_body,p_dest,p_at,v_category,
    case when v_area in ('n1','n2') then v_area else null end
  )
  on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
end $$;
revoke all on function nargis_growth_private.auto_notice_v1(uuid,text,text,text,text,text,timestamptz)
  from public,anon,authenticated;

-- Manual broadcasts preserve their exact audience area in each inbox row.
create or replace function nargis_growth_private.broadcast_v2(
  p_audience text,p_area text,p_category text,p_title text,p_body text,p_sound boolean,
  p_destination text,p_send_at timestamptz,p_preview boolean,p_purpose text,p_image_path text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); cid uuid; n integer; people integer; devices integer; v_target uuid; v_at timestamptz;
begin
  perform nargis_private.require_active_session();
  if not nargis_growth_private.notice_can_send_v2()
    then raise exception 'broadcast permission required' using errcode='42501'; end if;
  if p_preview is null then raise exception 'explicit preview or send decision required' using errcode='22023'; end if;
  if p_audience is null or p_audience not in ('all','resident','business')
     or p_area is null or p_area not in ('all','n1','n2')
     or p_purpose is null or p_purpose not in ('general','marketing')
     or (p_category is not null and (
       (p_audience<>'business' and not(p_audience='resident' and p_purpose='marketing'))
       or not exists(select 1 from public.categories where id=p_category and business_enabled)
     ))
  then raise exception 'invalid audience'; end if;

  if p_destination is null then raise exception 'invalid destination' using errcode='22023'; end if;
  if p_destination not in ('#notices','#home','#offers-ui','#mine','#growth') then
    if p_destination !~ '^#(listing/(offer|product)|store|post)/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
       or p_audience<>'resident'
      then raise exception 'invalid destination' using errcode='22023'; end if;
    if p_destination not like '#post/%' and p_purpose<>'marketing'
      then raise exception 'marketing consent required' using errcode='22023'; end if;
    v_target:=regexp_replace(p_destination,'^.*/','')::uuid;
    v_at:=greatest(coalesce(p_send_at,now()),now());
    if not (case
      when p_destination like '#listing/offer/%' then exists(
        select 1 from public.offers o join public.businesses b on b.id=o.business_id
        where o.id=v_target and o.status='approved' and b.status='approved' and not b.paused
          and o.starts_at<=now() and o.ends_at>v_at
      )
      when p_destination like '#listing/product/%' then exists(
        select 1 from public.catalog_items i join public.businesses b on b.id=i.business_id
        where i.id=v_target and i.status='approved' and i.available and b.status='approved' and not b.paused
      )
      when p_destination like '#store/%' then exists(
        select 1 from public.businesses b where b.id=v_target and b.status='approved' and not b.paused
      )
      when p_destination like '#post/%' then exists(
        select 1 from public.community_posts p where p.id=v_target and p.status='approved' and not p.closed and p.expires_at>v_at
      )
      else false end)
    then raise exception 'destination unavailable' using errcode='22023'; end if;
  end if;

  select count(*),count(distinct recipient_id) into n,people
    from nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose);
  select count(*) into devices
    from nargis_growth_private.push_subscriptions_v1 s
    join nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose) a
      on a.recipient_id=s.user_id and a.app_role=s.app_role;
  if p_preview then return jsonb_build_object('recipients',n,'people',people,'devices',devices); end if;
  if n=0 then raise exception 'empty audience'; end if;
  if p_send_at is null or p_send_at<now()-interval '1 minute' or p_send_at>now()+interval '30 days'
    then raise exception 'invalid schedule'; end if;
  if p_image_path is not null and not exists(
    select 1 from nargis_growth_private.notice_images_v2 i
    join storage.objects o on o.bucket_id='nargis-notice-images-v2' and o.name=i.path
    where i.path=p_image_path and i.owner_id=uid
  ) then raise exception 'image unavailable'; end if;

  perform pg_advisory_xact_lock(20261210);
  if exists(
    select 1 from public.smart_broadcasts_v1
    where title=btrim(p_title) and body=btrim(p_body) and audience=p_audience and area=p_area
      and category_id is not distinct from p_category and purpose=p_purpose and created_at>now()-interval '1 hour'
  ) then raise exception 'duplicate broadcast'; end if;

  insert into public.smart_broadcasts_v1(
    created_by,title,body,audience,area,category_id,sound,destination,send_at,recipient_count,purpose,image_path
  ) values(
    uid,btrim(p_title),btrim(p_body),p_audience,p_area,p_category,p_sound,p_destination,
    greatest(p_send_at,now()),n,p_purpose,p_image_path
  ) returning id into cid;

  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,broadcast_id,title,body,destination,sound,available_at,
    purpose,category_id,image_path,category,target_area_id
  )
  select
    a.recipient_id,a.app_role,cid,btrim(p_title),btrim(p_body),
    case when a.app_role='business' and p_destination in ('#home','#offers-ui') then '#mine'
         when a.app_role='resident' and p_destination in ('#mine','#growth') then '#home'
         else p_destination end,
    p_sound,greatest(p_send_at,now()),p_purpose,p_category,p_image_path,
    case when p_purpose='marketing' then 'marketing' else 'system' end,
    case when p_area in ('n1','n2') then p_area else null end
  from nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose) a;
  get diagnostics n=row_count;
  update public.smart_broadcasts_v1 set recipient_count=n where id=cid;
  return jsonb_build_object('id',cid,'recipients',n,'people',people,'devices',devices);
end $$;
revoke all on function nargis_growth_private.broadcast_v2(text,text,text,text,text,boolean,text,timestamptz,boolean,text,text)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.broadcast_v2(text,text,text,text,text,boolean,text,timestamptz,boolean,text,text)
  to authenticated;

-- Re-registering an endpoint can only attach it to the current account and role.
-- A merchant may opt in while their business is pending so they can receive its
-- approval decision; audience broadcasts still use the existing approved filters.
create or replace function nargis_growth_private.push_register_v1(
  p_role text,p_endpoint text,p_p256dh text,p_auth text,p_enable boolean
) returns boolean
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); n integer;
begin
  perform nargis_private.require_active_session();
  if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
  if p_role is null or p_role not in ('resident','business','control')
     or p_endpoint is null or char_length(p_endpoint)>2048
     or p_endpoint !~ '^https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|[a-z0-9-]+[.]push[.]apple[.]com|[a-z0-9-]+[.]notify[.]windows[.]net)/[^[:space:]]+$'
     or p_enable is null
  then raise exception 'invalid subscription' using errcode='22023'; end if;

  perform pg_advisory_xact_lock(hashtextextended(uid::text||':'||p_role,20261210));
  perform pg_advisory_xact_lock(hashtextextended(p_endpoint,0));

  if not p_enable then
    delete from nargis_growth_private.push_subscriptions_v1
      where endpoint=p_endpoint and user_id=uid and app_role=p_role;
    return true;
  end if;

  if p_role='resident' and not exists(select 1 from public.profiles where id=uid)
    then raise exception 'profile required' using errcode='42501'; end if;
  if p_role='business' and not exists(
    select 1 from public.businesses where owner_id=uid and deleted_at is null
  ) then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists(
    select 1 from public.admin_members where user_id=uid
  ) then raise exception 'admin membership required' using errcode='42501'; end if;
  if not exists(select 1 from nargis_growth_private.push_config_v1)
    then raise exception 'push not initialized'; end if;
  if p_p256dh is null or p_auth is null
     or p_p256dh !~ '^[A-Za-z0-9_-]{87}$'
     or p_auth !~ '^[A-Za-z0-9_-]{22}$'
    then raise exception 'invalid keys' using errcode='22023'; end if;

  delete from nargis_growth_private.push_subscriptions_v1
    where endpoint=p_endpoint and (user_id<>uid or app_role<>p_role);
  if not exists(select 1 from nargis_growth_private.push_subscriptions_v1 where endpoint=p_endpoint) then
    select count(*) into n from nargis_growth_private.push_subscriptions_v1
      where user_id=uid and app_role=p_role;
    if n>=5 then raise exception 'device limit'; end if;
  end if;

  insert into nargis_growth_private.push_subscriptions_v1
    (user_id,app_role,endpoint,p256dh,auth_key)
  values(uid,p_role,p_endpoint,p_p256dh,p_auth)
  on conflict(endpoint) do update
    set user_id=excluded.user_id,app_role=excluded.app_role,
        p256dh=excluded.p256dh,auth_key=excluded.auth_key,updated_at=clock_timestamp();
  return true;
end $$;
revoke all on function nargis_growth_private.push_register_v1(text,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.push_register_v1(text,text,text,text,boolean)
  to authenticated;

create or replace function public.push_register_v1(
  p_role text,p_endpoint text,p_p256dh text default null,
  p_auth text default null,p_enable boolean default true
) returns boolean language sql security invoker set search_path='' as $$
  select nargis_growth_private.push_register_v1(p_role,p_endpoint,p_p256dh,p_auth,p_enable)
$$;
revoke all on function public.push_register_v1(text,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function public.push_register_v1(text,text,text,text,boolean)
  to authenticated;

create or replace function nargis_growth_private.open_smart_notice_v2(p_id uuid,p_role text)
returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null or p_role is null or p_role not in ('resident','business','control')
    then return false; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid())
    then return false; end if;
  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid())
    then return false; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null)
    then return false; end if;
  update public.smart_notice_inbox_v1
    set opened_at=coalesce(opened_at,now()),is_read=true
    where id=p_id and recipient_id=auth.uid() and app_role=p_role and available_at<=now()
      and (
        target_area_id is null or p_role='control'
        or (p_role='resident' and exists(
          select 1 from public.profiles p where p.id=auth.uid() and p.area_id=target_area_id
        ))
        or (p_role='business' and exists(
          select 1 from public.businesses b where b.owner_id=auth.uid() and b.area_id=target_area_id and b.deleted_at is null
        ))
      );
  get diagnostics n=row_count;
  return n=1;
end $$;
revoke all on function nargis_growth_private.open_smart_notice_v2(uuid,text)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.open_smart_notice_v2(uuid,text)
  to authenticated;
create or replace function public.open_smart_notice_v2(p_id uuid,p_role text)
returns boolean language sql security invoker set search_path='' as $$
  select nargis_growth_private.open_smart_notice_v2(p_id,p_role)
$$;
revoke all on function public.open_smart_notice_v2(uuid,text)
  from public,anon,authenticated;
grant execute on function public.open_smart_notice_v2(uuid,text)
  to authenticated;

-- A read receipt must not cancel an independent device-delivery attempt.
alter table nargis_growth_private.push_jobs_v1
  drop constraint push_jobs_v1_attempts_check;
alter table nargis_growth_private.push_jobs_v1
  add constraint push_jobs_v1_attempts_check check (attempts between 0 and 8);

create or replace function nargis_growth_private.push_enqueue_v1()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into nargis_growth_private.push_jobs_v1
    (subscription_id,source_key,notice_id,payload,available_at)
  select s.id,'smart:'||new.id,new.id,
    jsonb_build_object(
      'id',new.id,'title',new.title,'body',new.body,
      'destination',new.destination,'sound',new.sound,'image_path',new.image_path
    ),new.available_at
  from nargis_growth_private.push_subscriptions_v1 s
  left join public.notification_delivery_preferences_v3 p
    on p.user_id=s.user_id and p.app_role=s.app_role
  where s.user_id=new.recipient_id and s.app_role=new.app_role
    and coalesce(p.push_enabled,true)
    and (new.category='system' or not (new.category=any(coalesce(p.muted_categories,'{}'::text[]))))
  on conflict(subscription_id,source_key) do nothing;
  return new;
end $$;

create or replace function public.push_worker_claim_v1(p_limit integer default 30)
returns table(job_id uuid,lease_token uuid,endpoint text,p256dh text,auth_key text,payload jsonb)
language plpgsql security invoker set search_path='' as $$
begin
  -- Expire old jobs and jobs whose target area is no longer the user's area.
  update nargis_growth_private.push_jobs_v1 j set state='dead',finished_at=now(),
    lease_token=null,lease_until=null
  where j.state in ('pending','leased')
    and (
      j.available_at<now()-interval '7 days'
      or (j.attempts>=8 and coalesce(j.lease_until,now())<=now())
      or exists(
        select 1 from public.smart_notice_inbox_v1 n
        where n.id=j.notice_id and n.target_area_id is not null
          and (
            (n.app_role='resident' and not exists(
              select 1 from public.profiles p where p.id=n.recipient_id and p.area_id=n.target_area_id
            ))
            or (n.app_role='business' and not exists(
              select 1 from public.businesses b where b.owner_id=n.recipient_id
                and b.area_id=n.target_area_id and b.deleted_at is null
            ))
          )
      )
    );

  return query
  with due as (
    select j.id from nargis_growth_private.push_jobs_v1 j
    join nargis_growth_private.push_subscriptions_v1 s on s.id=j.subscription_id
    where j.available_at<=now() and j.next_attempt<=now() and j.attempts<8
      and (j.state='pending' or (j.state='leased' and j.lease_until<=now()))
      and not exists(
        select 1 from public.smart_notice_inbox_v1 n
        where n.id=j.notice_id and n.target_area_id is not null
          and (
            (n.app_role='resident' and not exists(
              select 1 from public.profiles p where p.id=n.recipient_id and p.area_id=n.target_area_id
            ))
            or (n.app_role='business' and not exists(
              select 1 from public.businesses b where b.owner_id=n.recipient_id
                and b.area_id=n.target_area_id and b.deleted_at is null
            ))
          )
      )
    order by j.available_at,j.id
    for update of j skip locked
    limit greatest(1,least(coalesce(p_limit,30),30))
  ), claimed as (
    update nargis_growth_private.push_jobs_v1 j
      set state='leased',attempts=j.attempts+1,lease_token=gen_random_uuid(),
          lease_until=now()+interval '3 minutes'
    from due where j.id=due.id returning j.*
  )
  select c.id,c.lease_token,s.endpoint,s.p256dh,s.auth_key,c.payload
  from claimed c join nargis_growth_private.push_subscriptions_v1 s on s.id=c.subscription_id;
end $$;
revoke all on function public.push_worker_claim_v1(integer) from public,anon,authenticated;
grant execute on function public.push_worker_claim_v1(integer) to service_role;

create or replace function public.push_worker_finish_v1(p_id uuid,p_lease uuid,p_code integer)
returns boolean language plpgsql security invoker set search_path='' as $$
declare job record;
begin
  select * into job from nargis_growth_private.push_jobs_v1
  where id=p_id and lease_token=p_lease and state='leased' for update;
  if not found then return false; end if;

  if p_code in (404,410) then
    update nargis_growth_private.push_jobs_v1
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
    delete from nargis_growth_private.push_subscriptions_v1
      where id=job.subscription_id
        and updated_at<=job.lease_until-interval '3 minutes';
  elsif p_code between 200 and 299 then
    update nargis_growth_private.push_jobs_v1
      set state='sent',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
  elsif job.attempts>=8 or p_code in (400,401,403,413) then
    update nargis_growth_private.push_jobs_v1
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
  else
    update nargis_growth_private.push_jobs_v1
      set state='pending',
          next_attempt=now()+make_interval(mins=>power(2,least(job.attempts,8))::integer),
          lease_token=null,lease_until=null
      where id=p_id;
  end if;
  return true;
end $$;
revoke all on function public.push_worker_finish_v1(uuid,uuid,integer)
  from public,anon,authenticated;
grant execute on function public.push_worker_finish_v1(uuid,uuid,integer)
  to service_role;

create or replace function nargis_growth_private.kick_push_worker_v1()
returns bigint language plpgsql security definer set search_path='' as $$
declare worker_token text; worker_url text; request_id bigint;
begin
  if exists(select 1 from nargis_growth_private.push_config_v1)
     and not exists(
       select 1 from nargis_growth_private.push_jobs_v1
       where available_at<=now() and next_attempt<=now() and attempts<8
         and (state='pending' or (state='leased' and lease_until<=now()))
     ) then return null; end if;

  select decrypted_secret into worker_token from vault.decrypted_secrets
    where name='nargis-smart-push-worker-v1';
  if worker_token is null then raise exception 'worker token missing'; end if;
  select decrypted_secret into worker_url from vault.decrypted_secrets
    where name='nargis-smart-push-function-url-v1';
  if worker_url is null or worker_url !~ '^https://[a-z0-9-]+[.]supabase[.]co/functions/v1/nargis-smart-push-v1$'
    then raise exception 'push worker endpoint is not configured for this environment'; end if;

  select net.http_post(
    url:=worker_url,
    headers:=jsonb_build_object('Content-Type','application/json','X-Nargis-Worker',worker_token),
    body:='{}'::jsonb,timeout_milliseconds:=90000
  ) into request_id;
  return request_id;
end $$;

-- New moderation work is delivered to admins only, never to resident/merchant
-- subscriptions. The event key makes inserts and status transitions idempotent.
create function nargis_growth_private.admin_queue_notice_v3()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  v_title text;
  v_body text;
  v_destination text;
  v_category text:='moderation';
  v_event text;
  admin record;
begin
  if coalesce(new.status,'') not in ('pending','submitted','new') then return new; end if;
  if tg_op='UPDATE' and old.status is not distinct from new.status then return new; end if;

  case tg_table_name
    when 'businesses' then
      v_title:='نشاط جديد يحتاج المراجعة';
      v_destination:='#moderate/businesses/pending/0';
    when 'reports' then
      v_title:='بلاغ جديد يحتاج المراجعة';
      v_destination:='#moderate/reports/pending/0';
      v_category:='reports';
    when 'business_verifications' then
      v_title:='طلب توثيق جديد';
      v_destination:='#moderate/business_verifications/pending/0';
    when 'moderation_appeals' then
      v_title:='اعتراض جديد يحتاج المراجعة';
      v_destination:='#request-admin/moderation_appeals/pending/0';
    when 'account_requests' then
      v_title:='طلب حساب جديد يحتاج الإجراء';
      v_destination:='#request-admin/account_requests/pending/0';
    when 'community_posts' then
      v_title:='منشور جديد يحتاج المراجعة';
      v_destination:='#moderate/community_posts/all/0';
    when 'request_replies' then
      v_title:='رد جديد يحتاج المراجعة';
      v_destination:='#moderate/request_replies/all/0';
    when 'ad_merchant_requests_v2' then
      v_title:='طلب إعلان جديد من تاجر';
      v_destination:='#ads-admin';
    else return new;
  end case;

  v_event:='admin:'||tg_table_name||':'||new.id::text||':'||new.status;
  v_body:='يوجد عنصر جديد في قائمة الإدارة. افتح الإشعارات لمراجعته.';
  for admin in select user_id from public.admin_members loop
    insert into public.smart_notice_inbox_v1(
      recipient_id,app_role,event_key,title,body,destination,sound,available_at,category
    ) values(
      admin.user_id,'control',v_event,v_title,v_body,v_destination,true,now(),v_category
    )
    on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
  end loop;
  return new;
end $$;
revoke all on function nargis_growth_private.admin_queue_notice_v3() from public,anon,authenticated;

drop trigger if exists nargis_admin_queue_notice_v3 on public.businesses;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.businesses
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.reports;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.reports
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.business_verifications;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.business_verifications
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.moderation_appeals;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.moderation_appeals
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.account_requests;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.account_requests
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.community_posts;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.community_posts
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.request_replies;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.request_replies
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.ad_merchant_requests_v2;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.ad_merchant_requests_v2
  for each row execute function nargis_growth_private.admin_queue_notice_v3();

-- Cancel queued device deliveries as soon as a resident changes area or all of
-- a merchant's businesses leave the area that a notice targeted.
create function nargis_growth_private.cancel_stale_area_push_v3()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='profiles' and old.area_id is distinct from new.area_id then
    update nargis_growth_private.push_jobs_v1 j
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
    from public.smart_notice_inbox_v1 n
    where j.notice_id=n.id and n.recipient_id=new.id and n.app_role='resident'
      and n.target_area_id is not null and n.target_area_id is distinct from new.area_id
      and j.state in ('pending','leased');
  elsif tg_table_name='businesses' and old.area_id is distinct from new.area_id then
    update nargis_growth_private.push_jobs_v1 j
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
    from public.smart_notice_inbox_v1 n
    where j.notice_id=n.id and n.recipient_id=new.owner_id and n.app_role='business'
      and n.target_area_id is not null
      and not exists(
        select 1 from public.businesses b where b.owner_id=new.owner_id
          and b.area_id=n.target_area_id and b.deleted_at is null
      )
      and j.state in ('pending','leased');
  end if;
  return new;
end $$;
revoke all on function nargis_growth_private.cancel_stale_area_push_v3() from public,anon,authenticated;
drop trigger if exists nargis_cancel_stale_area_push_v3 on public.profiles;
create trigger nargis_cancel_stale_area_push_v3 after update of area_id on public.profiles
  for each row execute function nargis_growth_private.cancel_stale_area_push_v3();
drop trigger if exists nargis_cancel_stale_area_push_v3 on public.businesses;
create trigger nargis_cancel_stale_area_push_v3 after update of area_id on public.businesses
  for each row execute function nargis_growth_private.cancel_stale_area_push_v3();

commit;

  and p.id=substr(n.event_key,9)::uuid
  and p.area_id in ('n1','n2')
  and n.target_area_id is null;

update public.smart_notice_inbox_v1 n
set target_area_id=b.area_id
from public.offers o join public.businesses b on b.id=o.business_id
where n.event_key like 'offer:%'
  and o.id=substr(n.event_key,7)::uuid
  and b.area_id in ('n1','n2')
  and n.target_area_id is null;

update public.smart_notice_inbox_v1 n
set target_area_id=b.area_id
from public.ad_campaigns_v1 c join public.businesses b on b.id=c.business_id
where n.event_key like 'expiry:%'
  and c.id=substr(n.event_key,8)::uuid
  and b.area_id in ('n1','n2')
  and n.target_area_id is null;

-- Per-account, per-app delivery preferences. Core system/security notices
-- are never muted; inbox persistence is independent from push opt-in.
create table public.notification_delivery_preferences_v3 (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  app_role text not null check (app_role in ('resident','business','control')),
  muted_categories text[] not null default '{}',
  push_enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, app_role),
  constraint notification_delivery_preferences_v3_categories_check check (
    cardinality(muted_categories) <= 30
    and array_position(muted_categories, null) is null
    and muted_categories <@ array[
      'requests','replies','business_status','catalog','offers','ads',
      'loyalty','group_buying','moderation','reports','marketing'
    ]::text[]
  )
);
alter table public.notification_delivery_preferences_v3 enable row level security;
revoke all on public.notification_delivery_preferences_v3 from public, anon, authenticated;
grant select on public.notification_delivery_preferences_v3 to authenticated;
grant insert(user_id,app_role,muted_categories,push_enabled,updated_at),
      update(muted_categories,push_enabled,updated_at)
  on public.notification_delivery_preferences_v3 to authenticated;

create policy notification_delivery_preferences_v3_read
  on public.notification_delivery_preferences_v3 for select to authenticated
  using (user_id = (select auth.uid()));
create policy notification_delivery_preferences_v3_insert
  on public.notification_delivery_preferences_v3 for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      (app_role='resident' and exists(select 1 from public.profiles p where p.id=auth.uid()))
      or (app_role='business' and exists(select 1 from public.businesses b where b.owner_id=auth.uid() and b.deleted_at is null))
      or (app_role='control' and exists(select 1 from public.admin_members a where a.user_id=auth.uid()))
    )
  );
create policy notification_delivery_preferences_v3_update
  on public.notification_delivery_preferences_v3 for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      (app_role='resident' and exists(select 1 from public.profiles p where p.id=auth.uid()))
      or (app_role='business' and exists(select 1 from public.businesses b where b.owner_id=auth.uid() and b.deleted_at is null))
      or (app_role='control' and exists(select 1 from public.admin_members a where a.user_id=auth.uid()))
    )
  );
create policy notification_delivery_preferences_v3_session_guard
  on public.notification_delivery_preferences_v3 as restrictive for all to authenticated
  using ((select nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif((select auth.jwt())->>'session_id','')::uuid)
  )))
  with check ((select nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif((select auth.jwt())->>'session_id','')::uuid)
  )));

create function public.save_notification_delivery_preferences_v3(
  p_role text, p_muted_categories text[], p_push_enabled boolean
) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null
     or p_role not in ('resident','business','control')
     or p_muted_categories is null
     or p_push_enabled is null
     or cardinality(p_muted_categories)>30
     or array_position(p_muted_categories,null) is not null
     or not (p_muted_categories <@ array[
       'requests','replies','business_status','catalog','offers','ads',
       'loyalty','group_buying','moderation','reports','marketing'
     ]::text[])
  then raise exception 'invalid notification preferences' using errcode='22023'; end if;

  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid())
    then raise exception 'resident profile required' using errcode='42501'; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null)
    then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid())
    then raise exception 'admin membership required' using errcode='42501'; end if;

  insert into public.notification_delivery_preferences_v3
    (user_id,app_role,muted_categories,push_enabled,updated_at)
  values(auth.uid(),p_role,p_muted_categories,p_push_enabled,now())
  on conflict(user_id,app_role) do update
    set muted_categories=excluded.muted_categories,
        push_enabled=excluded.push_enabled,
        updated_at=now();
  return true;
end $$;
revoke all on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  from public,anon,authenticated;
grant execute on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  to authenticated;

-- Inbox visibility follows the user's current area. Historical records remain
-- stored, but a notification targeted to a previous area is no longer visible.
alter policy smart_notice_read_v1 on public.smart_notice_inbox_v1
  using (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  );
alter policy smart_notice_mark_v1 on public.smart_notice_inbox_v1
  using (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  )
  with check (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  );

-- The existing automatic events now receive explicit categories and area scope.
create or replace function nargis_growth_private.auto_notice_v1(
  p_user uuid,p_role text,p_key text,p_title text,p_body text,p_dest text,p_at timestamptz default now()
) returns void language plpgsql security definer set search_path='' as $$
declare
  v_area text;
  v_category text;
  v_entity uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text||':'||p_role,1));
  if (
    select count(*) from public.smart_notice_inbox_v1 n
    where n.recipient_id=p_user and n.app_role=p_role and n.event_key is not null
      and timezone('Africa/Cairo',n.available_at)::date=timezone('Africa/Cairo',p_at)::date
  )>=3 then return; end if;

  v_category:=case
    when p_key like 'request:%' then 'requests'
    when p_key like 'offer:%' then 'offers'
    when p_key like 'expiry:%' then 'ads'
    else 'system'
  end;
  if p_key like 'request:%' then
    v_entity:=substr(p_key,9)::uuid;
    select area_id into v_area from public.community_posts where id=v_entity;
  elsif p_key like 'offer:%' then
    v_entity:=substr(p_key,7)::uuid;
    select b.area_id into v_area from public.offers o join public.businesses b on b.id=o.business_id where o.id=v_entity;
  elsif p_key like 'expiry:%' then
    v_entity:=substr(p_key,8)::uuid;
    select b.area_id into v_area from public.ad_campaigns_v1 c join public.businesses b on b.id=c.business_id where c.id=v_entity;
  end if;

  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,event_key,title,body,destination,available_at,category,target_area_id
  ) values(
    p_user,p_role,p_key,p_title,p_body,p_dest,p_at,v_category,
    case when v_area in ('n1','n2') then v_area else null end
  )
  on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
end $$;
revoke all on function nargis_growth_private.auto_notice_v1(uuid,text,text,text,text,text,timestamptz)
  from public,anon,authenticated;

-- Manual broadcasts preserve their exact audience area in each inbox row.
create or replace function nargis_growth_private.broadcast_v2(
  p_audience text,p_area text,p_category text,p_title text,p_body text,p_sound boolean,
  p_destination text,p_send_at timestamptz,p_preview boolean,p_purpose text,p_image_path text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); cid uuid; n integer; people integer; devices integer; v_target uuid; v_at timestamptz;
begin
  perform nargis_private.require_active_session();
  if not nargis_growth_private.notice_can_send_v2()
    then raise exception 'broadcast permission required' using errcode='42501'; end if;
  if p_preview is null then raise exception 'explicit preview or send decision required' using errcode='22023'; end if;
  if p_audience is null or p_audience not in ('all','resident','business')
     or p_area is null or p_area not in ('all','n1','n2')
     or p_purpose is null or p_purpose not in ('general','marketing')
     or (p_category is not null and (
       (p_audience<>'business' and not(p_audience='resident' and p_purpose='marketing'))
       or not exists(select 1 from public.categories where id=p_category and business_enabled)
     ))
  then raise exception 'invalid audience'; end if;

  if p_destination is null then raise exception 'invalid destination' using errcode='22023'; end if;
  if p_destination not in ('#notices','#home','#offers-ui','#mine','#growth') then
    if p_destination !~ '^#(listing/(offer|product)|store|post)/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
       or p_audience<>'resident'
      then raise exception 'invalid destination' using errcode='22023'; end if;
    if p_destination not like '#post/%' and p_purpose<>'marketing'
      then raise exception 'marketing consent required' using errcode='22023'; end if;
    v_target:=regexp_replace(p_destination,'^.*/','')::uuid;
    v_at:=greatest(coalesce(p_send_at,now()),now());
    if not (case
      when p_destination like '#listing/offer/%' then exists(
        select 1 from public.offers o join public.businesses b on b.id=o.business_id
        where o.id=v_target and o.status='approved' and b.status='approved' and not b.paused
          and o.starts_at<=now() and o.ends_at>v_at
      )
      when p_destination like '#listing/product/%' then exists(
        select 1 from public.catalog_items i join public.businesses b on b.id=i.business_id
        where i.id=v_target and i.status='approved' and i.available and b.status='approved' and not b.paused
      )
      when p_destination like '#store/%' then exists(
        select 1 from public.businesses b where b.id=v_target and b.status='approved' and not b.paused
      )
      when p_destination like '#post/%' then exists(
        select 1 from public.community_posts p where p.id=v_target and p.status='approved' and not p.closed and p.expires_at>v_at
      )
      else false end)
    then raise exception 'destination unavailable' using errcode='22023'; end if;
  end if;

  select count(*),count(distinct recipient_id) into n,people
    from nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose);
  select count(*) into devices
    from nargis_growth_private.push_subscriptions_v1 s
    join nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose) a
      on a.recipient_id=s.user_id and a.app_role=s.app_role;
  if p_preview then return jsonb_build_object('recipients',n,'people',people,'devices',devices); end if;
  if n=0 then raise exception 'empty audience'; end if;
  if p_send_at is null or p_send_at<now()-interval '1 minute' or p_send_at>now()+interval '30 days'
    then raise exception 'invalid schedule'; end if;
  if p_image_path is not null and not exists(
    select 1 from nargis_growth_private.notice_images_v2 i
    join storage.objects o on o.bucket_id='nargis-notice-images-v2' and o.name=i.path
    where i.path=p_image_path and i.owner_id=uid
  ) then raise exception 'image unavailable'; end if;

  perform pg_advisory_xact_lock(20261210);
  if exists(
    select 1 from public.smart_broadcasts_v1
    where title=btrim(p_title) and body=btrim(p_body) and audience=p_audience and area=p_area
      and category_id is not distinct from p_category and purpose=p_purpose and created_at>now()-interval '1 hour'
  ) then raise exception 'duplicate broadcast'; end if;

  insert into public.smart_broadcasts_v1(
    created_by,title,body,audience,area,category_id,sound,destination,send_at,recipient_count,purpose,image_path
  ) values(
    uid,btrim(p_title),btrim(p_body),p_audience,p_area,p_category,p_sound,p_destination,
    greatest(p_send_at,now()),n,p_purpose,p_image_path
  ) returning id into cid;

  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,broadcast_id,title,body,destination,sound,available_at,
    purpose,category_id,image_path,category,target_area_id
  )
  select
    a.recipient_id,a.app_role,cid,btrim(p_title),btrim(p_body),
    case when a.app_role='business' and p_destination in ('#home','#offers-ui') then '#mine'
         when a.app_role='resident' and p_destination in ('#mine','#growth') then '#home'
         else p_destination end,
    p_sound,greatest(p_send_at,now()),p_purpose,p_category,p_image_path,
    case when p_purpose='marketing' then 'marketing' else 'system' end,
    case when p_area in ('n1','n2') then p_area else null end
  from nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose) a;
  get diagnostics n=row_count;
  update public.smart_broadcasts_v1 set recipient_count=n where id=cid;
  return jsonb_build_object('id',cid,'recipients',n,'people',people,'devices',devices);
end $$;
revoke all on function nargis_growth_private.broadcast_v2(text,text,text,text,text,boolean,text,timestamptz,boolean,text,text)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.broadcast_v2(text,text,text,text,text,boolean,text,timestamptz,boolean,text,text)
  to authenticated;

-- Re-registering an endpoint can only attach it to the current account and role.
-- A merchant may opt in while their business is pending so they can receive its
-- approval decision; audience broadcasts still use the existing approved filters.
create or replace function nargis_growth_private.push_register_v1(
  p_role text,p_endpoint text,p_p256dh text,p_auth text,p_enable boolean
) returns boolean
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); n integer;
begin
  perform nargis_private.require_active_session();
  if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
  if p_role is null or p_role not in ('resident','business','control')
     or p_endpoint is null or char_length(p_endpoint)>2048
     or p_endpoint !~ '^https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|[a-z0-9-]+[.]push[.]apple[.]com|[a-z0-9-]+[.]notify[.]windows[.]net)/[^[:space:]]+$'
     or p_enable is null
  then raise exception 'invalid subscription' using errcode='22023'; end if;

  perform pg_advisory_xact_lock(hashtextextended(uid::text||':'||p_role,20261210));
  perform pg_advisory_xact_lock(hashtextextended(p_endpoint,0));

  if not p_enable then
    delete from nargis_growth_private.push_subscriptions_v1
      where endpoint=p_endpoint and user_id=uid and app_role=p_role;
    return true;
  end if;

  if p_role='resident' and not exists(select 1 from public.profiles where id=uid)
    then raise exception 'profile required' using errcode='42501'; end if;
  if p_role='business' and not exists(
    select 1 from public.businesses where owner_id=uid and deleted_at is null
  ) then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists(
    select 1 from public.admin_members where user_id=uid
  ) then raise exception 'admin membership required' using errcode='42501'; end if;
  if not exists(select 1 from nargis_growth_private.push_config_v1)
    then raise exception 'push not initialized'; end if;
  if p_p256dh is null or p_auth is null
     or p_p256dh !~ '^[A-Za-z0-9_-]{87}$'
     or p_auth !~ '^[A-Za-z0-9_-]{22}$'
    then raise exception 'invalid keys' using errcode='22023'; end if;

  delete from nargis_growth_private.push_subscriptions_v1
    where endpoint=p_endpoint and (user_id<>uid or app_role<>p_role);
  if not exists(select 1 from nargis_growth_private.push_subscriptions_v1 where endpoint=p_endpoint) then
    select count(*) into n from nargis_growth_private.push_subscriptions_v1
      where user_id=uid and app_role=p_role;
    if n>=5 then raise exception 'device limit'; end if;
  end if;

  insert into nargis_growth_private.push_subscriptions_v1
    (user_id,app_role,endpoint,p256dh,auth_key)
  values(uid,p_role,p_endpoint,p_p256dh,p_auth)
  on conflict(endpoint) do update
    set user_id=excluded.user_id,app_role=excluded.app_role,
        p256dh=excluded.p256dh,auth_key=excluded.auth_key,updated_at=clock_timestamp();
  return true;
end $$;
revoke all on function nargis_growth_private.push_register_v1(text,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.push_register_v1(text,text,text,text,boolean)
  to authenticated;

create or replace function public.push_register_v1(
  p_role text,p_endpoint text,p_p256dh text default null,
  p_auth text default null,p_enable boolean default true
) returns boolean language sql security invoker set search_path='' as $$
  select nargis_growth_private.push_register_v1(p_role,p_endpoint,p_p256dh,p_auth,p_enable)
$$;
revoke all on function public.push_register_v1(text,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function public.push_register_v1(text,text,text,text,boolean)
  to authenticated;

create or replace function nargis_growth_private.open_smart_notice_v2(p_id uuid,p_role text)
returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null or p_role is null or p_role not in ('resident','business','control')
    then return false; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid())
    then return false; end if;
  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid())
    then return false; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null)
    then return false; end if;
  update public.smart_notice_inbox_v1
    set opened_at=coalesce(opened_at,now()),is_read=true
    where id=p_id and recipient_id=auth.uid() and app_role=p_role and available_at<=now()
      and (
        target_area_id is null or p_role='control'
        or (p_role='resident' and exists(
          select 1 from public.profiles p where p.id=auth.uid() and p.area_id=target_area_id
        ))
        or (p_role='business' and exists(
          select 1 from public.businesses b where b.owner_id=auth.uid() and b.area_id=target_area_id and b.deleted_at is null
        ))
      );
  get diagnostics n=row_count;
  return n=1;
end $$;
revoke all on function nargis_growth_private.open_smart_notice_v2(uuid,text)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.open_smart_notice_v2(uuid,text)
  to authenticated;
create or replace function public.open_smart_notice_v2(p_id uuid,p_role text)
returns boolean language sql security invoker set search_path='' as $$
  select nargis_growth_private.open_smart_notice_v2(p_id,p_role)
$$;
revoke all on function public.open_smart_notice_v2(uuid,text)
  from public,anon,authenticated;
grant execute on function public.open_smart_notice_v2(uuid,text)
  to authenticated;

-- A read receipt must not cancel an independent device-delivery attempt.
alter table nargis_growth_private.push_jobs_v1
  drop constraint push_jobs_v1_attempts_check;
alter table nargis_growth_private.push_jobs_v1
  add constraint push_jobs_v1_attempts_check check (attempts between 0 and 8);

create or replace function nargis_growth_private.push_enqueue_v1()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into nargis_growth_private.push_jobs_v1
    (subscription_id,source_key,notice_id,payload,available_at)
  select s.id,'smart:'||new.id,new.id,
    jsonb_build_object(
      'id',new.id,'title',new.title,'body',new.body,
      'destination',new.destination,'sound',new.sound,'image_path',new.image_path
    ),new.available_at
  from nargis_growth_private.push_subscriptions_v1 s
  left join public.notification_delivery_preferences_v3 p
    on p.user_id=s.user_id and p.app_role=s.app_role
  where s.user_id=new.recipient_id and s.app_role=new.app_role
    and coalesce(p.push_enabled,true)
    and (new.category='system' or not (new.category=any(coalesce(p.muted_categories,'{}'::text[]))))
  on conflict(subscription_id,source_key) do nothing;
  return new;
end $$;

create or replace function public.push_worker_claim_v1(p_limit integer default 30)
returns table(job_id uuid,lease_token uuid,endpoint text,p256dh text,auth_key text,payload jsonb)
language plpgsql security invoker set search_path='' as $$
begin
  -- Expire old jobs and jobs whose target area is no longer the user's area.
  update nargis_growth_private.push_jobs_v1 j set state='dead',finished_at=now(),
    lease_token=null,lease_until=null
  where j.state in ('pending','leased')
    and (
      j.available_at<now()-interval '7 days'
      or (j.attempts>=8 and coalesce(j.lease_until,now())<=now())
      or exists(
        select 1 from public.smart_notice_inbox_v1 n
        where n.id=j.notice_id and n.target_area_id is not null
          and (
            (n.app_role='resident' and not exists(
              select 1 from public.profiles p where p.id=n.recipient_id and p.area_id=n.target_area_id
            ))
            or (n.app_role='business' and not exists(
              select 1 from public.businesses b where b.owner_id=n.recipient_id
                and b.area_id=n.target_area_id and b.deleted_at is null
            ))
          )
      )
    );

  return query
  with due as (
    select j.id from nargis_growth_private.push_jobs_v1 j
    join nargis_growth_private.push_subscriptions_v1 s on s.id=j.subscription_id
    where j.available_at<=now() and j.next_attempt<=now() and j.attempts<8
      and (j.state='pending' or (j.state='leased' and j.lease_until<=now()))
      and not exists(
        select 1 from public.smart_notice_inbox_v1 n
        where n.id=j.notice_id and n.target_area_id is not null
          and (
            (n.app_role='resident' and not exists(
              select 1 from public.profiles p where p.id=n.recipient_id and p.area_id=n.target_area_id
            ))
            or (n.app_role='business' and not exists(
              select 1 from public.businesses b where b.owner_id=n.recipient_id
                and b.area_id=n.target_area_id and b.deleted_at is null
            ))
          )
      )
    order by j.available_at,j.id
    for update of j skip locked
    limit greatest(1,least(coalesce(p_limit,30),30))
  ), claimed as (
    update nargis_growth_private.push_jobs_v1 j
      set state='leased',attempts=j.attempts+1,lease_token=gen_random_uuid(),
          lease_until=now()+interval '3 minutes'
    from due where j.id=due.id returning j.*
  )
  select c.id,c.lease_token,s.endpoint,s.p256dh,s.auth_key,c.payload
  from claimed c join nargis_growth_private.push_subscriptions_v1 s on s.id=c.subscription_id;
end $$;
revoke all on function public.push_worker_claim_v1(integer) from public,anon,authenticated;
grant execute on function public.push_worker_claim_v1(integer) to service_role;

create or replace function public.push_worker_finish_v1(p_id uuid,p_lease uuid,p_code integer)
returns boolean language plpgsql security invoker set search_path='' as $$
declare job record;
begin
  select * into job from nargis_growth_private.push_jobs_v1
  where id=p_id and lease_token=p_lease and state='leased' for update;
  if not found then return false; end if;

  if p_code in (404,410) then
    update nargis_growth_private.push_jobs_v1
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
    delete from nargis_growth_private.push_subscriptions_v1
      where id=job.subscription_id
        and updated_at<=job.lease_until-interval '3 minutes';
  elsif p_code between 200 and 299 then
    update nargis_growth_private.push_jobs_v1
      set state='sent',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
  elsif job.attempts>=8 or p_code in (400,401,403,413) then
    update nargis_growth_private.push_jobs_v1
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
  else
    update nargis_growth_private.push_jobs_v1
      set state='pending',
          next_attempt=now()+make_interval(mins=>power(2,least(job.attempts,8))::integer),
          lease_token=null,lease_until=null
      where id=p_id;
  end if;
  return true;
end $$;
revoke all on function public.push_worker_finish_v1(uuid,uuid,integer)
  from public,anon,authenticated;
grant execute on function public.push_worker_finish_v1(uuid,uuid,integer)
  to service_role;

create or replace function nargis_growth_private.kick_push_worker_v1()
returns bigint language plpgsql security definer set search_path='' as $$
declare worker_token text; worker_url text; request_id bigint;
begin
  if exists(select 1 from nargis_growth_private.push_config_v1)
     and not exists(
       select 1 from nargis_growth_private.push_jobs_v1
       where available_at<=now() and next_attempt<=now() and attempts<8
         and (state='pending' or (state='leased' and lease_until<=now()))
     ) then return null; end if;

  select decrypted_secret into worker_token from vault.decrypted_secrets
    where name='nargis-smart-push-worker-v1';
  if worker_token is null then raise exception 'worker token missing'; end if;
  select decrypted_secret into worker_url from vault.decrypted_secrets
    where name='nargis-smart-push-function-url-v1';
  if worker_url is null or worker_url !~ '^https://[a-z0-9-]+[.]supabase[.]co/functions/v1/nargis-smart-push-v1$'
    then raise exception 'push worker endpoint is not configured for this environment'; end if;

  select net.http_post(
    url:=worker_url,
    headers:=jsonb_build_object('Content-Type','application/json','X-Nargis-Worker',worker_token),
    body:='{}'::jsonb,timeout_milliseconds:=90000
  ) into request_id;
  return request_id;
end $$;

-- New moderation work is delivered to admins only, never to resident/merchant
-- subscriptions. The event key makes inserts and status transitions idempotent.
create function nargis_growth_private.admin_queue_notice_v3()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  v_title text;
  v_body text;
  v_destination text;
  v_category text:='moderation';
  v_event text;
  admin record;
begin
  if coalesce(new.status,'') not in ('pending','submitted','new') then return new; end if;
  if tg_op='UPDATE' and old.status is not distinct from new.status then return new; end if;

  case tg_table_name
    when 'businesses' then
      v_title:='نشاط جديد يحتاج المراجعة';
      v_destination:='#moderate/businesses/pending/0';
    when 'reports' then
      v_title:='بلاغ جديد يحتاج المراجعة';
      v_destination:='#moderate/reports/pending/0';
      v_category:='reports';
    when 'business_verifications' then
      v_title:='طلب توثيق جديد';
      v_destination:='#moderate/business_verifications/pending/0';
    when 'moderation_appeals' then
      v_title:='اعتراض جديد يحتاج المراجعة';
      v_destination:='#request-admin/moderation_appeals/pending/0';
    when 'account_requests' then
      v_title:='طلب حساب جديد يحتاج الإجراء';
      v_destination:='#request-admin/account_requests/pending/0';
    when 'community_posts' then
      v_title:='منشور جديد يحتاج المراجعة';
      v_destination:='#moderate/community_posts/all/0';
    when 'request_replies' then
      v_title:='رد جديد يحتاج المراجعة';
      v_destination:='#moderate/request_replies/all/0';
    when 'ad_merchant_requests_v2' then
      v_title:='طلب إعلان جديد من تاجر';
      v_destination:='#ads-admin';
    else return new;
  end case;

  v_event:='admin:'||tg_table_name||':'||new.id::text||':'||new.status;
  v_body:='يوجد عنصر جديد في قائمة الإدارة. افتح الإشعارات لمراجعته.';
  for admin in select user_id from public.admin_members loop
    insert into public.smart_notice_inbox_v1(
      recipient_id,app_role,event_key,title,body,destination,sound,available_at,category
    ) values(
      admin.user_id,'control',v_event,v_title,v_body,v_destination,true,now(),v_category
    )
    on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
  end loop;
  return new;
end $$;
revoke all on function nargis_growth_private.admin_queue_notice_v3() from public,anon,authenticated;

drop trigger if exists nargis_admin_queue_notice_v3 on public.businesses;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.businesses
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.reports;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.reports
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.business_verifications;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.business_verifications
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.moderation_appeals;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.moderation_appeals
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.account_requests;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.account_requests
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.community_posts;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.community_posts
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.request_replies;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.request_replies
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.ad_merchant_requests_v2;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.ad_merchant_requests_v2
  for each row execute function nargis_growth_private.admin_queue_notice_v3();

-- Cancel queued device deliveries as soon as a resident changes area or all of
-- a merchant's businesses leave the area that a notice targeted.
create function nargis_growth_private.cancel_stale_area_push_v3()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='profiles' and old.area_id is distinct from new.area_id then
    update nargis_growth_private.push_jobs_v1 j
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
    from public.smart_notice_inbox_v1 n
    where j.notice_id=n.id and n.recipient_id=new.id and n.app_role='resident'
      and n.target_area_id is not null and n.target_area_id is distinct from new.area_id
      and j.state in ('pending','leased');
  elsif tg_table_name='businesses' and old.area_id is distinct from new.area_id then
    update nargis_growth_private.push_jobs_v1 j
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
    from public.smart_notice_inbox_v1 n
    where j.notice_id=n.id and n.recipient_id=new.owner_id and n.app_role='business'
      and n.target_area_id is not null
      and not exists(
        select 1 from public.businesses b where b.owner_id=new.owner_id
          and b.area_id=n.target_area_id and b.deleted_at is null
      )
      and j.state in ('pending','leased');
  end if;
  return new;
end $$;
revoke all on function nargis_growth_private.cancel_stale_area_push_v3() from public,anon,authenticated;
drop trigger if exists nargis_cancel_stale_area_push_v3 on public.profiles;
create trigger nargis_cancel_stale_area_push_v3 after update of area_id on public.profiles
  for each row execute function nargis_growth_private.cancel_stale_area_push_v3();
drop trigger if exists nargis_cancel_stale_area_push_v3 on public.businesses;
create trigger nargis_cancel_stale_area_push_v3 after update of area_id on public.businesses
  for each row execute function nargis_growth_private.cancel_stale_area_push_v3();

commit;

  and c.id=substr(n.event_key,8)::uuid
  and b.area_id in ('n1','n2')
  and n.target_area_id is null;

-- Per-account, per-app delivery preferences. Core system/security notices
-- are never muted; inbox persistence is independent from push opt-in.
create table public.notification_delivery_preferences_v3 (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  app_role text not null check (app_role in ('resident','business','control')),
  muted_categories text[] not null default '{}',
  push_enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, app_role),
  constraint notification_delivery_preferences_v3_categories_check check (
    cardinality(muted_categories) <= 30
    and array_position(muted_categories, null) is null
    and muted_categories <@ array[
      'requests','replies','business_status','catalog','offers','ads',
      'loyalty','group_buying','moderation','reports','marketing'
    ]::text[]
  )
);
alter table public.notification_delivery_preferences_v3 enable row level security;
revoke all on public.notification_delivery_preferences_v3 from public, anon, authenticated;
grant select on public.notification_delivery_preferences_v3 to authenticated;
grant insert(user_id,app_role,muted_categories,push_enabled,updated_at),
      update(muted_categories,push_enabled,updated_at)
  on public.notification_delivery_preferences_v3 to authenticated;

create policy notification_delivery_preferences_v3_read
  on public.notification_delivery_preferences_v3 for select to authenticated
  using (user_id = (select auth.uid()));
create policy notification_delivery_preferences_v3_insert
  on public.notification_delivery_preferences_v3 for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      (app_role='resident' and exists(select 1 from public.profiles p where p.id=auth.uid()))
      or (app_role='business' and exists(select 1 from public.businesses b where b.owner_id=auth.uid() and b.deleted_at is null))
      or (app_role='control' and exists(select 1 from public.admin_members a where a.user_id=auth.uid()))
    )
  );
create policy notification_delivery_preferences_v3_update
  on public.notification_delivery_preferences_v3 for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      (app_role='resident' and exists(select 1 from public.profiles p where p.id=auth.uid()))
      or (app_role='business' and exists(select 1 from public.businesses b where b.owner_id=auth.uid() and b.deleted_at is null))
      or (app_role='control' and exists(select 1 from public.admin_members a where a.user_id=auth.uid()))
    )
  );
create policy notification_delivery_preferences_v3_session_guard
  on public.notification_delivery_preferences_v3 as restrictive for all to authenticated
  using ((select nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif((select auth.jwt())->>'session_id','')::uuid)
  )))
  with check ((select nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif((select auth.jwt())->>'session_id','')::uuid)
  )));

create function public.save_notification_delivery_preferences_v3(
  p_role text, p_muted_categories text[], p_push_enabled boolean
) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null
     or p_role not in ('resident','business','control')
     or p_muted_categories is null
     or p_push_enabled is null
     or cardinality(p_muted_categories)>30
     or array_position(p_muted_categories,null) is not null
     or not (p_muted_categories <@ array[
       'requests','replies','business_status','catalog','offers','ads',
       'loyalty','group_buying','moderation','reports','marketing'
     ]::text[])
  then raise exception 'invalid notification preferences' using errcode='22023'; end if;

  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid())
    then raise exception 'resident profile required' using errcode='42501'; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null)
    then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid())
    then raise exception 'admin membership required' using errcode='42501'; end if;

  insert into public.notification_delivery_preferences_v3
    (user_id,app_role,muted_categories,push_enabled,updated_at)
  values(auth.uid(),p_role,p_muted_categories,p_push_enabled,now())
  on conflict(user_id,app_role) do update
    set muted_categories=excluded.muted_categories,
        push_enabled=excluded.push_enabled,
        updated_at=now();
  return true;
end $$;
revoke all on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  from public,anon,authenticated;
grant execute on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  to authenticated;

-- Inbox visibility follows the user's current area. Historical records remain
-- stored, but a notification targeted to a previous area is no longer visible.
alter policy smart_notice_read_v1 on public.smart_notice_inbox_v1
  using (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  );
alter policy smart_notice_mark_v1 on public.smart_notice_inbox_v1
  using (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  )
  with check (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  );

-- The existing automatic events now receive explicit categories and area scope.
create or replace function nargis_growth_private.auto_notice_v1(
  p_user uuid,p_role text,p_key text,p_title text,p_body text,p_dest text,p_at timestamptz default now()
) returns void language plpgsql security definer set search_path='' as $$
declare
  v_area text;
  v_category text;
  v_entity uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text||':'||p_role,1));
  if (
    select count(*) from public.smart_notice_inbox_v1 n
    where n.recipient_id=p_user and n.app_role=p_role and n.event_key is not null
      and timezone('Africa/Cairo',n.available_at)::date=timezone('Africa/Cairo',p_at)::date
  )>=3 then return; end if;

  v_category:=case
    when p_key like 'request:%' then 'requests'
    when p_key like 'offer:%' then 'offers'
    when p_key like 'expiry:%' then 'ads'
    else 'system'
  end;
  if p_key like 'request:%' then
    v_entity:=substr(p_key,9)::uuid;
    select area_id into v_area from public.community_posts where id=v_entity;
  elsif p_key like 'offer:%' then
    v_entity:=substr(p_key,7)::uuid;
    select b.area_id into v_area from public.offers o join public.businesses b on b.id=o.business_id where o.id=v_entity;
  elsif p_key like 'expiry:%' then
    v_entity:=substr(p_key,8)::uuid;
    select b.area_id into v_area from public.ad_campaigns_v1 c join public.businesses b on b.id=c.business_id where c.id=v_entity;
  end if;

  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,event_key,title,body,destination,available_at,category,target_area_id
  ) values(
    p_user,p_role,p_key,p_title,p_body,p_dest,p_at,v_category,
    case when v_area in ('n1','n2') then v_area else null end
  )
  on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
end $$;
revoke all on function nargis_growth_private.auto_notice_v1(uuid,text,text,text,text,text,timestamptz)
  from public,anon,authenticated;

-- Manual broadcasts preserve their exact audience area in each inbox row.
create or replace function nargis_growth_private.broadcast_v2(
  p_audience text,p_area text,p_category text,p_title text,p_body text,p_sound boolean,
  p_destination text,p_send_at timestamptz,p_preview boolean,p_purpose text,p_image_path text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); cid uuid; n integer; people integer; devices integer; v_target uuid; v_at timestamptz;
begin
  perform nargis_private.require_active_session();
  if not nargis_growth_private.notice_can_send_v2()
    then raise exception 'broadcast permission required' using errcode='42501'; end if;
  if p_preview is null then raise exception 'explicit preview or send decision required' using errcode='22023'; end if;
  if p_audience is null or p_audience not in ('all','resident','business')
     or p_area is null or p_area not in ('all','n1','n2')
     or p_purpose is null or p_purpose not in ('general','marketing')
     or (p_category is not null and (
       (p_audience<>'business' and not(p_audience='resident' and p_purpose='marketing'))
       or not exists(select 1 from public.categories where id=p_category and business_enabled)
     ))
  then raise exception 'invalid audience'; end if;

  if p_destination is null then raise exception 'invalid destination' using errcode='22023'; end if;
  if p_destination not in ('#notices','#home','#offers-ui','#mine','#growth') then
    if p_destination !~ '^#(listing/(offer|product)|store|post)/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
       or p_audience<>'resident'
      then raise exception 'invalid destination' using errcode='22023'; end if;
    if p_destination not like '#post/%' and p_purpose<>'marketing'
      then raise exception 'marketing consent required' using errcode='22023'; end if;
    v_target:=regexp_replace(p_destination,'^.*/','')::uuid;
    v_at:=greatest(coalesce(p_send_at,now()),now());
    if not (case
      when p_destination like '#listing/offer/%' then exists(
        select 1 from public.offers o join public.businesses b on b.id=o.business_id
        where o.id=v_target and o.status='approved' and b.status='approved' and not b.paused
          and o.starts_at<=now() and o.ends_at>v_at
      )
      when p_destination like '#listing/product/%' then exists(
        select 1 from public.catalog_items i join public.businesses b on b.id=i.business_id
        where i.id=v_target and i.status='approved' and i.available and b.status='approved' and not b.paused
      )
      when p_destination like '#store/%' then exists(
        select 1 from public.businesses b where b.id=v_target and b.status='approved' and not b.paused
      )
      when p_destination like '#post/%' then exists(
        select 1 from public.community_posts p where p.id=v_target and p.status='approved' and not p.closed and p.expires_at>v_at
      )
      else false end)
    then raise exception 'destination unavailable' using errcode='22023'; end if;
  end if;

  select count(*),count(distinct recipient_id) into n,people
    from nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose);
  select count(*) into devices
    from nargis_growth_private.push_subscriptions_v1 s
    join nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose) a
      on a.recipient_id=s.user_id and a.app_role=s.app_role;
  if p_preview then return jsonb_build_object('recipients',n,'people',people,'devices',devices); end if;
  if n=0 then raise exception 'empty audience'; end if;
  if p_send_at is null or p_send_at<now()-interval '1 minute' or p_send_at>now()+interval '30 days'
    then raise exception 'invalid schedule'; end if;
  if p_image_path is not null and not exists(
    select 1 from nargis_growth_private.notice_images_v2 i
    join storage.objects o on o.bucket_id='nargis-notice-images-v2' and o.name=i.path
    where i.path=p_image_path and i.owner_id=uid
  ) then raise exception 'image unavailable'; end if;

  perform pg_advisory_xact_lock(20261210);
  if exists(
    select 1 from public.smart_broadcasts_v1
    where title=btrim(p_title) and body=btrim(p_body) and audience=p_audience and area=p_area
      and category_id is not distinct from p_category and purpose=p_purpose and created_at>now()-interval '1 hour'
  ) then raise exception 'duplicate broadcast'; end if;

  insert into public.smart_broadcasts_v1(
    created_by,title,body,audience,area,category_id,sound,destination,send_at,recipient_count,purpose,image_path
  ) values(
    uid,btrim(p_title),btrim(p_body),p_audience,p_area,p_category,p_sound,p_destination,
    greatest(p_send_at,now()),n,p_purpose,p_image_path
  ) returning id into cid;

  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,broadcast_id,title,body,destination,sound,available_at,
    purpose,category_id,image_path,category,target_area_id
  )
  select
    a.recipient_id,a.app_role,cid,btrim(p_title),btrim(p_body),
    case when a.app_role='business' and p_destination in ('#home','#offers-ui') then '#mine'
         when a.app_role='resident' and p_destination in ('#mine','#growth') then '#home'
         else p_destination end,
    p_sound,greatest(p_send_at,now()),p_purpose,p_category,p_image_path,
    case when p_purpose='marketing' then 'marketing' else 'system' end,
    case when p_area in ('n1','n2') then p_area else null end
  from nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose) a;
  get diagnostics n=row_count;
  update public.smart_broadcasts_v1 set recipient_count=n where id=cid;
  return jsonb_build_object('id',cid,'recipients',n,'people',people,'devices',devices);
end $$;
revoke all on function nargis_growth_private.broadcast_v2(text,text,text,text,text,boolean,text,timestamptz,boolean,text,text)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.broadcast_v2(text,text,text,text,text,boolean,text,timestamptz,boolean,text,text)
  to authenticated;

-- Re-registering an endpoint can only attach it to the current account and role.
-- A merchant may opt in while their business is pending so they can receive its
-- approval decision; audience broadcasts still use the existing approved filters.
create or replace function nargis_growth_private.push_register_v1(
  p_role text,p_endpoint text,p_p256dh text,p_auth text,p_enable boolean
) returns boolean
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); n integer;
begin
  perform nargis_private.require_active_session();
  if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
  if p_role is null or p_role not in ('resident','business','control')
     or p_endpoint is null or char_length(p_endpoint)>2048
     or p_endpoint !~ '^https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|[a-z0-9-]+[.]push[.]apple[.]com|[a-z0-9-]+[.]notify[.]windows[.]net)/[^[:space:]]+$'
     or p_enable is null
  then raise exception 'invalid subscription' using errcode='22023'; end if;

  perform pg_advisory_xact_lock(hashtextextended(uid::text||':'||p_role,20261210));
  perform pg_advisory_xact_lock(hashtextextended(p_endpoint,0));

  if not p_enable then
    delete from nargis_growth_private.push_subscriptions_v1
      where endpoint=p_endpoint and user_id=uid and app_role=p_role;
    return true;
  end if;

  if p_role='resident' and not exists(select 1 from public.profiles where id=uid)
    then raise exception 'profile required' using errcode='42501'; end if;
  if p_role='business' and not exists(
    select 1 from public.businesses where owner_id=uid and deleted_at is null
  ) then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists(
    select 1 from public.admin_members where user_id=uid
  ) then raise exception 'admin membership required' using errcode='42501'; end if;
  if not exists(select 1 from nargis_growth_private.push_config_v1)
    then raise exception 'push not initialized'; end if;
  if p_p256dh is null or p_auth is null
     or p_p256dh !~ '^[A-Za-z0-9_-]{87}$'
     or p_auth !~ '^[A-Za-z0-9_-]{22}$'
    then raise exception 'invalid keys' using errcode='22023'; end if;

  delete from nargis_growth_private.push_subscriptions_v1
    where endpoint=p_endpoint and (user_id<>uid or app_role<>p_role);
  if not exists(select 1 from nargis_growth_private.push_subscriptions_v1 where endpoint=p_endpoint) then
    select count(*) into n from nargis_growth_private.push_subscriptions_v1
      where user_id=uid and app_role=p_role;
    if n>=5 then raise exception 'device limit'; end if;
  end if;

  insert into nargis_growth_private.push_subscriptions_v1
    (user_id,app_role,endpoint,p256dh,auth_key)
  values(uid,p_role,p_endpoint,p_p256dh,p_auth)
  on conflict(endpoint) do update
    set user_id=excluded.user_id,app_role=excluded.app_role,
        p256dh=excluded.p256dh,auth_key=excluded.auth_key,updated_at=clock_timestamp();
  return true;
end $$;
revoke all on function nargis_growth_private.push_register_v1(text,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.push_register_v1(text,text,text,text,boolean)
  to authenticated;

create or replace function public.push_register_v1(
  p_role text,p_endpoint text,p_p256dh text default null,
  p_auth text default null,p_enable boolean default true
) returns boolean language sql security invoker set search_path='' as $$
  select nargis_growth_private.push_register_v1(p_role,p_endpoint,p_p256dh,p_auth,p_enable)
$$;
revoke all on function public.push_register_v1(text,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function public.push_register_v1(text,text,text,text,boolean)
  to authenticated;

create or replace function nargis_growth_private.open_smart_notice_v2(p_id uuid,p_role text)
returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null or p_role is null or p_role not in ('resident','business','control')
    then return false; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid())
    then return false; end if;
  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid())
    then return false; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null)
    then return false; end if;
  update public.smart_notice_inbox_v1
    set opened_at=coalesce(opened_at,now()),is_read=true
    where id=p_id and recipient_id=auth.uid() and app_role=p_role and available_at<=now()
      and (
        target_area_id is null or p_role='control'
        or (p_role='resident' and exists(
          select 1 from public.profiles p where p.id=auth.uid() and p.area_id=target_area_id
        ))
        or (p_role='business' and exists(
          select 1 from public.businesses b where b.owner_id=auth.uid() and b.area_id=target_area_id and b.deleted_at is null
        ))
      );
  get diagnostics n=row_count;
  return n=1;
end $$;
revoke all on function nargis_growth_private.open_smart_notice_v2(uuid,text)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.open_smart_notice_v2(uuid,text)
  to authenticated;
create or replace function public.open_smart_notice_v2(p_id uuid,p_role text)
returns boolean language sql security invoker set search_path='' as $$
  select nargis_growth_private.open_smart_notice_v2(p_id,p_role)
$$;
revoke all on function public.open_smart_notice_v2(uuid,text)
  from public,anon,authenticated;
grant execute on function public.open_smart_notice_v2(uuid,text)
  to authenticated;

-- A read receipt must not cancel an independent device-delivery attempt.
alter table nargis_growth_private.push_jobs_v1
  drop constraint push_jobs_v1_attempts_check;
alter table nargis_growth_private.push_jobs_v1
  add constraint push_jobs_v1_attempts_check check (attempts between 0 and 8);

create or replace function nargis_growth_private.push_enqueue_v1()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into nargis_growth_private.push_jobs_v1
    (subscription_id,source_key,notice_id,payload,available_at)
  select s.id,'smart:'||new.id,new.id,
    jsonb_build_object(
      'id',new.id,'title',new.title,'body',new.body,
      'destination',new.destination,'sound',new.sound,'image_path',new.image_path
    ),new.available_at
  from nargis_growth_private.push_subscriptions_v1 s
  left join public.notification_delivery_preferences_v3 p
    on p.user_id=s.user_id and p.app_role=s.app_role
  where s.user_id=new.recipient_id and s.app_role=new.app_role
    and coalesce(p.push_enabled,true)
    and (new.category='system' or not (new.category=any(coalesce(p.muted_categories,'{}'::text[]))))
  on conflict(subscription_id,source_key) do nothing;
  return new;
end $$;

create or replace function public.push_worker_claim_v1(p_limit integer default 30)
returns table(job_id uuid,lease_token uuid,endpoint text,p256dh text,auth_key text,payload jsonb)
language plpgsql security invoker set search_path='' as $$
begin
  -- Expire old jobs and jobs whose target area is no longer the user's area.
  update nargis_growth_private.push_jobs_v1 j set state='dead',finished_at=now(),
    lease_token=null,lease_until=null
  where j.state in ('pending','leased')
    and (
      j.available_at<now()-interval '7 days'
      or (j.attempts>=8 and coalesce(j.lease_until,now())<=now())
      or exists(
        select 1 from public.smart_notice_inbox_v1 n
        where n.id=j.notice_id and n.target_area_id is not null
          and (
            (n.app_role='resident' and not exists(
              select 1 from public.profiles p where p.id=n.recipient_id and p.area_id=n.target_area_id
            ))
            or (n.app_role='business' and not exists(
              select 1 from public.businesses b where b.owner_id=n.recipient_id
                and b.area_id=n.target_area_id and b.deleted_at is null
            ))
          )
      )
    );

  return query
  with due as (
    select j.id from nargis_growth_private.push_jobs_v1 j
    join nargis_growth_private.push_subscriptions_v1 s on s.id=j.subscription_id
    where j.available_at<=now() and j.next_attempt<=now() and j.attempts<8
      and (j.state='pending' or (j.state='leased' and j.lease_until<=now()))
      and not exists(
        select 1 from public.smart_notice_inbox_v1 n
        where n.id=j.notice_id and n.target_area_id is not null
          and (
            (n.app_role='resident' and not exists(
              select 1 from public.profiles p where p.id=n.recipient_id and p.area_id=n.target_area_id
            ))
            or (n.app_role='business' and not exists(
              select 1 from public.businesses b where b.owner_id=n.recipient_id
                and b.area_id=n.target_area_id and b.deleted_at is null
            ))
          )
      )
    order by j.available_at,j.id
    for update of j skip locked
    limit greatest(1,least(coalesce(p_limit,30),30))
  ), claimed as (
    update nargis_growth_private.push_jobs_v1 j
      set state='leased',attempts=j.attempts+1,lease_token=gen_random_uuid(),
          lease_until=now()+interval '3 minutes'
    from due where j.id=due.id returning j.*
  )
  select c.id,c.lease_token,s.endpoint,s.p256dh,s.auth_key,c.payload
  from claimed c join nargis_growth_private.push_subscriptions_v1 s on s.id=c.subscription_id;
end $$;
revoke all on function public.push_worker_claim_v1(integer) from public,anon,authenticated;
grant execute on function public.push_worker_claim_v1(integer) to service_role;

create or replace function public.push_worker_finish_v1(p_id uuid,p_lease uuid,p_code integer)
returns boolean language plpgsql security invoker set search_path='' as $$
declare job record;
begin
  select * into job from nargis_growth_private.push_jobs_v1
  where id=p_id and lease_token=p_lease and state='leased' for update;
  if not found then return false; end if;

  if p_code in (404,410) then
    update nargis_growth_private.push_jobs_v1
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
    delete from nargis_growth_private.push_subscriptions_v1
      where id=job.subscription_id
        and updated_at<=job.lease_until-interval '3 minutes';
  elsif p_code between 200 and 299 then
    update nargis_growth_private.push_jobs_v1
      set state='sent',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
  elsif job.attempts>=8 or p_code in (400,401,403,413) then
    update nargis_growth_private.push_jobs_v1
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
  else
    update nargis_growth_private.push_jobs_v1
      set state='pending',
          next_attempt=now()+make_interval(mins=>power(2,least(job.attempts,8))::integer),
          lease_token=null,lease_until=null
      where id=p_id;
  end if;
  return true;
end $$;
revoke all on function public.push_worker_finish_v1(uuid,uuid,integer)
  from public,anon,authenticated;
grant execute on function public.push_worker_finish_v1(uuid,uuid,integer)
  to service_role;

create or replace function nargis_growth_private.kick_push_worker_v1()
returns bigint language plpgsql security definer set search_path='' as $$
declare worker_token text; worker_url text; request_id bigint;
begin
  if exists(select 1 from nargis_growth_private.push_config_v1)
     and not exists(
       select 1 from nargis_growth_private.push_jobs_v1
       where available_at<=now() and next_attempt<=now() and attempts<8
         and (state='pending' or (state='leased' and lease_until<=now()))
     ) then return null; end if;

  select decrypted_secret into worker_token from vault.decrypted_secrets
    where name='nargis-smart-push-worker-v1';
  if worker_token is null then raise exception 'worker token missing'; end if;
  select decrypted_secret into worker_url from vault.decrypted_secrets
    where name='nargis-smart-push-function-url-v1';
  if worker_url is null or worker_url !~ '^https://[a-z0-9-]+[.]supabase[.]co/functions/v1/nargis-smart-push-v1$'
    then raise exception 'push worker endpoint is not configured for this environment'; end if;

  select net.http_post(
    url:=worker_url,
    headers:=jsonb_build_object('Content-Type','application/json','X-Nargis-Worker',worker_token),
    body:='{}'::jsonb,timeout_milliseconds:=90000
  ) into request_id;
  return request_id;
end $$;

-- New moderation work is delivered to admins only, never to resident/merchant
-- subscriptions. The event key makes inserts and status transitions idempotent.
create function nargis_growth_private.admin_queue_notice_v3()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  v_title text;
  v_body text;
  v_destination text;
  v_category text:='moderation';
  v_event text;
  admin record;
begin
  if coalesce(new.status,'') not in ('pending','submitted','new') then return new; end if;
  if tg_op='UPDATE' and old.status is not distinct from new.status then return new; end if;

  case tg_table_name
    when 'businesses' then
      v_title:='نشاط جديد يحتاج المراجعة';
      v_destination:='#moderate/businesses/pending/0';
    when 'reports' then
      v_title:='بلاغ جديد يحتاج المراجعة';
      v_destination:='#moderate/reports/pending/0';
      v_category:='reports';
    when 'business_verifications' then
      v_title:='طلب توثيق جديد';
      v_destination:='#moderate/business_verifications/pending/0';
    when 'moderation_appeals' then
      v_title:='اعتراض جديد يحتاج المراجعة';
      v_destination:='#request-admin/moderation_appeals/pending/0';
    when 'account_requests' then
      v_title:='طلب حساب جديد يحتاج الإجراء';
      v_destination:='#request-admin/account_requests/pending/0';
    when 'community_posts' then
      v_title:='منشور جديد يحتاج المراجعة';
      v_destination:='#moderate/community_posts/all/0';
    when 'request_replies' then
      v_title:='رد جديد يحتاج المراجعة';
      v_destination:='#moderate/request_replies/all/0';
    when 'ad_merchant_requests_v2' then
      v_title:='طلب إعلان جديد من تاجر';
      v_destination:='#ads-admin';
    else return new;
  end case;

  v_event:='admin:'||tg_table_name||':'||new.id::text||':'||new.status;
  v_body:='يوجد عنصر جديد في قائمة الإدارة. افتح الإشعارات لمراجعته.';
  for admin in select user_id from public.admin_members loop
    insert into public.smart_notice_inbox_v1(
      recipient_id,app_role,event_key,title,body,destination,sound,available_at,category
    ) values(
      admin.user_id,'control',v_event,v_title,v_body,v_destination,true,now(),v_category
    )
    on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
  end loop;
  return new;
end $$;
revoke all on function nargis_growth_private.admin_queue_notice_v3() from public,anon,authenticated;

drop trigger if exists nargis_admin_queue_notice_v3 on public.businesses;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.businesses
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.reports;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.reports
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.business_verifications;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.business_verifications
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.moderation_appeals;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.moderation_appeals
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.account_requests;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.account_requests
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.community_posts;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.community_posts
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.request_replies;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.request_replies
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.ad_merchant_requests_v2;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.ad_merchant_requests_v2
  for each row execute function nargis_growth_private.admin_queue_notice_v3();

-- Cancel queued device deliveries as soon as a resident changes area or all of
-- a merchant's businesses leave the area that a notice targeted.
create function nargis_growth_private.cancel_stale_area_push_v3()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='profiles' and old.area_id is distinct from new.area_id then
    update nargis_growth_private.push_jobs_v1 j
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
    from public.smart_notice_inbox_v1 n
    where j.notice_id=n.id and n.recipient_id=new.id and n.app_role='resident'
      and n.target_area_id is not null and n.target_area_id is distinct from new.area_id
      and j.state in ('pending','leased');
  elsif tg_table_name='businesses' and old.area_id is distinct from new.area_id then
    update nargis_growth_private.push_jobs_v1 j
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
    from public.smart_notice_inbox_v1 n
    where j.notice_id=n.id and n.recipient_id=new.owner_id and n.app_role='business'
      and n.target_area_id is not null
      and not exists(
        select 1 from public.businesses b where b.owner_id=new.owner_id
          and b.area_id=n.target_area_id and b.deleted_at is null
      )
      and j.state in ('pending','leased');
  end if;
  return new;
end $$;
revoke all on function nargis_growth_private.cancel_stale_area_push_v3() from public,anon,authenticated;
drop trigger if exists nargis_cancel_stale_area_push_v3 on public.profiles;
create trigger nargis_cancel_stale_area_push_v3 after update of area_id on public.profiles
  for each row execute function nargis_growth_private.cancel_stale_area_push_v3();
drop trigger if exists nargis_cancel_stale_area_push_v3 on public.businesses;
create trigger nargis_cancel_stale_area_push_v3 after update of area_id on public.businesses
  for each row execute function nargis_growth_private.cancel_stale_area_push_v3();

commit;

  and p.id=substr(n.event_key,9)::uuid
  and p.area_id in ('n1','n2')
  and n.target_area_id is null;

update public.smart_notice_inbox_v1 n
set target_area_id=b.area_id
from public.offers o join public.businesses b on b.id=o.business_id
where n.event_key like 'offer:%'
  and o.id=substr(n.event_key,7)::uuid
  and b.area_id in ('n1','n2')
  and n.target_area_id is null;

update public.smart_notice_inbox_v1 n
set target_area_id=b.area_id
from public.ad_campaigns_v1 c join public.businesses b on b.id=c.business_id
where n.event_key like 'expiry:%'
  and c.id=substr(n.event_key,8)::uuid
  and b.area_id in ('n1','n2')
  and n.target_area_id is null;

-- Per-account, per-app delivery preferences. Core system/security notices
-- are never muted; inbox persistence is independent from push opt-in.
create table public.notification_delivery_preferences_v3 (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  app_role text not null check (app_role in ('resident','business','control')),
  muted_categories text[] not null default '{}',
  push_enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, app_role),
  constraint notification_delivery_preferences_v3_categories_check check (
    cardinality(muted_categories) <= 30
    and array_position(muted_categories, null) is null
    and muted_categories <@ array[
      'requests','replies','business_status','catalog','offers','ads',
      'loyalty','group_buying','moderation','reports','marketing'
    ]::text[]
  )
);
alter table public.notification_delivery_preferences_v3 enable row level security;
revoke all on public.notification_delivery_preferences_v3 from public, anon, authenticated;
grant select on public.notification_delivery_preferences_v3 to authenticated;
grant insert(user_id,app_role,muted_categories,push_enabled,updated_at),
      update(muted_categories,push_enabled,updated_at)
  on public.notification_delivery_preferences_v3 to authenticated;

create policy notification_delivery_preferences_v3_read
  on public.notification_delivery_preferences_v3 for select to authenticated
  using (user_id = (select auth.uid()));
create policy notification_delivery_preferences_v3_insert
  on public.notification_delivery_preferences_v3 for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      (app_role='resident' and exists(select 1 from public.profiles p where p.id=auth.uid()))
      or (app_role='business' and exists(select 1 from public.businesses b where b.owner_id=auth.uid() and b.deleted_at is null))
      or (app_role='control' and exists(select 1 from public.admin_members a where a.user_id=auth.uid()))
    )
  );
create policy notification_delivery_preferences_v3_update
  on public.notification_delivery_preferences_v3 for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      (app_role='resident' and exists(select 1 from public.profiles p where p.id=auth.uid()))
      or (app_role='business' and exists(select 1 from public.businesses b where b.owner_id=auth.uid() and b.deleted_at is null))
      or (app_role='control' and exists(select 1 from public.admin_members a where a.user_id=auth.uid()))
    )
  );
create policy notification_delivery_preferences_v3_session_guard
  on public.notification_delivery_preferences_v3 as restrictive for all to authenticated
  using ((select nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif((select auth.jwt())->>'session_id','')::uuid)
  )))
  with check ((select nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif((select auth.jwt())->>'session_id','')::uuid)
  )));

create function public.save_notification_delivery_preferences_v3(
  p_role text, p_muted_categories text[], p_push_enabled boolean
) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null
     or p_role not in ('resident','business','control')
     or p_muted_categories is null
     or p_push_enabled is null
     or cardinality(p_muted_categories)>30
     or array_position(p_muted_categories,null) is not null
     or not (p_muted_categories <@ array[
       'requests','replies','business_status','catalog','offers','ads',
       'loyalty','group_buying','moderation','reports','marketing'
     ]::text[])
  then raise exception 'invalid notification preferences' using errcode='22023'; end if;

  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid())
    then raise exception 'resident profile required' using errcode='42501'; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null)
    then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid())
    then raise exception 'admin membership required' using errcode='42501'; end if;

  insert into public.notification_delivery_preferences_v3
    (user_id,app_role,muted_categories,push_enabled,updated_at)
  values(auth.uid(),p_role,p_muted_categories,p_push_enabled,now())
  on conflict(user_id,app_role) do update
    set muted_categories=excluded.muted_categories,
        push_enabled=excluded.push_enabled,
        updated_at=now();
  return true;
end $$;
revoke all on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  from public,anon,authenticated;
grant execute on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  to authenticated;

-- Inbox visibility follows the user's current area. Historical records remain
-- stored, but a notification targeted to a previous area is no longer visible.
alter policy smart_notice_read_v1 on public.smart_notice_inbox_v1
  using (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  );
alter policy smart_notice_mark_v1 on public.smart_notice_inbox_v1
  using (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  )
  with check (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  );

-- The existing automatic events now receive explicit categories and area scope.
create or replace function nargis_growth_private.auto_notice_v1(
  p_user uuid,p_role text,p_key text,p_title text,p_body text,p_dest text,p_at timestamptz default now()
) returns void language plpgsql security definer set search_path='' as $$
declare
  v_area text;
  v_category text;
  v_entity uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text||':'||p_role,1));
  if (
    select count(*) from public.smart_notice_inbox_v1 n
    where n.recipient_id=p_user and n.app_role=p_role and n.event_key is not null
      and timezone('Africa/Cairo',n.available_at)::date=timezone('Africa/Cairo',p_at)::date
  )>=3 then return; end if;

  v_category:=case
    when p_key like 'request:%' then 'requests'
    when p_key like 'offer:%' then 'offers'
    when p_key like 'expiry:%' then 'ads'
    else 'system'
  end;
  if p_key like 'request:%' then
    v_entity:=substr(p_key,9)::uuid;
    select area_id into v_area from public.community_posts where id=v_entity;
  elsif p_key like 'offer:%' then
    v_entity:=substr(p_key,7)::uuid;
    select b.area_id into v_area from public.offers o join public.businesses b on b.id=o.business_id where o.id=v_entity;
  elsif p_key like 'expiry:%' then
    v_entity:=substr(p_key,8)::uuid;
    select b.area_id into v_area from public.ad_campaigns_v1 c join public.businesses b on b.id=c.business_id where c.id=v_entity;
  end if;

  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,event_key,title,body,destination,available_at,category,target_area_id
  ) values(
    p_user,p_role,p_key,p_title,p_body,p_dest,p_at,v_category,
    case when v_area in ('n1','n2') then v_area else null end
  )
  on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
end $$;
revoke all on function nargis_growth_private.auto_notice_v1(uuid,text,text,text,text,text,timestamptz)
  from public,anon,authenticated;

-- Manual broadcasts preserve their exact audience area in each inbox row.
create or replace function nargis_growth_private.broadcast_v2(
  p_audience text,p_area text,p_category text,p_title text,p_body text,p_sound boolean,
  p_destination text,p_send_at timestamptz,p_preview boolean,p_purpose text,p_image_path text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); cid uuid; n integer; people integer; devices integer; v_target uuid; v_at timestamptz;
begin
  perform nargis_private.require_active_session();
  if not nargis_growth_private.notice_can_send_v2()
    then raise exception 'broadcast permission required' using errcode='42501'; end if;
  if p_preview is null then raise exception 'explicit preview or send decision required' using errcode='22023'; end if;
  if p_audience is null or p_audience not in ('all','resident','business')
     or p_area is null or p_area not in ('all','n1','n2')
     or p_purpose is null or p_purpose not in ('general','marketing')
     or (p_category is not null and (
       (p_audience<>'business' and not(p_audience='resident' and p_purpose='marketing'))
       or not exists(select 1 from public.categories where id=p_category and business_enabled)
     ))
  then raise exception 'invalid audience'; end if;

  if p_destination is null then raise exception 'invalid destination' using errcode='22023'; end if;
  if p_destination not in ('#notices','#home','#offers-ui','#mine','#growth') then
    if p_destination !~ '^#(listing/(offer|product)|store|post)/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
       or p_audience<>'resident'
      then raise exception 'invalid destination' using errcode='22023'; end if;
    if p_destination not like '#post/%' and p_purpose<>'marketing'
      then raise exception 'marketing consent required' using errcode='22023'; end if;
    v_target:=regexp_replace(p_destination,'^.*/','')::uuid;
    v_at:=greatest(coalesce(p_send_at,now()),now());
    if not (case
      when p_destination like '#listing/offer/%' then exists(
        select 1 from public.offers o join public.businesses b on b.id=o.business_id
        where o.id=v_target and o.status='approved' and b.status='approved' and not b.paused
          and o.starts_at<=now() and o.ends_at>v_at
      )
      when p_destination like '#listing/product/%' then exists(
        select 1 from public.catalog_items i join public.businesses b on b.id=i.business_id
        where i.id=v_target and i.status='approved' and i.available and b.status='approved' and not b.paused
      )
      when p_destination like '#store/%' then exists(
        select 1 from public.businesses b where b.id=v_target and b.status='approved' and not b.paused
      )
      when p_destination like '#post/%' then exists(
        select 1 from public.community_posts p where p.id=v_target and p.status='approved' and not p.closed and p.expires_at>v_at
      )
      else false end)
    then raise exception 'destination unavailable' using errcode='22023'; end if;
  end if;

  select count(*),count(distinct recipient_id) into n,people
    from nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose);
  select count(*) into devices
    from nargis_growth_private.push_subscriptions_v1 s
    join nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose) a
      on a.recipient_id=s.user_id and a.app_role=s.app_role;
  if p_preview then return jsonb_build_object('recipients',n,'people',people,'devices',devices); end if;
  if n=0 then raise exception 'empty audience'; end if;
  if p_send_at is null or p_send_at<now()-interval '1 minute' or p_send_at>now()+interval '30 days'
    then raise exception 'invalid schedule'; end if;
  if p_image_path is not null and not exists(
    select 1 from nargis_growth_private.notice_images_v2 i
    join storage.objects o on o.bucket_id='nargis-notice-images-v2' and o.name=i.path
    where i.path=p_image_path and i.owner_id=uid
  ) then raise exception 'image unavailable'; end if;

  perform pg_advisory_xact_lock(20261210);
  if exists(
    select 1 from public.smart_broadcasts_v1
    where title=btrim(p_title) and body=btrim(p_body) and audience=p_audience and area=p_area
      and category_id is not distinct from p_category and purpose=p_purpose and created_at>now()-interval '1 hour'
  ) then raise exception 'duplicate broadcast'; end if;

  insert into public.smart_broadcasts_v1(
    created_by,title,body,audience,area,category_id,sound,destination,send_at,recipient_count,purpose,image_path
  ) values(
    uid,btrim(p_title),btrim(p_body),p_audience,p_area,p_category,p_sound,p_destination,
    greatest(p_send_at,now()),n,p_purpose,p_image_path
  ) returning id into cid;

  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,broadcast_id,title,body,destination,sound,available_at,
    purpose,category_id,image_path,category,target_area_id
  )
  select
    a.recipient_id,a.app_role,cid,btrim(p_title),btrim(p_body),
    case when a.app_role='business' and p_destination in ('#home','#offers-ui') then '#mine'
         when a.app_role='resident' and p_destination in ('#mine','#growth') then '#home'
         else p_destination end,
    p_sound,greatest(p_send_at,now()),p_purpose,p_category,p_image_path,
    case when p_purpose='marketing' then 'marketing' else 'system' end,
    case when p_area in ('n1','n2') then p_area else null end
  from nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose) a;
  get diagnostics n=row_count;
  update public.smart_broadcasts_v1 set recipient_count=n where id=cid;
  return jsonb_build_object('id',cid,'recipients',n,'people',people,'devices',devices);
end $$;
revoke all on function nargis_growth_private.broadcast_v2(text,text,text,text,text,boolean,text,timestamptz,boolean,text,text)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.broadcast_v2(text,text,text,text,text,boolean,text,timestamptz,boolean,text,text)
  to authenticated;

-- Re-registering an endpoint can only attach it to the current account and role.
-- A merchant may opt in while their business is pending so they can receive its
-- approval decision; audience broadcasts still use the existing approved filters.
create or replace function nargis_growth_private.push_register_v1(
  p_role text,p_endpoint text,p_p256dh text,p_auth text,p_enable boolean
) returns boolean
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); n integer;
begin
  perform nargis_private.require_active_session();
  if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
  if p_role is null or p_role not in ('resident','business','control')
     or p_endpoint is null or char_length(p_endpoint)>2048
     or p_endpoint !~ '^https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|[a-z0-9-]+[.]push[.]apple[.]com|[a-z0-9-]+[.]notify[.]windows[.]net)/[^[:space:]]+$'
     or p_enable is null
  then raise exception 'invalid subscription' using errcode='22023'; end if;

  perform pg_advisory_xact_lock(hashtextextended(uid::text||':'||p_role,20261210));
  perform pg_advisory_xact_lock(hashtextextended(p_endpoint,0));

  if not p_enable then
    delete from nargis_growth_private.push_subscriptions_v1
      where endpoint=p_endpoint and user_id=uid and app_role=p_role;
    return true;
  end if;

  if p_role='resident' and not exists(select 1 from public.profiles where id=uid)
    then raise exception 'profile required' using errcode='42501'; end if;
  if p_role='business' and not exists(
    select 1 from public.businesses where owner_id=uid and deleted_at is null
  ) then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists(
    select 1 from public.admin_members where user_id=uid
  ) then raise exception 'admin membership required' using errcode='42501'; end if;
  if not exists(select 1 from nargis_growth_private.push_config_v1)
    then raise exception 'push not initialized'; end if;
  if p_p256dh is null or p_auth is null
     or p_p256dh !~ '^[A-Za-z0-9_-]{87}$'
     or p_auth !~ '^[A-Za-z0-9_-]{22}$'
    then raise exception 'invalid keys' using errcode='22023'; end if;

  delete from nargis_growth_private.push_subscriptions_v1
    where endpoint=p_endpoint and (user_id<>uid or app_role<>p_role);
  if not exists(select 1 from nargis_growth_private.push_subscriptions_v1 where endpoint=p_endpoint) then
    select count(*) into n from nargis_growth_private.push_subscriptions_v1
      where user_id=uid and app_role=p_role;
    if n>=5 then raise exception 'device limit'; end if;
  end if;

  insert into nargis_growth_private.push_subscriptions_v1
    (user_id,app_role,endpoint,p256dh,auth_key)
  values(uid,p_role,p_endpoint,p_p256dh,p_auth)
  on conflict(endpoint) do update
    set user_id=excluded.user_id,app_role=excluded.app_role,
        p256dh=excluded.p256dh,auth_key=excluded.auth_key,updated_at=clock_timestamp();
  return true;
end $$;
revoke all on function nargis_growth_private.push_register_v1(text,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.push_register_v1(text,text,text,text,boolean)
  to authenticated;

create or replace function public.push_register_v1(
  p_role text,p_endpoint text,p_p256dh text default null,
  p_auth text default null,p_enable boolean default true
) returns boolean language sql security invoker set search_path='' as $$
  select nargis_growth_private.push_register_v1(p_role,p_endpoint,p_p256dh,p_auth,p_enable)
$$;
revoke all on function public.push_register_v1(text,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function public.push_register_v1(text,text,text,text,boolean)
  to authenticated;

create or replace function nargis_growth_private.open_smart_notice_v2(p_id uuid,p_role text)
returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null or p_role is null or p_role not in ('resident','business','control')
    then return false; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid())
    then return false; end if;
  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid())
    then return false; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null)
    then return false; end if;
  update public.smart_notice_inbox_v1
    set opened_at=coalesce(opened_at,now()),is_read=true
    where id=p_id and recipient_id=auth.uid() and app_role=p_role and available_at<=now()
      and (
        target_area_id is null or p_role='control'
        or (p_role='resident' and exists(
          select 1 from public.profiles p where p.id=auth.uid() and p.area_id=target_area_id
        ))
        or (p_role='business' and exists(
          select 1 from public.businesses b where b.owner_id=auth.uid() and b.area_id=target_area_id and b.deleted_at is null
        ))
      );
  get diagnostics n=row_count;
  return n=1;
end $$;
revoke all on function nargis_growth_private.open_smart_notice_v2(uuid,text)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.open_smart_notice_v2(uuid,text)
  to authenticated;
create or replace function public.open_smart_notice_v2(p_id uuid,p_role text)
returns boolean language sql security invoker set search_path='' as $$
  select nargis_growth_private.open_smart_notice_v2(p_id,p_role)
$$;
revoke all on function public.open_smart_notice_v2(uuid,text)
  from public,anon,authenticated;
grant execute on function public.open_smart_notice_v2(uuid,text)
  to authenticated;

-- A read receipt must not cancel an independent device-delivery attempt.
alter table nargis_growth_private.push_jobs_v1
  drop constraint push_jobs_v1_attempts_check;
alter table nargis_growth_private.push_jobs_v1
  add constraint push_jobs_v1_attempts_check check (attempts between 0 and 8);

create or replace function nargis_growth_private.push_enqueue_v1()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into nargis_growth_private.push_jobs_v1
    (subscription_id,source_key,notice_id,payload,available_at)
  select s.id,'smart:'||new.id,new.id,
    jsonb_build_object(
      'id',new.id,'title',new.title,'body',new.body,
      'destination',new.destination,'sound',new.sound,'image_path',new.image_path
    ),new.available_at
  from nargis_growth_private.push_subscriptions_v1 s
  left join public.notification_delivery_preferences_v3 p
    on p.user_id=s.user_id and p.app_role=s.app_role
  where s.user_id=new.recipient_id and s.app_role=new.app_role
    and coalesce(p.push_enabled,true)
    and (new.category='system' or not (new.category=any(coalesce(p.muted_categories,'{}'::text[]))))
  on conflict(subscription_id,source_key) do nothing;
  return new;
end $$;

create or replace function public.push_worker_claim_v1(p_limit integer default 30)
returns table(job_id uuid,lease_token uuid,endpoint text,p256dh text,auth_key text,payload jsonb)
language plpgsql security invoker set search_path='' as $$
begin
  -- Expire old jobs and jobs whose target area is no longer the user's area.
  update nargis_growth_private.push_jobs_v1 j set state='dead',finished_at=now(),
    lease_token=null,lease_until=null
  where j.state in ('pending','leased')
    and (
      j.available_at<now()-interval '7 days'
      or (j.attempts>=8 and coalesce(j.lease_until,now())<=now())
      or exists(
        select 1 from public.smart_notice_inbox_v1 n
        where n.id=j.notice_id and n.target_area_id is not null
          and (
            (n.app_role='resident' and not exists(
              select 1 from public.profiles p where p.id=n.recipient_id and p.area_id=n.target_area_id
            ))
            or (n.app_role='business' and not exists(
              select 1 from public.businesses b where b.owner_id=n.recipient_id
                and b.area_id=n.target_area_id and b.deleted_at is null
            ))
          )
      )
    );

  return query
  with due as (
    select j.id from nargis_growth_private.push_jobs_v1 j
    join nargis_growth_private.push_subscriptions_v1 s on s.id=j.subscription_id
    where j.available_at<=now() and j.next_attempt<=now() and j.attempts<8
      and (j.state='pending' or (j.state='leased' and j.lease_until<=now()))
      and not exists(
        select 1 from public.smart_notice_inbox_v1 n
        where n.id=j.notice_id and n.target_area_id is not null
          and (
            (n.app_role='resident' and not exists(
              select 1 from public.profiles p where p.id=n.recipient_id and p.area_id=n.target_area_id
            ))
            or (n.app_role='business' and not exists(
              select 1 from public.businesses b where b.owner_id=n.recipient_id
                and b.area_id=n.target_area_id and b.deleted_at is null
            ))
          )
      )
    order by j.available_at,j.id
    for update of j skip locked
    limit greatest(1,least(coalesce(p_limit,30),30))
  ), claimed as (
    update nargis_growth_private.push_jobs_v1 j
      set state='leased',attempts=j.attempts+1,lease_token=gen_random_uuid(),
          lease_until=now()+interval '3 minutes'
    from due where j.id=due.id returning j.*
  )
  select c.id,c.lease_token,s.endpoint,s.p256dh,s.auth_key,c.payload
  from claimed c join nargis_growth_private.push_subscriptions_v1 s on s.id=c.subscription_id;
end $$;
revoke all on function public.push_worker_claim_v1(integer) from public,anon,authenticated;
grant execute on function public.push_worker_claim_v1(integer) to service_role;

create or replace function public.push_worker_finish_v1(p_id uuid,p_lease uuid,p_code integer)
returns boolean language plpgsql security invoker set search_path='' as $$
declare job record;
begin
  select * into job from nargis_growth_private.push_jobs_v1
  where id=p_id and lease_token=p_lease and state='leased' for update;
  if not found then return false; end if;

  if p_code in (404,410) then
    update nargis_growth_private.push_jobs_v1
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
    delete from nargis_growth_private.push_subscriptions_v1
      where id=job.subscription_id
        and updated_at<=job.lease_until-interval '3 minutes';
  elsif p_code between 200 and 299 then
    update nargis_growth_private.push_jobs_v1
      set state='sent',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
  elsif job.attempts>=8 or p_code in (400,401,403,413) then
    update nargis_growth_private.push_jobs_v1
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
  else
    update nargis_growth_private.push_jobs_v1
      set state='pending',
          next_attempt=now()+make_interval(mins=>power(2,least(job.attempts,8))::integer),
          lease_token=null,lease_until=null
      where id=p_id;
  end if;
  return true;
end $$;
revoke all on function public.push_worker_finish_v1(uuid,uuid,integer)
  from public,anon,authenticated;
grant execute on function public.push_worker_finish_v1(uuid,uuid,integer)
  to service_role;

create or replace function nargis_growth_private.kick_push_worker_v1()
returns bigint language plpgsql security definer set search_path='' as $$
declare worker_token text; worker_url text; request_id bigint;
begin
  if exists(select 1 from nargis_growth_private.push_config_v1)
     and not exists(
       select 1 from nargis_growth_private.push_jobs_v1
       where available_at<=now() and next_attempt<=now() and attempts<8
         and (state='pending' or (state='leased' and lease_until<=now()))
     ) then return null; end if;

  select decrypted_secret into worker_token from vault.decrypted_secrets
    where name='nargis-smart-push-worker-v1';
  if worker_token is null then raise exception 'worker token missing'; end if;
  select decrypted_secret into worker_url from vault.decrypted_secrets
    where name='nargis-smart-push-function-url-v1';
  if worker_url is null or worker_url !~ '^https://[a-z0-9-]+[.]supabase[.]co/functions/v1/nargis-smart-push-v1$'
    then raise exception 'push worker endpoint is not configured for this environment'; end if;

  select net.http_post(
    url:=worker_url,
    headers:=jsonb_build_object('Content-Type','application/json','X-Nargis-Worker',worker_token),
    body:='{}'::jsonb,timeout_milliseconds:=90000
  ) into request_id;
  return request_id;
end $$;

-- New moderation work is delivered to admins only, never to resident/merchant
-- subscriptions. The event key makes inserts and status transitions idempotent.
create function nargis_growth_private.admin_queue_notice_v3()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  v_title text;
  v_body text;
  v_destination text;
  v_category text:='moderation';
  v_event text;
  admin record;
begin
  if coalesce(new.status,'') not in ('pending','submitted','new') then return new; end if;
  if tg_op='UPDATE' and old.status is not distinct from new.status then return new; end if;

  case tg_table_name
    when 'businesses' then
      v_title:='نشاط جديد يحتاج المراجعة';
      v_destination:='#moderate/businesses/pending/0';
    when 'reports' then
      v_title:='بلاغ جديد يحتاج المراجعة';
      v_destination:='#moderate/reports/pending/0';
      v_category:='reports';
    when 'business_verifications' then
      v_title:='طلب توثيق جديد';
      v_destination:='#moderate/business_verifications/pending/0';
    when 'moderation_appeals' then
      v_title:='اعتراض جديد يحتاج المراجعة';
      v_destination:='#request-admin/moderation_appeals/pending/0';
    when 'account_requests' then
      v_title:='طلب حساب جديد يحتاج الإجراء';
      v_destination:='#request-admin/account_requests/pending/0';
    when 'community_posts' then
      v_title:='منشور جديد يحتاج المراجعة';
      v_destination:='#moderate/community_posts/all/0';
    when 'request_replies' then
      v_title:='رد جديد يحتاج المراجعة';
      v_destination:='#moderate/request_replies/all/0';
    when 'ad_merchant_requests_v2' then
      v_title:='طلب إعلان جديد من تاجر';
      v_destination:='#ads-admin';
    else return new;
  end case;

  v_event:='admin:'||tg_table_name||':'||new.id::text||':'||new.status;
  v_body:='يوجد عنصر جديد في قائمة الإدارة. افتح الإشعارات لمراجعته.';
  for admin in select user_id from public.admin_members loop
    insert into public.smart_notice_inbox_v1(
      recipient_id,app_role,event_key,title,body,destination,sound,available_at,category
    ) values(
      admin.user_id,'control',v_event,v_title,v_body,v_destination,true,now(),v_category
    )
    on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
  end loop;
  return new;
end $$;
revoke all on function nargis_growth_private.admin_queue_notice_v3() from public,anon,authenticated;

drop trigger if exists nargis_admin_queue_notice_v3 on public.businesses;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.businesses
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.reports;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.reports
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.business_verifications;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.business_verifications
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.moderation_appeals;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.moderation_appeals
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.account_requests;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.account_requests
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.community_posts;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.community_posts
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.request_replies;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.request_replies
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.ad_merchant_requests_v2;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.ad_merchant_requests_v2
  for each row execute function nargis_growth_private.admin_queue_notice_v3();

-- Cancel queued device deliveries as soon as a resident changes area or all of
-- a merchant's businesses leave the area that a notice targeted.
create function nargis_growth_private.cancel_stale_area_push_v3()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='profiles' and old.area_id is distinct from new.area_id then
    update nargis_growth_private.push_jobs_v1 j
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
    from public.smart_notice_inbox_v1 n
    where j.notice_id=n.id and n.recipient_id=new.id and n.app_role='resident'
      and n.target_area_id is not null and n.target_area_id is distinct from new.area_id
      and j.state in ('pending','leased');
  elsif tg_table_name='businesses' and old.area_id is distinct from new.area_id then
    update nargis_growth_private.push_jobs_v1 j
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
    from public.smart_notice_inbox_v1 n
    where j.notice_id=n.id and n.recipient_id=new.owner_id and n.app_role='business'
      and n.target_area_id is not null
      and not exists(
        select 1 from public.businesses b where b.owner_id=new.owner_id
          and b.area_id=n.target_area_id and b.deleted_at is null
      )
      and j.state in ('pending','leased');
  end if;
  return new;
end $$;
revoke all on function nargis_growth_private.cancel_stale_area_push_v3() from public,anon,authenticated;
drop trigger if exists nargis_cancel_stale_area_push_v3 on public.profiles;
create trigger nargis_cancel_stale_area_push_v3 after update of area_id on public.profiles
  for each row execute function nargis_growth_private.cancel_stale_area_push_v3();
drop trigger if exists nargis_cancel_stale_area_push_v3 on public.businesses;
create trigger nargis_cancel_stale_area_push_v3 after update of area_id on public.businesses
  for each row execute function nargis_growth_private.cancel_stale_area_push_v3();

commit;

  and o.id=substr(n.event_key,7)::uuid
  and b.area_id in ('n1','n2')
  and n.target_area_id is null;

update public.smart_notice_inbox_v1 n
set target_area_id=b.area_id
from public.ad_campaigns_v1 c join public.businesses b on b.id=c.business_id
where n.event_key like 'expiry:%'
  and c.id=substr(n.event_key,8)::uuid
  and b.area_id in ('n1','n2')
  and n.target_area_id is null;

-- Per-account, per-app delivery preferences. Core system/security notices
-- are never muted; inbox persistence is independent from push opt-in.
create table public.notification_delivery_preferences_v3 (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  app_role text not null check (app_role in ('resident','business','control')),
  muted_categories text[] not null default '{}',
  push_enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, app_role),
  constraint notification_delivery_preferences_v3_categories_check check (
    cardinality(muted_categories) <= 30
    and array_position(muted_categories, null) is null
    and muted_categories <@ array[
      'requests','replies','business_status','catalog','offers','ads',
      'loyalty','group_buying','moderation','reports','marketing'
    ]::text[]
  )
);
alter table public.notification_delivery_preferences_v3 enable row level security;
revoke all on public.notification_delivery_preferences_v3 from public, anon, authenticated;
grant select on public.notification_delivery_preferences_v3 to authenticated;
grant insert(user_id,app_role,muted_categories,push_enabled,updated_at),
      update(muted_categories,push_enabled,updated_at)
  on public.notification_delivery_preferences_v3 to authenticated;

create policy notification_delivery_preferences_v3_read
  on public.notification_delivery_preferences_v3 for select to authenticated
  using (user_id = (select auth.uid()));
create policy notification_delivery_preferences_v3_insert
  on public.notification_delivery_preferences_v3 for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      (app_role='resident' and exists(select 1 from public.profiles p where p.id=auth.uid()))
      or (app_role='business' and exists(select 1 from public.businesses b where b.owner_id=auth.uid() and b.deleted_at is null))
      or (app_role='control' and exists(select 1 from public.admin_members a where a.user_id=auth.uid()))
    )
  );
create policy notification_delivery_preferences_v3_update
  on public.notification_delivery_preferences_v3 for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      (app_role='resident' and exists(select 1 from public.profiles p where p.id=auth.uid()))
      or (app_role='business' and exists(select 1 from public.businesses b where b.owner_id=auth.uid() and b.deleted_at is null))
      or (app_role='control' and exists(select 1 from public.admin_members a where a.user_id=auth.uid()))
    )
  );
create policy notification_delivery_preferences_v3_session_guard
  on public.notification_delivery_preferences_v3 as restrictive for all to authenticated
  using ((select nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif((select auth.jwt())->>'session_id','')::uuid)
  )))
  with check ((select nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif((select auth.jwt())->>'session_id','')::uuid)
  )));

create function public.save_notification_delivery_preferences_v3(
  p_role text, p_muted_categories text[], p_push_enabled boolean
) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null
     or p_role not in ('resident','business','control')
     or p_muted_categories is null
     or p_push_enabled is null
     or cardinality(p_muted_categories)>30
     or array_position(p_muted_categories,null) is not null
     or not (p_muted_categories <@ array[
       'requests','replies','business_status','catalog','offers','ads',
       'loyalty','group_buying','moderation','reports','marketing'
     ]::text[])
  then raise exception 'invalid notification preferences' using errcode='22023'; end if;

  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid())
    then raise exception 'resident profile required' using errcode='42501'; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null)
    then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid())
    then raise exception 'admin membership required' using errcode='42501'; end if;

  insert into public.notification_delivery_preferences_v3
    (user_id,app_role,muted_categories,push_enabled,updated_at)
  values(auth.uid(),p_role,p_muted_categories,p_push_enabled,now())
  on conflict(user_id,app_role) do update
    set muted_categories=excluded.muted_categories,
        push_enabled=excluded.push_enabled,
        updated_at=now();
  return true;
end $$;
revoke all on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  from public,anon,authenticated;
grant execute on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  to authenticated;

-- Inbox visibility follows the user's current area. Historical records remain
-- stored, but a notification targeted to a previous area is no longer visible.
alter policy smart_notice_read_v1 on public.smart_notice_inbox_v1
  using (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  );
alter policy smart_notice_mark_v1 on public.smart_notice_inbox_v1
  using (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  )
  with check (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  );

-- The existing automatic events now receive explicit categories and area scope.
create or replace function nargis_growth_private.auto_notice_v1(
  p_user uuid,p_role text,p_key text,p_title text,p_body text,p_dest text,p_at timestamptz default now()
) returns void language plpgsql security definer set search_path='' as $$
declare
  v_area text;
  v_category text;
  v_entity uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text||':'||p_role,1));
  if (
    select count(*) from public.smart_notice_inbox_v1 n
    where n.recipient_id=p_user and n.app_role=p_role and n.event_key is not null
      and timezone('Africa/Cairo',n.available_at)::date=timezone('Africa/Cairo',p_at)::date
  )>=3 then return; end if;

  v_category:=case
    when p_key like 'request:%' then 'requests'
    when p_key like 'offer:%' then 'offers'
    when p_key like 'expiry:%' then 'ads'
    else 'system'
  end;
  if p_key like 'request:%' then
    v_entity:=substr(p_key,9)::uuid;
    select area_id into v_area from public.community_posts where id=v_entity;
  elsif p_key like 'offer:%' then
    v_entity:=substr(p_key,7)::uuid;
    select b.area_id into v_area from public.offers o join public.businesses b on b.id=o.business_id where o.id=v_entity;
  elsif p_key like 'expiry:%' then
    v_entity:=substr(p_key,8)::uuid;
    select b.area_id into v_area from public.ad_campaigns_v1 c join public.businesses b on b.id=c.business_id where c.id=v_entity;
  end if;

  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,event_key,title,body,destination,available_at,category,target_area_id
  ) values(
    p_user,p_role,p_key,p_title,p_body,p_dest,p_at,v_category,
    case when v_area in ('n1','n2') then v_area else null end
  )
  on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
end $$;
revoke all on function nargis_growth_private.auto_notice_v1(uuid,text,text,text,text,text,timestamptz)
  from public,anon,authenticated;

-- Manual broadcasts preserve their exact audience area in each inbox row.
create or replace function nargis_growth_private.broadcast_v2(
  p_audience text,p_area text,p_category text,p_title text,p_body text,p_sound boolean,
  p_destination text,p_send_at timestamptz,p_preview boolean,p_purpose text,p_image_path text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); cid uuid; n integer; people integer; devices integer; v_target uuid; v_at timestamptz;
begin
  perform nargis_private.require_active_session();
  if not nargis_growth_private.notice_can_send_v2()
    then raise exception 'broadcast permission required' using errcode='42501'; end if;
  if p_preview is null then raise exception 'explicit preview or send decision required' using errcode='22023'; end if;
  if p_audience is null or p_audience not in ('all','resident','business')
     or p_area is null or p_area not in ('all','n1','n2')
     or p_purpose is null or p_purpose not in ('general','marketing')
     or (p_category is not null and (
       (p_audience<>'business' and not(p_audience='resident' and p_purpose='marketing'))
       or not exists(select 1 from public.categories where id=p_category and business_enabled)
     ))
  then raise exception 'invalid audience'; end if;

  if p_destination is null then raise exception 'invalid destination' using errcode='22023'; end if;
  if p_destination not in ('#notices','#home','#offers-ui','#mine','#growth') then
    if p_destination !~ '^#(listing/(offer|product)|store|post)/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
       or p_audience<>'resident'
      then raise exception 'invalid destination' using errcode='22023'; end if;
    if p_destination not like '#post/%' and p_purpose<>'marketing'
      then raise exception 'marketing consent required' using errcode='22023'; end if;
    v_target:=regexp_replace(p_destination,'^.*/','')::uuid;
    v_at:=greatest(coalesce(p_send_at,now()),now());
    if not (case
      when p_destination like '#listing/offer/%' then exists(
        select 1 from public.offers o join public.businesses b on b.id=o.business_id
        where o.id=v_target and o.status='approved' and b.status='approved' and not b.paused
          and o.starts_at<=now() and o.ends_at>v_at
      )
      when p_destination like '#listing/product/%' then exists(
        select 1 from public.catalog_items i join public.businesses b on b.id=i.business_id
        where i.id=v_target and i.status='approved' and i.available and b.status='approved' and not b.paused
      )
      when p_destination like '#store/%' then exists(
        select 1 from public.businesses b where b.id=v_target and b.status='approved' and not b.paused
      )
      when p_destination like '#post/%' then exists(
        select 1 from public.community_posts p where p.id=v_target and p.status='approved' and not p.closed and p.expires_at>v_at
      )
      else false end)
    then raise exception 'destination unavailable' using errcode='22023'; end if;
  end if;

  select count(*),count(distinct recipient_id) into n,people
    from nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose);
  select count(*) into devices
    from nargis_growth_private.push_subscriptions_v1 s
    join nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose) a
      on a.recipient_id=s.user_id and a.app_role=s.app_role;
  if p_preview then return jsonb_build_object('recipients',n,'people',people,'devices',devices); end if;
  if n=0 then raise exception 'empty audience'; end if;
  if p_send_at is null or p_send_at<now()-interval '1 minute' or p_send_at>now()+interval '30 days'
    then raise exception 'invalid schedule'; end if;
  if p_image_path is not null and not exists(
    select 1 from nargis_growth_private.notice_images_v2 i
    join storage.objects o on o.bucket_id='nargis-notice-images-v2' and o.name=i.path
    where i.path=p_image_path and i.owner_id=uid
  ) then raise exception 'image unavailable'; end if;

  perform pg_advisory_xact_lock(20261210);
  if exists(
    select 1 from public.smart_broadcasts_v1
    where title=btrim(p_title) and body=btrim(p_body) and audience=p_audience and area=p_area
      and category_id is not distinct from p_category and purpose=p_purpose and created_at>now()-interval '1 hour'
  ) then raise exception 'duplicate broadcast'; end if;

  insert into public.smart_broadcasts_v1(
    created_by,title,body,audience,area,category_id,sound,destination,send_at,recipient_count,purpose,image_path
  ) values(
    uid,btrim(p_title),btrim(p_body),p_audience,p_area,p_category,p_sound,p_destination,
    greatest(p_send_at,now()),n,p_purpose,p_image_path
  ) returning id into cid;

  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,broadcast_id,title,body,destination,sound,available_at,
    purpose,category_id,image_path,category,target_area_id
  )
  select
    a.recipient_id,a.app_role,cid,btrim(p_title),btrim(p_body),
    case when a.app_role='business' and p_destination in ('#home','#offers-ui') then '#mine'
         when a.app_role='resident' and p_destination in ('#mine','#growth') then '#home'
         else p_destination end,
    p_sound,greatest(p_send_at,now()),p_purpose,p_category,p_image_path,
    case when p_purpose='marketing' then 'marketing' else 'system' end,
    case when p_area in ('n1','n2') then p_area else null end
  from nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose) a;
  get diagnostics n=row_count;
  update public.smart_broadcasts_v1 set recipient_count=n where id=cid;
  return jsonb_build_object('id',cid,'recipients',n,'people',people,'devices',devices);
end $$;
revoke all on function nargis_growth_private.broadcast_v2(text,text,text,text,text,boolean,text,timestamptz,boolean,text,text)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.broadcast_v2(text,text,text,text,text,boolean,text,timestamptz,boolean,text,text)
  to authenticated;

-- Re-registering an endpoint can only attach it to the current account and role.
-- A merchant may opt in while their business is pending so they can receive its
-- approval decision; audience broadcasts still use the existing approved filters.
create or replace function nargis_growth_private.push_register_v1(
  p_role text,p_endpoint text,p_p256dh text,p_auth text,p_enable boolean
) returns boolean
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); n integer;
begin
  perform nargis_private.require_active_session();
  if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
  if p_role is null or p_role not in ('resident','business','control')
     or p_endpoint is null or char_length(p_endpoint)>2048
     or p_endpoint !~ '^https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|[a-z0-9-]+[.]push[.]apple[.]com|[a-z0-9-]+[.]notify[.]windows[.]net)/[^[:space:]]+$'
     or p_enable is null
  then raise exception 'invalid subscription' using errcode='22023'; end if;

  perform pg_advisory_xact_lock(hashtextextended(uid::text||':'||p_role,20261210));
  perform pg_advisory_xact_lock(hashtextextended(p_endpoint,0));

  if not p_enable then
    delete from nargis_growth_private.push_subscriptions_v1
      where endpoint=p_endpoint and user_id=uid and app_role=p_role;
    return true;
  end if;

  if p_role='resident' and not exists(select 1 from public.profiles where id=uid)
    then raise exception 'profile required' using errcode='42501'; end if;
  if p_role='business' and not exists(
    select 1 from public.businesses where owner_id=uid and deleted_at is null
  ) then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists(
    select 1 from public.admin_members where user_id=uid
  ) then raise exception 'admin membership required' using errcode='42501'; end if;
  if not exists(select 1 from nargis_growth_private.push_config_v1)
    then raise exception 'push not initialized'; end if;
  if p_p256dh is null or p_auth is null
     or p_p256dh !~ '^[A-Za-z0-9_-]{87}$'
     or p_auth !~ '^[A-Za-z0-9_-]{22}$'
    then raise exception 'invalid keys' using errcode='22023'; end if;

  delete from nargis_growth_private.push_subscriptions_v1
    where endpoint=p_endpoint and (user_id<>uid or app_role<>p_role);
  if not exists(select 1 from nargis_growth_private.push_subscriptions_v1 where endpoint=p_endpoint) then
    select count(*) into n from nargis_growth_private.push_subscriptions_v1
      where user_id=uid and app_role=p_role;
    if n>=5 then raise exception 'device limit'; end if;
  end if;

  insert into nargis_growth_private.push_subscriptions_v1
    (user_id,app_role,endpoint,p256dh,auth_key)
  values(uid,p_role,p_endpoint,p_p256dh,p_auth)
  on conflict(endpoint) do update
    set user_id=excluded.user_id,app_role=excluded.app_role,
        p256dh=excluded.p256dh,auth_key=excluded.auth_key,updated_at=clock_timestamp();
  return true;
end $$;
revoke all on function nargis_growth_private.push_register_v1(text,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.push_register_v1(text,text,text,text,boolean)
  to authenticated;

create or replace function public.push_register_v1(
  p_role text,p_endpoint text,p_p256dh text default null,
  p_auth text default null,p_enable boolean default true
) returns boolean language sql security invoker set search_path='' as $$
  select nargis_growth_private.push_register_v1(p_role,p_endpoint,p_p256dh,p_auth,p_enable)
$$;
revoke all on function public.push_register_v1(text,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function public.push_register_v1(text,text,text,text,boolean)
  to authenticated;

create or replace function nargis_growth_private.open_smart_notice_v2(p_id uuid,p_role text)
returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null or p_role is null or p_role not in ('resident','business','control')
    then return false; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid())
    then return false; end if;
  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid())
    then return false; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null)
    then return false; end if;
  update public.smart_notice_inbox_v1
    set opened_at=coalesce(opened_at,now()),is_read=true
    where id=p_id and recipient_id=auth.uid() and app_role=p_role and available_at<=now()
      and (
        target_area_id is null or p_role='control'
        or (p_role='resident' and exists(
          select 1 from public.profiles p where p.id=auth.uid() and p.area_id=target_area_id
        ))
        or (p_role='business' and exists(
          select 1 from public.businesses b where b.owner_id=auth.uid() and b.area_id=target_area_id and b.deleted_at is null
        ))
      );
  get diagnostics n=row_count;
  return n=1;
end $$;
revoke all on function nargis_growth_private.open_smart_notice_v2(uuid,text)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.open_smart_notice_v2(uuid,text)
  to authenticated;
create or replace function public.open_smart_notice_v2(p_id uuid,p_role text)
returns boolean language sql security invoker set search_path='' as $$
  select nargis_growth_private.open_smart_notice_v2(p_id,p_role)
$$;
revoke all on function public.open_smart_notice_v2(uuid,text)
  from public,anon,authenticated;
grant execute on function public.open_smart_notice_v2(uuid,text)
  to authenticated;

-- A read receipt must not cancel an independent device-delivery attempt.
alter table nargis_growth_private.push_jobs_v1
  drop constraint push_jobs_v1_attempts_check;
alter table nargis_growth_private.push_jobs_v1
  add constraint push_jobs_v1_attempts_check check (attempts between 0 and 8);

create or replace function nargis_growth_private.push_enqueue_v1()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into nargis_growth_private.push_jobs_v1
    (subscription_id,source_key,notice_id,payload,available_at)
  select s.id,'smart:'||new.id,new.id,
    jsonb_build_object(
      'id',new.id,'title',new.title,'body',new.body,
      'destination',new.destination,'sound',new.sound,'image_path',new.image_path
    ),new.available_at
  from nargis_growth_private.push_subscriptions_v1 s
  left join public.notification_delivery_preferences_v3 p
    on p.user_id=s.user_id and p.app_role=s.app_role
  where s.user_id=new.recipient_id and s.app_role=new.app_role
    and coalesce(p.push_enabled,true)
    and (new.category='system' or not (new.category=any(coalesce(p.muted_categories,'{}'::text[]))))
  on conflict(subscription_id,source_key) do nothing;
  return new;
end $$;

create or replace function public.push_worker_claim_v1(p_limit integer default 30)
returns table(job_id uuid,lease_token uuid,endpoint text,p256dh text,auth_key text,payload jsonb)
language plpgsql security invoker set search_path='' as $$
begin
  -- Expire old jobs and jobs whose target area is no longer the user's area.
  update nargis_growth_private.push_jobs_v1 j set state='dead',finished_at=now(),
    lease_token=null,lease_until=null
  where j.state in ('pending','leased')
    and (
      j.available_at<now()-interval '7 days'
      or (j.attempts>=8 and coalesce(j.lease_until,now())<=now())
      or exists(
        select 1 from public.smart_notice_inbox_v1 n
        where n.id=j.notice_id and n.target_area_id is not null
          and (
            (n.app_role='resident' and not exists(
              select 1 from public.profiles p where p.id=n.recipient_id and p.area_id=n.target_area_id
            ))
            or (n.app_role='business' and not exists(
              select 1 from public.businesses b where b.owner_id=n.recipient_id
                and b.area_id=n.target_area_id and b.deleted_at is null
            ))
          )
      )
    );

  return query
  with due as (
    select j.id from nargis_growth_private.push_jobs_v1 j
    join nargis_growth_private.push_subscriptions_v1 s on s.id=j.subscription_id
    where j.available_at<=now() and j.next_attempt<=now() and j.attempts<8
      and (j.state='pending' or (j.state='leased' and j.lease_until<=now()))
      and not exists(
        select 1 from public.smart_notice_inbox_v1 n
        where n.id=j.notice_id and n.target_area_id is not null
          and (
            (n.app_role='resident' and not exists(
              select 1 from public.profiles p where p.id=n.recipient_id and p.area_id=n.target_area_id
            ))
            or (n.app_role='business' and not exists(
              select 1 from public.businesses b where b.owner_id=n.recipient_id
                and b.area_id=n.target_area_id and b.deleted_at is null
            ))
          )
      )
    order by j.available_at,j.id
    for update of j skip locked
    limit greatest(1,least(coalesce(p_limit,30),30))
  ), claimed as (
    update nargis_growth_private.push_jobs_v1 j
      set state='leased',attempts=j.attempts+1,lease_token=gen_random_uuid(),
          lease_until=now()+interval '3 minutes'
    from due where j.id=due.id returning j.*
  )
  select c.id,c.lease_token,s.endpoint,s.p256dh,s.auth_key,c.payload
  from claimed c join nargis_growth_private.push_subscriptions_v1 s on s.id=c.subscription_id;
end $$;
revoke all on function public.push_worker_claim_v1(integer) from public,anon,authenticated;
grant execute on function public.push_worker_claim_v1(integer) to service_role;

create or replace function public.push_worker_finish_v1(p_id uuid,p_lease uuid,p_code integer)
returns boolean language plpgsql security invoker set search_path='' as $$
declare job record;
begin
  select * into job from nargis_growth_private.push_jobs_v1
  where id=p_id and lease_token=p_lease and state='leased' for update;
  if not found then return false; end if;

  if p_code in (404,410) then
    update nargis_growth_private.push_jobs_v1
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
    delete from nargis_growth_private.push_subscriptions_v1
      where id=job.subscription_id
        and updated_at<=job.lease_until-interval '3 minutes';
  elsif p_code between 200 and 299 then
    update nargis_growth_private.push_jobs_v1
      set state='sent',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
  elsif job.attempts>=8 or p_code in (400,401,403,413) then
    update nargis_growth_private.push_jobs_v1
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
  else
    update nargis_growth_private.push_jobs_v1
      set state='pending',
          next_attempt=now()+make_interval(mins=>power(2,least(job.attempts,8))::integer),
          lease_token=null,lease_until=null
      where id=p_id;
  end if;
  return true;
end $$;
revoke all on function public.push_worker_finish_v1(uuid,uuid,integer)
  from public,anon,authenticated;
grant execute on function public.push_worker_finish_v1(uuid,uuid,integer)
  to service_role;

create or replace function nargis_growth_private.kick_push_worker_v1()
returns bigint language plpgsql security definer set search_path='' as $$
declare worker_token text; worker_url text; request_id bigint;
begin
  if exists(select 1 from nargis_growth_private.push_config_v1)
     and not exists(
       select 1 from nargis_growth_private.push_jobs_v1
       where available_at<=now() and next_attempt<=now() and attempts<8
         and (state='pending' or (state='leased' and lease_until<=now()))
     ) then return null; end if;

  select decrypted_secret into worker_token from vault.decrypted_secrets
    where name='nargis-smart-push-worker-v1';
  if worker_token is null then raise exception 'worker token missing'; end if;
  select decrypted_secret into worker_url from vault.decrypted_secrets
    where name='nargis-smart-push-function-url-v1';
  if worker_url is null or worker_url !~ '^https://[a-z0-9-]+[.]supabase[.]co/functions/v1/nargis-smart-push-v1$'
    then raise exception 'push worker endpoint is not configured for this environment'; end if;

  select net.http_post(
    url:=worker_url,
    headers:=jsonb_build_object('Content-Type','application/json','X-Nargis-Worker',worker_token),
    body:='{}'::jsonb,timeout_milliseconds:=90000
  ) into request_id;
  return request_id;
end $$;

-- New moderation work is delivered to admins only, never to resident/merchant
-- subscriptions. The event key makes inserts and status transitions idempotent.
create function nargis_growth_private.admin_queue_notice_v3()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  v_title text;
  v_body text;
  v_destination text;
  v_category text:='moderation';
  v_event text;
  admin record;
begin
  if coalesce(new.status,'') not in ('pending','submitted','new') then return new; end if;
  if tg_op='UPDATE' and old.status is not distinct from new.status then return new; end if;

  case tg_table_name
    when 'businesses' then
      v_title:='نشاط جديد يحتاج المراجعة';
      v_destination:='#moderate/businesses/pending/0';
    when 'reports' then
      v_title:='بلاغ جديد يحتاج المراجعة';
      v_destination:='#moderate/reports/pending/0';
      v_category:='reports';
    when 'business_verifications' then
      v_title:='طلب توثيق جديد';
      v_destination:='#moderate/business_verifications/pending/0';
    when 'moderation_appeals' then
      v_title:='اعتراض جديد يحتاج المراجعة';
      v_destination:='#request-admin/moderation_appeals/pending/0';
    when 'account_requests' then
      v_title:='طلب حساب جديد يحتاج الإجراء';
      v_destination:='#request-admin/account_requests/pending/0';
    when 'community_posts' then
      v_title:='منشور جديد يحتاج المراجعة';
      v_destination:='#moderate/community_posts/all/0';
    when 'request_replies' then
      v_title:='رد جديد يحتاج المراجعة';
      v_destination:='#moderate/request_replies/all/0';
    when 'ad_merchant_requests_v2' then
      v_title:='طلب إعلان جديد من تاجر';
      v_destination:='#ads-admin';
    else return new;
  end case;

  v_event:='admin:'||tg_table_name||':'||new.id::text||':'||new.status;
  v_body:='يوجد عنصر جديد في قائمة الإدارة. افتح الإشعارات لمراجعته.';
  for admin in select user_id from public.admin_members loop
    insert into public.smart_notice_inbox_v1(
      recipient_id,app_role,event_key,title,body,destination,sound,available_at,category
    ) values(
      admin.user_id,'control',v_event,v_title,v_body,v_destination,true,now(),v_category
    )
    on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
  end loop;
  return new;
end $$;
revoke all on function nargis_growth_private.admin_queue_notice_v3() from public,anon,authenticated;

drop trigger if exists nargis_admin_queue_notice_v3 on public.businesses;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.businesses
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.reports;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.reports
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.business_verifications;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.business_verifications
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.moderation_appeals;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.moderation_appeals
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.account_requests;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.account_requests
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.community_posts;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.community_posts
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.request_replies;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.request_replies
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.ad_merchant_requests_v2;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.ad_merchant_requests_v2
  for each row execute function nargis_growth_private.admin_queue_notice_v3();

-- Cancel queued device deliveries as soon as a resident changes area or all of
-- a merchant's businesses leave the area that a notice targeted.
create function nargis_growth_private.cancel_stale_area_push_v3()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='profiles' and old.area_id is distinct from new.area_id then
    update nargis_growth_private.push_jobs_v1 j
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
    from public.smart_notice_inbox_v1 n
    where j.notice_id=n.id and n.recipient_id=new.id and n.app_role='resident'
      and n.target_area_id is not null and n.target_area_id is distinct from new.area_id
      and j.state in ('pending','leased');
  elsif tg_table_name='businesses' and old.area_id is distinct from new.area_id then
    update nargis_growth_private.push_jobs_v1 j
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
    from public.smart_notice_inbox_v1 n
    where j.notice_id=n.id and n.recipient_id=new.owner_id and n.app_role='business'
      and n.target_area_id is not null
      and not exists(
        select 1 from public.businesses b where b.owner_id=new.owner_id
          and b.area_id=n.target_area_id and b.deleted_at is null
      )
      and j.state in ('pending','leased');
  end if;
  return new;
end $$;
revoke all on function nargis_growth_private.cancel_stale_area_push_v3() from public,anon,authenticated;
drop trigger if exists nargis_cancel_stale_area_push_v3 on public.profiles;
create trigger nargis_cancel_stale_area_push_v3 after update of area_id on public.profiles
  for each row execute function nargis_growth_private.cancel_stale_area_push_v3();
drop trigger if exists nargis_cancel_stale_area_push_v3 on public.businesses;
create trigger nargis_cancel_stale_area_push_v3 after update of area_id on public.businesses
  for each row execute function nargis_growth_private.cancel_stale_area_push_v3();

commit;

  and p.id=substr(n.event_key,9)::uuid
  and p.area_id in ('n1','n2')
  and n.target_area_id is null;

update public.smart_notice_inbox_v1 n
set target_area_id=b.area_id
from public.offers o join public.businesses b on b.id=o.business_id
where n.event_key like 'offer:%'
  and o.id=substr(n.event_key,7)::uuid
  and b.area_id in ('n1','n2')
  and n.target_area_id is null;

update public.smart_notice_inbox_v1 n
set target_area_id=b.area_id
from public.ad_campaigns_v1 c join public.businesses b on b.id=c.business_id
where n.event_key like 'expiry:%'
  and c.id=substr(n.event_key,8)::uuid
  and b.area_id in ('n1','n2')
  and n.target_area_id is null;

-- Per-account, per-app delivery preferences. Core system/security notices
-- are never muted; inbox persistence is independent from push opt-in.
create table public.notification_delivery_preferences_v3 (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  app_role text not null check (app_role in ('resident','business','control')),
  muted_categories text[] not null default '{}',
  push_enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, app_role),
  constraint notification_delivery_preferences_v3_categories_check check (
    cardinality(muted_categories) <= 30
    and array_position(muted_categories, null) is null
    and muted_categories <@ array[
      'requests','replies','business_status','catalog','offers','ads',
      'loyalty','group_buying','moderation','reports','marketing'
    ]::text[]
  )
);
alter table public.notification_delivery_preferences_v3 enable row level security;
revoke all on public.notification_delivery_preferences_v3 from public, anon, authenticated;
grant select on public.notification_delivery_preferences_v3 to authenticated;
grant insert(user_id,app_role,muted_categories,push_enabled,updated_at),
      update(muted_categories,push_enabled,updated_at)
  on public.notification_delivery_preferences_v3 to authenticated;

create policy notification_delivery_preferences_v3_read
  on public.notification_delivery_preferences_v3 for select to authenticated
  using (user_id = (select auth.uid()));
create policy notification_delivery_preferences_v3_insert
  on public.notification_delivery_preferences_v3 for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      (app_role='resident' and exists(select 1 from public.profiles p where p.id=auth.uid()))
      or (app_role='business' and exists(select 1 from public.businesses b where b.owner_id=auth.uid() and b.deleted_at is null))
      or (app_role='control' and exists(select 1 from public.admin_members a where a.user_id=auth.uid()))
    )
  );
create policy notification_delivery_preferences_v3_update
  on public.notification_delivery_preferences_v3 for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      (app_role='resident' and exists(select 1 from public.profiles p where p.id=auth.uid()))
      or (app_role='business' and exists(select 1 from public.businesses b where b.owner_id=auth.uid() and b.deleted_at is null))
      or (app_role='control' and exists(select 1 from public.admin_members a where a.user_id=auth.uid()))
    )
  );
create policy notification_delivery_preferences_v3_session_guard
  on public.notification_delivery_preferences_v3 as restrictive for all to authenticated
  using ((select nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif((select auth.jwt())->>'session_id','')::uuid)
  )))
  with check ((select nargis_private.is_account_access_allowed(
    (select auth.uid()),
    (select nullif((select auth.jwt())->>'session_id','')::uuid)
  )));

create function public.save_notification_delivery_preferences_v3(
  p_role text, p_muted_categories text[], p_push_enabled boolean
) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null
     or p_role not in ('resident','business','control')
     or p_muted_categories is null
     or p_push_enabled is null
     or cardinality(p_muted_categories)>30
     or array_position(p_muted_categories,null) is not null
     or not (p_muted_categories <@ array[
       'requests','replies','business_status','catalog','offers','ads',
       'loyalty','group_buying','moderation','reports','marketing'
     ]::text[])
  then raise exception 'invalid notification preferences' using errcode='22023'; end if;

  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid())
    then raise exception 'resident profile required' using errcode='42501'; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null)
    then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid())
    then raise exception 'admin membership required' using errcode='42501'; end if;

  insert into public.notification_delivery_preferences_v3
    (user_id,app_role,muted_categories,push_enabled,updated_at)
  values(auth.uid(),p_role,p_muted_categories,p_push_enabled,now())
  on conflict(user_id,app_role) do update
    set muted_categories=excluded.muted_categories,
        push_enabled=excluded.push_enabled,
        updated_at=now();
  return true;
end $$;
revoke all on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  from public,anon,authenticated;
grant execute on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  to authenticated;

-- Inbox visibility follows the user's current area. Historical records remain
-- stored, but a notification targeted to a previous area is no longer visible.
alter policy smart_notice_read_v1 on public.smart_notice_inbox_v1
  using (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  );
alter policy smart_notice_mark_v1 on public.smart_notice_inbox_v1
  using (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  )
  with check (
    recipient_id=(select auth.uid()) and available_at<=now()
    and (
      target_area_id is null or app_role='control'
      or (app_role='resident' and exists(
        select 1 from public.profiles p
        where p.id=smart_notice_inbox_v1.recipient_id and p.area_id=smart_notice_inbox_v1.target_area_id
      ))
      or (app_role='business' and exists(
        select 1 from public.businesses b
        where b.owner_id=smart_notice_inbox_v1.recipient_id
          and b.area_id=smart_notice_inbox_v1.target_area_id and b.deleted_at is null
      ))
    )
  );

-- The existing automatic events now receive explicit categories and area scope.
create or replace function nargis_growth_private.auto_notice_v1(
  p_user uuid,p_role text,p_key text,p_title text,p_body text,p_dest text,p_at timestamptz default now()
) returns void language plpgsql security definer set search_path='' as $$
declare
  v_area text;
  v_category text;
  v_entity uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text||':'||p_role,1));
  if (
    select count(*) from public.smart_notice_inbox_v1 n
    where n.recipient_id=p_user and n.app_role=p_role and n.event_key is not null
      and timezone('Africa/Cairo',n.available_at)::date=timezone('Africa/Cairo',p_at)::date
  )>=3 then return; end if;

  v_category:=case
    when p_key like 'request:%' then 'requests'
    when p_key like 'offer:%' then 'offers'
    when p_key like 'expiry:%' then 'ads'
    else 'system'
  end;
  if p_key like 'request:%' then
    v_entity:=substr(p_key,9)::uuid;
    select area_id into v_area from public.community_posts where id=v_entity;
  elsif p_key like 'offer:%' then
    v_entity:=substr(p_key,7)::uuid;
    select b.area_id into v_area from public.offers o join public.businesses b on b.id=o.business_id where o.id=v_entity;
  elsif p_key like 'expiry:%' then
    v_entity:=substr(p_key,8)::uuid;
    select b.area_id into v_area from public.ad_campaigns_v1 c join public.businesses b on b.id=c.business_id where c.id=v_entity;
  end if;

  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,event_key,title,body,destination,available_at,category,target_area_id
  ) values(
    p_user,p_role,p_key,p_title,p_body,p_dest,p_at,v_category,
    case when v_area in ('n1','n2') then v_area else null end
  )
  on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
end $$;
revoke all on function nargis_growth_private.auto_notice_v1(uuid,text,text,text,text,text,timestamptz)
  from public,anon,authenticated;

-- Manual broadcasts preserve their exact audience area in each inbox row.
create or replace function nargis_growth_private.broadcast_v2(
  p_audience text,p_area text,p_category text,p_title text,p_body text,p_sound boolean,
  p_destination text,p_send_at timestamptz,p_preview boolean,p_purpose text,p_image_path text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); cid uuid; n integer; people integer; devices integer; v_target uuid; v_at timestamptz;
begin
  perform nargis_private.require_active_session();
  if not nargis_growth_private.notice_can_send_v2()
    then raise exception 'broadcast permission required' using errcode='42501'; end if;
  if p_preview is null then raise exception 'explicit preview or send decision required' using errcode='22023'; end if;
  if p_audience is null or p_audience not in ('all','resident','business')
     or p_area is null or p_area not in ('all','n1','n2')
     or p_purpose is null or p_purpose not in ('general','marketing')
     or (p_category is not null and (
       (p_audience<>'business' and not(p_audience='resident' and p_purpose='marketing'))
       or not exists(select 1 from public.categories where id=p_category and business_enabled)
     ))
  then raise exception 'invalid audience'; end if;

  if p_destination is null then raise exception 'invalid destination' using errcode='22023'; end if;
  if p_destination not in ('#notices','#home','#offers-ui','#mine','#growth') then
    if p_destination !~ '^#(listing/(offer|product)|store|post)/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
       or p_audience<>'resident'
      then raise exception 'invalid destination' using errcode='22023'; end if;
    if p_destination not like '#post/%' and p_purpose<>'marketing'
      then raise exception 'marketing consent required' using errcode='22023'; end if;
    v_target:=regexp_replace(p_destination,'^.*/','')::uuid;
    v_at:=greatest(coalesce(p_send_at,now()),now());
    if not (case
      when p_destination like '#listing/offer/%' then exists(
        select 1 from public.offers o join public.businesses b on b.id=o.business_id
        where o.id=v_target and o.status='approved' and b.status='approved' and not b.paused
          and o.starts_at<=now() and o.ends_at>v_at
      )
      when p_destination like '#listing/product/%' then exists(
        select 1 from public.catalog_items i join public.businesses b on b.id=i.business_id
        where i.id=v_target and i.status='approved' and i.available and b.status='approved' and not b.paused
      )
      when p_destination like '#store/%' then exists(
        select 1 from public.businesses b where b.id=v_target and b.status='approved' and not b.paused
      )
      when p_destination like '#post/%' then exists(
        select 1 from public.community_posts p where p.id=v_target and p.status='approved' and not p.closed and p.expires_at>v_at
      )
      else false end)
    then raise exception 'destination unavailable' using errcode='22023'; end if;
  end if;

  select count(*),count(distinct recipient_id) into n,people
    from nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose);
  select count(*) into devices
    from nargis_growth_private.push_subscriptions_v1 s
    join nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose) a
      on a.recipient_id=s.user_id and a.app_role=s.app_role;
  if p_preview then return jsonb_build_object('recipients',n,'people',people,'devices',devices); end if;
  if n=0 then raise exception 'empty audience'; end if;
  if p_send_at is null or p_send_at<now()-interval '1 minute' or p_send_at>now()+interval '30 days'
    then raise exception 'invalid schedule'; end if;
  if p_image_path is not null and not exists(
    select 1 from nargis_growth_private.notice_images_v2 i
    join storage.objects o on o.bucket_id='nargis-notice-images-v2' and o.name=i.path
    where i.path=p_image_path and i.owner_id=uid
  ) then raise exception 'image unavailable'; end if;

  perform pg_advisory_xact_lock(20261210);
  if exists(
    select 1 from public.smart_broadcasts_v1
    where title=btrim(p_title) and body=btrim(p_body) and audience=p_audience and area=p_area
      and category_id is not distinct from p_category and purpose=p_purpose and created_at>now()-interval '1 hour'
  ) then raise exception 'duplicate broadcast'; end if;

  insert into public.smart_broadcasts_v1(
    created_by,title,body,audience,area,category_id,sound,destination,send_at,recipient_count,purpose,image_path
  ) values(
    uid,btrim(p_title),btrim(p_body),p_audience,p_area,p_category,p_sound,p_destination,
    greatest(p_send_at,now()),n,p_purpose,p_image_path
  ) returning id into cid;

  insert into public.smart_notice_inbox_v1(
    recipient_id,app_role,broadcast_id,title,body,destination,sound,available_at,
    purpose,category_id,image_path,category,target_area_id
  )
  select
    a.recipient_id,a.app_role,cid,btrim(p_title),btrim(p_body),
    case when a.app_role='business' and p_destination in ('#home','#offers-ui') then '#mine'
         when a.app_role='resident' and p_destination in ('#mine','#growth') then '#home'
         else p_destination end,
    p_sound,greatest(p_send_at,now()),p_purpose,p_category,p_image_path,
    case when p_purpose='marketing' then 'marketing' else 'system' end,
    case when p_area in ('n1','n2') then p_area else null end
  from nargis_growth_private.audience_v2(p_audience,p_area,p_category,p_purpose) a;
  get diagnostics n=row_count;
  update public.smart_broadcasts_v1 set recipient_count=n where id=cid;
  return jsonb_build_object('id',cid,'recipients',n,'people',people,'devices',devices);
end $$;
revoke all on function nargis_growth_private.broadcast_v2(text,text,text,text,text,boolean,text,timestamptz,boolean,text,text)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.broadcast_v2(text,text,text,text,text,boolean,text,timestamptz,boolean,text,text)
  to authenticated;

-- Re-registering an endpoint can only attach it to the current account and role.
-- A merchant may opt in while their business is pending so they can receive its
-- approval decision; audience broadcasts still use the existing approved filters.
create or replace function nargis_growth_private.push_register_v1(
  p_role text,p_endpoint text,p_p256dh text,p_auth text,p_enable boolean
) returns boolean
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); n integer;
begin
  perform nargis_private.require_active_session();
  if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
  if p_role is null or p_role not in ('resident','business','control')
     or p_endpoint is null or char_length(p_endpoint)>2048
     or p_endpoint !~ '^https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|[a-z0-9-]+[.]push[.]apple[.]com|[a-z0-9-]+[.]notify[.]windows[.]net)/[^[:space:]]+$'
     or p_enable is null
  then raise exception 'invalid subscription' using errcode='22023'; end if;

  perform pg_advisory_xact_lock(hashtextextended(uid::text||':'||p_role,20261210));
  perform pg_advisory_xact_lock(hashtextextended(p_endpoint,0));

  if not p_enable then
    delete from nargis_growth_private.push_subscriptions_v1
      where endpoint=p_endpoint and user_id=uid and app_role=p_role;
    return true;
  end if;

  if p_role='resident' and not exists(select 1 from public.profiles where id=uid)
    then raise exception 'profile required' using errcode='42501'; end if;
  if p_role='business' and not exists(
    select 1 from public.businesses where owner_id=uid and deleted_at is null
  ) then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists(
    select 1 from public.admin_members where user_id=uid
  ) then raise exception 'admin membership required' using errcode='42501'; end if;
  if not exists(select 1 from nargis_growth_private.push_config_v1)
    then raise exception 'push not initialized'; end if;
  if p_p256dh is null or p_auth is null
     or p_p256dh !~ '^[A-Za-z0-9_-]{87}$'
     or p_auth !~ '^[A-Za-z0-9_-]{22}$'
    then raise exception 'invalid keys' using errcode='22023'; end if;

  delete from nargis_growth_private.push_subscriptions_v1
    where endpoint=p_endpoint and (user_id<>uid or app_role<>p_role);
  if not exists(select 1 from nargis_growth_private.push_subscriptions_v1 where endpoint=p_endpoint) then
    select count(*) into n from nargis_growth_private.push_subscriptions_v1
      where user_id=uid and app_role=p_role;
    if n>=5 then raise exception 'device limit'; end if;
  end if;

  insert into nargis_growth_private.push_subscriptions_v1
    (user_id,app_role,endpoint,p256dh,auth_key)
  values(uid,p_role,p_endpoint,p_p256dh,p_auth)
  on conflict(endpoint) do update
    set user_id=excluded.user_id,app_role=excluded.app_role,
        p256dh=excluded.p256dh,auth_key=excluded.auth_key,updated_at=clock_timestamp();
  return true;
end $$;
revoke all on function nargis_growth_private.push_register_v1(text,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.push_register_v1(text,text,text,text,boolean)
  to authenticated;

create or replace function public.push_register_v1(
  p_role text,p_endpoint text,p_p256dh text default null,
  p_auth text default null,p_enable boolean default true
) returns boolean language sql security invoker set search_path='' as $$
  select nargis_growth_private.push_register_v1(p_role,p_endpoint,p_p256dh,p_auth,p_enable)
$$;
revoke all on function public.push_register_v1(text,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function public.push_register_v1(text,text,text,text,boolean)
  to authenticated;

create or replace function nargis_growth_private.open_smart_notice_v2(p_id uuid,p_role text)
returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null or p_role is null or p_role not in ('resident','business','control')
    then return false; end if;
  if p_role='control' and not exists(select 1 from public.admin_members where user_id=auth.uid())
    then return false; end if;
  if p_role='resident' and not exists(select 1 from public.profiles where id=auth.uid())
    then return false; end if;
  if p_role='business' and not exists(select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null)
    then return false; end if;
  update public.smart_notice_inbox_v1
    set opened_at=coalesce(opened_at,now()),is_read=true
    where id=p_id and recipient_id=auth.uid() and app_role=p_role and available_at<=now()
      and (
        target_area_id is null or p_role='control'
        or (p_role='resident' and exists(
          select 1 from public.profiles p where p.id=auth.uid() and p.area_id=target_area_id
        ))
        or (p_role='business' and exists(
          select 1 from public.businesses b where b.owner_id=auth.uid() and b.area_id=target_area_id and b.deleted_at is null
        ))
      );
  get diagnostics n=row_count;
  return n=1;
end $$;
revoke all on function nargis_growth_private.open_smart_notice_v2(uuid,text)
  from public,anon,authenticated;
grant execute on function nargis_growth_private.open_smart_notice_v2(uuid,text)
  to authenticated;
create or replace function public.open_smart_notice_v2(p_id uuid,p_role text)
returns boolean language sql security invoker set search_path='' as $$
  select nargis_growth_private.open_smart_notice_v2(p_id,p_role)
$$;
revoke all on function public.open_smart_notice_v2(uuid,text)
  from public,anon,authenticated;
grant execute on function public.open_smart_notice_v2(uuid,text)
  to authenticated;

-- A read receipt must not cancel an independent device-delivery attempt.
alter table nargis_growth_private.push_jobs_v1
  drop constraint push_jobs_v1_attempts_check;
alter table nargis_growth_private.push_jobs_v1
  add constraint push_jobs_v1_attempts_check check (attempts between 0 and 8);

create or replace function nargis_growth_private.push_enqueue_v1()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into nargis_growth_private.push_jobs_v1
    (subscription_id,source_key,notice_id,payload,available_at)
  select s.id,'smart:'||new.id,new.id,
    jsonb_build_object(
      'id',new.id,'title',new.title,'body',new.body,
      'destination',new.destination,'sound',new.sound,'image_path',new.image_path
    ),new.available_at
  from nargis_growth_private.push_subscriptions_v1 s
  left join public.notification_delivery_preferences_v3 p
    on p.user_id=s.user_id and p.app_role=s.app_role
  where s.user_id=new.recipient_id and s.app_role=new.app_role
    and coalesce(p.push_enabled,true)
    and (new.category='system' or not (new.category=any(coalesce(p.muted_categories,'{}'::text[]))))
  on conflict(subscription_id,source_key) do nothing;
  return new;
end $$;

create or replace function public.push_worker_claim_v1(p_limit integer default 30)
returns table(job_id uuid,lease_token uuid,endpoint text,p256dh text,auth_key text,payload jsonb)
language plpgsql security invoker set search_path='' as $$
begin
  -- Expire old jobs and jobs whose target area is no longer the user's area.
  update nargis_growth_private.push_jobs_v1 j set state='dead',finished_at=now(),
    lease_token=null,lease_until=null
  where j.state in ('pending','leased')
    and (
      j.available_at<now()-interval '7 days'
      or (j.attempts>=8 and coalesce(j.lease_until,now())<=now())
      or exists(
        select 1 from public.smart_notice_inbox_v1 n
        where n.id=j.notice_id and n.target_area_id is not null
          and (
            (n.app_role='resident' and not exists(
              select 1 from public.profiles p where p.id=n.recipient_id and p.area_id=n.target_area_id
            ))
            or (n.app_role='business' and not exists(
              select 1 from public.businesses b where b.owner_id=n.recipient_id
                and b.area_id=n.target_area_id and b.deleted_at is null
            ))
          )
      )
    );

  return query
  with due as (
    select j.id from nargis_growth_private.push_jobs_v1 j
    join nargis_growth_private.push_subscriptions_v1 s on s.id=j.subscription_id
    where j.available_at<=now() and j.next_attempt<=now() and j.attempts<8
      and (j.state='pending' or (j.state='leased' and j.lease_until<=now()))
      and not exists(
        select 1 from public.smart_notice_inbox_v1 n
        where n.id=j.notice_id and n.target_area_id is not null
          and (
            (n.app_role='resident' and not exists(
              select 1 from public.profiles p where p.id=n.recipient_id and p.area_id=n.target_area_id
            ))
            or (n.app_role='business' and not exists(
              select 1 from public.businesses b where b.owner_id=n.recipient_id
                and b.area_id=n.target_area_id and b.deleted_at is null
            ))
          )
      )
    order by j.available_at,j.id
    for update of j skip locked
    limit greatest(1,least(coalesce(p_limit,30),30))
  ), claimed as (
    update nargis_growth_private.push_jobs_v1 j
      set state='leased',attempts=j.attempts+1,lease_token=gen_random_uuid(),
          lease_until=now()+interval '3 minutes'
    from due where j.id=due.id returning j.*
  )
  select c.id,c.lease_token,s.endpoint,s.p256dh,s.auth_key,c.payload
  from claimed c join nargis_growth_private.push_subscriptions_v1 s on s.id=c.subscription_id;
end $$;
revoke all on function public.push_worker_claim_v1(integer) from public,anon,authenticated;
grant execute on function public.push_worker_claim_v1(integer) to service_role;

create or replace function public.push_worker_finish_v1(p_id uuid,p_lease uuid,p_code integer)
returns boolean language plpgsql security invoker set search_path='' as $$
declare job record;
begin
  select * into job from nargis_growth_private.push_jobs_v1
  where id=p_id and lease_token=p_lease and state='leased' for update;
  if not found then return false; end if;

  if p_code in (404,410) then
    update nargis_growth_private.push_jobs_v1
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
    delete from nargis_growth_private.push_subscriptions_v1
      where id=job.subscription_id
        and updated_at<=job.lease_until-interval '3 minutes';
  elsif p_code between 200 and 299 then
    update nargis_growth_private.push_jobs_v1
      set state='sent',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
  elsif job.attempts>=8 or p_code in (400,401,403,413) then
    update nargis_growth_private.push_jobs_v1
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
      where id=p_id;
  else
    update nargis_growth_private.push_jobs_v1
      set state='pending',
          next_attempt=now()+make_interval(mins=>power(2,least(job.attempts,8))::integer),
          lease_token=null,lease_until=null
      where id=p_id;
  end if;
  return true;
end $$;
revoke all on function public.push_worker_finish_v1(uuid,uuid,integer)
  from public,anon,authenticated;
grant execute on function public.push_worker_finish_v1(uuid,uuid,integer)
  to service_role;

create or replace function nargis_growth_private.kick_push_worker_v1()
returns bigint language plpgsql security definer set search_path='' as $$
declare worker_token text; worker_url text; request_id bigint;
begin
  if exists(select 1 from nargis_growth_private.push_config_v1)
     and not exists(
       select 1 from nargis_growth_private.push_jobs_v1
       where available_at<=now() and next_attempt<=now() and attempts<8
         and (state='pending' or (state='leased' and lease_until<=now()))
     ) then return null; end if;

  select decrypted_secret into worker_token from vault.decrypted_secrets
    where name='nargis-smart-push-worker-v1';
  if worker_token is null then raise exception 'worker token missing'; end if;
  select decrypted_secret into worker_url from vault.decrypted_secrets
    where name='nargis-smart-push-function-url-v1';
  if worker_url is null or worker_url !~ '^https://[a-z0-9-]+[.]supabase[.]co/functions/v1/nargis-smart-push-v1$'
    then raise exception 'push worker endpoint is not configured for this environment'; end if;

  select net.http_post(
    url:=worker_url,
    headers:=jsonb_build_object('Content-Type','application/json','X-Nargis-Worker',worker_token),
    body:='{}'::jsonb,timeout_milliseconds:=90000
  ) into request_id;
  return request_id;
end $$;

-- New moderation work is delivered to admins only, never to resident/merchant
-- subscriptions. The event key makes inserts and status transitions idempotent.
create function nargis_growth_private.admin_queue_notice_v3()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  v_title text;
  v_body text;
  v_destination text;
  v_category text:='moderation';
  v_event text;
  admin record;
begin
  if coalesce(new.status,'') not in ('pending','submitted','new') then return new; end if;
  if tg_op='UPDATE' and old.status is not distinct from new.status then return new; end if;

  case tg_table_name
    when 'businesses' then
      v_title:='نشاط جديد يحتاج المراجعة';
      v_destination:='#moderate/businesses/pending/0';
    when 'reports' then
      v_title:='بلاغ جديد يحتاج المراجعة';
      v_destination:='#moderate/reports/pending/0';
      v_category:='reports';
    when 'business_verifications' then
      v_title:='طلب توثيق جديد';
      v_destination:='#moderate/business_verifications/pending/0';
    when 'moderation_appeals' then
      v_title:='اعتراض جديد يحتاج المراجعة';
      v_destination:='#request-admin/moderation_appeals/pending/0';
    when 'account_requests' then
      v_title:='طلب حساب جديد يحتاج الإجراء';
      v_destination:='#request-admin/account_requests/pending/0';
    when 'community_posts' then
      v_title:='منشور جديد يحتاج المراجعة';
      v_destination:='#moderate/community_posts/all/0';
    when 'request_replies' then
      v_title:='رد جديد يحتاج المراجعة';
      v_destination:='#moderate/request_replies/all/0';
    when 'ad_merchant_requests_v2' then
      v_title:='طلب إعلان جديد من تاجر';
      v_destination:='#ads-admin';
    else return new;
  end case;

  v_event:='admin:'||tg_table_name||':'||new.id::text||':'||new.status;
  v_body:='يوجد عنصر جديد في قائمة الإدارة. افتح الإشعارات لمراجعته.';
  for admin in select user_id from public.admin_members loop
    insert into public.smart_notice_inbox_v1(
      recipient_id,app_role,event_key,title,body,destination,sound,available_at,category
    ) values(
      admin.user_id,'control',v_event,v_title,v_body,v_destination,true,now(),v_category
    )
    on conflict(recipient_id,app_role,event_key) where event_key is not null do nothing;
  end loop;
  return new;
end $$;
revoke all on function nargis_growth_private.admin_queue_notice_v3() from public,anon,authenticated;

drop trigger if exists nargis_admin_queue_notice_v3 on public.businesses;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.businesses
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.reports;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.reports
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.business_verifications;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.business_verifications
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.moderation_appeals;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.moderation_appeals
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.account_requests;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.account_requests
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.community_posts;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.community_posts
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.request_replies;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.request_replies
  for each row execute function nargis_growth_private.admin_queue_notice_v3();
drop trigger if exists nargis_admin_queue_notice_v3 on public.ad_merchant_requests_v2;
create trigger nargis_admin_queue_notice_v3 after insert or update of status on public.ad_merchant_requests_v2
  for each row execute function nargis_growth_private.admin_queue_notice_v3();

-- Cancel queued device deliveries as soon as a resident changes area or all of
-- a merchant's businesses leave the area that a notice targeted.
create function nargis_growth_private.cancel_stale_area_push_v3()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='profiles' and old.area_id is distinct from new.area_id then
    update nargis_growth_private.push_jobs_v1 j
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
    from public.smart_notice_inbox_v1 n
    where j.notice_id=n.id and n.recipient_id=new.id and n.app_role='resident'
      and n.target_area_id is not null and n.target_area_id is distinct from new.area_id
      and j.state in ('pending','leased');
  elsif tg_table_name='businesses' and old.area_id is distinct from new.area_id then
    update nargis_growth_private.push_jobs_v1 j
      set state='dead',finished_at=now(),lease_token=null,lease_until=null
    from public.smart_notice_inbox_v1 n
    where j.notice_id=n.id and n.recipient_id=new.owner_id and n.app_role='business'
      and n.target_area_id is not null
      and not exists(
        select 1 from public.businesses b where b.owner_id=new.owner_id
          and b.area_id=n.target_area_id and b.deleted_at is null
      )
      and j.state in ('pending','leased');
  end if;
  return new;
end $$;
revoke all on function nargis_growth_private.cancel_stale_area_push_v3() from public,anon,authenticated;
drop trigger if exists nargis_cancel_stale_area_push_v3 on public.profiles;
create trigger nargis_cancel_stale_area_push_v3 after update of area_id on public.profiles
  for each row execute function nargis_growth_private.cancel_stale_area_push_v3();
drop trigger if exists nargis_cancel_stale_area_push_v3 on public.businesses;
create trigger nargis_cancel_stale_area_push_v3 after update of area_id on public.businesses
  for each row execute function nargis_growth_private.cancel_stale_area_push_v3();

commit;
