create extension if not exists pgcrypto;
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
create schema if not exists auth;
create schema if not exists nargis_ads_private;
create table public.categories(id text primary key,name text not null);
create table public.business_subcategories(id text primary key,name text not null,category_id text not null,enabled boolean not null default true);
create table public.businesses(
 id uuid primary key,owner_id uuid not null references auth.users(id),name text not null,
 category_id text references public.categories(id),subcategory_id text references public.business_subcategories(id),area_id text,status text not null default 'approved',
 paused boolean not null default false,deleted_at timestamptz
);
create table public.admin_members(user_id uuid primary key references auth.users(id));
create table public.ad_placements_v1(id text primary key,page text not null,mode text not null);
insert into public.ad_placements_v1 values
 ('A01','home','general'),('A02','home','general'),('A03','home','general'),
 ('A04','search','direct'),('A05','search','related'),('A06','offers','offers'),
 ('A07','category','related'),('A08','detail','complement'),('A09','community','related'),('A10','requests','related');
create table public.ad_campaigns_v1(
 id uuid primary key default gen_random_uuid(),business_id uuid references public.businesses(id) on delete restrict,
 title text not null,target_kind text not null,target_value text not null,placements text[] not null,
 topics text[] not null default '{}',keywords text[] not null default '{}',areas text[] not null default array['all'],
 starts_at timestamptz not null,ends_at timestamptz not null,enabled boolean not null default false,
 approval_status text not null default 'draft',payment_status text not null default 'pending',
 priority smallint not null default 50,quality smallint not null default 50,created_at timestamptz not null default now()
);
create table public.ad_creatives_v1(campaign_id uuid primary key references public.ad_campaigns_v1(id) on delete cascade,media_type text not null,media_b64 text not null);
create table public.ad_bookings_v1(
 campaign_id uuid primary key references public.ad_campaigns_v1(id) on delete restrict,
 agreed_amount numeric(12,2) not null,received_amount numeric(12,2) not null default 0,
 currency text not null default 'EGP',status text not null default 'reserved',confirmed_at timestamptz,
 created_at timestamptz not null default now(),
 check(status<>'confirmed' or (received_amount=agreed_amount and confirmed_at is not null))
);
create or replace function nargis_ads_private.test_sync_booking() returns trigger language plpgsql as $$
begin
 update public.ad_campaigns_v1 set payment_status=case when new.status='confirmed' and new.received_amount=new.agreed_amount and new.confirmed_at is not null then 'confirmed' else 'pending' end where id=new.campaign_id;
 return new;
end $$;
create trigger test_sync_booking after insert or update on public.ad_bookings_v1 for each row execute function nargis_ads_private.test_sync_booking();
insert into auth.users(id,aud,role,email,created_at,updated_at) values
 ('11111111-1111-4111-8111-111111111111','authenticated','authenticated','merchant-test@nargis.invalid',now(),now()),
 ('22222222-2222-4222-8222-222222222222','authenticated','authenticated','admin-test@nargis.invalid',now(),now()),
 ('33333333-3333-4333-8333-333333333333','authenticated','authenticated','other-test@nargis.invalid',now(),now());
insert into public.categories(id,name) values('food','مطاعم');
insert into public.business_subcategories(id,name,category_id,enabled) values('food-rest','مطاعم','food',true);
insert into public.businesses(id,owner_id,name,category_id,subcategory_id,status,paused) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','مطعم الاختبار','food','food-rest','approved',false);
insert into public.admin_members(user_id) values('22222222-2222-4222-8222-222222222222');
