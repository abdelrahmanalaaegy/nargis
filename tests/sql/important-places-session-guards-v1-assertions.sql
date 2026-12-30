\set ON_ERROR_STOP on

-- Valid authenticated admin session can use all guarded admin and suggestion RPCs.
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
SELECT set_config('request.jwt.claims','{"session_id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"}',false);

DO $block$
DECLARE
  suggestion jsonb;
  feed jsonb;
  saved public.commercial_venues;
  decision jsonb;
BEGIN
  suggestion := public.mall_suggestion_submit_v1('مول اختبار الجلسة','عنوان الاختبار','اقتراح اختبار معزول');
  IF suggestion->>'state' <> 'submitted' OR suggestion->>'id' IS NULL THEN
    RAISE EXCEPTION 'valid user session could not submit a mall suggestion';
  END IF;

  feed := public.mall_admin_feed_v1();
  IF jsonb_typeof(feed->'venues') <> 'array' OR jsonb_typeof(feed->'suggestions') <> 'array' THEN
    RAISE EXCEPTION 'valid admin session could not read mall admin feed';
  END IF;

  saved := public.mall_admin_save_v1(NULL,'مول إداري للاختبار','عنوان إداري','under_construction',true,90);
  IF saved.id IS NULL OR saved.operational_status <> 'under_construction' THEN
    RAISE EXCEPTION 'valid admin session could not save mall';
  END IF;

  decision := public.mall_suggestion_decide_v1((suggestion->>'id')::uuid,'approve','opening_soon');
  IF decision->>'state' <> 'saved' OR decision->>'venue_id' IS NULL THEN
    RAISE EXCEPTION 'valid admin session could not decide mall suggestion';
  END IF;

  PERFORM * FROM public.important_places_admin_feed_v1();
  IF NOT public.check_business_name_available_v1('اسم غير موجود للاختبار',NULL) THEN RAISE EXCEPTION 'valid session could not check business name'; END IF;
  PERFORM public.important_place_save_v1(
    NULL,'school','مدرسة اختبار الجلسة','','عنوان اختبار الجلسة',NULL,
    NULL,NULL,NULL,'[]'::jsonb,'',true,80
  );
  PERFORM public.important_place_save_v1(
    NULL,'school','مكان عام بصورة اختبارية','','عنوان صورة عامة',NULL,
    NULL,NULL,'data:image/webp;base64,QUJD','[]'::jsonb,'',true,70
  );
END
$block$;

-- The public directory options remain available to anonymous visitors.
RESET ROLE;
SET ROLE anon;
DO $block$
BEGIN
  IF (SELECT count(*) FROM public.mall_directory_options_v1()) < 5 THEN
    RAISE EXCEPTION 'public approved mall directory is no longer readable';
  END IF;
END
$block$;

-- A member with a revoked/missing session must not call any authenticated
-- write/admin RPC, even while their admin_members row still exists.
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
SELECT set_config('request.jwt.claims','{"session_id":"cccccccc-cccc-4ccc-8ccc-cccccccccccc"}',false);

DO $block$
BEGIN
  BEGIN
    PERFORM public.mall_suggestion_submit_v1('مول جلسة ملغاة',NULL,'');
    RAISE EXCEPTION 'invalid session submitted mall suggestion';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.mall_admin_feed_v1();
    RAISE EXCEPTION 'invalid session read mall admin feed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.mall_admin_save_v1(NULL,'مول جلسة ملغاة',NULL,'unknown',true,100);
    RAISE EXCEPTION 'invalid session saved mall';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.mall_suggestion_decide_v1('99999999-9999-4999-8999-999999999999','reject','unknown');
    RAISE EXCEPTION 'invalid session decided mall suggestion';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.check_business_name_available_v1('اسم مرفوض',NULL);
    RAISE EXCEPTION 'invalid session checked business name';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM * FROM public.important_places_admin_feed_v1();
    RAISE EXCEPTION 'invalid session read important places admin feed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.important_place_save_v1(
      NULL,'school','رفض جلسة ملغاة','','عنوان',NULL,NULL,NULL,NULL,'[]'::jsonb,'',true,100
    );
    RAISE EXCEPTION 'invalid session saved important place';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.important_place_image_v1(
      (SELECT id FROM public.important_places WHERE is_active=false LIMIT 1)
    );
    RAISE EXCEPTION 'invalid session read inactive important-place image';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$block$;

-- Anonymous access can still read active place images, but not inactive ones.
RESET ROLE;
SET ROLE anon;
DO $block$
BEGIN
  IF public.important_place_image_v1((SELECT id FROM public.important_places WHERE is_active=true AND has_image=true LIMIT 1)) IS NULL THEN
    RAISE EXCEPTION 'active public place image was blocked';
  END IF;
  IF public.important_place_image_v1((SELECT id FROM public.important_places WHERE is_active=false AND has_image=false LIMIT 1)) IS NOT NULL THEN
    RAISE EXCEPTION 'inactive place data was exposed to anonymous visitors';
  END IF;
END
$block$;

RESET ROLE;
