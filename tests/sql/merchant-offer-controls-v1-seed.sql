\set ON_ERROR_STOP on
-- Seed one approved, active offer after the PR1 photo-owner assertions have run.
SET request.jwt.claim.role='service_role';
INSERT INTO public.offers (id,business_id,status,title,description,price,starts_at,ends_at)
VALUES (
  '20000000-0000-0000-0000-000000000005',
  '10000000-0000-0000-0000-000000000001',
  'approved','عرض مستمر','عرض تجريبي مستمر',8,
  now()-interval '1 day',now()+interval '2 days'
);
INSERT INTO public.listing_photos_v5 (offer_id,image_b64,status)
VALUES ('20000000-0000-0000-0000-000000000005','UklGRlIAAABXRUJQVlA4','approved');
RESET request.jwt.claim.role;
