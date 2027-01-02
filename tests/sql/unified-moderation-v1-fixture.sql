\set ON_ERROR_STOP on
create extension if not exists pgcrypto;
do $$ begin
  if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists auth;
create schema if not exists nargis_private;
create table if not exists auth.users(id uuid primary key,email text,created_at timestamptz not null default now());
create or replace function auth.uid() returns uuid language sql stable as $uid$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$uid$;
create or replace function auth.jwt() returns jsonb language sql stable as $jwt$
  select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb
    || jsonb_build_object('session_id',md5(auth.uid()::text)::uuid::text)
$jwt$;
grant usage on schema auth,nargis_private to anon,authenticated,service_role;
grant execute on function auth.uid(),auth.jwt() to anon,authenticated,service_role;
create table if not exists nargis_private.test_active_sessions(
 user_id uuid not null references auth.users(id) on delete cascade,
 session_id uuid not null,
 active boolean not null default true,
 primary key(user_id,session_id)
);
create or replace function nargis_private.require_active_session()
returns void language plpgsql stable security definer set search_path='' as $$
declare v_user uuid:=auth.uid();v_session uuid;
begin
 v_session:=nullif(auth.jwt()->>'session_id','')::uuid;
 if v_user is null or v_session is null or not exists(
  select 1 from nargis_private.test_active_sessions s
  where s.user_id=v_user and s.session_id=v_session and s.active
 ) then
  raise exception 'active user session required' using errcode='42501';
 end if;
end $$;
revoke all on function nargis_private.require_active_session() from public,anon,authenticated;

-- Mirrors the production restrictive RLS session predicate used on account data.
create or replace function nargis_private.is_account_access_allowed(p_user_id uuid,p_session_id uuid)
returns boolean
language sql stable security definer set search_path=''
as $function$
  select p_user_id is not null and p_session_id is not null and exists(
    select 1 from nargis_private.test_active_sessions s
    where s.user_id=p_user_id and s.session_id=p_session_id and s.active
  )
$function$;
revoke all on function nargis_private.is_account_access_allowed(uuid,uuid) from public,anon;
grant execute on function nargis_private.is_account_access_allowed(uuid,uuid) to authenticated;


create table public.admin_members(user_id uuid primary key references auth.users(id),created_at timestamptz default now());
grant select on public.admin_members to authenticated;
create table public.app_sections(id text primary key,is_enabled boolean not null default true);
insert into public.app_sections(id,is_enabled) values('shops',true),('food',true),('services',true);
create table public.businesses(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id),
 name text not null,description text not null,category_id text not null,area_id text not null,
 public_phone text not null,contact_consent boolean not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected','suspended')),
 public_location text,hours_text text,service_mode text not null default 'contact',
 subcategory_id uuid,social_links jsonb not null default '{}'::jsonb,mall_place_id uuid,
 paused boolean not null default false,deleted_at timestamptz,admin_deleted_at timestamptz,
 created_at timestamptz not null default now()
);
create table public.business_directory_sections(business_id uuid not null references public.businesses(id) on delete cascade,section_id text not null references public.app_sections(id),primary key(business_id,section_id));
create table public.catalog_items(
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses(id),
 kind text not null check(kind in ('product','menu','service')),
 name text not null,description text not null default '',price numeric(12,2),
 available boolean not null default true,
 status text not null default 'pending' check(status in ('pending','approved','rejected','suspended')),
 merchant_deleted_at timestamptz,admin_deleted_at timestamptz,
 review_reason text,
 created_at timestamptz not null default now()
);
create table public.offers(
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses(id),
 title text not null,description text not null,price numeric(12,2) not null,old_price numeric(12,2),
 starts_at timestamptz not null default now(),ends_at timestamptz,
 until_sold_out boolean not null default false,merchant_enabled boolean not null default true,
 merchant_deleted_at timestamptz,
 status text not null default 'pending' check(status in ('pending','approved','rejected','suspended')),
 created_at timestamptz not null default now()
);
create table public.entity_photos(
 id uuid primary key default gen_random_uuid(),
 business_id uuid references public.businesses(id),
 photo_kind text not null check(photo_kind in ('legacy','cover','card')),
 image_b64 text not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected','suspended')),
 created_at timestamptz not null default now()
);
create table public.listing_photos_v5(
 id uuid primary key default gen_random_uuid(),
 catalog_id uuid unique references public.catalog_items(id) on delete cascade,
 offer_id uuid unique references public.offers(id) on delete cascade,
 image_b64 text not null,
 status text not null default 'approved' check(status in ('approved','pending','rejected','suspended')),
 review_reason text,review_revision bigint not null default 1,
 created_at timestamptz not null default now(),
 check(num_nonnulls(catalog_id,offer_id)=1)
);
create or replace function nargis_private.preserve_catalog_item_owner_status()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.businesses b where b.id=old.business_id and b.owner_id=(select auth.uid()))
    and not exists(select 1 from public.admin_members a where a.user_id=(select auth.uid())) then
   if new.name is distinct from old.name or new.kind is distinct from old.kind
      or new.description is distinct from old.description or new.price is distinct from old.price then
     new.status:='pending';
   else new.status:=old.status;
   end if;
 end if;
 return new;
end $$;
create trigger preserve_catalog_item_owner_status before update of status on public.catalog_items
for each row execute function nargis_private.preserve_catalog_item_owner_status();

alter table public.businesses enable row level security;
alter table public.catalog_items enable row level security;
alter table public.offers enable row level security;
alter table public.entity_photos enable row level security;
alter table public.listing_photos_v5 enable row level security;
revoke all on public.businesses,public.catalog_items,public.offers,public.entity_photos,public.listing_photos_v5 from public,anon,authenticated;
grant select on public.businesses,public.catalog_items,public.offers,public.entity_photos,public.listing_photos_v5 to authenticated;

insert into auth.users(id,email) values
 ('00000000-0000-0000-0000-000000000001','owner@example.invalid'),
 ('00000000-0000-0000-0000-000000000002','admin@example.invalid'),
 ('00000000-0000-0000-0000-000000000003','other@example.invalid');
insert into nargis_private.test_active_sessions(user_id,session_id,active)
select id,md5(id::text)::uuid,true from auth.users;

insert into public.admin_members(user_id) values('00000000-0000-0000-0000-000000000002');
insert into public.businesses(
 id,owner_id,name,description,category_id,area_id,public_phone,contact_consent,status,
 public_location,hours_text,service_mode,social_links
) values(
 '10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',
 'Old Shop','An existing local business.','shops','n1','01012345678',true,'approved',
 'Main street','Daily','contact','{}'::jsonb
);
insert into public.business_directory_sections(business_id,section_id) values('10000000-0000-0000-0000-000000000001','shops');
insert into public.catalog_items(id,business_id,kind,name,description,price,available,status)
values('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',
 'product','Old Mug','A clean ceramic mug.',10,true,'approved');
insert into public.offers(id,business_id,title,description,price,old_price,starts_at,ends_at,until_sold_out,status)
values('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',
 'Old Offer','A valid existing offer.',20,30,now()-interval '1 hour',now()+interval '1 day',false,'approved');
insert into public.entity_photos(business_id,photo_kind,image_b64,status)
values('10000000-0000-0000-0000-000000000001','cover','/9j/AAAAAAAAAAAA','approved'),
      ('10000000-0000-0000-0000-000000000001','card','/9j/BBBBBBBBBBBB','approved');
insert into public.listing_photos_v5(catalog_id,image_b64,status)
values('20000000-0000-0000-0000-000000000001','/9j/CCCCCCCCCCCC','approved');
insert into public.listing_photos_v5(offer_id,image_b64,status)
values('30000000-0000-0000-0000-000000000001','/9j/DDDDDDDDDDDD','approved');
