\set ON_ERROR_STOP on
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
select set_config('request.jwt.claims','{"session_id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"}',false);
do $block$
declare saved public.important_places;
begin
 saved := public.important_place_save_v1(
  null,'mobile_ration','سيارة تموين النرجس','تمر على المنطقة أسبوعيًا','شارع رئيسي','12345',
  29.8,31.3,'data:image/webp;base64,QUJD',
  '[{"day":"sat","start":"09:00","end":"11:00","location":"ميدان النرجس"}]'::jsonb,
  'حسب الجدول الأسبوعي',true,10
 );
 if saved.id is null or saved.has_image is not true then raise exception 'admin place insert failed'; end if;
 if jsonb_array_length(saved.schedule)<>1 then raise exception 'schedule was not preserved'; end if;
 begin
  insert into public.important_places(category,name,address) values('school','كتابة مباشرة','عنوان تجريبي');
  raise exception 'admin unexpectedly inserted through the table directly';
 exception when insufficient_privilege then null;
 end;
 begin
  update public.important_places set sort_order=999;
  raise exception 'admin unexpectedly updated through the table directly';
 exception when insufficient_privilege then null;
 end;
 begin
  perform image_data_url from public.important_places limit 1;
  raise exception 'admin unexpectedly read inline image bytes through the table';
 exception when insufficient_privilege then null;
 end;
end
$block$;

do $block$
declare saved public.important_places;
begin
 saved := public.important_place_save_v1(
  null,'school','مدرسة بدون صورة','','عنوان المدرسة',null,
  null,null,'','[]'::jsonb,'',true,20
 );
 if saved.id is null or saved.has_image is not false then
  raise exception 'admin could not save a place without an image';
 end if;
end
$block$;

reset role;
set role anon;
do $block$
declare image_value text;
begin
 if (select count(*) from public.important_places)<>2 then raise exception 'active places are not publicly visible'; end if;
 select public.important_place_image_v1(id) into image_value from public.important_places where has_image=true limit 1;
 if image_value is null then raise exception 'active place image is not publicly readable'; end if;
 if (select has_image from public.important_places where has_image=true limit 1) is not true then raise exception 'public image availability flag is missing'; end if;
 begin
  perform image_data_url from public.important_places limit 1;
  raise exception 'public role unexpectedly read inline image bytes';
 exception when insufficient_privilege then null;
 end;
 begin
  insert into public.important_places(category,name,address) values('school','تجاوز صلاحيات','عنوان تجريبي');
  raise exception 'public role unexpectedly inserted a place directly';
 exception when insufficient_privilege then null;
 end;
 begin
  update public.important_places set is_active=false;
  raise exception 'public role unexpectedly updated a place directly';
 exception when insufficient_privilege then null;
 end;
 begin
  perform * from public.important_places_admin_feed_v1();
  raise exception 'public role unexpectedly read the admin feed';
 exception when insufficient_privilege then null;
 end;
end
$block$;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
select set_config('request.jwt.claims','{"session_id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"}',false);
do $block$
declare place_id uuid; edited public.important_places;
begin
 select id into place_id from public.important_places where has_image=true limit 1;
 edited := public.important_place_save_v1(
  place_id,'mobile_ration','سيارة تموين النرجس','محدث','شارع رئيسي','12345',
  29.8,31.3,'',
  '[{"day":"sat","start":"09:00","end":"11:00","location":"ميدان النرجس"}]'::jsonb,
  'حسب الجدول الأسبوعي',false,10
 );
 if edited.is_active or edited.has_image then raise exception 'admin hide/image removal failed'; end if;
end
$block$;

select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',false);
select set_config('request.jwt.claims','{"session_id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"}',false);
do $block$
begin
 begin
  perform public.important_place_save_v1(null,'school','مدرسة','', 'عنوان المدرسة',null,null,null,null,'[]'::jsonb,'',true,100);
  raise exception 'non-admin unexpectedly created a place';
 exception when insufficient_privilege then null;
 end;
 begin
  perform * from public.important_places_admin_feed_v1();
  raise exception 'non-admin unexpectedly read admin feed';
 exception when insufficient_privilege then null;
 end;
end
$block$;

reset role;
set role anon;
do $block$
begin
 if (select count(*) from public.important_places)<>1 then raise exception 'inactive place visible to public'; end if;
 if public.important_place_image_v1((select id from public.important_places where is_active=false limit 1)) is not null then raise exception 'inactive image unexpectedly exposed'; end if;
end
$block$;
reset role;
