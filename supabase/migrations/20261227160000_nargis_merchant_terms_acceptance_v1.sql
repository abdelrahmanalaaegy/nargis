BEGIN;

CREATE TABLE IF NOT EXISTS nargis_private.merchant_terms_versions (
  version text PRIMARY KEY,
  terms text[] NOT NULL CHECK (cardinality(terms) BETWEEN 1 AND 20),
  effective_at timestamptz NOT NULL DEFAULT now(),
  grace_period_days integer NOT NULL DEFAULT 14 CHECK (grace_period_days BETWEEN 1 AND 30),
  is_current boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS merchant_terms_one_current_version_v1
  ON nargis_private.merchant_terms_versions ((is_current))
  WHERE is_current;

CREATE TABLE IF NOT EXISTS nargis_private.merchant_terms_acceptances (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  terms_version text NOT NULL REFERENCES nargis_private.merchant_terms_versions(version) ON DELETE RESTRICT,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, terms_version)
);
ALTER TABLE nargis_private.merchant_terms_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE nargis_private.merchant_terms_acceptances ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE nargis_private.merchant_terms_versions,
  nargis_private.merchant_terms_acceptances FROM PUBLIC, anon, authenticated;

-- Start the grace period when this migration is first applied, not when the PR is opened.
UPDATE nargis_private.merchant_terms_versions
SET is_current = false
WHERE is_current AND version <> '2026-12-27-v1';

INSERT INTO nargis_private.merchant_terms_versions(version, terms, grace_period_days, is_current)
VALUES (
  '2026-12-27-v1',
  ARRAY[
    'النرجس دليل يعرض الأنشطة، وليس طرفًا في أي بيع أو خدمة بين التاجر والعميل.',
    'التاجر مسؤول عن صحة بياناته وصوره وأسعاره وتراخيصه، وعن حقه في نشرها.',
    'التاجر موافق أن المستخدمين يقيّموا نشاطه، والتقييم رأي صاحبه وليس رأي النرجس.',
    'السكان يرون التقييم العددي فقط، والتعليقات المكتوبة تظهر للإدارة وصاحب النشاط فقط.',
    'من حق التاجر الإبلاغ عن تقييم مسيء أو كاذب، والإدارة تراجعه ولها إخفاؤه أو حذفه. الإعلانات المدفوعة لا تغيّر التقييم.',
    'للإدارة إيقاف أو حذف أي نشاط أو محتوى مخالف.',
    'التاجر يقدر يطلب حذف نشاطه وبياناته.',
    'الشكاوى تقدم للإدارة أولًا لمحاولة حلها وديًا، وده لا يلغي أي حق قانوني. ويسري القانون المصري.'
  ],
  14,
  false
)
ON CONFLICT (version) DO NOTHING;

UPDATE nargis_private.merchant_terms_versions
SET is_current = true
WHERE version = '2026-12-27-v1';

CREATE OR REPLACE FUNCTION nargis_private.merchant_terms_accepted_v1(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM nargis_private.merchant_terms_versions v
    JOIN nargis_private.merchant_terms_acceptances a
      ON a.terms_version = v.version
    WHERE v.is_current AND a.user_id = p_user_id
  )
$function$;
REVOKE ALL ON FUNCTION nargis_private.merchant_terms_accepted_v1(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION nargis_private.merchant_terms_accepted_v1(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION nargis_private.merchant_terms_public_visible_v1(p_owner_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT NOT EXISTS (
    SELECT 1 FROM nargis_private.merchant_terms_versions WHERE is_current
  ) OR EXISTS (
    SELECT 1
    FROM nargis_private.merchant_terms_versions v
    WHERE v.is_current
      AND (
        now() < v.effective_at + make_interval(days => v.grace_period_days)
        OR EXISTS (
          SELECT 1
          FROM nargis_private.merchant_terms_acceptances a
          WHERE a.user_id = p_owner_id AND a.terms_version = v.version
        )
      )
  )
$function$;
REVOKE ALL ON FUNCTION nargis_private.merchant_terms_public_visible_v1(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION nargis_private.merchant_terms_public_visible_v1(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.merchant_terms_status_v1()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_result jsonb;
BEGIN
  PERFORM nargis_private.require_active_session();
  IF v_actor IS NULL OR NOT nargis_private.is_account_access_allowed(
    v_actor, (nullif((auth.jwt()->>'session_id'), '')::uuid)
  ) THEN
    RAISE EXCEPTION 'active session required' USING errcode = '42501';
  END IF;

  SELECT jsonb_build_object(
    'state', CASE WHEN a.accepted_at IS NULL THEN 'required' ELSE 'accepted' END,
    'version', v.version,
    'terms', to_jsonb(v.terms),
    'effective_at', v.effective_at,
    'grace_deadline', v.effective_at + make_interval(days => v.grace_period_days),
    'grace_period_days', v.grace_period_days,
    'accepted_at', a.accepted_at
  )
  INTO v_result
  FROM nargis_private.merchant_terms_versions v
  LEFT JOIN nargis_private.merchant_terms_acceptances a
    ON a.user_id = v_actor AND a.terms_version = v.version
  WHERE v.is_current;

  IF v_result IS NULL THEN
    RAISE EXCEPTION 'merchant terms version is not configured' USING errcode = '55000';
  END IF;
  RETURN v_result;
END
$function$;
REVOKE ALL ON FUNCTION public.merchant_terms_status_v1() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.merchant_terms_status_v1() TO authenticated;

CREATE OR REPLACE FUNCTION public.accept_business_terms_v1(p_version text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_current_version text;
  v_accepted_at timestamptz;
BEGIN
  PERFORM nargis_private.require_active_session();
  IF v_actor IS NULL OR NOT nargis_private.is_account_access_allowed(
    v_actor, (nullif((auth.jwt()->>'session_id'), '')::uuid)
  ) THEN
    RAISE EXCEPTION 'active session required' USING errcode = '42501';
  END IF;

  SELECT version INTO v_current_version
  FROM nargis_private.merchant_terms_versions
  WHERE is_current;

  IF v_current_version IS NULL OR p_version IS DISTINCT FROM v_current_version THEN
    RAISE EXCEPTION 'merchant terms version changed; reload the terms' USING errcode = '40001';
  END IF;

  INSERT INTO nargis_private.merchant_terms_acceptances(user_id, terms_version)
  VALUES (v_actor, v_current_version)
  ON CONFLICT (user_id, terms_version) DO NOTHING;

  SELECT accepted_at INTO v_accepted_at
  FROM nargis_private.merchant_terms_acceptances
  WHERE user_id = v_actor AND terms_version = v_current_version;

  RETURN jsonb_build_object(
    'state', 'accepted',
    'version', v_current_version,
    'accepted_at', v_accepted_at
  );
END
$function$;
REVOKE ALL ON FUNCTION public.accept_business_terms_v1(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_business_terms_v1(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_merchant_terms_feed_v1()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_version text;
  v_effective_at timestamptz;
  v_grace_deadline timestamptz;
  v_items jsonb;
BEGIN
  PERFORM nargis_private.require_active_session();
  IF v_actor IS NULL OR NOT nargis_private.is_account_access_allowed(
    v_actor, (nullif((auth.jwt()->>'session_id'), '')::uuid)
  ) THEN
    RAISE EXCEPTION 'active session required' USING errcode = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id = v_actor) THEN
    RAISE EXCEPTION 'admin access required' USING errcode = '42501';
  END IF;

  SELECT version, effective_at, effective_at + make_interval(days => grace_period_days)
  INTO v_version, v_effective_at, v_grace_deadline
  FROM nargis_private.merchant_terms_versions
  WHERE is_current;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'owner_id', owners.owner_id,
    'owner_name', coalesce(nullif(p.display_name, ''), nullif(u.email, ''), 'حساب تاجر'),
    'email', u.email,
    'business_count', owners.business_count,
    'business_names', owners.business_names,
    'last_activity_at', owners.last_activity_at,
    'accepted', (a.accepted_at IS NOT NULL),
    'accepted_at', a.accepted_at,
    'accepted_version', a.terms_version
  ) ORDER BY (a.accepted_at IS NOT NULL) DESC, coalesce(nullif(p.display_name, ''), u.email, owners.owner_id::text)), '[]'::jsonb)
  INTO v_items
  FROM (
    SELECT b.owner_id,
      count(*) FILTER (WHERE b.deleted_at IS NULL)::integer AS business_count,
      coalesce(
        array_agg(DISTINCT b.name ORDER BY b.name) FILTER (WHERE b.deleted_at IS NULL),
        ARRAY[]::text[]
      ) AS business_names,
      max(b.created_at) AS last_activity_at
    FROM public.businesses b
    GROUP BY b.owner_id
  ) owners
  LEFT JOIN auth.users u ON u.id = owners.owner_id
  LEFT JOIN public.profiles p ON p.id = owners.owner_id
  LEFT JOIN nargis_private.merchant_terms_acceptances a
    ON a.user_id = owners.owner_id AND a.terms_version = v_version;

  RETURN jsonb_build_object(
    'version', v_version,
    'effective_at', v_effective_at,
    'grace_deadline', v_grace_deadline,
    'items', coalesce(v_items, '[]'::jsonb)
  );
END
$function$;
REVOKE ALL ON FUNCTION public.admin_merchant_terms_feed_v1() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_merchant_terms_feed_v1() TO authenticated;

-- Existing businesses remain visible during the 14-day grace period. Afterwards,
-- only owners who accepted the current version remain publicly visible.
DROP POLICY IF EXISTS nargis_merchant_terms_public_read_anon_v1 ON public.businesses;
CREATE POLICY nargis_merchant_terms_public_read_anon_v1 ON public.businesses
  AS RESTRICTIVE FOR SELECT TO anon
  USING (nargis_private.merchant_terms_public_visible_v1(owner_id));

DROP POLICY IF EXISTS nargis_merchant_terms_public_read_authenticated_v1 ON public.businesses;
CREATE POLICY nargis_merchant_terms_public_read_authenticated_v1 ON public.businesses
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    (owner_id = (SELECT auth.uid()) AND nargis_private.merchant_terms_accepted_v1((SELECT auth.uid())))
    OR EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id = (SELECT auth.uid()))
    OR (
      ((SELECT auth.uid()) IS NULL OR owner_id <> (SELECT auth.uid()))
      AND nargis_private.merchant_terms_public_visible_v1(owner_id)
    )
  );

DROP POLICY IF EXISTS nargis_merchant_terms_insert_guard_v1 ON public.businesses;
CREATE POLICY nargis_merchant_terms_insert_guard_v1 ON public.businesses
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND nargis_private.merchant_terms_accepted_v1((SELECT auth.uid()))
  );

DROP POLICY IF EXISTS nargis_merchant_terms_update_guard_v1 ON public.businesses;
CREATE POLICY nargis_merchant_terms_update_guard_v1 ON public.businesses
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (
    (owner_id = (SELECT auth.uid()) AND nargis_private.merchant_terms_accepted_v1((SELECT auth.uid())))
    OR EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id = (SELECT auth.uid()))
  )
  WITH CHECK (
    (owner_id = (SELECT auth.uid()) AND nargis_private.merchant_terms_accepted_v1((SELECT auth.uid())))
    OR EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id = (SELECT auth.uid()))
  );

-- Related public data uses this helper in restrictive RLS policies. Keep owner/admin
-- access to their own records while applying the same public visibility deadline.
CREATE OR REPLACE FUNCTION nargis_public_lookup.business_not_deleted(p uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.businesses b
    WHERE b.id = p
      AND b.deleted_at IS NULL
      AND (
        EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id = (SELECT auth.uid()))
        OR (
          b.owner_id = (SELECT auth.uid())
          AND nargis_private.merchant_terms_accepted_v1((SELECT auth.uid()))
        )
        OR (
          ((SELECT auth.uid()) IS NULL OR b.owner_id <> (SELECT auth.uid()))
          AND nargis_private.merchant_terms_public_visible_v1(b.owner_id)
        )
      )
  )
$function$;
REVOKE ALL ON FUNCTION nargis_public_lookup.business_not_deleted(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION nargis_public_lookup.business_not_deleted(uuid) TO anon, authenticated;

-- Ad campaigns may be platform-wide (business_id IS NULL) or linked to one merchant.
-- Keep platform campaigns available while applying the same owner/visibility guard to merchant campaigns.
DROP POLICY IF EXISTS nargis_business_not_deleted_anon_v1 ON public.ad_campaigns_v1;
CREATE POLICY nargis_business_not_deleted_anon_v1 ON public.ad_campaigns_v1
  AS RESTRICTIVE FOR ALL TO anon
  USING (business_id IS NULL OR nargis_public_lookup.business_not_deleted(business_id))
  WITH CHECK (business_id IS NULL OR nargis_public_lookup.business_not_deleted(business_id));

DROP POLICY IF EXISTS nargis_business_not_deleted_auth_v1 ON public.ad_campaigns_v1;
CREATE POLICY nargis_business_not_deleted_auth_v1 ON public.ad_campaigns_v1
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (business_id IS NULL OR nargis_public_lookup.business_not_deleted(business_id))
  WITH CHECK (business_id IS NULL OR nargis_public_lookup.business_not_deleted(business_id));

CREATE OR REPLACE FUNCTION nargis_public_lookup.listing_photo_parent_business_not_deleted_v1(
  p_catalog_id uuid,
  p_offer_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    (
      p_catalog_id IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.catalog_items c
        WHERE c.id = p_catalog_id
          AND nargis_public_lookup.business_not_deleted(c.business_id)
      )
    )
    OR (
      p_offer_id IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.offers o
        WHERE o.id = p_offer_id
          AND nargis_public_lookup.business_not_deleted(o.business_id)
      )
    )
$function$;

REVOKE ALL ON FUNCTION nargis_public_lookup.listing_photo_parent_business_not_deleted_v1(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION nargis_public_lookup.listing_photo_parent_business_not_deleted_v1(uuid,uuid) TO anon, authenticated;

DROP POLICY IF EXISTS nargis_listing_photo_deleted_business_guard_anon_v1 ON public.listing_photos_v5;
CREATE POLICY nargis_listing_photo_deleted_business_guard_anon_v1 ON public.listing_photos_v5
  AS RESTRICTIVE FOR ALL TO anon
  USING (nargis_public_lookup.listing_photo_parent_business_not_deleted_v1(catalog_id,offer_id))
  WITH CHECK (nargis_public_lookup.listing_photo_parent_business_not_deleted_v1(catalog_id,offer_id));

DROP POLICY IF EXISTS nargis_listing_photo_deleted_business_guard_auth_v1 ON public.listing_photos_v5;
CREATE POLICY nargis_listing_photo_deleted_business_guard_auth_v1 ON public.listing_photos_v5
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (nargis_public_lookup.listing_photo_parent_business_not_deleted_v1(catalog_id,offer_id))
  WITH CHECK (nargis_public_lookup.listing_photo_parent_business_not_deleted_v1(catalog_id,offer_id));

CREATE OR REPLACE VIEW nargis_public_lookup.visible_business_ids
WITH (security_barrier = true) AS
SELECT b.id AS business_id
FROM public.businesses b
WHERE b.status = 'approved'
  AND b.admin_deleted_at IS NULL
  AND b.deleted_at IS NULL
  AND NOT b.paused
  AND (NOT b.admin_paused OR (b.admin_paused_until IS NOT NULL AND b.admin_paused_until <= now()))
  AND nargis_private.merchant_terms_public_visible_v1(b.owner_id)
  AND EXISTS (
    SELECT 1
    FROM public.business_directory_sections m
    JOIN public.app_sections s ON s.id = m.section_id
    WHERE m.business_id = b.id AND s.is_enabled
  );

-- Public rating totals are also hidden when the associated activity leaves the directory.
CREATE OR REPLACE FUNCTION nargis_rating_internal.business_rating_summary(p_business_id uuid)
RETURNS TABLE(average_stars numeric, rating_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT round(avg(r.stars), 1), count(r.stars)
  FROM public.businesses b
  LEFT JOIN nargis_private.business_ratings r ON r.business_id = b.id
  WHERE b.id = p_business_id
    AND b.status = 'approved'
    AND NOT b.paused
    AND nargis_private.merchant_terms_public_visible_v1(b.owner_id)
  HAVING count(b.id) > 0
$function$;

-- Do not leave comments reachable for an activity that has been hidden from the directory.
CREATE OR REPLACE FUNCTION nargis_rating_internal.business_rating_public_comments(
  p_business_id uuid,
  p_limit integer DEFAULT 20
)
RETURNS TABLE(
  business_id uuid,
  business_name text,
  stars smallint,
  comment text,
  owner_reply text,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT r.business_id,b.name,r.stars,r.reason,r.owner_reply,r.updated_at
  FROM nargis_private.business_ratings r
  JOIN public.businesses b ON b.id = r.business_id
  WHERE r.business_id = p_business_id
    AND r.public_status = 'approved'
    AND b.status = 'approved'
    AND NOT b.paused
    AND nargis_private.merchant_terms_public_visible_v1(b.owner_id)
    -- Written comments are private: only the activity owner and admins may read them.
    AND (
      b.owner_id = (SELECT auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.admin_members a
        WHERE a.user_id = (SELECT auth.uid())
      )
    )
    AND nullif(btrim(r.reason), '') IS NOT NULL
  ORDER BY r.updated_at DESC
  LIMIT greatest(0, least(coalesce(p_limit,20),50))
$function$;

COMMIT;
