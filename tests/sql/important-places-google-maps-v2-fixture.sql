\set ON_ERROR_STOP on
create extension if not exists pgcrypto;
do $$ begin
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
end $$;
create schema auth;
create schema nargis_private;
create table auth.users(id uuid primary key,email text);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create or replace function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('session_id',md5(auth.uid()::text)::uuid::text) $$;
create table nargis_private.test_active_sessions(user_id uuid not null references auth.users(id),session_id uuid not null,active boolean not null,primary key(user_id,session_id));
create or replace function nargis_private.require_active_session()
returns void language plpgsql stable security definer set search_path=''
as $function$
begin
 if auth.uid() is null or not exists(select 1 from nargis_private.test_active_sessions s
  where s.user_id=auth.uid() and s.session_id=nullif(auth.jwt()->>'session_id','')::uuid and s.active) then
  raise exception 'active user session required' using errcode='42501';
 end if;
end $function$;
revoke all on function nargis_private.require_active_session() from public,anon,authenticated;
create table public.admin_members(user_id uuid primary key references auth.users(id));
grant select on public.admin_members to authenticated;
create table public.important_places(
 id uuid primary key default gen_random_uuid(),category text not null,name text not null,description text not null default '',
 address text not null,phone text,latitude double precision,longitude double precision,
 image_data_url text,has_image boolean not null default false,schedule jsonb not null default '[]'::jsonb,hours_text text not null default '',
 is_active boolean not null default true,sort_order integer not null default 100,updated_at timestamptz not null default now()
);
alter table public.important_places enable row level security;
grant select on public.important_places to anon,authenticated;
create policy important_places_public_active_read on public.important_places for select to anon,authenticated using(is_active=true);
insert into auth.users(id,email) values
 ('00000000-0000-0000-0000-000000000001','admin@test.invalid'),
 ('00000000-0000-0000-0000-000000000002','member@test.invalid');
insert into nargis_private.test_active_sessions(user_id,session_id,active)
select id,md5(id::text)::uuid,true from auth.users;
insert into public.admin_members(user_id) values('00000000-0000-0000-0000-000000000001');
