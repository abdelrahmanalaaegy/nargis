begin;

alter table public.important_places
  add column if not exists google_maps_url text;

alter table public.important_places
  drop constraint if exists important_places_google_maps_url_check;
alter table public.important_places
  add constraint important_places_google_maps_url_check
  check (
    google_maps_url is null
    or (
      char_length(google_maps_url) <= 500
      and google_maps_url ~* '^https://(www\.)?(google\.com/maps(/|\?|$)|maps\.google\.com(/|\?|$)|maps\.app\.goo\.gl/)'
    )
  );

grant select (
  id, category, name, description, address, phone, google_maps_url,
  has_image, schedule, hours_text, is_active, sort_order, updated_at
) on public.important_places to anon, authenticated;

create or replace function public.important_place_save_v2(
  p_id uuid,
  p_category text,
  p_name text,
  p_description text,
  p_address text,
  p_phone text,
  p_google_maps_url text,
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
  perform nargis_private.require_active_session();
  if auth.uid() is null or not exists (
    select 1 from public.admin_members a where a.user_id = auth.uid()
  ) then
    raise exception 'admin membership required' using errcode = '42501';
  end if;
  if p_google_maps_url is not null and (
    char_length(p_google_maps_url) > 500
    or p_google_maps_url !~* '^https://(www\.)?(google\.com/maps(/|\?|$)|maps\.google\.com(/|\?|$)|maps\.app\.goo\.gl/)'
  ) then
    raise exception 'invalid Google Maps URL' using errcode = '22023';
  end if;
  if p_id is null then
    insert into public.important_places(
      category,name,description,address,phone,google_maps_url,image_data_url,
      schedule,hours_text,is_active,sort_order
    ) values (
      p_category,btrim(p_name),coalesce(p_description,''),btrim(p_address),
      nullif(btrim(coalesce(p_phone,'')),''),nullif(btrim(coalesce(p_google_maps_url,'')),''),
      case when p_image_data_url is null or p_image_data_url in ('','__REMOVE_IMAGE__') then null else p_image_data_url end,
      coalesce(p_schedule,'[]'::jsonb),coalesce(p_hours_text,''),coalesce(p_is_active,true),coalesce(p_sort_order,100)
    ) returning * into result;
  else
    update public.important_places set
      category=p_category,name=btrim(p_name),description=coalesce(p_description,''),
      address=btrim(p_address),phone=nullif(btrim(coalesce(p_phone,'')),''),
      google_maps_url=nullif(btrim(coalesce(p_google_maps_url,'')),''),
      image_data_url=case
        when p_image_data_url is null then image_data_url
        when p_image_data_url in ('','__REMOVE_IMAGE__') then null
        else p_image_data_url end,
      schedule=coalesce(p_schedule,'[]'::jsonb),hours_text=coalesce(p_hours_text,''),
      is_active=coalesce(p_is_active,true),sort_order=coalesce(p_sort_order,100)
    where id=p_id returning * into result;
    if result.id is null then raise exception 'place not found' using errcode='P0002'; end if;
  end if;
  return result;
end
$function$;

revoke all on function public.important_place_save_v2(uuid,text,text,text,text,text,text,text,jsonb,text,boolean,integer) from public, anon;
grant execute on function public.important_place_save_v2(uuid,text,text,text,text,text,text,text,jsonb,text,boolean,integer) to authenticated;

commit;
