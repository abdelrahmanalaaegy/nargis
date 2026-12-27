\set ON_ERROR_STOP on
BEGIN;

DO $assert_end_date_schema$
DECLARE
  ends_at_not_null boolean;
BEGIN
  SELECT attnotnull INTO ends_at_not_null
  FROM pg_attribute
  WHERE attrelid='public.offers'::regclass AND attname='ends_at' AND NOT attisdropped;
  IF ends_at_not_null IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'offers.ends_at must be nullable after the lifecycle migration';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.offers'::regclass AND conname='offers_ends_at_check') THEN
    RAISE EXCEPTION 'the original finite-end constraint was not replaced';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.offers'::regclass AND conname='offers_end_mode_v1_check' AND contype='c') THEN
    RAISE EXCEPTION 'the lifecycle end-mode constraint is missing';
  END IF;
END
$assert_end_date_schema$;

-- New offer creation must work for an authenticated merchant in both end modes.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
DO $assert_owner_offer_insert_modes$
DECLARE
  finite_offer_id uuid := '20000000-0000-0000-0000-000000000007';
  sold_out_offer_id uuid := '20000000-0000-0000-0000-000000000008';
BEGIN
  INSERT INTO public.offers (id,business_id,title,description,price,starts_at,ends_at,until_sold_out)
  VALUES (finite_offer_id,'10000000-0000-0000-0000-000000000001','عرض بمدة','وصف عرض بمدة',25,now(),now()+interval '2 days',false);

  INSERT INTO public.offers (id,business_id,title,description,price,starts_at,ends_at,until_sold_out)
  VALUES (sold_out_offer_id,'10000000-0000-0000-0000-000000000001','عرض حتى النفاد','وصف عرض حتى النفاد',20,now(),NULL,true);
END
$assert_owner_offer_insert_modes$;
RESET ROLE;

DO $assert_owner_offer_insert_results$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.offers
    WHERE id='20000000-0000-0000-0000-000000000007'
      AND status='pending' AND until_sold_out=false AND ends_at>starts_at
  ) THEN
    RAISE EXCEPTION 'authenticated merchant could not create a finite-duration offer';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.offers
    WHERE id='20000000-0000-0000-0000-000000000008'
      AND status='pending' AND until_sold_out=true AND ends_at IS NULL
  ) THEN
    RAISE EXCEPTION 'authenticated merchant could not create an until-sold-out offer';
  END IF;
END
$assert_owner_offer_insert_results$;

-- The owner cannot change moderation status, even when the update is otherwise valid.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
UPDATE public.offers SET status='approved'
WHERE id='20000000-0000-0000-0000-000000000002';

-- "Until sold out" is a separate lifecycle mode and clears the expiry timestamp.
UPDATE public.offers SET until_sold_out=true
WHERE id='20000000-0000-0000-0000-000000000005';
UPDATE public.offers SET merchant_enabled=false
WHERE id='20000000-0000-0000-0000-000000000005';
RESET ROLE;

DO $assert_owner_state$
BEGIN
  IF (SELECT status FROM public.offers WHERE id='20000000-0000-0000-0000-000000000002') IS DISTINCT FROM 'rejected' THEN
    RAISE EXCEPTION 'merchant changed the moderation decision';
  END IF;
  IF (SELECT (until_sold_out AND ends_at IS NULL) FROM public.offers WHERE id='20000000-0000-0000-0000-000000000005') IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'until-sold-out mode did not clear the expiry';
  END IF;
  IF (SELECT merchant_enabled FROM public.offers WHERE id='20000000-0000-0000-0000-000000000005') IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'merchant pause action did not persist';
  END IF;
END
$assert_owner_state$;

-- Editing customer-facing offer content sends the offer back to moderation.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
UPDATE public.offers SET title='عرض معدل'
WHERE id='20000000-0000-0000-0000-000000000002';
RESET ROLE;
DO $assert_copy_requires_review$
BEGIN
  IF (SELECT status FROM public.offers WHERE id='20000000-0000-0000-0000-000000000002') IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'merchant content edit did not return offer to moderation';
  END IF;
END
$assert_copy_requires_review$;

-- Admin moderation remains functional while merchant status changes are blocked.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
UPDATE public.offers SET status='approved'
WHERE id='20000000-0000-0000-0000-000000000002';
RESET ROLE;

DO $assert_admin_moderation$
BEGIN
  IF (SELECT status FROM public.offers WHERE id='20000000-0000-0000-0000-000000000002') IS DISTINCT FROM 'approved' THEN
    RAISE EXCEPTION 'admin could not update offer moderation status';
  END IF;
END
$assert_admin_moderation$;

-- Paused offers and their photos are hidden from residents.
SET LOCAL ROLE anon;
DO $assert_paused_public_visibility$
BEGIN
  IF EXISTS (SELECT 1 FROM public.offers WHERE id='20000000-0000-0000-0000-000000000005') THEN
    RAISE EXCEPTION 'paused offer is publicly visible';
  END IF;
  IF EXISTS (SELECT 1 FROM public.listing_photos_v5 WHERE offer_id='20000000-0000-0000-0000-000000000005') THEN
    RAISE EXCEPTION 'paused offer photo is publicly visible';
  END IF;
END
$assert_paused_public_visibility$;
RESET ROLE;

-- Re-enable the offer: until-sold-out offers remain public without an end date.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
UPDATE public.offers SET merchant_enabled=true
WHERE id='20000000-0000-0000-0000-000000000005';
RESET ROLE;

SET LOCAL ROLE anon;
DO $assert_until_sold_out_public_visibility$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.offers WHERE id='20000000-0000-0000-0000-000000000005') THEN
    RAISE EXCEPTION 'enabled until-sold-out offer is not publicly visible';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.listing_photos_v5 WHERE offer_id='20000000-0000-0000-0000-000000000005') THEN
    RAISE EXCEPTION 'enabled until-sold-out offer photo is not publicly visible';
  END IF;
END
$assert_until_sold_out_public_visibility$;
RESET ROLE;

-- A different merchant can read the public offer but cannot change its lifecycle.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
UPDATE public.offers SET merchant_enabled=false
WHERE id='20000000-0000-0000-0000-000000000005';
RESET ROLE;

DO $assert_non_owner$
BEGIN
  IF (SELECT merchant_enabled FROM public.offers WHERE id='20000000-0000-0000-0000-000000000005') IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'a different merchant changed another business offer';
  END IF;
END
$assert_non_owner$;

-- Soft deletion removes the offer and its photo from public visibility and is irreversible by its owner.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
UPDATE public.offers SET merchant_deleted_at=now()
WHERE id='20000000-0000-0000-0000-000000000005';
UPDATE public.offers SET merchant_enabled=true
WHERE id='20000000-0000-0000-0000-000000000005';
RESET ROLE;

DO $assert_deleted_owner_state$
BEGIN
  IF (SELECT (merchant_deleted_at IS NULL) FROM public.offers WHERE id='20000000-0000-0000-0000-000000000005') IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'merchant was able to restore a soft-deleted offer';
  END IF;
END
$assert_deleted_owner_state$;

SET LOCAL ROLE anon;
DO $assert_deleted_public_visibility$
BEGIN
  IF EXISTS (SELECT 1 FROM public.offers WHERE id='20000000-0000-0000-0000-000000000005') THEN
    RAISE EXCEPTION 'deleted offer is publicly visible';
  END IF;
  IF EXISTS (SELECT 1 FROM public.listing_photos_v5 WHERE offer_id='20000000-0000-0000-0000-000000000005') THEN
    RAISE EXCEPTION 'deleted offer photo is publicly visible';
  END IF;
END
$assert_deleted_public_visibility$;


-- Listing-photo ownership follows the offer's soft-delete lifecycle.
-- Offer 6 is an existing pending offer owned by the authenticated merchant.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
DO $assert_offer_photo_owner_lifecycle$
DECLARE
  photo_id uuid;
  changed_rows integer := 0;
  insert_rejected boolean := false;
BEGIN
  IF NOT nargis_private.can_manage_listing_photo_parent_v1(
    NULL,'20000000-0000-0000-0000-000000000006'
  ) THEN
    RAISE EXCEPTION 'owner cannot manage a photo for an active, non-deleted offer';
  END IF;

  -- Positive control: before deletion, the owner can add and update the photo.
  INSERT INTO public.listing_photos_v5 (offer_id,image_b64,status)
  VALUES ('20000000-0000-0000-0000-000000000006','UklGRlIAAABXRUJQVlA4','approved')
  RETURNING id INTO photo_id;

  UPDATE public.listing_photos_v5
  SET image_b64='UklGRlIAAABXRUJQVlA5'
  WHERE id=photo_id;
  GET DIAGNOSTICS changed_rows = ROW_COUNT;
  IF changed_rows <> 1 THEN
    RAISE EXCEPTION 'owner could not update an offer photo before soft deletion';
  END IF;

  UPDATE public.offers
  SET merchant_deleted_at=now()
  WHERE id='20000000-0000-0000-0000-000000000006';

  IF nargis_private.can_manage_listing_photo_parent_v1(
    NULL,'20000000-0000-0000-0000-000000000006'
  ) THEN
    RAISE EXCEPTION 'owner photo predicate still allows a soft-deleted offer';
  END IF;

  -- Negative control: INSERT must be rejected by the photo RLS WITH CHECK.
  BEGIN
    INSERT INTO public.listing_photos_v5 (offer_id,image_b64,status)
    VALUES ('20000000-0000-0000-0000-000000000006','UklGRlIAAABXRUJQVlA6','approved');
  EXCEPTION WHEN insufficient_privilege THEN
    insert_rejected := true;
  END;
  IF NOT insert_rejected THEN
    RAISE EXCEPTION 'owner could insert a photo after soft-deleting its offer';
  END IF;

  -- UPDATE's RLS USING clause must hide the existing photo from the owner.
  UPDATE public.listing_photos_v5
  SET image_b64='UklGRlIAAABXRUJQVlA7'
  WHERE id=photo_id;
  GET DIAGNOSTICS changed_rows = ROW_COUNT;
  IF changed_rows <> 0 THEN
    RAISE EXCEPTION 'owner could update an offer photo after soft deletion';
  END IF;
END
$assert_offer_photo_owner_lifecycle$;
RESET ROLE;

ROLLBACK;
