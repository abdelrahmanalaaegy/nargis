\set ON_ERROR_STOP on
BEGIN;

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
  IF (SELECT status FROM public.offers WHERE id='20000000-0000-0000-0000-000000000002') <> 'rejected' THEN
    RAISE EXCEPTION 'merchant changed the moderation decision';
  END IF;
  IF NOT (SELECT until_sold_out AND ends_at IS NULL FROM public.offers WHERE id='20000000-0000-0000-0000-000000000005') THEN
    RAISE EXCEPTION 'until-sold-out mode did not clear the expiry';
  END IF;
  IF (SELECT merchant_enabled FROM public.offers WHERE id='20000000-0000-0000-0000-000000000005') THEN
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
  IF (SELECT status FROM public.offers WHERE id='20000000-0000-0000-0000-000000000002') <> 'pending' THEN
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
  IF (SELECT status FROM public.offers WHERE id='20000000-0000-0000-0000-000000000002') <> 'approved' THEN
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
  IF NOT (SELECT merchant_enabled FROM public.offers WHERE id='20000000-0000-0000-0000-000000000005') THEN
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
  IF (SELECT merchant_deleted_at IS NULL FROM public.offers WHERE id='20000000-0000-0000-0000-000000000005') THEN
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

ROLLBACK;
