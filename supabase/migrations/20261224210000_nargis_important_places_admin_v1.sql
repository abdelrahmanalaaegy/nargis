begin;

create table if not exists public.important_places (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in (
    'police','hospital','health_unit','ambulance','pharmacy','school','bakery','ration_outlet',
    'mobile_ration','post_office','atm','government_service','youth_center',
    'civil_defense','public_transport','other'
  )),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  description text not null default '' check (char_length(description) <= 1200),
  address text not null check (char_length(btrim(address)) between 3 and 240),
  phone text null check (phone is null or char_length(phone) <= 40),
  latitude double precision null check (latitude is null or latitude between -90 and 90),
  longitude double precision null check (longitude is null or longitude between -180 and 180),
  image_data_url text null check (
    image_data_url is null or (
      image_data_url ~ '^data:image/(jpeg|png|webp);base64,'
      and char_length(image_data_url) <= 300000
    )
  ),
  has_image boolean generated always as (image_data_url is not null) stored,
  schedule jsonb not null default '[]'::jsonb check (
    jsonb_typeof(schedule) = 'array' and pg_column_size(schedule) <= 12000
  ),
  hours_text text not null default '' check (char_length(hours_text) <= 240),
  is_active boolean not null default true,
  sort_order integer not null default 100,
  created_by uuid not null default auth.uid(),
  updated_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists important_places_public_idx
  on public.important_places (is_active, category, sort_order, name);

create or replace function nargis_private.important_places_admin_guard_v1()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not exists (
    select 1 from public.admin_members a where a.user_id = auth.uid()
  ) then
    raise exception 'admin membership required' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.updated_by := auth.uid();
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.updated_by := auth.uid();
  end if;
  new.updated_at := now();
  return new;
end
$function$;

revoke all on function nargis_private.important_places_admin_guard_v1() from public, anon, authenticated;
drop trigger if exists important_places_admin_guard_v1 on public.important_places;
create trigger important_places_admin_guard_v1
before insert or update on public.important_places
for each row execute function nargis_private.important_places_admin_guard_v1();

alter table public.important_places enable row level security;
drop policy if exists important_places_public_read_v1 on public.important_places;
create policy important_places_public_read_v1 on public.important_places
for select to anon, authenticated using (is_active = true);
drop policy if exists important_places_admin_all_v1 on public.important_places;
create policy important_places_admin_all_v1 on public.important_places
for all to authenticated
using (exists (select 1 from public.admin_members a where a.user_id = (select auth.uid())))
with check (exists (select 1 from public.admin_members a where a.user_id = (select auth.uid())));

-- Keep public directory fields readable, but never expose inline image bytes through PostgREST table reads.
revoke all on table public.important_places from anon, authenticated;
grant select (
  id, category, name, description, address, phone, latitude, longitude,
  has_image, schedule, hours_text, is_active, sort_order, updated_at
) on public.important_places to anon, authenticated;

drop function if exists public.important_places_admin_feed_v1();
create function public.important_places_admin_feed_v1()
returns setof jsonb
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not exists (
    select 1 from public.admin_members a where a.user_id = auth.uid()
  ) then
    raise exception 'admin membership required' using errcode = '42501';
  end if;
  return query
    select (to_jsonb(p) - 'image_data_url') || jsonb_build_object('has_image', p.image_data_url is not null)
    from public.important_places p
    order by p.sort_order, p.category, p.name
    limit 500;
end
$function$;

create or replace function public.important_place_image_v1(p_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare result text;
begin
  if not exists (
    select 1 from public.important_places p
    where p.id = p_id and (
      p.is_active = true or exists (
        select 1 from public.admin_members a where a.user_id = auth.uid()
      )
    )
  ) then
    return null;
  end if;
  select p.image_data_url into result
  from public.important_places p where p.id = p_id;
  return result;
end
$function$;

create or replace function public.important_place_save_v1(
  p_id uuid,
  p_category text,
  p_name text,
  p_description text,
  p_address text,
  p_phone text,
  p_latitude double precision,
  p_longitude double precision,
  p_image_data_url text,
  p_schedule jsonb,
  p_hours_text text,
  p_is_active boolean,
  p_sort_order integer
) returns public.important_places
language plpgsql
security definer
set search_path = ''
as $function$
declare result public.important_places;
begin
  if auth.uid() is null or not exists (
    select 1 from public.admin_members a where a.user_id = auth.uid()
  ) then
    raise exception 'admin membership required' using errcode = '42501';
  end if;
  if p_id is null then
    insert into public.important_places(
      category,name,description,address,phone,latitude,longitude,image_data_url,
      schedule,hours_text,is_active,sort_order
    ) values (
      p_category,btrim(p_name),coalesce(p_description,''),btrim(p_address),
      nullif(btrim(coalesce(p_phone,'')),''),p_latitude,p_longitude,
      case when p_image_data_url is null or p_image_data_url in ('','__REMOVE_IMAGE__') then null else p_image_data_url end,coalesce(p_schedule,'[]'::jsonb),
      coalesce(p_hours_text,''),coalesce(p_is_active,true),coalesce(p_sort_order,100)
    ) returning * into result;
  else
    update public.important_places set
      category=p_category,
      name=btrim(p_name),
      description=coalesce(p_description,''),
      address=btrim(p_address),
      phone=nullif(btrim(coalesce(p_phone,'')),''),
      latitude=p_latitude,
      longitude=p_longitude,
      image_data_url=case
        when p_image_data_url is null then image_data_url
        when p_image_data_url in ('','__REMOVE_IMAGE__') then null
        else p_image_data_url
      end,
      schedule=coalesce(p_schedule,'[]'::jsonb),
      hours_text=coalesce(p_hours_text,''),
      is_active=coalesce(p_is_active,true),
      sort_order=coalesce(p_sort_order,100)
    where id=p_id returning * into result;
    if result.id is null then
      raise exception 'place not found' using errcode = 'P0002';
    end if;
  end if;
  return result;
end
$function$;

revoke all on function public.important_places_admin_feed_v1() from public, anon;
revoke all on function public.important_place_image_v1(uuid) from public;
revoke all on function public.important_place_save_v1(uuid,text,text,text,text,text,double precision,double precision,text,jsonb,text,boolean,integer) from public, anon;
grant execute on function public.important_places_admin_feed_v1() to authenticated;
grant execute on function public.important_place_image_v1(uuid) to anon, authenticated;
grant execute on function public.important_place_save_v1(uuid,text,text,text,text,text,double precision,double precision,text,jsonb,text,boolean,integer) to authenticated;

commit;
