-- Google Maps share links for important places (isolated from moderation submissions).
-- Store the Google Maps share URL. Legacy coordinates remain in the schema for
-- backwards compatibility with existing records and clients during rollout.
alter table public.important_places
  add column if not exists google_maps_url text null
  check (
    google_maps_url is null or (
      char_length(google_maps_url) <= 2048
      and google_maps_url ~* '^https://'
      and google_maps_url ~* '^https://(www\.)?google\.[a-z.]+/maps|^https://maps\.google\.[a-z.]+/|^https://maps\.app\.goo\.gl/|^https://goo\.gl/maps/'
    )
  );
grant select (google_maps_url) on public.important_places to anon, authenticated;

drop function if exists public.important_place_save_v1(uuid,text,text,text,text,text,double precision,double precision,text,jsonb,text,boolean,integer,text);
create function public.important_place_save_v1(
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
  p_sort_order integer,
  p_google_maps_url text
) returns public.important_places
language plpgsql
security definer
set search_path = ''
as $function$
declare
  result public.important_places;
  v_maps_url text := nullif(btrim(coalesce(p_google_maps_url,'')),'');
begin
  if auth.uid() is null or not exists (
    select 1 from public.admin_members a where a.user_id = auth.uid()
  ) then
    raise exception 'admin membership required' using errcode = '42501';
  end if;
  if v_maps_url is not null and (
    char_length(v_maps_url) > 2048
    or v_maps_url !~* '^https://(www\.)?google\.[a-z.]+/maps'
       and v_maps_url !~* '^https://maps\.google\.[a-z.]+/'
       and v_maps_url !~* '^https://maps\.app\.goo\.gl/'
       and v_maps_url !~* '^https://goo\.gl/maps/'
  ) then
    raise exception 'invalid Google Maps URL' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.important_places(
      category,name,description,address,phone,latitude,longitude,google_maps_url,
      image_data_url,schedule,hours_text,is_active,sort_order
    ) values (
      p_category,btrim(p_name),coalesce(p_description,''),btrim(p_address),
      nullif(btrim(coalesce(p_phone,'')),''),p_latitude,p_longitude,v_maps_url,
      case when p_image_data_url is null or p_image_data_url in ('','__REMOVE_IMAGE__') then null else p_image_data_url end,
      coalesce(p_schedule,'[]'::jsonb),coalesce(p_hours_text,''),
      coalesce(p_is_active,true),coalesce(p_sort_order,100)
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
      google_maps_url=v_maps_url,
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

revoke all on function public.important_place_save_v1(uuid,text,text,text,text,text,double precision,double precision,text,jsonb,text,boolean,integer,text) from public, anon;
grant execute on function public.important_place_save_v1(uuid,text,text,text,text,text,double precision,double precision,text,jsonb,text,boolean,integer,text) to authenticated;
