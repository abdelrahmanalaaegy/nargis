begin;

create table if not exists public.commercial_venues (
 id uuid primary key default gen_random_uuid(),
 name text not null check(char_length(btrim(name)) between 2 and 120),
 venue_type text not null default 'mall' check(venue_type in ('mall','market','commercial_complex','shopping_street','medical_complex')),
 address text null check(address is null or char_length(address)<=240),
 area_id text not null default 'n1' references public.areas(id),
 operational_status text not null default 'unknown' check(operational_status in ('unknown','operating','under_construction','opening_soon','temporarily_closed','closed','cancelled')),
 is_approved boolean not null default false,
 is_active boolean not null default true,
 sort_order integer not null default 100,
 created_by uuid not null default auth.uid(),
 updated_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(venue_type,name)
);

create index if not exists commercial_venues_public_idx on public.commercial_venues(venue_type,is_approved,is_active,sort_order,name);

create table if not exists public.commercial_venue_suggestions (
 id uuid primary key default gen_random_uuid(),
 name text not null check(char_length(btrim(name)) between 2 and 120),
 address text null check(address is null or char_length(address)<=240),
 details text not null default '' check(char_length(details)<=600),
 venue_type text not null default 'mall' check(venue_type in ('mall','market','commercial_complex','shopping_street','medical_complex')),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 suggested_by uuid not null default auth.uid() references auth.users(id),
 reviewed_by uuid null references auth.users(id),
 reviewed_at timestamptz null,
 approved_venue_id uuid null references public.commercial_venues(id) on delete set null,
 created_at timestamptz not null default now()
);

alter table public.businesses add column if not exists mall_place_id uuid null references public.commercial_venues(id) on delete set null;
create index if not exists businesses_mall_place_idx on public.businesses(mall_place_id,status) where mall_place_id is not null;

alter table public.commercial_venues enable row level security;
alter table public.commercial_venue_suggestions enable row level security;
revoke all on public.commercial_venues,public.commercial_venue_suggestions from public,anon,authenticated;
grant select(id,name,venue_type,address,area_id,operational_status,is_approved,is_active,sort_order) on public.commercial_venues to anon,authenticated;
grant insert(name,address,details,venue_type) on public.commercial_venue_suggestions to authenticated;
create policy commercial_venues_public_read_v1 on public.commercial_venues for select to anon,authenticated using(is_approved=true and is_active=true and operational_status not in ('temporarily_closed','closed','cancelled'));
create policy commercial_venue_suggestions_owner_insert_v1 on public.commercial_venue_suggestions for insert to authenticated with check(suggested_by=(select auth.uid()) and status='pending' and reviewed_by is null and reviewed_at is null and approved_venue_id is null);
grant select(mall_place_id) on public.businesses to anon,authenticated;
grant insert(mall_place_id),update(mall_place_id) on public.businesses to authenticated;

create or replace function public.mall_directory_options_v1()
returns table(id uuid,name text,venue_type text,address text,area_id text,operational_status text)
language sql stable security definer set search_path=''
as $$
 select v.id,v.name,v.venue_type,v.address,v.area_id,v.operational_status
 from public.commercial_venues v
 where v.is_approved=true and v.is_active=true and v.venue_type='mall' and v.operational_status not in ('temporarily_closed','closed','cancelled')
 order by v.sort_order,v.name
$$;

create or replace function public.mall_suggestion_submit_v1(p_name text,p_address text default null,p_details text default '')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'authentication required' using errcode='42501'; end if;
 if char_length(btrim(coalesce(p_name,''))) not between 2 and 120 then raise exception 'invalid name' using errcode='22023'; end if;
 if exists(select 1 from public.commercial_venues v where v.venue_type='mall' and lower(btrim(v.name))=lower(btrim(p_name))) then
  return jsonb_build_object('state','already_exists');
 end if;
 insert into public.commercial_venue_suggestions(name,address,details,suggested_by)
 values(btrim(p_name),nullif(btrim(coalesce(p_address,'')),''),left(coalesce(p_details,''),600),auth.uid())
 returning id into v_id;
 return jsonb_build_object('state','submitted','id',v_id);
end $$;

create or replace function public.mall_admin_feed_v1()
returns jsonb language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null or not exists(select 1 from public.admin_members a where a.user_id=auth.uid()) then
  raise exception 'admin membership required' using errcode='42501';
 end if;
 return jsonb_build_object(
  'venues',(select coalesce(jsonb_agg(to_jsonb(v) order by v.sort_order,v.name),'[]'::jsonb) from public.commercial_venues v),
  'suggestions',(select coalesce(jsonb_agg(to_jsonb(s) order by s.created_at),'[]'::jsonb) from public.commercial_venue_suggestions s where s.status='pending')
 );
end $$;

create or replace function public.mall_admin_save_v1(p_id uuid,p_name text,p_address text,p_operational_status text,p_is_active boolean,p_sort_order integer default 100)
returns public.commercial_venues language plpgsql security definer set search_path=''
as $$
declare result public.commercial_venues;
begin
 if auth.uid() is null or not exists(select 1 from public.admin_members a where a.user_id=auth.uid()) then
  raise exception 'admin membership required' using errcode='42501';
 end if;
 if char_length(btrim(coalesce(p_name,''))) not between 2 and 120
  or coalesce(p_operational_status,'') not in ('unknown','operating','under_construction','opening_soon','temporarily_closed','closed','cancelled') then
  raise exception 'invalid venue data' using errcode='22023';
 end if;
 if p_id is null then
  insert into public.commercial_venues(name,address,operational_status,is_active,is_approved,created_by,updated_by,sort_order)
  values(btrim(p_name),nullif(btrim(coalesce(p_address,'')),''),p_operational_status,coalesce(p_is_active,true),true,auth.uid(),auth.uid(),coalesce(p_sort_order,100))
  returning * into result;
 else
  update public.commercial_venues set name=btrim(p_name),address=nullif(btrim(coalesce(p_address,'')),''),
   operational_status=p_operational_status,is_active=coalesce(p_is_active,true),sort_order=coalesce(p_sort_order,100),updated_by=auth.uid(),updated_at=now()
  where id=p_id returning * into result;
  if result.id is null then raise exception 'venue not found' using errcode='P0002'; end if;
 end if;
 return result;
end $$;

create or replace function public.mall_suggestion_decide_v1(p_id uuid,p_decision text,p_operational_status text default 'unknown')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare s public.commercial_venue_suggestions; v_id uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.admin_members a where a.user_id=auth.uid()) then
  raise exception 'admin membership required' using errcode='42501';
 end if;
 if p_decision not in ('approve','reject') or p_operational_status not in ('unknown','operating','under_construction','opening_soon','temporarily_closed','closed','cancelled') then
  raise exception 'invalid decision' using errcode='22023';
 end if;
 select * into s from public.commercial_venue_suggestions where id=p_id and status='pending' for update;
 if s.id is null then return jsonb_build_object('state','stale'); end if;
 if p_decision='approve' then
  insert into public.commercial_venues(name,venue_type,address,operational_status,is_approved,is_active,created_by,updated_by)
  values(s.name,s.venue_type,s.address,p_operational_status,true,true,auth.uid(),auth.uid())
  on conflict(venue_type,name) do update set is_approved=true,is_active=true,operational_status=excluded.operational_status,updated_at=now(),updated_by=auth.uid()
  returning id into v_id;
 end if;
 update public.commercial_venue_suggestions set status=case when p_decision='approve' then 'approved' else 'rejected' end,
 reviewed_by=auth.uid(),reviewed_at=now(),approved_venue_id=v_id where id=p_id;
 return jsonb_build_object('state','saved','venue_id',v_id);
end $$;

revoke all on function public.mall_directory_options_v1() from public;
revoke all on function public.mall_suggestion_submit_v1(text,text,text) from public,anon;
revoke all on function public.mall_admin_feed_v1() from public,anon;
revoke all on function public.mall_admin_save_v1(uuid,text,text,text,boolean,integer) from public,anon;
revoke all on function public.mall_suggestion_decide_v1(uuid,text,text) from public,anon;
grant execute on function public.mall_directory_options_v1() to anon,authenticated;
grant execute on function public.mall_suggestion_submit_v1(text,text,text) to authenticated;
grant execute on function public.mall_admin_feed_v1() to authenticated;
grant execute on function public.mall_admin_save_v1(uuid,text,text,text,boolean,integer) to authenticated;
grant execute on function public.mall_suggestion_decide_v1(uuid,text,text) to authenticated;

insert into public.commercial_venues(name,venue_type,area_id,operational_status,is_approved,is_active,sort_order)
values
 ('الحياة','mall','n1','unknown',true,true,10),
 ('اللؤلؤة','mall','n1','unknown',true,true,20),
 ('طيبة','mall','n1','unknown',true,true,30),
 ('جولدن بلازا','mall','n1','unknown',true,true,40),
 ('المعز','mall','n1','unknown',true,true,50)
on conflict(venue_type,name) do nothing;

commit;
