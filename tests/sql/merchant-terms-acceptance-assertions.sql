\set ON_ERROR_STOP on

-- This script runs only in the isolated PostgreSQL migration-chain CI database.
INSERT INTO auth.users(id,email,created_at,updated_at)
VALUES
 ('91000000-0000-4000-8000-000000000001','terms-owner-one@example.invalid',now(),now()),
 ('91000000-0000-4000-8000-000000000002','terms-owner-two@example.invalid',now(),now()),
 ('91000000-0000-4000-8000-000000000003','terms-admin@example.invalid',now(),now())
ON CONFLICT (id) DO NOTHING;

INSERT INTO auth.sessions(id,user_id,not_after)
VALUES
 ('92000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000001',now()+interval '1 hour'),
 ('92000000-0000-4000-8000-000000000002','91000000-0000-4000-8000-000000000002',now()+interval '1 hour'),
 ('92000000-0000-4000-8000-000000000003','91000000-0000-4000-8000-000000000003',now()+interval '1 hour')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.admin_members(user_id)
VALUES ('91000000-0000-4000-8000-000000000003')
ON CONFLICT DO NOTHING;

DO $assert$
DECLARE
  v_category text;
  v_area text;
  v_section text;
BEGIN
  SELECT id INTO v_category FROM public.categories WHERE business_enabled ORDER BY id LIMIT 1;
  SELECT id INTO v_area FROM public.areas ORDER BY id LIMIT 1;
  SELECT id INTO v_section FROM public.app_sections WHERE is_enabled ORDER BY sort_order,id LIMIT 1;
  IF v_category IS NULL OR v_area IS NULL OR v_section IS NULL THEN
    RAISE EXCEPTION 'isolated migration fixture is missing an enabled category, area, or section';
  END IF;

  INSERT INTO public.businesses(
    id,owner_id,name,description,category_id,area_id,public_phone,contact_consent,status,created_at
  ) VALUES
    ('93000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000001','نشاط شروط واحد','نشاط اختبار عزل شروط التجار.',v_category,v_area,'01012345678',true,'approved',now()),
    ('93000000-0000-4000-8000-000000000002','91000000-0000-4000-8000-000000000002','نشاط شروط اثنين','نشاط اختبار عزل شروط التجار.',v_category,v_area,'01012345678',true,'approved',now())
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.business_directory_sections(business_id,section_id)
  VALUES
    ('93000000-0000-4000-8000-000000000001',v_section),
    ('93000000-0000-4000-8000-000000000002',v_section)
  ON CONFLICT DO NOTHING;
END
$assert$;

DO $assert$
DECLARE
  v_owner_not_null boolean;
  v_fk_delete_action "char";
BEGIN
  SELECT a.attnotnull INTO v_owner_not_null
  FROM pg_attribute a
  WHERE a.attrelid='public.businesses'::regclass AND a.attname='owner_id' AND NOT a.attisdropped;
  SELECT c.confdeltype INTO v_fk_delete_action
  FROM pg_constraint c
  WHERE c.conrelid='public.businesses'::regclass AND c.conname='businesses_owner_id_fkey';
  IF v_owner_not_null IS DISTINCT FROM true OR v_fk_delete_action IS DISTINCT FROM 'c' THEN
    RAISE EXCEPTION 'merchant terms migration changed owner_id nullability or account-delete cascade behavior';
  END IF;
  IF (SELECT count(*) FROM public.businesses WHERE id IN (
    '93000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000002'
  )) <> 2 THEN
    RAISE EXCEPTION 'fixture businesses were not preserved';
  END IF;
END
$assert$;

-- Existing activities remain public during the full 14-day grace period.
SELECT set_config('request.jwt.claim.sub','',false);
SELECT set_config('request.jwt.claims','{"role":"anon"}',false);
SET ROLE anon;
DO $assert$
DECLARE v_count integer;
BEGIN
  SELECT count(*) INTO v_count FROM public.businesses WHERE id IN (
    '93000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000002'
  );
  IF v_count <> 2 THEN RAISE EXCEPTION 'existing activities must remain public during grace; found %',v_count; END IF;
  IF NOT nargis_public_lookup.business_not_deleted('93000000-0000-4000-8000-000000000002') THEN
    RAISE EXCEPTION 'anonymous related-content lookup must work during the grace period without an authenticated session';
  END IF;
  IF has_function_privilege('anon','nargis_private.merchant_terms_accepted_v1(uuid)','EXECUTE') THEN
    RAISE EXCEPTION 'anonymous users must not execute the private merchant acceptance lookup';
  END IF;
END
$assert$;
RESET ROLE;

-- Simulate the end of the 14-day period only in this isolated test database.
UPDATE nargis_private.merchant_terms_versions
SET effective_at=now()-interval '15 days'
WHERE is_current;

SELECT set_config('request.jwt.claim.sub','',false);
SELECT set_config('request.jwt.claims','{"role":"anon"}',false);
SET ROLE anon;
DO $assert$
DECLARE v_count integer;
BEGIN
  SELECT count(*) INTO v_count FROM public.businesses WHERE id IN (
    '93000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000002'
  );
  IF v_count <> 0 THEN RAISE EXCEPTION 'unaccepted activities must be hidden from public after grace; found %',v_count; END IF;
  IF nargis_public_lookup.business_not_deleted('93000000-0000-4000-8000-000000000002') THEN
    RAISE EXCEPTION 'related public content helper must hide the unaccepted owner activity';
  END IF;
  IF EXISTS(SELECT 1 FROM nargis_public_lookup.visible_business_ids WHERE business_id='93000000-0000-4000-8000-000000000002') THEN
    RAISE EXCEPTION 'public visible_business_ids view exposed an unaccepted activity';
  END IF;
  IF EXISTS(SELECT 1 FROM public.business_rating_summary('93000000-0000-4000-8000-000000000002')) THEN
    RAISE EXCEPTION 'public rating summary exposed an activity hidden for terms non-acceptance';
  END IF;
END
$assert$;
RESET ROLE;

-- The owner can still retrieve the terms and accept even when business data is hidden.
SELECT set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000001',false);
SELECT set_config('request.jwt.claims','{"role":"authenticated","sub":"91000000-0000-4000-8000-000000000001","session_id":"92000000-0000-4000-8000-000000000001"}',false);
SET ROLE authenticated;
DO $assert$
DECLARE v_count integer; v_status jsonb;
BEGIN
  SELECT count(*) INTO v_count FROM public.businesses WHERE id='93000000-0000-4000-8000-000000000001';
  IF v_count <> 0 THEN RAISE EXCEPTION 'an unaccepted owner must not continue using hidden business data'; END IF;
  IF nargis_public_lookup.business_not_deleted('93000000-0000-4000-8000-000000000001') THEN
    RAISE EXCEPTION 'unaccepted owner must not access related business data';
  END IF;
  IF nargis_private.merchant_terms_accepted_v1('91000000-0000-4000-8000-000000000002') THEN
    RAISE EXCEPTION 'authenticated merchant must not inspect another account acceptance state';
  END IF;
  IF nargis_private.merchant_terms_accepted_v1(auth.uid()) THEN
    RAISE EXCEPTION 'unaccepted merchant must not be reported as accepted';
  END IF;
  v_status := public.merchant_terms_status_v1();
  IF v_status->>'state' <> 'required' OR v_status->>'version' <> '2026-12-27-v1' THEN
    RAISE EXCEPTION 'owner must be able to load the current terms even while business data is hidden: %',v_status;
  END IF;
END
$assert$;
SELECT public.accept_business_terms_v1('2026-12-27-v1');
DO $assert$
DECLARE v_status jsonb; v_count integer;
BEGIN
  v_status := public.merchant_terms_status_v1();
  IF v_status->>'state' <> 'accepted' OR v_status->>'version' <> '2026-12-27-v1' OR v_status->>'accepted_at' IS NULL THEN
    RAISE EXCEPTION 'merchant acceptance must be versioned and timestamped: %',v_status;
  END IF;
  SELECT count(*) INTO v_count FROM public.businesses WHERE id='93000000-0000-4000-8000-000000000001';
  IF v_count <> 1 OR NOT nargis_public_lookup.business_not_deleted('93000000-0000-4000-8000-000000000001') THEN
    RAISE EXCEPTION 'owner data must return immediately after acceptance';
  END IF;
  IF NOT nargis_private.merchant_terms_accepted_v1(auth.uid()) THEN
    RAISE EXCEPTION 'merchant must be able to check their own acceptance state';
  END IF;
  IF nargis_private.merchant_terms_accepted_v1('91000000-0000-4000-8000-000000000002') THEN
    RAISE EXCEPTION 'accepted merchant must not inspect another account acceptance state';
  END IF;
END
$assert$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub','',false);
SELECT set_config('request.jwt.claims','{"role":"anon"}',false);
SET ROLE anon;
DO $assert$
DECLARE v_count integer;
BEGIN
  SELECT count(*) INTO v_count FROM public.businesses WHERE id IN (
    '93000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000002'
  );
  IF v_count <> 1 THEN RAISE EXCEPTION 'public visibility must return immediately for the accepted owner only; found %',v_count; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.businesses WHERE id='93000000-0000-4000-8000-000000000001') THEN
    RAISE EXCEPTION 'accepted activity did not return to public directory';
  END IF;
END
$assert$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000001',false);
SELECT set_config('request.jwt.claims','{"role":"authenticated","sub":"91000000-0000-4000-8000-000000000001","session_id":"92000000-0000-4000-8000-000000000001"}',false);
SET ROLE authenticated;
-- The accepted owner can create a new activity; the unaccepted owner cannot.
INSERT INTO public.businesses(
  name,description,category_id,area_id,public_phone,contact_consent
)
SELECT 'نشاط جديد بعد الموافقة','نشاط اختبار.',c.id,a.id,'01012345678',true
FROM public.categories c CROSS JOIN LATERAL (SELECT id FROM public.areas ORDER BY id LIMIT 1) a
WHERE c.id=(SELECT category_id FROM public.businesses WHERE id='93000000-0000-4000-8000-000000000001');

DO $assert$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.businesses
    WHERE owner_id=auth.uid() AND name='نشاط جديد بعد الموافقة' AND status='pending'
  ) THEN
    RAISE EXCEPTION 'accepted merchant must create an activity using the normal column grants and defaults';
  END IF;
END
$assert$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',false);
SELECT set_config('request.jwt.claims','{"role":"authenticated","sub":"91000000-0000-4000-8000-000000000002","session_id":"92000000-0000-4000-8000-000000000002"}',false);
SET ROLE authenticated;
DO $assert$
BEGIN
  BEGIN
    INSERT INTO public.businesses(
      name,description,category_id,area_id,public_phone,contact_consent
    )
    SELECT 'نشاط بدون موافقة','نشاط اختبار.',c.id,a.id,'01012345678',true
    FROM public.categories c CROSS JOIN LATERAL (SELECT id FROM public.areas ORDER BY id LIMIT 1) a
    WHERE c.business_enabled
    ORDER BY c.id LIMIT 1;
    RAISE EXCEPTION 'unaccepted owner unexpectedly inserted a new activity';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END
$assert$;
RESET ROLE;

-- Admins can see the two distinct lists; no orphan-owner workflow is introduced.
SELECT set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000003',false);
SELECT set_config('request.jwt.claims','{"role":"authenticated","sub":"91000000-0000-4000-8000-000000000003","session_id":"92000000-0000-4000-8000-000000000003"}',false);
SET ROLE authenticated;
DO $assert$
DECLARE v_feed jsonb;
BEGIN
  v_feed := public.admin_merchant_terms_feed_v1();
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_feed->'items') item
    WHERE item->>'owner_id'='91000000-0000-4000-8000-000000000001' AND item->>'accepted'='true'
  ) THEN RAISE EXCEPTION 'admin feed must include accepted merchants'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_feed->'items') item
    WHERE item->>'owner_id'='91000000-0000-4000-8000-000000000002' AND item->>'accepted'='false'
  ) THEN RAISE EXCEPTION 'admin feed must include merchants who have not accepted'; END IF;
END
$assert$;
RESET ROLE;

-- Publishing a new terms version requires a fresh acceptance from every merchant.
UPDATE nargis_private.merchant_terms_versions SET is_current=false WHERE is_current;
INSERT INTO nargis_private.merchant_terms_versions(version,terms,effective_at,grace_period_days,is_current)
SELECT '2026-12-27-v2',terms,now()-interval '15 days',14,true
FROM nargis_private.merchant_terms_versions WHERE version='2026-12-27-v1';

SELECT set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000001',false);
SELECT set_config('request.jwt.claims','{"role":"authenticated","sub":"91000000-0000-4000-8000-000000000001","session_id":"92000000-0000-4000-8000-000000000001"}',false);
SET ROLE authenticated;
DO $assert$
DECLARE v_status jsonb; v_count integer;
BEGIN
  v_status := public.merchant_terms_status_v1();
  IF v_status->>'state' <> 'required' OR v_status->>'version' <> '2026-12-27-v2' THEN
    RAISE EXCEPTION 'new terms version must require fresh consent: %',v_status;
  END IF;
  SELECT count(*) INTO v_count FROM public.businesses WHERE id='93000000-0000-4000-8000-000000000001';
  IF v_count <> 0 THEN RAISE EXCEPTION 'old-version acceptance must not keep activity visible after the new version grace period'; END IF;
END
$assert$;
SELECT public.accept_business_terms_v1('2026-12-27-v2');
DO $assert$
DECLARE v_status jsonb; v_count integer;
BEGIN
  v_status := public.merchant_terms_status_v1();
  IF v_status->>'state' <> 'accepted' OR v_status->>'version' <> '2026-12-27-v2' THEN
    RAISE EXCEPTION 'merchant must be able to accept the new terms version: %',v_status;
  END IF;
  SELECT count(*) INTO v_count FROM public.businesses WHERE id='93000000-0000-4000-8000-000000000001';
  IF v_count <> 1 THEN RAISE EXCEPTION 'activity must restore immediately after accepting the new terms version'; END IF;
END
$assert$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub','',false);
SELECT set_config('request.jwt.claims','{"role":"anon"}',false);
SET ROLE anon;
DO $assert$
DECLARE v_count integer;
BEGIN
  SELECT count(*) INTO v_count FROM public.businesses WHERE id IN (
    '93000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000002'
  );
  IF v_count <> 1 THEN RAISE EXCEPTION 'new-version acceptance must restore only the accepted owner activity'; END IF;
END
$assert$;
RESET ROLE;

DO $assert$
BEGIN
  IF (SELECT count(*) FROM public.businesses WHERE id IN (
    '93000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000002'
  )) <> 2 THEN
    RAISE EXCEPTION 'terms enforcement must hide activities, never delete them';
  END IF;
END
$assert$;

-- No configured current terms version must fail closed for every public surface.
UPDATE nargis_private.merchant_terms_versions SET is_current=false WHERE is_current;
SELECT set_config('request.jwt.claim.sub','',false);
SELECT set_config('request.jwt.claims','{"role":"anon"}',false);
SET ROLE anon;
DO $assert$
DECLARE v_count integer;
BEGIN
  SELECT count(*) INTO v_count FROM public.businesses WHERE id IN (
    '93000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000002'
  );
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'no current terms version must hide all public business rows; found %',v_count;
  END IF;
  IF nargis_public_lookup.business_not_deleted('93000000-0000-4000-8000-000000000001') THEN
    RAISE EXCEPTION 'no current terms version must fail closed in related-content lookup';
  END IF;
  IF EXISTS (
    SELECT 1 FROM nargis_public_lookup.visible_business_ids
    WHERE business_id IN ('93000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000002')
  ) THEN
    RAISE EXCEPTION 'no current terms version must fail closed in visible_business_ids';
  END IF;
  IF EXISTS (SELECT 1 FROM public.business_rating_summary('93000000-0000-4000-8000-000000000001')) THEN
    RAISE EXCEPTION 'no current terms version must fail closed in public rating summaries';
  END IF;
END
$assert$;
RESET ROLE;

DO $assert$
DECLARE
  v_owner_not_null boolean;
  v_owner_fk text;
BEGIN
  SELECT is_nullable='NO' INTO v_owner_not_null
  FROM information_schema.columns
  WHERE table_schema='public' AND table_name='businesses' AND column_name='owner_id';

  SELECT pg_get_constraintdef(c.oid) INTO v_owner_fk
  FROM pg_constraint c
  WHERE c.conrelid='public.businesses'::regclass
    AND c.confrelid='auth.users'::regclass
    AND c.contype='f'
    AND c.conkey=ARRAY[
      (SELECT attnum FROM pg_attribute
       WHERE attrelid='public.businesses'::regclass AND attname='owner_id')
    ]::smallint[];

  IF v_owner_not_null IS DISTINCT FROM true OR coalesce(v_owner_fk,'') NOT LIKE '%ON DELETE CASCADE%' THEN
    RAISE EXCEPTION 'merchant terms must preserve required owner_id and ON DELETE CASCADE; not_null=%, fk=%',
      v_owner_not_null,v_owner_fk;
  END IF;
END
$assert$;
-- A revoked session must fail closed for the private acceptance lookup.
RESET ROLE;
DELETE FROM auth.sessions
WHERE id='92000000-0000-4000-8000-000000000001';
SELECT set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000001',false);
SELECT set_config('request.jwt.claims','{"role":"authenticated","sub":"91000000-0000-4000-8000-000000000001","session_id":"92000000-0000-4000-8000-000000000001"}',false);
SET ROLE authenticated;
DO $assert$
BEGIN
  BEGIN
    PERFORM nargis_private.merchant_terms_accepted_v1(auth.uid());
    RAISE EXCEPTION 'revoked session unexpectedly passed merchant terms acceptance lookup';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END
$assert$;
RESET ROLE;

