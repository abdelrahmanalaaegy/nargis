\set ON_ERROR_STOP on

CREATE EXTENSION IF NOT EXISTS pgcrypto;
DO $roles$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
END
$roles$;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS nargis_private;
GRANT USAGE ON SCHEMA auth TO anon, authenticated;
GRANT USAGE ON SCHEMA nargis_private TO authenticated;


CREATE TABLE public.businesses (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL,
  status text NOT NULL,
  deleted_at timestamptz,
  paused boolean NOT NULL DEFAULT false
);
CREATE TABLE public.catalog_items (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL,
  status text NOT NULL,
  merchant_deleted_at timestamptz,
  admin_deleted_at timestamptz,
  available boolean NOT NULL DEFAULT true
);
CREATE TABLE public.offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL,
  status text NOT NULL,
  title text NOT NULL DEFAULT 'عرض تجريبي',
  description text NOT NULL DEFAULT 'وصف تجريبي مناسب',
  price numeric(12,2) NOT NULL DEFAULT 10,
  old_price numeric(12,2),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  CONSTRAINT offers_ends_at_check CHECK (ends_at > starts_at)
);
CREATE TABLE public.admin_members (user_id uuid PRIMARY KEY);
CREATE TABLE public.listing_photos_v5 (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  catalog_id uuid UNIQUE,
  offer_id uuid UNIQUE,
  image_b64 text NOT NULL,
  status text NOT NULL DEFAULT 'approved',
  review_reason text,
  review_revision bigint NOT NULL DEFAULT 1,
  CHECK (num_nonnulls(catalog_id,offer_id)=1)
);

ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_photos_v5 ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.businesses, public.catalog_items, public.offers TO anon, authenticated;
GRANT SELECT ON public.admin_members TO authenticated;
GRANT INSERT(business_id,title,description,price,old_price,starts_at,ends_at),
      UPDATE(title,description,price,old_price,starts_at,ends_at,status)
ON public.offers TO authenticated;

CREATE POLICY offers_public ON public.offers
FOR SELECT TO anon, authenticated
USING (
  status='approved' AND starts_at<=now() AND ends_at>now()
  AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id=business_id AND b.status='approved')
);
CREATE POLICY offers_owner_read ON public.offers
FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.businesses b WHERE b.id=business_id AND b.owner_id=(SELECT auth.uid())));
CREATE POLICY offers_admin_read ON public.offers
FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id=(SELECT auth.uid())));
CREATE POLICY offers_owner_insert ON public.offers
FOR INSERT TO authenticated
WITH CHECK (
  status='pending' AND EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id=business_id AND b.owner_id=(SELECT auth.uid()) AND b.status='approved'
  )
);
CREATE POLICY offers_owner_update ON public.offers
FOR UPDATE TO authenticated
USING (
  status<>'suspended' AND EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id=business_id AND b.owner_id=(SELECT auth.uid()) AND b.status='approved'
  )
)
WITH CHECK (
  status='pending' AND EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id=business_id AND b.owner_id=(SELECT auth.uid()) AND b.status='approved'
  )
);
CREATE POLICY offers_admin_update ON public.offers
FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id=(SELECT auth.uid())))
WITH CHECK (EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id=(SELECT auth.uid())));
GRANT SELECT ON public.listing_photos_v5 TO anon, authenticated;
GRANT INSERT, UPDATE ON public.listing_photos_v5 TO authenticated;

CREATE POLICY listing_photo_public_v5 ON public.listing_photos_v5
FOR SELECT TO anon, authenticated
USING (
  status='approved' AND (
    EXISTS (
      SELECT 1 FROM public.catalog_items c
      JOIN public.businesses b ON b.id=c.business_id
      WHERE c.id=catalog_id AND c.status='approved' AND c.available
        AND b.status='approved' AND NOT b.paused
    )
    OR EXISTS (
      SELECT 1 FROM public.offers o
      JOIN public.businesses b ON b.id=o.business_id
      WHERE o.id=offer_id AND o.status='approved'
        AND o.starts_at<=now() AND o.ends_at>now()
        AND b.status='approved' AND NOT b.paused
    )
  )
);

CREATE POLICY listing_photo_owner_read_v5 ON public.listing_photos_v5
FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id=(SELECT auth.uid()))
  OR EXISTS (
    SELECT 1 FROM public.catalog_items c
    JOIN public.businesses b ON b.id=c.business_id
    WHERE c.id=catalog_id AND b.owner_id=(SELECT auth.uid())
  )
  OR EXISTS (
    SELECT 1 FROM public.offers o
    JOIN public.businesses b ON b.id=o.business_id
    WHERE o.id=offer_id AND b.owner_id=(SELECT auth.uid())
  )
);

INSERT INTO public.admin_members (user_id) VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccc');

INSERT INTO public.businesses (id,owner_id,status,deleted_at,paused) VALUES
('10000000-0000-0000-0000-000000000001','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','approved',NULL,false),
('10000000-0000-0000-0000-000000000002','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','approved',NULL,false);

INSERT INTO public.catalog_items (id,business_id,status,merchant_deleted_at,admin_deleted_at,available) VALUES
('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','approved',NULL,now(),true);

INSERT INTO public.offers (id,business_id,status,starts_at,ends_at) VALUES
('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','pending',now()-interval '1 day',now()+interval '2 days'),
('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','rejected',now()-interval '1 day',now()+interval '2 days'),
('20000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001','approved',now()-interval '3 days',now()-interval '1 day'),
('20000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000002','pending',now()-interval '1 day',now()+interval '2 days'),
('20000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000001','pending',now()-interval '1 day',now()+interval '2 days');

-- A legacy offer with copy longer than the new limits must remain manageable.
UPDATE public.offers SET title=repeat('L',60),description=repeat('D',150)
WHERE id='20000000-0000-0000-0000-000000000004';
UPDATE public.offers SET title=repeat('L',60),description=repeat('D',150)
WHERE id='20000000-0000-0000-0000-000000000006';
