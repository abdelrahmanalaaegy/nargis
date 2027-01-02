\set ON_ERROR_STOP on
do $schema$
begin
 if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='important_places' and column_name='google_maps_url') then
  raise exception 'Google Maps URL column was not created';
 end if;
 if not exists(select 1 from pg_constraint where conrelid='public.important_places'::regclass and conname='important_places_google_maps_url_check') then
  raise exception 'Google Maps URL constraint is missing';
 end if;
 if not has_column_privilege('anon','public.important_places','google_maps_url','SELECT')
    or not has_column_privilege('authenticated','public.important_places','google_maps_url','SELECT') then
  raise exception 'Google Maps URL is not included in public read column grants';
 end if;
end
$schema$;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select public.important_place_save_v2(
 null,'pharmacy','Test Pharmacy','Verified place','Main Street',null,
 'https://maps.app.goo.gl/AbCdEf123456',null,'[]'::jsonb,'Daily',true,10
);
do $save$
declare v_id uuid;
begin
 select id into v_id from public.important_places where name='Test Pharmacy';
 if v_id is null or (select google_maps_url from public.important_places where id=v_id)<>'https://maps.app.goo.gl/AbCdEf123456' then
  raise exception 'Google Maps URL did not persist through the real save RPC';
 end if;
end
$save$;
reset role;
-- Invalid hosts and non-HTTPS URLs must be rejected by the database, not just the UI.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $invalid_url$
declare v_failed boolean:=false;
begin
 begin
  perform public.important_place_save_v2(null,'pharmacy','Bad URL','Bad','Street',null,
   'https://google.com.attacker.invalid/maps',null,'[]'::jsonb,'',true,10);
 exception when sqlstate '22023' then v_failed:=true;
 end;
 if not v_failed then raise exception 'lookalike Google Maps host was accepted'; end if;
 v_failed:=false;
 begin
  perform public.important_place_save_v2(null,'pharmacy','HTTP URL','Bad','Street',null,
   'http://google.com/maps',null,'[]'::jsonb,'',true,10);
 exception when sqlstate '22023' then v_failed:=true;
 end;
 if not v_failed then raise exception 'non-HTTPS Google Maps URL was accepted'; end if;
end
$invalid_url$;
reset role;
-- An authenticated but non-admin user must not save places.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $non_admin$
declare v_failed boolean:=false;
begin
 begin
  perform public.important_place_save_v2(null,'pharmacy','Non Admin','Bad','Street',null,
   'https://www.google.com/maps/place/Test',null,'[]'::jsonb,'',true,10);
 exception when insufficient_privilege then v_failed:=true;
 end;
 if not v_failed then raise exception 'non-admin user saved an important place'; end if;
end
$non_admin$;
reset role;
-- Revoking the admin's device session must also block the RPC.
update nargis_private.test_active_sessions set active=false where user_id='00000000-0000-0000-0000-000000000001';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $revoked_session$
declare v_failed boolean:=false;
begin
 begin
  perform public.important_place_save_v2(null,'pharmacy','Revoked Session','Bad','Street',null,
   'https://www.google.com/maps/place/Test',null,'[]'::jsonb,'',true,10);
 exception when insufficient_privilege then v_failed:=true;
 end;
 if not v_failed then raise exception 'revoked session saved an important place'; end if;
end
$revoked_session$;
reset role;
