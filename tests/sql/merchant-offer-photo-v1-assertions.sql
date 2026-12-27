\set ON_ERROR_STOP on

-- The owning merchant may attach a photo before offer approval.
SET ROLE authenticated;
SET request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
-- The database enforces limits for new offers and edited copy, without blocking
-- unrelated updates to legacy offers whose old text exceeds the new limits.
DO $offer_copy_limits$
DECLARE
  title_rejected boolean := false;
  description_rejected boolean := false;
  updated_rows integer := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='enforce_merchant_offer_copy_limits_v1' AND tgrelid='public.offers'::regclass AND NOT tgisinternal) THEN
    RAISE EXCEPTION 'compact offer copy trigger is missing';
  END IF;
  BEGIN
    INSERT INTO public.offers (business_id,title,description,price,starts_at,ends_at,status)
    VALUES ('10000000-0000-0000-0000-000000000001',repeat('x',51),'وصف مناسب',10,now(),now()+interval '1 day','pending');
  EXCEPTION WHEN check_violation THEN
    title_rejected := true;
  END;
  BEGIN
    INSERT INTO public.offers (business_id,title,description,price,starts_at,ends_at,status)
    VALUES ('10000000-0000-0000-0000-000000000001','عرض مناسب',repeat('x',141),10,now(),now()+interval '1 day','pending');
  EXCEPTION WHEN check_violation THEN
    description_rejected := true;
  END;
  IF NOT title_rejected OR NOT description_rejected THEN
    RAISE EXCEPTION 'database accepted offer copy beyond the compact character limits';
  END IF;
  UPDATE public.offers SET starts_at=starts_at-interval '1 minute'
  WHERE id='20000000-0000-0000-0000-000000000006';
  GET DIAGNOSTICS updated_rows = ROW_COUNT;
  IF updated_rows <> 1 THEN
    RAISE EXCEPTION 'owner could not update an unrelated field on their legacy offer';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.offers
    WHERE id='20000000-0000-0000-0000-000000000006'
      AND char_length(title)=60 AND char_length(description)=150
      AND starts_at < now()-interval '1 day'
  ) THEN
    RAISE EXCEPTION 'legacy offer maintenance changed its long copy or did not persist';
  END IF;
END
$offer_copy_limits$;

INSERT INTO public.listing_photos_v5 (offer_id,image_b64,status) VALUES
('20000000-0000-0000-0000-000000000001','UklGRlIAAABXRUJQVlA4','approved'),
('20000000-0000-0000-0000-000000000002','UklGRlIAAABXRUJQVlA4','approved'),
('20000000-0000-0000-0000-000000000003','UklGRlIAAABXRUJQVlA4','approved');

DO $owner_visibility$
BEGIN
  IF (SELECT count(*) FROM public.listing_photos_v5) <> 3 THEN
    RAISE EXCEPTION 'offer owner must be able to read all three own photos';
  END IF;
  IF nargis_private.can_manage_listing_photo_parent_v1(
    '30000000-0000-0000-0000-000000000001',NULL
  ) THEN
    RAISE EXCEPTION 'owner predicate allowed photo writes for an admin-archived catalog item';
  END IF;
  IF NOT nargis_private.can_manage_listing_photo_parent_v1(
    NULL,'20000000-0000-0000-0000-000000000001'
  ) THEN
    RAISE EXCEPTION 'owner predicate rejected a pending offer';
  END IF;
  IF NOT nargis_private.can_manage_listing_photo_parent_v1(
    NULL,'20000000-0000-0000-0000-000000000002'
  ) THEN
    RAISE EXCEPTION 'owner predicate rejected a rejected offer correction';
  END IF;
  IF nargis_private.can_manage_listing_photo_parent_v1(
    NULL,'20000000-0000-0000-0000-000000000004'
  ) THEN
    RAISE EXCEPTION 'owner predicate allowed a different merchant offer';
  END IF;
END
$owner_visibility$;
RESET ROLE;

-- A visitor cannot see a pending, rejected, or expired offer photo.
SET ROLE anon;
SET request.jwt.claim.sub = '';
DO $public_hidden$
BEGIN
  IF (SELECT count(*) FROM public.listing_photos_v5) <> 0 THEN
    RAISE EXCEPTION 'public reader exposed a pending, rejected, or expired offer photo';
  END IF;
END
$public_hidden$;
RESET ROLE;

-- Once the offer is approved and in date, its existing photo becomes public.
UPDATE public.offers
SET status='approved', starts_at=now()-interval '1 hour', ends_at=now()+interval '1 day'
WHERE id='20000000-0000-0000-0000-000000000001';

SET ROLE anon;
SET request.jwt.claim.sub = '';
DO $public_approved$
BEGIN
  IF (SELECT count(*) FROM public.listing_photos_v5
      WHERE offer_id='20000000-0000-0000-0000-000000000001') <> 1 THEN
    RAISE EXCEPTION 'approved active offer photo did not become public';
  END IF;
  IF (SELECT count(*) FROM public.listing_photos_v5
      WHERE offer_id IN (
        '20000000-0000-0000-0000-000000000002',
        '20000000-0000-0000-0000-000000000003'
      )) <> 0 THEN
    RAISE EXCEPTION 'rejected or expired offer photo became public';
  END IF;
END
$public_approved$;
RESET ROLE;

-- Authenticated non-owners cannot read the pending offer photo or pass its owner predicate.
SET ROLE authenticated;
SET request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
DO $non_owner$
BEGIN
  IF (SELECT count(*) FROM public.listing_photos_v5
      WHERE offer_id='20000000-0000-0000-0000-000000000002') <> 0 THEN
    RAISE EXCEPTION 'another merchant can read the first merchant photo';
  END IF;
  IF nargis_private.can_manage_listing_photo_parent_v1(
    NULL,'20000000-0000-0000-0000-000000000002'
  ) THEN
    RAISE EXCEPTION 'another merchant passed the offer photo owner predicate';
  END IF;
END
$non_owner$;
RESET ROLE;

DO $privileges$
BEGIN
  IF NOT has_function_privilege('authenticated','nargis_private.can_manage_listing_photo_parent_v1(uuid,uuid)','EXECUTE')
     OR has_function_privilege('anon','nargis_private.can_manage_listing_photo_parent_v1(uuid,uuid)','EXECUTE') THEN
    RAISE EXCEPTION 'offer photo parent guard grants are too broad';
  END IF;
END
$privileges$;
