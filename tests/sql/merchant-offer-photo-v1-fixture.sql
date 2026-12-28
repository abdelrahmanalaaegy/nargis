\set ON_ERROR_STOP on

CREATE EXTENSION IF NOT EXISTS pgcrypto;
DO $roles$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
  END IF;
END
$roles$;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS nargis_private;
CREATE SCHEMA IF NOT EXISTS nargis_public_lookup;
CREATE SCHEMA IF NOT EXISTS nargis_ads_private;
CREATE SCHEMA IF NOT EXISTS nargis_growth_private;
GRANT USAGE ON SCHEMA nargis_private TO authenticated;

CREATE TABLE public.app_sections (
  id text PRIMARY KEY,
  name text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 100,
  is_enabled boolean NOT NULL DEFAULT true,
  revision bigint NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.app_sections(id,is_enabled) VALUES ('offers',true);

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  area_id text
);
CREATE TABLE public.favorites (
  user_id uuid NOT NULL,
  business_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id,business_id)
);
CREATE TABLE public.smart_notice_inbox_v1 (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid,
  app_role text,
  event_key text,
  title text,
  body text,
  destination text,
  available_at timestamptz DEFAULT now(),
  UNIQUE(recipient_id,app_role,event_key)
);
CREATE TABLE nargis_growth_private.personal_interest_notifications_v1 (
  recipient_id uuid,
  event_key text,
  source_kind text,
  source_id uuid,
  title text,
  body text,
  destination text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(recipient_id,event_key)
);
CREATE TABLE nargis_growth_private.personal_search_signals_v1 (
  user_id uuid,
  area_id text,
  topic text,
  last_interacted_at timestamptz
);

CREATE OR REPLACE FUNCTION nargis_growth_private.auto_notice_v1(
  p_user uuid,p_role text,p_key text,p_title text,p_body text,p_dest text,p_at timestamptz DEFAULT now()
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $$
BEGIN
  INSERT INTO public.smart_notice_inbox_v1(
    recipient_id,app_role,event_key,title,body,destination,available_at
  ) VALUES (
    p_user,p_role,p_key,p_title,p_body,p_dest,p_at
  ) ON CONFLICT(recipient_id,app_role,event_key) DO NOTHING;
END
$$;

CREATE OR REPLACE FUNCTION nargis_growth_private.personal_interest_category_v1(p_topic text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $category$ SELECT p_topic $category$;

CREATE OR REPLACE FUNCTION nargis_growth_private.queue_personal_interest_notice_v1(
  p_user uuid,p_event_key text,p_source_kind text,p_source_id uuid,
  p_title text,p_body text,p_destination text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $$
BEGIN
  INSERT INTO nargis_growth_private.personal_interest_notifications_v1(
    recipient_id,event_key,source_kind,source_id,title,body,destination
  ) VALUES (
    p_user,p_event_key,p_source_kind,p_source_id,p_title,p_body,p_destination
  ) ON CONFLICT(recipient_id,event_key) DO NOTHING;
END
$$;


CREATE TABLE public.businesses (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL,
  status text NOT NULL,
  deleted_at timestamptz,
  admin_deleted_at timestamptz,
  paused boolean NOT NULL DEFAULT false,
  admin_paused boolean NOT NULL DEFAULT false,
  admin_paused_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  name text,
  category_id text,
  subcategory_id text,
  area_id text
);
CREATE TABLE nargis_private.merchant_terms_acceptances (
  user_id uuid NOT NULL,
  terms_version text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id,terms_version)
);
CREATE TABLE nargis_private.merchant_terms_versions (
  version text PRIMARY KEY,
  is_current boolean NOT NULL DEFAULT false,
  published_at timestamptz
);
INSERT INTO nargis_private.merchant_terms_versions(version,is_current,published_at)
VALUES ('test-v1',true,now()-interval '1 day');

CREATE OR REPLACE FUNCTION nargis_private.merchant_terms_public_visible_v1(p_owner_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM nargis_private.merchant_terms_versions v
    WHERE v.is_current
      AND (
        EXISTS (
          SELECT 1 FROM nargis_private.merchant_terms_acceptances a
          WHERE a.user_id=p_owner_id AND a.terms_version=v.version
        )
        OR EXISTS (
          SELECT 1 FROM public.businesses b
          WHERE b.owner_id=p_owner_id
            AND b.created_at >= now()-interval '14 days'
        )
      )
  )
$function$;

CREATE TABLE public.business_directory_sections(
  business_id uuid NOT NULL,
  section_id text NOT NULL,
  PRIMARY KEY(business_id,section_id)
);
INSERT INTO public.business_directory_sections(business_id,section_id)
VALUES
('10000000-0000-0000-0000-000000000001','offers'),
('10000000-0000-0000-0000-000000000002','offers');

CREATE OR REPLACE VIEW nargis_public_lookup.visible_business_ids
WITH (security_barrier=true)
AS
SELECT b.id AS business_id
FROM public.businesses b
WHERE b.status='approved'
  AND b.admin_deleted_at IS NULL
  AND b.deleted_at IS NULL
  AND NOT b.paused
  AND (NOT b.admin_paused OR (b.admin_paused_until IS NOT NULL AND b.admin_paused_until<=now()))
  AND nargis_private.merchant_terms_public_visible_v1(b.owner_id)
  AND EXISTS (
    SELECT 1
    FROM public.business_directory_sections m
    JOIN public.app_sections s ON s.id=m.section_id
    WHERE m.business_id=b.id AND s.is_enabled
  );
REVOKE ALL ON nargis_public_lookup.visible_business_ids FROM PUBLIC;
GRANT USAGE ON SCHEMA nargis_public_lookup TO anon, authenticated;
GRANT SELECT ON nargis_public_lookup.visible_business_ids TO anon;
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
  created_at timestamptz NOT NULL DEFAULT now(),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  CONSTRAINT offers_ends_at_check CHECK (ends_at > starts_at)
);

-- Model the pre-repair production notification triggers. The repair migration
-- must replace their column lists so merchant pause/delete transitions fire.
CREATE OR REPLACE FUNCTION nargis_growth_private.favorite_offer_v1()
RETURNS trigger LANGUAGE plpgsql AS $stub$ BEGIN RETURN NEW; END $stub$;
CREATE OR REPLACE FUNCTION nargis_growth_private.personal_interest_new_offer_v1()
RETURNS trigger LANGUAGE plpgsql AS $stub$ BEGIN RETURN NEW; END $stub$;
CREATE TRIGGER growth_favorite_offer_v1
AFTER INSERT OR UPDATE OF status ON public.offers
FOR EACH ROW EXECUTE FUNCTION nargis_growth_private.favorite_offer_v1();
CREATE TRIGGER personal_interest_new_offer_v1
AFTER INSERT OR UPDATE OF status, starts_at, ends_at ON public.offers
FOR EACH ROW EXECUTE FUNCTION nargis_growth_private.personal_interest_new_offer_v1();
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

CREATE TABLE public.community_posts (
  id uuid PRIMARY KEY,
  author_id uuid,
  kind text,
  status text,
  source text,
  contact_phone text,
  contact_consent boolean NOT NULL DEFAULT true,
  closed boolean NOT NULL DEFAULT false,
  expires_at timestamptz
);
CREATE TABLE public.entity_photos (
  id uuid PRIMARY KEY,
  business_id uuid,
  post_id uuid,
  status text NOT NULL DEFAULT 'approved'
);
CREATE TABLE public.request_replies (
  id uuid PRIMARY KEY,
  business_id uuid,
  post_id uuid,
  status text NOT NULL DEFAULT 'pending'
);

CREATE TABLE public.ad_campaigns_v1 (
  id uuid PRIMARY KEY,
  business_id uuid,
  enabled boolean NOT NULL DEFAULT true,
  approval_status text NOT NULL DEFAULT 'approved',
  payment_status text NOT NULL DEFAULT 'confirmed',
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL DEFAULT now()+interval '1 day',
  target_kind text NOT NULL,
  target_value uuid
);
ALTER TABLE public.ad_campaigns_v1 ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.ad_creatives_v1 (
  id uuid PRIMARY KEY,
  campaign_id uuid,
  status text NOT NULL DEFAULT 'approved'
);

ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_photos_v5 ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.businesses, public.catalog_items, public.offers TO anon, authenticated;
GRANT SELECT ON public.app_sections, public.business_directory_sections TO anon, authenticated;
GRANT SELECT, UPDATE ON public.community_posts, public.entity_photos, public.request_replies TO authenticated;
GRANT ALL PRIVILEGES ON public.offers, public.listing_photos_v5 TO service_role;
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
  status='approved' AND EXISTS (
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
CREATE POLICY nargis_deep_update_auth ON public.offers
FOR UPDATE TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id=(SELECT auth.uid()))
  OR (
    status <> 'suspended'
    AND EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id=business_id
        AND b.owner_id=(SELECT auth.uid())
        AND b.status='approved'
    )
  )
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id=(SELECT auth.uid()))
  OR (
    status='pending'
    AND EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id=business_id
        AND b.owner_id=(SELECT auth.uid())
        AND b.status='approved'
    )
  )
);
GRANT SELECT ON public.listing_photos_v5 TO anon, authenticated;
GRANT INSERT, UPDATE ON public.listing_photos_v5 TO authenticated;

CREATE OR REPLACE FUNCTION nargis_ads_private.can_read_listing_photo_v2(p_photo_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path='' SET row_security='off'
AS $function$
SELECT EXISTS (
  SELECT 1 FROM public.listing_photos_v5 lp
  WHERE lp.id=p_photo_id AND (
    (
      lp.status='approved'
      AND (
        EXISTS (
          SELECT 1 FROM public.catalog_items c
          JOIN nargis_public_lookup.visible_business_ids v ON v.business_id=c.business_id
          WHERE c.id=lp.catalog_id AND c.status='approved' AND c.available
        )
        OR EXISTS (
          SELECT 1 FROM public.offers o
          JOIN nargis_public_lookup.visible_business_ids v ON v.business_id=o.business_id
          WHERE o.id=lp.offer_id AND o.status='approved'
            AND o.starts_at<=now() AND o.ends_at>now()
            AND EXISTS (SELECT 1 FROM public.app_sections s WHERE s.id='offers' AND s.is_enabled)
        )
      )
    )
    OR (
      auth.uid() IS NOT NULL AND (
        EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id=(SELECT auth.uid()))
        OR EXISTS (
          SELECT 1 FROM public.catalog_items c
          JOIN public.businesses b ON b.id=c.business_id
          WHERE c.id=lp.catalog_id AND b.owner_id=(SELECT auth.uid()) AND b.deleted_at IS NULL
        )
        OR EXISTS (
          SELECT 1 FROM public.offers o
          JOIN public.businesses b ON b.id=o.business_id
          WHERE o.id=lp.offer_id AND b.owner_id=(SELECT auth.uid()) AND b.deleted_at IS NULL
        )
      )
    )
  )
)
$function$;
REVOKE ALL ON FUNCTION nargis_ads_private.can_read_listing_photo_v2(uuid) FROM public;
GRANT EXECUTE ON FUNCTION nargis_ads_private.can_read_listing_photo_v2(uuid) TO anon, authenticated;

CREATE POLICY nargis_listing_photo_deleted_business_guard_anon_v1
ON public.listing_photos_v5 AS RESTRICTIVE FOR ALL TO anon
USING (
  EXISTS (SELECT 1 FROM public.catalog_items c JOIN public.businesses b ON b.id=c.business_id
          WHERE c.id=catalog_id AND b.deleted_at IS NULL)
  OR EXISTS (SELECT 1 FROM public.offers o JOIN public.businesses b ON b.id=o.business_id
             WHERE o.id=offer_id AND b.deleted_at IS NULL)
);

CREATE POLICY nargis_listing_photo_deleted_business_guard_auth_v1
ON public.listing_photos_v5 AS RESTRICTIVE FOR ALL TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id=(SELECT auth.uid()))
  OR EXISTS (SELECT 1 FROM public.catalog_items c JOIN public.businesses b ON b.id=c.business_id
             WHERE c.id=catalog_id AND b.deleted_at IS NULL)
  OR EXISTS (SELECT 1 FROM public.offers o JOIN public.businesses b ON b.id=o.business_id
             WHERE o.id=offer_id AND b.deleted_at IS NULL)
);

INSERT INTO public.admin_members (user_id) VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccc');

INSERT INTO public.businesses (id,owner_id,status,deleted_at,paused) VALUES
('10000000-0000-0000-0000-000000000001','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','approved',NULL,false),
('10000000-0000-0000-0000-000000000002','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','approved',NULL,false);
UPDATE public.businesses
SET category_id='food', area_id='nargis-1'
WHERE id='10000000-0000-0000-0000-000000000001';

-- A resident who both favorited the business and recently searched its category.
INSERT INTO public.profiles(id,area_id)
VALUES ('dddddddd-dddd-dddd-dddd-dddddddddddd','nargis-1');
INSERT INTO public.favorites(user_id,business_id,created_at)
VALUES ('dddddddd-dddd-dddd-dddd-dddddddddddd',
        '10000000-0000-0000-0000-000000000001',now()-interval '2 days');
INSERT INTO nargis_growth_private.personal_search_signals_v1(
  user_id,area_id,topic,last_interacted_at
) VALUES (
  'dddddddd-dddd-dddd-dddd-dddddddddddd','nargis-1','food',now()
);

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
