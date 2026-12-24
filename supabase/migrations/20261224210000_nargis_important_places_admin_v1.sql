begin;

create table if not exists public.important_places (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in (
    'police','hospital','health_unit','school','bakery','ration_outlet',
    'mobile_ration','post_office','atm','government_service','youth_center',
    'civil_defense','public_transport','other'
  )),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  description text not null default '' check (char_length(description) <= 1200),
  address text not null check (char_length(btrim(address)) between 3 and 240),
  phone text null check (phone is null or char_length(phone) <= 40),
  latitude double precision null check (latitude is null or latitude between -90 and 90),
  longitude double precision null check (longitude is null or longitude between -180 and 180),
  image_data_url text null check (image_data_url is null or (left(image_data_url, 23) in ('data:image/jpeg;base64,','data:image/png;base64,','data:image/webp;base64,') and char_length(image_data_url) <= 300000)),
  schedule jsonb not null default '[]'::jsonb check (jsonb_typeof(schedule) = 'array' and pg_column_size(schedule) <= 12000),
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
as $$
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
$$;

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

grant select on public.important_places to anon, authenticated;
grant insert, update, delete on public.important_places to authenticated;

commit;
