create extension if not exists pgcrypto;
create schema auth;
create schema nargis_private;
create or replace function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
grant usage on schema auth to public;
grant execute on function auth.uid() to public;
do $
begin
 if not exists (select 1 from pg_roles where rolname='anon') then create role anon; end if;
 if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
end
$;
create table public.admin_members(user_id uuid primary key);
insert into public.admin_members(user_id) values('11111111-1111-4111-8111-111111111111');
