begin;

-- Unified notification roles and durable device delivery.
-- Existing rows are retained; this migration only widens supported roles and
-- separates inbox read-state from push-delivery state.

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

-- Per-app notification controls. Critical account/security notices are never
-- suppressed by these optional category preferences.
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
      'loyalty','group_buying','moderation','reports','system','marketing'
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
  with check (user_id = (select auth.uid()));
create policy notification_delivery_preferences_v3_update
  on public.notification_delivery_preferences_v3 for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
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
     or cardinality(p_muted_categories) > 30
     or array_position(p_muted_categories,null) is not null
     or not (p_muted_categories <@ array[
       'requests','replies','business_status','catalog','offers','ads',
       'loyalty','group_buying','moderation','reports','system','marketing'
     ]::text[])
  then raise exception 'invalid notification preferences' using errcode='22023'; end if;

  if p_role='resident' and not exists (
    select 1 from public.profiles where id=auth.uid()
  ) then raise exception 'resident profile required' using errcode='42501'; end if;
  if p_role='business' and not exists (
    select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null
  ) then raise exception 'business account required' using errcode='42501'; end if;
  if p_role='control' and not exists (
    select 1 from public.admin_members where user_id=auth.uid()
  ) then raise exception 'admin membership required' using errcode='42501'; end if;

  insert into public.notification_delivery_preferences_v3
    (user_id,app_role,muted_categories,push_enabled,updated_at)
  values (auth.uid(),p_role,p_muted_categories,p_push_enabled,now())
  on conflict (user_id,app_role) do update
    set muted_categories=excluded.muted_categories,
        push_enabled=excluded.push_enabled,
        updated_at=now();
  return true;
end $$;
revoke all on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  from public,anon,authenticated;
grant execute on function public.save_notification_delivery_preferences_v3(text,text[],boolean)
  to authenticated;

-- Register only the currently authenticated account for the actual app role.
-- A pending merchant can receive their application decision; admins must be
-- explicit members. Reassigning a shared endpoint deletes all prior-account jobs.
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

-- Admins can read/open only their own control-app notifications.
create or replace function nargis_growth_private.open_smart_notice_v2(p_id uuid,p_role text)
returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
  perform nargis_private.require_active_session();
  if auth.uid() is null or p_role is null or p_role not in ('resident','business','control')
    then return false; end if;
  if p_role='control' and not exists(
    select 1 from public.admin_members where user_id=auth.uid()
  ) then return false; end if;
  if p_role='resident' and not exists(
    select 1 from public.profiles where id=auth.uid()
  ) then return false; end if;
  if p_role='business' and not exists(
    select 1 from public.businesses where owner_id=auth.uid() and deleted_at is null
  ) then return false; end if;
  update public.smart_notice_inbox_v1
    set opened_at=coalesce(opened_at,now()),is_read=true
    where id=p_id and recipient_id=auth.uid() and app_role=p_role and available_at<=now();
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

-- Category-aware push opt-out. Inbox records are always retained.
alter table public.smart_notice_inbox_v1
  add column if not exists category text not null default 'system';
alter table public.smart_notice_inbox_v1
  add constraint smart_notice_inbox_v1_category_check
  check (category in (
    'requests','replies','business_status','catalog','offers','ads',
    'loyalty','group_buying','moderation','reports','system','marketing'
  ));

create or replace function nargis_growth_private.push_enqueue_v1()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into nargis_growth_private.push_jobs_v1
    (subscription_id,source_key,notice_id,payload,available_at)
  select s.id,'smart:'||new.id,new.id,
    jsonb_build_object(
      'id',new.id,'title',new.title,'body',new.body,
      'destination',new.destination,'sound',new.sound
    ),new.available_at
  from nargis_growth_private.push_subscriptions_v1 s
  left join public.notification_delivery_preferences_v3 p
    on p.user_id=s.user_id and p.app_role=s.app_role
  where s.user_id=new.recipient_id and s.app_role=new.app_role
    and coalesce(p.push_enabled,true)
    and (
      new.category='system'
      or not (new.category=any(coalesce(p.muted_categories,'{}'::text[])))
    )
  on conflict(subscription_id,source_key) do nothing;
  return new;
end $$;

-- Do not cancel a device-delivery job merely because the in-app inbox item was
-- read. Reading and transport delivery are independent states.
alter table nargis_growth_private.push_jobs_v1
  drop constraint push_jobs_v1_attempts_check;
alter table nargis_growth_private.push_jobs_v1
  add constraint push_jobs_v1_attempts_check check (attempts between 0 and 8);

create or replace function public.push_worker_claim_v1(p_limit integer default 30)
returns table(job_id uuid,lease_token uuid,endpoint text,p256dh text,auth_key text,payload jsonb)
language plpgsql security invoker set search_path='' as $$
begin
  update nargis_growth_private.push_jobs_v1 j set state='dead',finished_at=now()
  where j.state in ('pending','leased')
    and (j.available_at<now()-interval '7 days'
      or (j.attempts>=8 and coalesce(j.lease_until,now())<=now()));

  return query
  with due as (
    select j.id from nargis_growth_private.push_jobs_v1 j
    join nargis_growth_private.push_subscriptions_v1 s on s.id=j.subscription_id
    where j.available_at<=now() and j.next_attempt<=now() and j.attempts<8
      and (j.state='pending' or (j.state='leased' and j.lease_until<=now()))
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
  from claimed c join nargis_growth_private.push_subscriptions_v1 s
    on s.id=c.subscription_id;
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
    delete from nargis_growth_private.push_subscriptions_v1 where id=job.subscription_id;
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
          next_attempt=now()+make_interval(mins=>least(360,2^least(job.attempts,7))),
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

commit;
