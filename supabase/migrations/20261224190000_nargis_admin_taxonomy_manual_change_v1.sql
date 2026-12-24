-- Secure, auditable manual activity taxonomy changes from the admin detail screen.
-- This migration adds no bulk data changes and does not alter production by itself.

CREATE TABLE IF NOT EXISTS nargis_private.business_taxonomy_admin_change_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  review_id uuid NOT NULL REFERENCES nargis_private.business_taxonomy_review_queue(review_id) ON DELETE RESTRICT,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 5 AND 500),
  previous_category_id text NOT NULL,
  previous_subcategory_id uuid NULL,
  new_category_id text NOT NULL,
  new_subcategory_id uuid NULL,
  previous_revision bigint NOT NULL,
  new_revision bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS business_taxonomy_admin_change_audit_recent_idx
  ON nargis_private.business_taxonomy_admin_change_audit (created_at DESC, id DESC);

ALTER TABLE nargis_private.business_taxonomy_admin_change_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE nargis_private.business_taxonomy_admin_change_audit FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE nargis_private.business_taxonomy_admin_change_audit_id_seq FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_taxonomy_options_v1()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_categories jsonb;
  v_specialties jsonb;
BEGIN
  PERFORM nargis_private.require_active_session();
  IF v_actor IS NULL OR NOT nargis_private.is_account_access_allowed(
    v_actor, (nullif((auth.jwt()->>'session_id'),'')::uuid)
  ) THEN
    RAISE EXCEPTION 'active session required' USING errcode='42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id=v_actor) THEN
    RAISE EXCEPTION 'admin access required' USING errcode='42501';
  END IF;

  SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name) ORDER BY c.name,c.id),'[]'::jsonb)
    INTO v_categories
  FROM public.categories c
  WHERE c.business_enabled=true;

  SELECT coalesce(jsonb_agg(jsonb_build_object('id',s.id,'category_id',s.category_id,'name',s.name) ORDER BY s.name,s.id),'[]'::jsonb)
    INTO v_specialties
  FROM public.business_subcategories s
  JOIN public.categories c ON c.id=s.category_id
  WHERE s.enabled=true AND c.business_enabled=true;

  RETURN jsonb_build_object('state','ready','categories',v_categories,'specialties',v_specialties);
END
$function$;

CREATE OR REPLACE FUNCTION public.admin_business_taxonomy_manual_update_v1(
  p_review_id uuid,
  p_business_id uuid,
  p_category_id text,
  p_subcategory_id uuid,
  p_reason text,
  p_expected_revision bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_queue nargis_private.business_taxonomy_review_queue%rowtype;
  v_business public.businesses%rowtype;
  v_previous_category text;
  v_previous_subcategory uuid;
  v_previous_revision bigint;
BEGIN
  PERFORM nargis_private.require_active_session();
  IF v_actor IS NULL OR NOT nargis_private.is_account_access_allowed(
    v_actor, (nullif((auth.jwt()->>'session_id'),'')::uuid)
  ) THEN
    RAISE EXCEPTION 'active session required' USING errcode='42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id=v_actor) THEN
    RAISE EXCEPTION 'admin access required' USING errcode='42501';
  END IF;
  IF p_review_id IS NULL OR p_business_id IS NULL OR p_category_id IS NULL
    OR p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 5 AND 500
    OR p_expected_revision IS NULL THEN
    RAISE EXCEPTION 'invalid manual taxonomy update' USING errcode='22023';
  END IF;

  PERFORM q.review_id
  FROM nargis_private.business_taxonomy_review_queue q
  WHERE q.business_id=p_business_id AND q.state IN ('pending','deferred','info_requested')
  ORDER BY q.review_id
  FOR UPDATE;

  SELECT * INTO v_queue
  FROM nargis_private.business_taxonomy_review_queue q
  WHERE q.review_id=p_review_id AND q.business_id=p_business_id
  FOR UPDATE;
  IF NOT FOUND OR v_queue.state NOT IN ('pending','deferred','info_requested') THEN
    RAISE EXCEPTION 'review item unavailable; refresh the queue' USING errcode='P0002';
  END IF;

  SELECT * INTO v_business
  FROM public.businesses b
  WHERE b.id=p_business_id AND b.deleted_at IS NULL AND b.status='approved'
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'business is no longer active and approved' USING errcode='P0002';
  END IF;
  IF v_business.review_revision<>p_expected_revision
    OR v_queue.snapshot_revision<>p_expected_revision THEN
    RAISE EXCEPTION 'business changed; refresh before changing taxonomy' USING errcode='40001';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.categories c
    WHERE c.id=p_category_id AND c.business_enabled=true
  ) THEN
    RAISE EXCEPTION 'selected category is unavailable' USING errcode='22023';
  END IF;
  IF p_subcategory_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.business_subcategories s
    WHERE s.id=p_subcategory_id AND s.category_id=p_category_id AND s.enabled=true
  ) THEN
    RAISE EXCEPTION 'selected specialty does not belong to the selected category' USING errcode='22023';
  END IF;

  IF v_business.category_id=p_category_id
    AND v_business.subcategory_id IS NOT DISTINCT FROM p_subcategory_id THEN
    RETURN jsonb_build_object('state','unchanged','business_id',p_business_id,
      'review_revision',v_business.review_revision);
  END IF;

  v_previous_category:=v_business.category_id;
  v_previous_subcategory:=v_business.subcategory_id;
  v_previous_revision:=v_business.review_revision;

  UPDATE public.businesses
    SET category_id=p_category_id,subcategory_id=p_subcategory_id
    WHERE id=p_business_id;

  SELECT * INTO v_business FROM public.businesses WHERE id=p_business_id;

  INSERT INTO nargis_private.business_taxonomy_admin_change_audit(
    review_id,business_id,actor_id,reason,
    previous_category_id,previous_subcategory_id,new_category_id,new_subcategory_id,
    previous_revision,new_revision
  )
  SELECT q.review_id,p_business_id,v_actor,btrim(p_reason),
    v_previous_category,v_previous_subcategory,p_category_id,p_subcategory_id,
    v_previous_revision,v_business.review_revision
  FROM nargis_private.business_taxonomy_review_queue q
  WHERE q.business_id=p_business_id AND q.state IN ('pending','deferred','info_requested');

  UPDATE nargis_private.business_taxonomy_review_queue
    SET state='approved',snapshot_revision=v_business.review_revision,
      updated_at=now(),reviewed_at=now(),reviewed_by=v_actor
    WHERE business_id=p_business_id AND state IN ('pending','deferred','info_requested');

  RETURN jsonb_build_object('state','saved','business_id',p_business_id,
    'review_revision',v_business.review_revision,
    'category_id',p_category_id,'subcategory_id',p_subcategory_id);
END
$function$;

REVOKE ALL ON FUNCTION public.admin_taxonomy_options_v1() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_taxonomy_options_v1() TO authenticated;
REVOKE ALL ON FUNCTION public.admin_business_taxonomy_manual_update_v1(uuid,uuid,text,uuid,text,bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_business_taxonomy_manual_update_v1(uuid,uuid,text,uuid,text,bigint) TO authenticated;
