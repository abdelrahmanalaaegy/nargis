create extension if not exists pgcrypto;
create schema auth;
create schema nargis_private;
create or replace function auth.uid() returns uuid language sql stable as $function$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$function$;
grant usage on schema auth to public;
grant execute on function auth.uid() to public;

create or replace function auth.jwt() returns jsonb language sql stable as $function$
 select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)
$function$;
create or replace function auth.role() returns text language sql stable as $function$
 select nullif(current_setting('request.jwt.claim.role',true),'')
$function$;
grant execute on function auth.jwt() to public;
grant execute on function auth.role() to public;
create table auth.users(id uuid primary key);
create table auth.sessions(id uuid primary key,user_id uuid not null references auth.users(id),not_after timestamptz);
create table nargis_private.account_controls(user_id uuid primary key,suspended boolean not null default false,deleted_at timestamptz,auth_sync_pending boolean not null default false);
insert into auth.users(id) values
 ('11111111-1111-4111-8111-111111111111'),
 ('22222222-2222-4222-8222-222222222222');
insert into auth.sessions(id,user_id) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','22222222-2222-4222-8222-222222222222');
create or replace function nargis_private.is_account_access_allowed(p_user uuid,p_session uuid)
returns boolean language sql stable security definer set search_path=''
as $function$
 select p_user is not null and p_session is not null
  and not exists(select 1 from nargis_private.account_controls c where c.user_id=p_user and (c.suspended or c.deleted_at is not null or c.auth_sync_pending))
  and exists(select 1 from auth.sessions s where s.id=p_session and s.user_id=p_user and (s.not_after is null or s.not_after>now()))
$function$;
create or replace function nargis_private.require_active_session()
returns void language plpgsql stable security definer set search_path=''
as $function$
declare v_user uuid:=auth.uid(); v_session uuid:=nullif(auth.jwt()->>'session_id','')::uuid;
begin
 if coalesce(auth.role(),'')='service_role' then return; end if;
 if v_user is null or v_session is null or not nargis_private.is_account_access_allowed(v_user,v_session) then
  raise exception 'active user session required' using errcode='42501';
 end if;
end
$function$;
create table public.areas(id text primary key);
insert into public.areas(id) values('n1');
create table public.businesses(id uuid primary key,owner_id uuid,name text,status text,paused boolean not null default false,deleted_at timestamptz);
do $block$
begin
 if not exists (select 1 from pg_roles where rolname='anon') then create role anon; end if;
 if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
end
$block$;
create table public.admin_members(user_id uuid primary key);
grant select on public.admin_members to authenticated;
insert into public.admin_members(user_id) values('11111111-1111-4111-8111-111111111111');

create or replace function nargis_private.normalize_business_name_v1(p_name text)
returns text language sql immutable set search_path=''
as $function$
 select lower(btrim(coalesce(p_name,'')))
$function$;
