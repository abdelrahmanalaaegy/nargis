\set ON_ERROR_STOP on
BEGIN;

-- 1) End-mode constraint and legacy data safety.
DO $assert_constraint$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.offers'::regclass
      AND conname='offers_check1'
  ) THEN
    RAISE EXCEPTION 'legacy offers_check1 constraint was not replaced';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.offers'::regclass
      AND conname='offers_end_mode_v1_check'
      AND contype='c'
  ) THEN
    RAISE EXCEPTION 'repair end-mode constraint is missing';
  END IF;
END
$assert_constraint$;

SET LOCAL ROLE service_role;
INSERT INTO public.offers (
  id,business_id,status,title,description,price,starts_at,ends_at,until_sold_out
) VALUES
('20000000-0000-0000-0000-000000000010',
 '10000000-0000-0000-0000-000000000001','approved',
 'عرض عادي','وصف عرض عادي',12,now()-interval '1 hour',now()+interval '1 day',false),
('20000000-0000-0000-0000-000000000011',
 '10000000-0000-0000-0000-000000000001','approved',
 'عرض حتى النفاد','وصف عرض حتى النفاد',14,now()-interval '1 hour',NULL,true),
('20000000-0000-0000-0000-000000000014',
 '10000000-0000-0000-0000-000000000001','approved',
 'عرض منتهي قابل للاستعادة','وصف العرض المنتهي',17,
 now()-interval '2 days',now()-interval '1 day',false),
('20000000-0000-0000-0000-000000000015',
 '10000000-0000-0000-0000-000000000001','approved',
 'عرض نشط حتى النفاد','وصف العرض النشط',18,
 now()-interval '1 hour',now()+interval '1 day',false);
RESET ROLE;

-- Notification triggers must be attached to all eligibility-changing columns.
DO $assert_offer_notification_trigger_bindings$
DECLARE
  v_favorite text;
  v_interest text;
BEGIN
  SELECT pg_get_triggerdef(t.oid) INTO v_favorite
  FROM pg_trigger t
  WHERE t.tgrelid='public.offers'::regclass
    AND t.tgname='growth_favorite_offer_v1'
    AND NOT t.tgisinternal
    AND t.tgenabled='O';
  SELECT pg_get_triggerdef(t.oid) INTO v_interest
  FROM pg_trigger t
  WHERE t.tgrelid='public.offers'::regclass
    AND t.tgname='personal_interest_new_offer_v1'
    AND NOT t.tgisinternal
    AND t.tgenabled='O';
  IF v_favorite IS NULL OR v_interest IS NULL THEN
    RAISE EXCEPTION 'one or more offer notification triggers are missing or disabled';
  END IF;
  IF position('merchant_enabled' in v_favorite)=0
     OR position('merchant_deleted_at' in v_favorite)=0
     OR position('until_sold_out' in v_favorite)=0
     OR position('merchant_enabled' in v_interest)=0
     OR position('merchant_deleted_at' in v_interest)=0
     OR position('until_sold_out' in v_interest)=0 THEN
    RAISE EXCEPTION 'offer notification triggers are not bound to merchant visibility/deletion columns: %, %',
      v_favorite,v_interest;
  END IF;
END
$assert_offer_notification_trigger_bindings$;

-- Initial activation emits one notice through each channel.
DO $assert_initial_offer_notifications$
DECLARE
  v_offer uuid := '20000000-0000-0000-0000-000000000010';
  v_recipient uuid := 'dddddddd-dddd-dddd-dddd-dddddddddddd';
BEGIN
  IF (SELECT count(*) FROM public.smart_notice_inbox_v1
      WHERE recipient_id=v_recipient AND app_role='resident'
        AND event_key='offer:'||v_offer)<>1 THEN
    RAISE EXCEPTION 'favorite-offer notification was not emitted exactly once';
  END IF;
  IF (SELECT count(*) FROM nargis_growth_private.personal_interest_notifications_v1
      WHERE recipient_id=v_recipient AND event_key='personal-offer:'||v_offer)<>1 THEN
    RAISE EXCEPTION 'personal-interest notification was not emitted exactly once';
  END IF;
END
$assert_initial_offer_notifications$;

-- An already-eligible offer update, pause/resume, and duplicate eligible
-- status update must not create a second notification for the same offer.
SET LOCAL ROLE service_role;
UPDATE public.offers SET status='approved'
WHERE id='20000000-0000-0000-0000-000000000010';
UPDATE public.offers SET merchant_enabled=false
WHERE id='20000000-0000-0000-0000-000000000010';
UPDATE public.offers SET merchant_enabled=true
WHERE id='20000000-0000-0000-0000-000000000010';

-- Approved offers created while paused/deleted emit nothing until restored.
INSERT INTO public.offers(
  id,business_id,status,title,description,price,starts_at,ends_at,
  merchant_enabled,merchant_deleted_at
) VALUES
('20000000-0000-0000-0000-000000000012',
 '10000000-0000-0000-0000-000000000001','approved',
 'عرض متوقف','وصف عرض متوقف',15,now()-interval '1 hour',now()+interval '1 day',
 false,NULL),
('20000000-0000-0000-0000-000000000013',
 '10000000-0000-0000-0000-000000000001','approved',
 'عرض محذوف','وصف عرض محذوف',15,now()-interval '1 hour',now()+interval '1 day',
 true,now());
RESET ROLE;
DO $assert_inactive_offers_silent$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.smart_notice_inbox_v1
    WHERE event_key IN (
      'offer:20000000-0000-0000-0000-000000000012',
      'offer:20000000-0000-0000-0000-000000000013'
    )
  ) OR EXISTS (
    SELECT 1 FROM nargis_growth_private.personal_interest_notifications_v1
    WHERE event_key IN (
      'personal-offer:20000000-0000-0000-0000-000000000012',
      'personal-offer:20000000-0000-0000-0000-000000000013'
    )
  ) THEN
    RAISE EXCEPTION 'paused or soft-deleted offers emitted notifications';
  END IF;
END
$assert_inactive_offers_silent$;
SET LOCAL ROLE service_role;
UPDATE public.offers SET merchant_enabled=true
WHERE id='20000000-0000-0000-0000-000000000012';
UPDATE public.offers SET merchant_deleted_at=NULL
WHERE id='20000000-0000-0000-0000-000000000013';
RESET ROLE;

DO $assert_reactivated_offer_notifications$
DECLARE
  v_recipient uuid := 'dddddddd-dddd-dddd-dddd-dddddddddddd';
  v_id uuid;
BEGIN
  FOREACH v_id IN ARRAY ARRAY[
    '20000000-0000-0000-0000-000000000012'::uuid,
    '20000000-0000-0000-0000-000000000013'::uuid
  ] LOOP
    IF (SELECT count(*) FROM public.smart_notice_inbox_v1
        WHERE recipient_id=v_recipient AND app_role='resident'
          AND event_key='offer:'||v_id)<>1 THEN
      RAISE EXCEPTION 'favorite notification missing after reactivation for %',v_id;
    END IF;
    IF (SELECT count(*) FROM nargis_growth_private.personal_interest_notifications_v1
        WHERE recipient_id=v_recipient AND event_key='personal-offer:'||v_id)<>1 THEN
      RAISE EXCEPTION 'personal-interest notification missing after reactivation for %',v_id;
    END IF;
  END LOOP;
  IF (SELECT count(*) FROM public.smart_notice_inbox_v1
      WHERE recipient_id=v_recipient AND app_role='resident'
        AND event_key='offer:20000000-0000-0000-0000-000000000010')<>1
     OR (SELECT count(*) FROM nargis_growth_private.personal_interest_notifications_v1
      WHERE recipient_id=v_recipient
        AND event_key='personal-offer:20000000-0000-0000-0000-000000000010')<>1 THEN
    RAISE EXCEPTION 'reactivating an already-notified offer created duplicate notices';
  END IF;
END
$assert_reactivated_offer_notifications$;

-- A one-column until_sold_out change must activate an expired offer and
-- notify both audiences. The BEFORE lifecycle trigger normalizes ends_at,
-- while the AFTER notification triggers must fire because the statement
-- explicitly updates until_sold_out (not ends_at).
DO $assert_expired_until_sold_out_silent_before_change$
BEGIN
  IF EXISTS (SELECT 1 FROM public.smart_notice_inbox_v1
             WHERE event_key='offer:20000000-0000-0000-0000-000000000014')
     OR EXISTS (SELECT 1 FROM nargis_growth_private.personal_interest_notifications_v1
                WHERE event_key='personal-offer:20000000-0000-0000-0000-000000000014') THEN
    RAISE EXCEPTION 'expired offer emitted a notice before becoming eligible';
  END IF;
END
$assert_expired_until_sold_out_silent_before_change$;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
UPDATE public.offers
SET until_sold_out=true
WHERE id='20000000-0000-0000-0000-000000000014';
RESET ROLE;

DO $assert_until_sold_out_only_column_reactivation$
DECLARE
  v_status text;
  v_ends_at timestamptz;
  v_recipient uuid := 'dddddddd-dddd-dddd-dddd-dddddddddddd';
BEGIN
  SELECT status,ends_at INTO v_status,v_ends_at
  FROM public.offers WHERE id='20000000-0000-0000-0000-000000000014';
  IF v_status IS DISTINCT FROM 'approved' OR v_ends_at IS NOT NULL THEN
    RAISE EXCEPTION 'single-column until_sold_out activation did not preserve approval and normalize ends_at';
  END IF;
  IF (SELECT count(*) FROM public.smart_notice_inbox_v1
      WHERE recipient_id=v_recipient AND app_role='resident'
        AND event_key='offer:20000000-0000-0000-0000-000000000014')<>1 THEN
    RAISE EXCEPTION 'single-column until_sold_out activation did not emit exactly one favorite notice';
  END IF;
  IF (SELECT count(*) FROM nargis_growth_private.personal_interest_notifications_v1
      WHERE recipient_id=v_recipient
        AND event_key='personal-offer:20000000-0000-0000-0000-000000000014')<>1 THEN
    RAISE EXCEPTION 'single-column until_sold_out activation did not emit exactly one personal-interest notice';
  END IF;
END
$assert_until_sold_out_only_column_reactivation$;

-- An already eligible dated offer switched to until-sold-out by changing
-- that column alone must not duplicate either notification.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
UPDATE public.offers
SET until_sold_out=true
WHERE id='20000000-0000-0000-0000-000000000015';
RESET ROLE;

DO $assert_until_sold_out_eligible_dedupe$
DECLARE
  v_recipient uuid := 'dddddddd-dddd-dddd-dddd-dddddddddddd';
BEGIN
  IF (SELECT count(*) FROM public.smart_notice_inbox_v1
      WHERE recipient_id=v_recipient AND app_role='resident'
        AND event_key='offer:20000000-0000-0000-0000-000000000015')<>1
     OR (SELECT count(*) FROM nargis_growth_private.personal_interest_notifications_v1
      WHERE recipient_id=v_recipient
        AND event_key='personal-offer:20000000-0000-0000-0000-000000000015')<>1 THEN
    RAISE EXCEPTION 'eligible until_sold_out transition duplicated a notification';
  END IF;
END
$assert_until_sold_out_eligible_dedupe$;

-- The reverse one-column transition is invalid because the lifecycle guard
-- requires a concrete future ends_at before until_sold_out can be disabled.
-- It must be rejected atomically and must not emit a false notification.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
DO $assert_reverse_until_sold_out_only_column_rejected$
DECLARE
  v_denied boolean := false;
BEGIN
  BEGIN
    UPDATE public.offers
    SET until_sold_out=false
    WHERE id='20000000-0000-0000-0000-000000000015';
  EXCEPTION WHEN check_violation THEN
    v_denied := true;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'reverse one-column until_sold_out change should require a valid ends_at';
  END IF;
  IF (SELECT until_sold_out FROM public.offers
      WHERE id='20000000-0000-0000-0000-000000000015') IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'rejected reverse transition changed the persisted end mode';
  END IF;
END
$assert_reverse_until_sold_out_only_column_rejected$;
RESET ROLE;

-- Inspect notification tables as the fixture owner, not as the merchant.
-- This keeps the test focused on the UPDATE permission boundary without
-- granting authenticated access to the private notification schema.
DO $assert_reverse_until_sold_out_emitted_no_notice$
DECLARE
  v_recipient uuid := 'dddddddd-dddd-dddd-dddd-dddddddddddd';
BEGIN
  IF (SELECT count(*) FROM public.smart_notice_inbox_v1
      WHERE recipient_id=v_recipient AND app_role='resident'
        AND event_key='offer:20000000-0000-0000-0000-000000000015')<>1
     OR (SELECT count(*) FROM nargis_growth_private.personal_interest_notifications_v1
      WHERE recipient_id=v_recipient
        AND event_key='personal-offer:20000000-0000-0000-0000-000000000015')<>1 THEN
    RAISE EXCEPTION 'rejected reverse transition emitted a duplicate or false notification';
  END IF;
END
$assert_reverse_until_sold_out_emitted_no_notice$;

INSERT INTO public.listing_photos_v5 (offer_id,image_b64,status)
VALUES
('20000000-0000-0000-0000-000000000010','UklGRlIAAABXRUJQVlA4','approved'),
('20000000-0000-0000-0000-000000000011','UklGRlIAAABXRUJQVlA5','approved');

-- 2) Public visibility excludes paused, deleted, expired, and unscheduled offers.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
UPDATE public.offers
SET merchant_enabled=false
WHERE id='20000000-0000-0000-0000-000000000010';
RESET ROLE;

DO $assert_pause_persisted$
BEGIN
  IF (SELECT merchant_enabled FROM public.offers WHERE id='20000000-0000-0000-0000-000000000010') IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'paused offer state did not persist';
  END IF;
END
$assert_pause_persisted$;

SET LOCAL ROLE anon;
SET LOCAL request.jwt.claim.sub='';
DO $assert_public_visibility$
BEGIN
  IF EXISTS (SELECT 1 FROM public.offers WHERE id='20000000-0000-0000-0000-000000000010')
  THEN
    RAISE EXCEPTION 'paused offer is publicly visible';
  END IF;
  IF EXISTS (SELECT 1 FROM public.listing_photos_v5 WHERE offer_id='20000000-0000-0000-0000-000000000010')
  THEN
    RAISE EXCEPTION 'paused offer photo is publicly visible';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.offers WHERE id='20000000-0000-0000-0000-000000000011')
     OR NOT EXISTS (SELECT 1 FROM public.listing_photos_v5 WHERE offer_id='20000000-0000-0000-0000-000000000011')
  THEN
    RAISE EXCEPTION 'enabled until-sold-out offer or photo is missing publicly';
  END IF;
END
$assert_public_visibility$;
RESET ROLE;

-- 3) Merchant soft delete and owner denial after delete.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
UPDATE public.offers SET merchant_deleted_at=now()
WHERE id='20000000-0000-0000-0000-000000000011';

DO $assert_delete_owner$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.offers
    WHERE id='20000000-0000-0000-0000-000000000011'
      AND merchant_deleted_at is null
  ) THEN
    RAISE EXCEPTION 'merchant could not soft-delete the offer';
  END IF;
END
$assert_delete_owner$;
RESET ROLE;

-- 3b) A merchant-deleted offer cannot be restored through any permissive policy.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
DO $assert_deleted_offer_update_denied$
DECLARE changed_rows integer;
BEGIN
  UPDATE public.offers
  SET merchant_enabled=true
  WHERE id='20000000-0000-0000-0000-000000000011';
  GET DIAGNOSTICS changed_rows=ROW_COUNT;
  IF changed_rows<>0 THEN
    RAISE EXCEPTION 'owner restored a merchant-deleted offer';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.listing_photos_v5
    WHERE offer_id='20000000-0000-0000-0000-000000000011'
  ) THEN
    RAISE EXCEPTION 'owner can read photos of a merchant-deleted offer';
  END IF;
END
$assert_deleted_offer_update_denied$;
RESET ROLE;

SET LOCAL ROLE anon;
SET LOCAL request.jwt.claim.sub='';
DO $assert_anon_update_delete$
DECLARE changed_rows integer;
DECLARE update_denied boolean := false;
DECLARE delete_denied boolean := false;
BEGIN
  BEGIN
    UPDATE public.offers SET merchant_enabled=false
    WHERE id='20000000-0000-0000-0000-000000000010';
  EXCEPTION WHEN insufficient_privilege THEN
    update_denied := true;
  END;
  IF NOT update_denied THEN
    GET DIAGNOSTICS changed_rows=ROW_COUNT;
    IF changed_rows <> 0 THEN
      RAISE EXCEPTION 'anon role changed an offer';
    END IF;
  END IF;

  BEGIN
    DELETE FROM public.offers
    WHERE id='20000000-0000-0000-0000-000000000010';
  EXCEPTION WHEN insufficient_privilege THEN
    delete_denied := true;
  END;
  IF NOT delete_denied THEN
    GET DIAGNOSTICS changed_rows=ROW_COUNT;
    IF changed_rows <> 0 THEN
      RAISE EXCEPTION 'anon role deleted an offer';
    END IF;
  END IF;
END
$assert_anon_update_delete$;
RESET ROLE;

DO $assert_update_policy_set$
DECLARE permissive_update_count integer;
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public'
      AND tablename='offers'
      AND policyname='nargis_deep_update_auth'
  ) THEN
    RAISE EXCEPTION 'legacy permissive nargis_deep_update_auth policy must be removed';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='offers'
      AND policyname='offers_owner_update' AND cmd='UPDATE'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='offers'
      AND policyname='offers_admin_update' AND cmd='UPDATE'
  ) THEN
    RAISE EXCEPTION 'explicit owner/admin offer update policies are missing';
  END IF;

  SELECT count(*) INTO permissive_update_count
  FROM pg_policies
  WHERE schemaname='public'
    AND tablename='offers'
    AND cmd='UPDATE'
    AND permissive='PERMISSIVE'
    AND 'authenticated'=ANY(roles);
  IF permissive_update_count<>2 THEN
    RAISE EXCEPTION 'expected exactly two explicit authenticated UPDATE policies, found %',
      permissive_update_count;
  END IF;
END
$assert_update_policy_set$;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='cccccccc-cccc-cccc-cccc-cccccccccccc';
UPDATE public.offers
SET merchant_enabled=true
WHERE id='20000000-0000-0000-0000-000000000010';
RESET ROLE;

SET LOCAL ROLE service_role;
UPDATE public.offers
SET merchant_enabled=false
WHERE id='20000000-0000-0000-0000-000000000010';
RESET ROLE;

SET LOCAL ROLE anon;
SET LOCAL request.jwt.claim.sub='';
DO $assert_deleted_hidden$
BEGIN
  IF EXISTS (SELECT 1 FROM public.offers WHERE id='20000000-0000-0000-0000-000000000011')
     OR EXISTS (SELECT 1 FROM public.listing_photos_v5 WHERE offer_id='20000000-0000-0000-0000-000000000011')
  THEN
    RAISE EXCEPTION 'deleted offer or photo is publicly visible';
  END IF;
END
$assert_deleted_hidden$;
RESET ROLE;

-- Add a catalog photo to verify the catalog ownership branch is also hidden.
INSERT INTO public.catalog_items (
  id,business_id,status,merchant_deleted_at,admin_deleted_at,available
) VALUES (
  '30000000-0000-0000-0000-000000000003',
  '10000000-0000-0000-0000-000000000001','approved',NULL,NULL,true
);
INSERT INTO public.listing_photos_v5 (catalog_id,image_b64,status)
VALUES ('30000000-0000-0000-0000-000000000003','UklGRlIAAABXRUJQVlA7','approved');

-- 3c) Admin-deleted businesses are hidden from their owner, including through
-- the legacy permissive UPDATE path. Admin access remains.
UPDATE public.businesses
SET admin_deleted_at=now()
WHERE id='10000000-0000-0000-0000-000000000001';

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
DO $assert_admin_deleted_business_owner_denied$
DECLARE changed_rows integer;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.offers
    WHERE business_id='10000000-0000-0000-0000-000000000001'
  ) THEN
    RAISE EXCEPTION 'owner can read offers of an admin-deleted business';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.listing_photos_v5
    WHERE offer_id='20000000-0000-0000-0000-000000000010'
  ) THEN
    RAISE EXCEPTION 'owner can read photos of an admin-deleted business';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.listing_photos_v5
    WHERE catalog_id='30000000-0000-0000-0000-000000000003'
  ) THEN
    RAISE EXCEPTION 'owner can read catalog photos of an admin-deleted business';
  END IF;

  UPDATE public.offers
  SET merchant_enabled=false
  WHERE business_id='10000000-0000-0000-0000-000000000001';
  GET DIAGNOSTICS changed_rows=ROW_COUNT;
  IF changed_rows<>0 THEN
    RAISE EXCEPTION 'owner updated offers of an admin-deleted business';
  END IF;
END
$assert_admin_deleted_business_owner_denied$;
RESET ROLE;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='cccccccc-cccc-cccc-cccc-cccccccccccc';
DO $assert_admin_retains_deleted_business_access$
DECLARE changed_rows integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.offers
    WHERE id='20000000-0000-0000-0000-000000000010'
  ) THEN
    RAISE EXCEPTION 'admin cannot read offers of an admin-deleted business';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.listing_photos_v5
    WHERE offer_id='20000000-0000-0000-0000-000000000010'
  ) THEN
    RAISE EXCEPTION 'admin cannot read photos of an admin-deleted business';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.listing_photos_v5
    WHERE catalog_id='30000000-0000-0000-0000-000000000003'
  ) THEN
    RAISE EXCEPTION 'admin cannot read catalog photos of an admin-deleted business';
  END IF;

  UPDATE public.offers
  SET merchant_enabled=false
  WHERE id='20000000-0000-0000-0000-000000000010';
  GET DIAGNOSTICS changed_rows=ROW_COUNT;
  IF changed_rows<>1 THEN
    RAISE EXCEPTION 'admin cannot update offers of an admin-deleted business';
  END IF;
END
$assert_admin_retains_deleted_business_access$;
RESET ROLE;

UPDATE public.businesses
SET admin_deleted_at=NULL
WHERE id='10000000-0000-0000-0000-000000000001';

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
DO $assert_healthy_business_owner_access_preserved$
DECLARE changed_rows integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.offers
    WHERE id='20000000-0000-0000-0000-000000000010'
  ) THEN
    RAISE EXCEPTION 'owner cannot read offer after business admin-delete marker is cleared';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.listing_photos_v5
    WHERE offer_id='20000000-0000-0000-0000-000000000010'
  ) OR NOT EXISTS (
    SELECT 1 FROM public.listing_photos_v5
    WHERE catalog_id='30000000-0000-0000-0000-000000000003'
  ) THEN
    RAISE EXCEPTION 'owner photo access did not return after business restoration';
  END IF;

  UPDATE public.offers
  SET title='عرض سليم بعد استعادة النشاط'
  WHERE id='20000000-0000-0000-0000-000000000010';
  GET DIAGNOSTICS changed_rows=ROW_COUNT;
  IF changed_rows<>1 THEN
    RAISE EXCEPTION 'owner cannot update offer after business admin-delete marker is cleared';
  END IF;
END
$assert_healthy_business_owner_access_preserved$;
RESET ROLE;

-- 4) Old offer SELECT policy names cannot remain alongside the repair.
DO $assert_no_old_offer_policies$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='offers'
      AND policyname IN ('offers_read_v2','offers_anon_read','offers_authenticated_read')
  ) THEN
    RAISE EXCEPTION 'legacy permissive offer policies remain';
  END IF;
END
$assert_no_old_offer_policies$;

-- 5) Catalog photo remains visible and not affected by offer lifecycle.
INSERT INTO public.catalog_items (
  id,business_id,status,merchant_deleted_at,admin_deleted_at,available
) VALUES (
  '30000000-0000-0000-0000-000000000002',
  '10000000-0000-0000-0000-000000000001','approved',NULL,NULL,true
);
INSERT INTO public.listing_photos_v5 (catalog_id,image_b64,status)
VALUES ('30000000-0000-0000-0000-000000000002','UklGRlIAAABXRUJQVlA6','approved');
SET LOCAL ROLE anon;
SET LOCAL request.jwt.claim.sub='';
DO $assert_catalog_photo$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.listing_photos_v5
    WHERE catalog_id='30000000-0000-0000-0000-000000000002'
  ) THEN
    RAISE EXCEPTION 'catalog photo visibility was broken';
  END IF;
END
$assert_catalog_photo$;
RESET ROLE;

-- 6) Trigger and notification functions are present and lifecycle-safe.
DO $assert_triggers_notifications$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid='public.offers'::regclass
      AND tgname='zz_guard_merchant_offer_lifecycle_v1'
  ) THEN
    RAISE EXCEPTION 'merchant lifecycle trigger is missing';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='nargis_growth_private'
      AND p.proname IN ('favorite_offer_v1','personal_interest_new_offer_v1')
  ) THEN
    RAISE EXCEPTION 'offer notification function is missing';
  END IF;
END
$assert_triggers_notifications$;

DO $assert_final_policy_metadata$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='listing_photos_v5'
      AND policyname='listing_photo_insert_catalog_v1'
  ) THEN
    RAISE EXCEPTION 'duplicate catalog insert policy must not be created';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='listing_photos_v5'
      AND policyname='listing_photo_owner_insert_v1'
  ) THEN
    RAISE EXCEPTION 'duplicate owner photo insert policy is forbidden';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='offers'
      AND policyname='offers_public' AND cmd='SELECT'
      AND permissive='PERMISSIVE' AND 'anon'=ANY(roles)
  ) THEN
    RAISE EXCEPTION 'offers_public final policy metadata is invalid';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='listing_photos_v5'
      AND policyname='listing_photos_v5_read_authenticated_fast_v2'
      AND cmd='SELECT' AND permissive='PERMISSIVE' AND 'authenticated'=ANY(roles)
  ) THEN
    RAISE EXCEPTION 'authenticated listing-photo fast read policy is missing';
  END IF;
END
$assert_final_policy_metadata$;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
DO $assert_authenticated_insert_delete$
DECLARE inserted_id uuid;
DECLARE deleted_rows integer;
DECLARE delete_denied boolean := false;
BEGIN
  INSERT INTO public.offers (
    business_id,title,description,price,starts_at,ends_at,until_sold_out
  ) VALUES (
    '10000000-0000-0000-0000-000000000001',
    'عرض إدخال','وصف إدخال العرض',16,
    now(),now()+interval '1 day',false
  ) RETURNING id INTO inserted_id;

  IF inserted_id IS NULL THEN
    RAISE EXCEPTION 'authenticated owner could not insert an offer';
  END IF;
  IF (SELECT status FROM public.offers WHERE id=inserted_id) IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'owner-created offer did not persist with final pending status';
  END IF;

  BEGIN
    DELETE FROM public.offers WHERE id=inserted_id;
  EXCEPTION WHEN insufficient_privilege THEN
    delete_denied := true;
  END;
  IF NOT delete_denied THEN
    GET DIAGNOSTICS deleted_rows=ROW_COUNT;
    IF deleted_rows <> 0 THEN
      RAISE EXCEPTION 'direct DELETE unexpectedly bypassed soft-delete lifecycle';
    END IF;
  END IF;
END
$assert_authenticated_insert_delete$;

-- Establish the approved starting state through the same authenticated admin
-- path used by production moderation. Earlier owner-edit assertions intentionally
-- return this offer to pending, so do not rely on incidental fixture state.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='cccccccc-cccc-cccc-cccc-cccccccccccc';
UPDATE public.offers
SET status='approved'
WHERE id='20000000-0000-0000-0000-000000000010';
RESET ROLE;

-- until_sold_out is an end-mode control, not an offer-copy edit: switching
-- modes with the matching ends_at value must preserve an already-approved row.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
DO $assert_until_sold_out_mode_switch$
DECLARE
  v_status text;
  v_ends_at timestamptz;
  v_rows integer;
BEGIN
  UPDATE public.offers
  SET until_sold_out=true, ends_at=NULL
  WHERE id='20000000-0000-0000-0000-000000000010';
  GET DIAGNOSTICS v_rows=ROW_COUNT;
  SELECT status,ends_at INTO v_status,v_ends_at
  FROM public.offers WHERE id='20000000-0000-0000-0000-000000000010';
  IF v_rows<>1 OR v_status IS DISTINCT FROM 'approved' OR v_ends_at IS NOT NULL THEN
    RAISE EXCEPTION 'until-sold-out transition mismatch: rows %, status %, ends_at %', v_rows, v_status, v_ends_at;
  END IF;

  UPDATE public.offers
  SET until_sold_out=false, ends_at=now()+interval '2 days'
  WHERE id='20000000-0000-0000-0000-000000000010';
  SELECT status,ends_at INTO v_status,v_ends_at
  FROM public.offers WHERE id='20000000-0000-0000-0000-000000000010';
  IF v_status IS DISTINCT FROM 'approved' OR v_ends_at IS NULL OR v_ends_at<=now() THEN
    RAISE EXCEPTION 'switching from until-sold-out to a dated offer changed moderation or lost end date';
  END IF;
END
$assert_until_sold_out_mode_switch$;
RESET ROLE;

DO $assert_trigger_function_acl$
BEGIN
  IF has_function_privilege('authenticated',
       'nargis_private.guard_merchant_offer_lifecycle_v1()', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated unexpectedly has direct EXECUTE on lifecycle trigger function';
  END IF;
  IF has_function_privilege('anon',
       'nargis_private.guard_merchant_offer_lifecycle_v1()', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon unexpectedly has EXECUTE on lifecycle trigger function';
  END IF;
END
$assert_trigger_function_acl$;

SET LOCAL ROLE service_role;
RESET request.jwt.claim.sub;
SET LOCAL request.jwt.claim.role='service_role';
UPDATE public.offers
SET title=repeat('X',70), description=repeat('Y',150)
WHERE id='20000000-0000-0000-0000-000000000010';
RESET ROLE;
RESET request.jwt.claim.role;

-- Re-approve the offer, then attempt to impersonate service_role by
-- forging both supported JWT claim GUCs from an authenticated session.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='cccccccc-cccc-cccc-cccc-cccccccccccc';
UPDATE public.offers SET status='approved'
WHERE id='20000000-0000-0000-0000-000000000010';
RESET ROLE;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SET LOCAL request.jwt.claim.role='service_role';
SET LOCAL request.jwt.claims='{"role":"service_role"}';
UPDATE public.offers
SET title='تعديل مزوّر لا يتجاوز المراجعة'
WHERE id='20000000-0000-0000-0000-000000000010';
DO $assert_no_claim_impersonation$
BEGIN
  IF (SELECT status FROM public.offers
      WHERE id='20000000-0000-0000-0000-000000000010')
     IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'authenticated JWT-claim forgery bypassed offer moderation';
  END IF;
END
$assert_no_claim_impersonation$;
RESET ROLE;
RESET request.jwt.claim.role;
RESET request.jwt.claims;

-- A real database service_role must retain its intended trusted lifecycle
-- bypass; this is based on SET ROLE, not request JWT claim text.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='cccccccc-cccc-cccc-cccc-cccccccccccc';
UPDATE public.offers SET status='approved'
WHERE id='20000000-0000-0000-0000-000000000010';
RESET ROLE;

SET LOCAL ROLE service_role;
RESET request.jwt.claim.role;
UPDATE public.offers
SET title='تعديل موثوق من service role'
WHERE id='20000000-0000-0000-0000-000000000010';
DO $assert_real_service_role_lifecycle$
BEGIN
  IF (SELECT status FROM public.offers
      WHERE id='20000000-0000-0000-0000-000000000010')
     IS DISTINCT FROM 'approved' THEN
    RAISE EXCEPTION 'real service_role lost its intended lifecycle bypass';
  END IF;
END
$assert_real_service_role_lifecycle$;
RESET ROLE;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
DO $assert_owner_copy_limits$
DECLARE denied boolean := false;
BEGIN
  BEGIN
    UPDATE public.offers SET title='x'
    WHERE id='20000000-0000-0000-0000-000000000010';
  EXCEPTION WHEN check_violation THEN
    denied := true;
  WHEN insufficient_privilege THEN
    denied := true;
  END;
  IF NOT denied THEN
    RAISE EXCEPTION 'owner bypassed offer copy length limits';
  END IF;
END
$assert_owner_copy_limits$;
RESET ROLE;

-- 7) v5_publication_guard keeps original behavior on its shared tables.
DO $install_publication_guard$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'businesses','catalog_items','offers','community_posts','entity_photos','request_replies'
  ] LOOP
    EXECUTE format(
      'drop trigger if exists nargis_v5_publication_guard on public.%I',
      tbl
    );
    EXECUTE format(
      'create trigger nargis_v5_publication_guard before insert or update on public.%I
       for each row execute function nargis_private.v5_publication_guard()',
      tbl
    );
  END LOOP;
END
$install_publication_guard$;

INSERT INTO public.community_posts(
  id,author_id,kind,status,source,closed,expires_at
) VALUES (
  '40000000-0000-0000-0000-000000000001',
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','news','pending','مصدر كامل',false,now()+interval '1 day'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='cccccccc-cccc-cccc-cccc-cccccccccccc';
UPDATE public.offers
SET status='approved'
WHERE id='20000000-0000-0000-0000-000000000010';
RESET ROLE;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
UPDATE public.community_posts
SET source='مصدر معدل'
WHERE id='40000000-0000-0000-0000-000000000001';

-- The publication guard preserves an already-approved status, but the offer
-- lifecycle guard must run after it and send owner copy edits back to pending.
UPDATE public.offers
SET title='تعديل عرض يخضع للمراجعة'
WHERE id='20000000-0000-0000-0000-000000000010';
RESET ROLE;

DO $assert_guard_shared_tables$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid='public.offers'::regclass
      AND tgname='nargis_v5_publication_guard'
  ) THEN
    RAISE EXCEPTION 'offer publication guard trigger is missing';
  END IF;
  IF (SELECT status FROM public.offers
      WHERE id='20000000-0000-0000-0000-000000000010')
     IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'approved offer content edit did not return to moderation';
  END IF;
  IF (SELECT status FROM public.community_posts
      WHERE id='40000000-0000-0000-0000-000000000001')
     IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'news edit did not remain pending';
  END IF;
END
$assert_guard_shared_tables$;

ROLLBACK;
