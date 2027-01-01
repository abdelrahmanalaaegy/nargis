\set ON_ERROR_STOP on

DO $business_submission$
DECLARE
 first_result jsonb;
 merged_result jsonb;
 request_id uuid;
 pending_count integer;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
 first_result:=public.merchant_submit_content_review_v1(
  'business','10000000-0000-4000-8000-000000000001',
  jsonb_build_object('name','نشاط باسم جديد','directory_section_ids',jsonb_build_array('shops','food')),
  jsonb_build_object('cover','UklGRlIAAABXRUJQVlA4'),
  'business-submit-key-00000001',1
 );
 request_id:=(first_result->>'request_id')::uuid;
 IF first_result->>'state'<>'submitted' THEN RAISE EXCEPTION 'business request was not submitted'; END IF;

 -- Replaying the same idempotency key returns the same request, not a duplicate.
 merged_result:=public.merchant_submit_content_review_v1(
  'business','10000000-0000-4000-8000-000000000001',
  jsonb_build_object('name','نشاط باسم جديد','directory_section_ids',jsonb_build_array('shops','food')),
  jsonb_build_object('cover','UklGRlIAAABXRUJQVlA4'),
  'business-submit-key-00000001',1
 );
 IF (merged_result->>'request_id')::uuid<>request_id OR merged_result->>'duplicate'<>'true' THEN
  RAISE EXCEPTION 'idempotent retry created another review request';
 END IF;

 -- A second image submitted before the decision merges into the same request.
 merged_result:=public.merchant_submit_content_review_v1(
  'business','10000000-0000-4000-8000-000000000001','{}'::jsonb,
  jsonb_build_object('card','UklGRlIAAABXRUJQVlA4'),
  'business-submit-key-00000002',1
 );
 IF (merged_result->>'request_id')::uuid<>request_id OR merged_result->>'merged'<>'true' THEN
  RAISE EXCEPTION 'subsequent edit did not merge into the pending request';
 END IF;
 SELECT count(*) INTO pending_count FROM nargis_private.content_review_requests
  WHERE entity_type='business' AND entity_id='10000000-0000-4000-8000-000000000001' AND status='pending';
 IF pending_count<>1 THEN RAISE EXCEPTION 'multiple pending requests exist for one business'; END IF;

 -- Published values and media are untouched before a decision.
 IF (SELECT name FROM public.businesses WHERE id='10000000-0000-4000-8000-000000000001')<>'نشاط منشور'
   OR (SELECT status FROM public.businesses WHERE id='10000000-0000-4000-8000-000000000001')<>'approved'
   OR (SELECT image_b64 FROM public.entity_photos WHERE business_id='10000000-0000-4000-8000-000000000001' AND photo_kind='cover')<>'UklGRlIAAABXRUJQVlA4' THEN
  RAISE EXCEPTION 'business public snapshot changed before approval';
 END IF;
END
$business_submission$;

DO $admin_business_decision$
DECLARE
 request_id uuid;
 result jsonb;
 feed jsonb;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
 feed:=public.admin_content_review_feed_v1(50);
 IF jsonb_array_length(feed)<>1 OR feed->0->>'owner_name'<>'تاجر الاختبار' THEN
  RAISE EXCEPTION 'admin feed did not return the pending business request and owner label';
 END IF;
 request_id:=(feed->0->>'request_id')::uuid;
 result:=public.admin_decide_content_review_v1(request_id,'approved',null,99);
 IF result->>'state'<>'stale' THEN RAISE EXCEPTION 'stale revision was not rejected'; END IF;
 result:=public.admin_decide_content_review_v1(request_id,'approved',null,1);
 IF result->>'state'<>'saved' THEN RAISE EXCEPTION 'business approval did not succeed'; END IF;
 IF (SELECT name FROM public.businesses WHERE id='10000000-0000-4000-8000-000000000001')<>'نشاط باسم جديد'
   OR (SELECT status FROM public.businesses WHERE id='10000000-0000-4000-8000-000000000001')<>'approved' THEN
  RAISE EXCEPTION 'approved business snapshot was not applied atomically';
 END IF;
 IF (SELECT count(*) FROM public.business_directory_sections WHERE business_id='10000000-0000-4000-8000-000000000001')<>2 THEN
  RAISE EXCEPTION 'directory assignment was not applied with business changes';
 END IF;
 IF (SELECT image_b64 FROM public.entity_photos WHERE business_id='10000000-0000-4000-8000-000000000001' AND photo_kind='card')<>'UklGRlIAAABXRUJQVlA4'
   OR (SELECT image_b64 FROM public.entity_photos WHERE business_id='10000000-0000-4000-8000-000000000001' AND photo_kind='cover')<>'UklGRlIAAABXRUJQVlA4' THEN
  RAISE EXCEPTION 'business media was not applied as one decision';
 END IF;
 result:=public.admin_decide_content_review_v1(request_id,'approved',null,1);
 IF result->>'state'<>'already_decided' THEN RAISE EXCEPTION 'repeated decision was not idempotent'; END IF;
END
$admin_business_decision$;

DO $new_business_and_offer_creation$
DECLARE
 result jsonb;
 feed jsonb;
 new_business uuid;
 new_offer uuid;
 request_id uuid;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
 result:=public.merchant_create_business_review_v1(
  jsonb_build_object(
   'name','نشاط جديد للاختبار','description','وصف نشاط جديد مناسب للاختبار',
   'category_id','shops','subcategory_id','dddddddd-dddd-4ddd-8ddd-dddddddddddd',
   'area_id','n1','public_phone','01012345678','contact_consent',true,
   'service_mode','contact','social_links','{}'::jsonb,
   'directory_section_ids',jsonb_build_array('shops','food')
  ),
  jsonb_build_object('cover','UklGRlIAAABXRUJQVlA4','card','UklGRlIAAABXRUJQVlA4'),
  'business-create-key-000000001'
 );
 new_business:=(result->>'business_id')::uuid;request_id:=(result->>'request_id')::uuid;
 IF result->>'state'<>'submitted' OR (SELECT status FROM public.businesses WHERE id=new_business)<>'pending' THEN
  RAISE EXCEPTION 'new business was not created as an unpublished review request';
 END IF;
 IF EXISTS(SELECT 1 FROM public.entity_photos WHERE business_id=new_business) THEN
  RAISE EXCEPTION 'new business photos were published before approval';
 END IF;
 result:=public.merchant_create_business_review_v1(
  jsonb_build_object(
   'name','نشاط جديد للاختبار','description','وصف نشاط جديد مناسب للاختبار',
   'category_id','shops','subcategory_id','dddddddd-dddd-4ddd-8ddd-dddddddddddd',
   'area_id','n1','public_phone','01012345678','contact_consent',true,
   'service_mode','contact','social_links','{}'::jsonb,
   'directory_section_ids',jsonb_build_array('shops','food')
  ),
  jsonb_build_object('cover','UklGRlIAAABXRUJQVlA4','card','UklGRlIAAABXRUJQVlA4'),
  'business-create-key-000000001'
 );
 IF (result->>'business_id')::uuid<>new_business OR (result->>'request_id')::uuid<>request_id THEN
  RAISE EXCEPTION 'business create idempotency created a duplicate';
 END IF;

 PERFORM set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
 feed:=public.admin_content_review_feed_v1(50);
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(feed) x WHERE x->>'request_id'=request_id::text AND x->>'operation'='create' AND x->'current'='null'::jsonb) THEN
  RAISE EXCEPTION 'new business review did not show a create snapshot without a published version';
 END IF;
 result:=public.admin_decide_content_review_v1(request_id,'approved',null,1);
 IF result->>'state'<>'saved' OR (SELECT status FROM public.businesses WHERE id=new_business)<>'approved' THEN
  RAISE EXCEPTION 'new business approval did not publish the business';
 END IF;
 IF (SELECT count(*) FROM public.entity_photos WHERE business_id=new_business AND status='approved')<>2 THEN
  RAISE EXCEPTION 'new business photos were not approved atomically';
 END IF;
 IF (SELECT count(*) FROM public.business_directory_sections WHERE business_id=new_business)<>2 THEN
  RAISE EXCEPTION 'new business directory memberships were not applied';
 END IF;

 PERFORM set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
 result:=public.merchant_create_offer_review_v1(
  new_business,
  jsonb_build_object('title','عرض جديد','description','وصف عرض جديد مناسب','price',25,
    'old_price',null,'starts_at',now()-interval '1 minute','ends_at',now()+interval '1 day','until_sold_out',false),
  jsonb_build_object('image_b64','UklGRlIAAABXRUJQVlA4'),
  'offer-create-key-0000000001'
 );
 new_offer:=(result->>'entity_id')::uuid;request_id:=(result->>'request_id')::uuid;
 IF result->>'state'<>'submitted' OR (SELECT status FROM public.offers WHERE id=new_offer)<>'pending' THEN
  RAISE EXCEPTION 'new offer was not created as a pending unified request';
 END IF;
 IF EXISTS(SELECT 1 FROM public.listing_photos_v5 WHERE offer_id=new_offer) THEN
  RAISE EXCEPTION 'new offer photo was written before approval';
 END IF;
 PERFORM set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
 feed:=public.admin_content_review_feed_v1(50);
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(feed) x WHERE x->>'request_id'=request_id::text AND x->>'operation'='create' AND x->'current'='null'::jsonb) THEN
  RAISE EXCEPTION 'new offer review did not show a create snapshot';
 END IF;
 result:=public.admin_decide_content_review_v1(request_id,'approved',null,1);
 IF result->>'state'<>'saved' OR (SELECT status FROM public.offers WHERE id=new_offer)<>'approved' THEN
  RAISE EXCEPTION 'new offer approval did not publish the offer';
 END IF;
 IF (SELECT image_b64 FROM public.listing_photos_v5 WHERE offer_id=new_offer)<>'UklGRlIAAABXRUJQVlA4' THEN
  RAISE EXCEPTION 'new offer photo was not published atomically';
 END IF;
END
$new_business_and_offer_creation$;

DO $offer_rejection_and_resubmission$
DECLARE
 request_id uuid;
 case_id uuid;
 result jsonb;
 feed jsonb;
 bad_reason boolean:=false;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
 result:=public.merchant_submit_content_review_v1(
  'offer','20000000-0000-4000-8000-000000000001',
  jsonb_build_object('title','عرض معدل','description','وصف معدل صالح'),
  jsonb_build_object('image_b64','UklGRlIAAABXRUJQVlA4'),
  'offer-submit-key-0000000001',1
 );
 request_id:=(result->>'request_id')::uuid;case_id:=(result->>'case_id')::uuid;
 IF result->>'state'<>'submitted' THEN RAISE EXCEPTION 'offer request was not submitted'; END IF;
 IF (SELECT title FROM public.offers WHERE id='20000000-0000-4000-8000-000000000001')<>'عرض منشور'
   OR (SELECT image_b64 FROM public.listing_photos_v5 WHERE offer_id='20000000-0000-4000-8000-000000000001')<>'UklGRlIAAABXRUJQVlA4' THEN
  RAISE EXCEPTION 'offer public snapshot changed while pending';
 END IF;

 PERFORM set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
 BEGIN
  PERFORM public.admin_decide_content_review_v1(request_id,'rejected','',1);
 EXCEPTION WHEN invalid_parameter_value OR check_violation THEN bad_reason:=true;
 END;
 IF NOT bad_reason THEN RAISE EXCEPTION 'empty rejection reason was accepted'; END IF;
 result:=public.admin_decide_content_review_v1(request_id,'rejected','الصورة لا تطابق العرض ويجب استبدالها',1);
 IF result->>'state'<>'saved' THEN RAISE EXCEPTION 'offer rejection did not save'; END IF;
 IF (SELECT title FROM public.offers WHERE id='20000000-0000-4000-8000-000000000001')<>'عرض منشور'
   OR (SELECT status FROM public.offers WHERE id='20000000-0000-4000-8000-000000000001')<>'approved' THEN
  RAISE EXCEPTION 'rejection modified the published offer';
 END IF;

 PERFORM set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
 feed:=public.merchant_content_review_feed_v1();
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(feed) x WHERE x->>'request_id'=request_id::text AND x->>'rejection_reason'='الصورة لا تطابق العرض ويجب استبدالها') THEN
  RAISE EXCEPTION 'merchant history omitted the rejection reason';
 END IF;
 result:=public.merchant_submit_content_review_v1(
  'offer','20000000-0000-4000-8000-000000000001',
  jsonb_build_object('title','عرض معدل نهائي'),
  jsonb_build_object('image_b64','UklGRlIAAABXRUJQVlA4'),
  'offer-submit-key-0000000002',1
 );
 IF result->>'state'<>'submitted' OR (result->>'case_id')::uuid<>case_id OR (result->>'attempt_no')::integer<>2 THEN
  RAISE EXCEPTION 'resubmission did not preserve the case and increment attempt number';
 END IF;
 request_id:=(result->>'request_id')::uuid;
 PERFORM set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
 result:=public.admin_decide_content_review_v1(request_id,'approved',null,1);
 IF result->>'state'<>'saved' THEN RAISE EXCEPTION 'offer resubmission approval failed'; END IF;
 IF (SELECT title FROM public.offers WHERE id='20000000-0000-4000-8000-000000000001')<>'عرض معدل نهائي' THEN
  RAISE EXCEPTION 'approved offer snapshot was not applied';
 END IF;
END
$offer_rejection_and_resubmission$;

DO $security_and_catalog_boundary$
DECLARE
 feed jsonb;
 rejected boolean:=false;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','cccccccc-cccc-4ccc-8ccc-cccccccccccc',true);
 BEGIN
  PERFORM public.merchant_submit_content_review_v1(
   'business','10000000-0000-4000-8000-000000000001',
   jsonb_build_object('name','محاولة غير مصرح بها'), '{}'::jsonb,
   'unauthorized-submit-key-00001',2
  );
 EXCEPTION WHEN insufficient_privilege THEN rejected:=true;
 END;
 IF NOT rejected THEN RAISE EXCEPTION 'non-owner submitted a business review'; END IF;
 IF has_table_privilege('authenticated','nargis_private.content_review_requests','SELECT') THEN
  RAISE EXCEPTION 'authenticated users can read private review rows directly';
 END IF;
 PERFORM set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
 INSERT INTO nargis_private.catalog_item_auto_review_audit(catalog_item_id,business_id,decision,reason,engine_version,actor_id)
 VALUES ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','pending','احتمال تكرار','catalog-rules-v1','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
 feed:=public.merchant_content_review_feed_v1();
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(feed) x WHERE x->>'entity_type'='catalog_auto' AND x->>'status'='pending') THEN
  RAISE EXCEPTION 'automated catalog decision missing from merchant history';
 END IF;
 PERFORM set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
 feed:=public.admin_content_review_feed_v1(50);
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(feed) x WHERE x->>'entity_type'='catalog_auto') THEN
  RAISE EXCEPTION 'catalog auto decision leaked into manual admin approval queue';
 END IF;
END
$security_and_catalog_boundary$;

SELECT 'PASS: unified content review workflow, media isolation, idempotency, rejection, resubmission, role checks, and automated catalog boundary' AS result;
