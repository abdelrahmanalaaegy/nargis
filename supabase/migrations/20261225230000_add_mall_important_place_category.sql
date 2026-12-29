begin;

alter table public.important_places
  drop constraint if exists important_places_category_check;

alter table public.important_places
  add constraint important_places_category_check
  check (category in (
    'police','hospital','health_unit','ambulance','pharmacy','school','bakery','ration_outlet',
    'mobile_ration','post_office','atm','government_service','youth_center',
    'civil_defense','public_transport','mall','other'
  ));

commit;
