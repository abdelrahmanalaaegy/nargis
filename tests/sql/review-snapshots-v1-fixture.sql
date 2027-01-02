\set ON_ERROR_STOP on
create extension if not exists pgcrypto;
do $$ begin
  if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
end $$;
create schema auth;
create schema nargis_private;
create schema nargis_growth_private;
create table auth.users(id uuid primary key,email text);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create or replace function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('session_id',md5(auth.uid()::text)::uuid::text) $$;
create table nargis_private.test_active_sessions(user_id uuid not null references auth.users(id),session_id uuid not null,active boolean not null,primary key(user_id,session_id));
create or replace function nargis_private.is_account_access_allowed(p_user_id uuid,p_session_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select p_user_id is not null and p_session_id is not null and exists(select 1 from nargis_private.test_active_sessions s where s.user_id=p_user_id and s.session_id=p_session_id and s.active) $$;
grant usage on schema auth,nargis_private,nargis_growth_private to anon,authenticated;
grant execute on function auth.uid(),auth.jwt(),nargis_private.is_account_access_allowed(uuid,uuid) to authenticated;
create table public.admin_members(user_id uuid primary key references auth.users(id));
grant select on public.admin_members to authenticated;
create table public.businesses(
 id uuid primary key default gen_random_uuid(),owner_id uuid not null references auth.users(id),
 name text not null,description text not null default '',category_id text not null default 'shops',
 area_id text not null default 'n1',public_phone text not null default '01012345678',
 contact_consent boolean not null default true,status text not null default 'pending',
 public_location text,hours_text text,service_mode text not null default 'contact',
 subcategory_id uuid,social_links jsonb not null default '{}'::jsonb,mall_place_id uuid,
 paused boolean not null default false,deleted_at timestamptz,admin_deleted_at timestamptz,
 review_revision bigint not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table public.catalog_items(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses(id),
 kind text not null default 'product',name text not null,description text not null default '',
 price numeric,available boolean not null default true,status text not null default 'pending',
 merchant_deleted_at timestamptz,admin_deleted_at timestamptz,review_revision bigint not null default 1,
 created_at timestamptz not null default now()
);
create table public.offers(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses(id),
 title text not null,description text not null default '',price numeric not null default 1,old_price numeric,
 starts_at timestamptz not null default now(),ends_at timestamptz,until_sold_out boolean not null default false,
 merchant_enabled boolean not null default true,merchant_deleted_at timestamptz,status text not null default 'pending',
 review_revision bigint not null default 1,created_at timestamptz not null default now()
);
create table public.community_posts(id uuid primary key default gen_random_uuid(),author_id uuid,status text,closed boolean default false,expires_at timestamptz default now()+interval '1 day');
create table public.entity_photos(
 id uuid primary key default gen_random_uuid(),business_id uuid references public.businesses(id),post_id uuid,
 photo_kind text not null default 'cover',image_b64 text not null,status text not null default 'pending',
 review_reason text,review_revision bigint not null default 1,created_at timestamptz not null default now()
);
create table public.listing_photos_v5(
 id uuid primary key default gen_random_uuid(),catalog_id uuid references public.catalog_items(id),
 offer_id uuid references public.offers(id),image_b64 text not null,status text not null default 'approved',
 review_reason text,review_revision bigint not null default 1,photo_kind text,created_at timestamptz not null default now(),
 check(num_nonnulls(catalog_id,offer_id)=1),
 constraint listing_photos_v5_status_check check(status in ('approved','pending','rejected','suspended'))
);
create table public.smart_notice_inbox_v1(
 id uuid primary key default gen_random_uuid(),recipient_id uuid,app_role text,event_key text,title text,body text,
 destination text,sound boolean,available_at timestamptz,category text
);
create unique index smart_notice_inbox_v1_event_uidx on public.smart_notice_inbox_v1(recipient_id,app_role,event_key) where event_key is not null;
create or replace function nargis_growth_private.admin_queue_notice_v3() returns trigger language plpgsql as $$ begin return new; end $$;
create table public.request_replies(id uuid primary key default gen_random_uuid(),status text);
create table public.business_verifications(id uuid primary key default gen_random_uuid(),status text);
create table public.reports(id uuid primary key default gen_random_uuid(),status text);
create table public.loyalty_programs(id uuid primary key default gen_random_uuid(),status text);
create table public.group_campaigns(id uuid primary key default gen_random_uuid(),status text);
create table public.moderation_appeals(id uuid primary key default gen_random_uuid(),status text);
create table public.account_requests(id uuid primary key default gen_random_uuid(),status text);
insert into auth.users(id,email) values
 ('00000000-0000-0000-0000-000000000001','owner@test.invalid'),
 ('00000000-0000-0000-0000-000000000002','admin@test.invalid');
insert into nargis_private.test_active_sessions(user_id,session_id,active)
select id,md5(id::text)::uuid,true from auth.users;
insert into public.admin_members(user_id) values('00000000-0000-0000-0000-000000000002');
alter table public.businesses enable row level security;
alter table public.catalog_items enable row level security;
alter table public.offers enable row level security;
alter table public.entity_photos enable row level security;
alter table public.listing_photos_v5 enable row level security;
grant select on public.businesses,public.catalog_items,public.offers,public.entity_photos,public.listing_photos_v5 to authenticated;
