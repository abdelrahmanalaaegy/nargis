\set ON_ERROR_STOP on

do $business_review$
declare
  v_owner constant uuid:='00000000-0000-0000-0000-000000000001';
  v_admin constant uuid:='00000000-0000-0000-0000-000000000002';
  v_business constant uuid:='10000000-0000-0000-0000-000000000001';
  v_result jsonb;
  v_group uuid;
  v_submission uuid;
  v_image text;
  v_name text;
  v_attempts integer;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  v_result:=public.submit_moderation_submission_v1(
    'businesses',v_business,v_business,null,
    jsonb_build_object('name','Rejected Shop'),
    jsonb_build_object('cover','UklGR'||repeat('A',15))
  );
  if v_result->>'status'<>'pending' then raise exception 'business submission did not enter the unified queue'; end if;
  v_group:=(v_result->>'group_id')::uuid;
  v_submission:=(v_result->>'submission_id')::uuid;
  select name into v_name from public.businesses where id=v_business;
  select image_b64 into v_image from public.entity_photos where business_id=v_business and photo_kind='cover' and status='approved';
  if v_name<>'Old Shop' or v_image<>'/9j/AAAAAAAAAAAA' then
    raise exception 'published business data or cover changed before decision';
  end if;

  begin
    perform public.decide_moderation_submission_v1(v_submission,'reject',null);
    raise exception 'owner unexpectedly decided a submission';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  begin
    perform public.decide_moderation_submission_v1(v_submission,'reject',' ');
    raise exception 'empty rejection reason unexpectedly accepted';
  exception when sqlstate '22023' then null;
  end;
  perform public.decide_moderation_submission_v1(v_submission,'reject','الاسم يحتاج إلى تصحيح.');
  select name into v_name from public.businesses where id=v_business;
  select image_b64 into v_image from public.entity_photos where business_id=v_business and photo_kind='cover' and status='approved';
  if v_name<>'Old Shop' or v_image<>'/9j/AAAAAAAAAAAA' then
    raise exception 'rejection changed published data or photo';
  end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  v_result:=public.submit_moderation_submission_v1(
    'businesses',v_business,v_business,v_group,
    jsonb_build_object('name','Approved Shop'),
    jsonb_build_object('cover','UklGR'||repeat('B',15))
  );
  if v_result->>'status'<>'pending' or (v_result->>'attempt_no')::integer<>2 then
    raise exception 'resubmission did not create the second pending attempt';
  end if;
  v_submission:=(v_result->>'submission_id')::uuid;
  select name into v_name from public.businesses where id=v_business;
  select image_b64 into v_image from public.entity_photos where business_id=v_business and photo_kind='cover' and status='approved';
  if v_name<>'Old Shop' or v_image<>'/9j/AAAAAAAAAAAA' then
    raise exception 'resubmission replaced the published business before approval';
  end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform public.decide_moderation_submission_v1(v_submission,'approve',null);
  select name into v_name from public.businesses where id=v_business;
  select image_b64 into v_image from public.entity_photos where business_id=v_business and photo_kind='cover' and status='approved';
  if v_name<>'Approved Shop' or v_image<>'UklGR'||repeat('B',15) then
    raise exception 'atomic approval did not publish both business data and photo';
  end if;
  select count(*) into v_attempts from public.moderation_submissions_v1 where group_id=v_group;
  if v_attempts<>2 then raise exception 'resubmission history was not retained'; end if;
  if not exists(select 1 from public.moderation_submissions_v1 where group_id=v_group and attempt_no=1 and status='rejected' and rejection_reason='الاسم يحتاج إلى تصحيح.')
     or not exists(select 1 from public.moderation_submissions_v1 where group_id=v_group and attempt_no=2 and status='approved') then
    raise exception 'historical decisions are missing';
  end if;
end
$business_review$;

-- Force a failure after the business row has been updated but while its photo is being applied.
create or replace function public.test_fail_unified_photo_apply_v1()
returns trigger language plpgsql as $$
begin
  if new.image_b64='UklGR'||repeat('C',15) then
    raise exception 'forced photo apply failure';
  end if;
  return new;
end $$;
create trigger test_fail_unified_photo_apply_v1
before update on public.entity_photos
for each row execute function public.test_fail_unified_photo_apply_v1();

do $rollback_test$
declare
  v_owner constant uuid:='00000000-0000-0000-0000-000000000001';
  v_admin constant uuid:='00000000-0000-0000-0000-000000000002';
  v_business constant uuid:='10000000-0000-0000-0000-000000000001';
  v_group uuid;
  v_submission uuid;
  v_result jsonb;
  v_failed boolean:=false;
  v_name text;
  v_image text;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  select id into v_group from public.moderation_submission_groups_v1
    where entity_type='businesses' and entity_id=v_business;
  v_result:=public.submit_moderation_submission_v1(
    'businesses',v_business,v_business,v_group,
    jsonb_build_object('name','Must Roll Back'),
    jsonb_build_object('cover','UklGR'||repeat('C',15))
  );
  v_submission:=(v_result->>'submission_id')::uuid;
  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  begin
    perform public.decide_moderation_submission_v1(v_submission,'approve',null);
  exception when others then v_failed:=true;
  end;
  if not v_failed then raise exception 'forced photo failure did not abort approval'; end if;
  select name into v_name from public.businesses where id=v_business;
  select image_b64 into v_image from public.entity_photos where business_id=v_business and photo_kind='cover' and status='approved';
  if v_name<>'Approved Shop' or v_image<>'UklGR'||repeat('B',15) then
    raise exception 'failed approval did not roll back both data and photo';
  end if;
  if not exists(select 1 from public.moderation_submissions_v1 where id=v_submission and status='pending') then
    raise exception 'failed approval did not preserve pending submission for retry';
  end if;
end
$rollback_test$;
drop trigger test_fail_unified_photo_apply_v1 on public.entity_photos;
drop function public.test_fail_unified_photo_apply_v1();

do $rollback_retry$
declare
  v_admin constant uuid:='00000000-0000-0000-0000-000000000002';
  v_business constant uuid:='10000000-0000-0000-0000-000000000001';
  v_submission uuid;
  v_name text;
  v_image text;
begin
  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  select id into v_submission from public.moderation_submissions_v1
    where entity_type='businesses' and entity_id=v_business and status='pending'
    order by attempt_no desc limit 1;
  perform public.decide_moderation_submission_v1(v_submission,'approve',null);
  select name into v_name from public.businesses where id=v_business;
  select image_b64 into v_image from public.entity_photos where business_id=v_business and photo_kind='cover' and status='approved';
  if v_name<>'Must Roll Back' or v_image<>'UklGR'||repeat('C',15) then
    raise exception 'retry after rollback did not apply the full submission';
  end if;
end
$rollback_retry$;

do $catalog_review$
declare
  v_owner constant uuid:='00000000-0000-0000-0000-000000000001';
  v_admin constant uuid:='00000000-0000-0000-0000-000000000002';
  v_business constant uuid:='10000000-0000-0000-0000-000000000001';
  v_result jsonb;
  v_group uuid;
  v_submission uuid;
  v_item uuid;
  v_name text;
  v_image text;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  -- Clean products still pass the existing automatic rules without human review when no image is submitted.
  v_result:=public.submit_moderation_submission_v1(
    'catalog_items',null,v_business,null,
    jsonb_build_object('name','Clean Cup','kind','product','description','A clean product.','price',12,'available',true),
    '{}'::jsonb
  );
  if v_result->>'status'<>'approved' or v_result->>'auto_review_status'<>'approved' then
    raise exception 'clean product did not retain automatic approval';
  end if;
  v_item:=(v_result->>'entity_id')::uuid;
  if not exists(select 1 from public.catalog_items where id=v_item and status='approved') then
    raise exception 'automatic product approval was not applied';
  end if;

  -- A proposed product with an image waits as one submission; old published data and photo remain visible.
  v_result:=public.submit_moderation_submission_v1(
    'catalog_items','20000000-0000-0000-0000-000000000001',v_business,null,
    jsonb_build_object('name','New Mug','kind','product','description','A clean ceramic mug.','price',11,'available',true),
    jsonb_build_object('image','UklGR'||repeat('D',15))
  );
  if v_result->>'status'<>'pending' or v_result->>'auto_review_status'<>'approved' then
    raise exception 'product with image did not wait as a unified submission';
  end if;
  v_group:=(v_result->>'group_id')::uuid;
  v_submission:=(v_result->>'submission_id')::uuid;
  select name into v_name from public.catalog_items where id='20000000-0000-0000-0000-000000000001';
  select image_b64 into v_image from public.listing_photos_v5 where catalog_id='20000000-0000-0000-0000-000000000001';
  if v_name<>'Old Mug' or v_image<>'/9j/CCCCCCCCCCCC' then
    raise exception 'product or published photo changed before unified decision';
  end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform public.decide_moderation_submission_v1(v_submission,'reject','الصورة لا تطابق المنتج.');
  select name into v_name from public.catalog_items where id='20000000-0000-0000-0000-000000000001';
  select image_b64 into v_image from public.listing_photos_v5 where catalog_id='20000000-0000-0000-0000-000000000001';
  if v_name<>'Old Mug' or v_image<>'/9j/CCCCCCCCCCCC' then
    raise exception 'product rejection changed published data or photo';
  end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  v_result:=public.submit_moderation_submission_v1(
    'catalog_items','20000000-0000-0000-0000-000000000001',v_business,v_group,
    jsonb_build_object('name','New Mug','kind','product','description','A clean ceramic mug.','price',11,'available',true),
    jsonb_build_object('image','UklGR'||repeat('E',15))
  );
  if (v_result->>'attempt_no')::integer<>2 then raise exception 'product resubmission history was not incremented'; end if;
  v_submission:=(v_result->>'submission_id')::uuid;
  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform public.decide_moderation_submission_v1(v_submission,'approve',null);
  select name into v_name from public.catalog_items where id='20000000-0000-0000-0000-000000000001';
  select image_b64 into v_image from public.listing_photos_v5 where catalog_id='20000000-0000-0000-0000-000000000001';
  if v_name<>'New Mug' or v_image<>'UklGR'||repeat('E',15) then
    raise exception 'product approval did not atomically apply data and image';
  end if;

  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  v_result:=public.submit_moderation_submission_v1(
    'catalog_items',null,v_business,null,
    jsonb_build_object('name','مخدرات','kind','product','description','محتوى ممنوع','price',1,'available',true),
    '{}'::jsonb
  );
  if v_result->>'status'<>'rejected' or v_result->>'auto_review_status'<>'rejected' then
    raise exception 'automatic prohibited-content rejection was not retained';
  end if;
  if exists(select 1 from public.catalog_items where name='مخدرات') then
    raise exception 'automatically rejected product was published';
  end if;
end
$catalog_review$;

do $offer_review$
declare
  v_owner constant uuid:='00000000-0000-0000-0000-000000000001';
  v_admin constant uuid:='00000000-0000-0000-0000-000000000002';
  v_business constant uuid:='10000000-0000-0000-0000-000000000001';
  v_result jsonb;
  v_submission uuid;
  v_title text;
  v_image text;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  v_result:=public.submit_moderation_submission_v1(
    'offers','30000000-0000-0000-0000-000000000001',v_business,null,
    jsonb_build_object('title','New Offer','description','A revised offer description.','price',18,'old_price',25,
      'starts_at',now()-interval '1 hour','ends_at',now()+interval '2 days','until_sold_out',false),
    jsonb_build_object('image','UklGR'||repeat('F',15))
  );
  if v_result->>'status'<>'pending' then raise exception 'offer did not enter unified review'; end if;
  v_submission:=(v_result->>'submission_id')::uuid;
  select title into v_title from public.offers where id='30000000-0000-0000-0000-000000000001';
  select image_b64 into v_image from public.listing_photos_v5 where offer_id='30000000-0000-0000-0000-000000000001';
  if v_title<>'Old Offer' or v_image<>'/9j/DDDDDDDDDDDD' then
    raise exception 'offer or published photo changed before decision';
  end if;
  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  perform public.decide_moderation_submission_v1(v_submission,'approve',null);
  select title into v_title from public.offers where id='30000000-0000-0000-0000-000000000001';
  select image_b64 into v_image from public.listing_photos_v5 where offer_id='30000000-0000-0000-0000-000000000001';
  if v_title<>'New Offer' or v_image<>'UklGR'||repeat('F',15) then
    raise exception 'offer approval did not atomically apply data and image';
  end if;
end
$offer_review$;

do $stale_revision$
declare
  v_owner constant uuid:='00000000-0000-0000-0000-000000000001';
  v_admin constant uuid:='00000000-0000-0000-0000-000000000002';
  v_business constant uuid:='10000000-0000-0000-0000-000000000001';
  v_group uuid;
  v_result jsonb;
  v_submission uuid;
  v_failed boolean:=false;
  v_name text;
  v_description text;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  select id into v_group from public.moderation_submission_groups_v1
    where entity_type='businesses' and entity_id=v_business;
  v_result:=public.submit_moderation_submission_v1(
    'businesses',v_business,v_business,v_group,
    jsonb_build_object('name','Stale Proposed Name'),
    '{}'::jsonb
  );
  v_submission:=(v_result->>'submission_id')::uuid;
  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  update public.businesses set description='Changed after merchant submission' where id=v_business;
  begin
    perform public.decide_moderation_submission_v1(v_submission,'approve',null);
  exception when sqlstate '40001' then v_failed:=true;
  end;
  if not v_failed then raise exception 'stale business revision was incorrectly approved'; end if;
  select name,description into v_name,v_description from public.businesses where id=v_business;
  if v_name<>'Must Roll Back' or v_description<>'Changed after merchant submission' then
    raise exception 'stale approval changed the published record';
  end if;
  if not exists(select 1 from public.moderation_submissions_v1 where id=v_submission and status='pending') then
    raise exception 'stale approval did not leave the attempt pending for refresh';
  end if;
end
$stale_revision$;

do $active_session_guards$
declare
  v_owner constant uuid:='00000000-0000-0000-0000-000000000001';
  v_admin constant uuid:='00000000-0000-0000-0000-000000000002';
  v_result jsonb;
  v_submission uuid;
  v_failed boolean;
begin
  perform set_config('request.jwt.claim.sub',v_owner::text,true);
  update nargis_private.test_active_sessions set active=false where user_id=v_owner;
  v_failed:=false;
  begin
    perform public.submit_moderation_submission_v1('businesses',null,null,null,
      jsonb_build_object('name','Session Guard Shop','description','A complete proposed activity description.','category_id','shops','area_id','n1','public_phone','01012345678','contact_consent',true,'service_mode','contact','subcategory_id',null),
      '{}'::jsonb);
  exception when insufficient_privilege then v_failed:=true;
  end;
  if not v_failed then raise exception 'revoked owner session unexpectedly submitted content'; end if;
  update nargis_private.test_active_sessions set active=true where user_id=v_owner;

  v_result:=public.submit_moderation_submission_v1('businesses',null,null,null,
    jsonb_build_object('name','Session Guard Shop','description','A complete proposed activity description.','category_id','shops','area_id','n1','public_phone','01012345678','contact_consent',true,'service_mode','contact','subcategory_id',null),
    '{}'::jsonb);
  v_submission:=(v_result->>'submission_id')::uuid;
  if v_submission is null or v_result->>'status'<>'pending' then raise exception 'active owner session could not create a test submission'; end if;

  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  update nargis_private.test_active_sessions set active=false where user_id=v_admin;
  foreach v_result in array array[jsonb_build_object('decision','approve'),jsonb_build_object('decision','reject')] loop
    v_failed:=false;
    begin
      perform public.decide_moderation_submission_v1(v_submission,v_result->>'decision',case when v_result->>'decision'='reject' then 'سبب اختبار رفض الجلسة.' else null end);
    exception when insufficient_privilege then v_failed:=true;
    end;
    if not v_failed then raise exception 'revoked admin session unexpectedly executed %',v_result->>'decision'; end if;
  end loop;
  v_failed:=false;
  begin
    perform nargis_private.apply_moderation_submission_v1(v_submission,false);
  exception when insufficient_privilege then v_failed:=true;
  end;
  if not v_failed then raise exception 'revoked session unexpectedly called internal apply function'; end if;
  update nargis_private.test_active_sessions set active=true where user_id=v_admin;
  perform public.decide_moderation_submission_v1(v_submission,'reject','سبب اختبار بعد استعادة الجلسة.');
end
$active_session_guards$;

-- The tables are owner/admin readable only; authenticated clients cannot write around the RPCs.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $owner_rls$
begin
  if (select count(*) from public.moderation_submissions_v1 where owner_id=auth.uid())<1 then
    raise exception 'owner cannot read own submission history';
  end if;
  if has_table_privilege('authenticated','public.moderation_submissions_v1','INSERT')
     or has_table_privilege('authenticated','public.moderation_submissions_v1','UPDATE') then
    raise exception 'authenticated clients can bypass submission RPCs';
  end if;
end
$owner_rls$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
do $other_rls$
begin
  if (select count(*) from public.moderation_submissions_v1)<>0 then
    raise exception 'another owner can read private submissions';
  end if;
end
$other_rls$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $admin_rls$
begin
  if (select count(*) from public.moderation_submissions_v1)<1 then
    raise exception 'admin cannot read moderation submissions';
  end if;
  if (select count(*) from public.moderation_submission_groups_v1)<1 then
    raise exception 'admin cannot read submission groups';
  end if;
end
$admin_rls$;
reset role;


-- Revoked owner sessions must lose access to both owner history surfaces.
update nargis_private.test_active_sessions
set active=false
where user_id='00000000-0000-0000-0000-000000000001';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $revoked_owner_history_rls$
begin
  if (select count(*) from public.moderation_submissions_v1 where owner_id=auth.uid())<>0 then
    raise exception 'revoked owner session can still read submission history';
  end if;
  if (select count(*) from public.moderation_submission_groups_v1 where owner_id=auth.uid())<>0 then
    raise exception 'revoked owner session can still read submission groups';
  end if;
end
$revoked_owner_history_rls$;
reset role;
update nargis_private.test_active_sessions
set active=true
where user_id='00000000-0000-0000-0000-000000000001';
