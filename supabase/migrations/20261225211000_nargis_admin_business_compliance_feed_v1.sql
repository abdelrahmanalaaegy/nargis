-- Background integrity scan for business records, surfaced to authorized Admin users only.
-- The worker is read/write only in its private findings table; it never edits business records.
CREATE TABLE IF NOT EXISTS nargis_private.business_compliance_findings (
  business_id uuid PRIMARY KEY REFERENCES public.businesses(id) ON DELETE CASCADE,
  issue_codes text[] NOT NULL CHECK (cardinality(issue_codes)>0),
  checked_at timestamptz NOT NULL,
  business_created_at timestamptz NOT NULL
);
REVOKE ALL ON TABLE nargis_private.business_compliance_findings FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION nargis_private.refresh_business_compliance_findings_v1()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $function$
DECLARE
  v_upserted integer;
BEGIN
  DROP TABLE IF EXISTS pg_temp.nargis_business_compliance_scan;
  CREATE TEMP TABLE nargis_business_compliance_scan ON COMMIT DROP AS
  WITH ranked AS (
    SELECT b.id,b.name,b.category_id,b.subcategory_id,b.created_at,
      nargis_private.normalize_business_name_v1(b.name) AS normalized_name,
      row_number() OVER (
        PARTITION BY nargis_private.normalize_business_name_v1(b.name)
        ORDER BY b.created_at ASC,b.id ASC
      ) AS duplicate_rank
    FROM public.businesses b
    WHERE b.deleted_at IS NULL
  ), checked AS (
    SELECT r.*,
      b.description,b.public_phone,b.area_id,
      EXISTS(SELECT 1 FROM public.categories c WHERE c.id=r.category_id AND c.business_enabled) AS category_valid,
      (r.subcategory_id IS NULL OR EXISTS(
        SELECT 1 FROM public.business_subcategories s
        WHERE s.id=r.subcategory_id AND s.category_id=r.category_id AND s.enabled
      )) AS specialty_valid,
      EXISTS(
        SELECT 1 FROM public.business_directory_sections d
        WHERE d.business_id=r.id AND d.section_id=r.category_id
      ) AS directory_assignment_valid
    FROM ranked r
    JOIN public.businesses b ON b.id=r.id
  )
  SELECT c.id AS business_id,
    array_remove(ARRAY[
      CASE WHEN c.duplicate_rank>1 THEN 'duplicate_name'::text END,
      CASE WHEN char_length(coalesce(c.name,''))>40 THEN 'name_too_long'::text END,
      CASE WHEN NOT c.specialty_valid THEN 'specialty_missing_or_inactive'::text END,
      CASE WHEN NOT c.category_valid THEN 'category_inactive'::text END,
      CASE WHEN char_length(coalesce(c.description,''))<5 OR char_length(coalesce(c.description,''))>500 THEN 'description_length_invalid'::text END,
      CASE WHEN coalesce(c.public_phone,'') !~ '^01[0125][0-9]{8}$' THEN 'phone_invalid'::text END,
      CASE WHEN c.area_id IS NULL OR c.area_id NOT IN ('n1','n2') THEN 'area_invalid'::text END,
      CASE WHEN NOT c.directory_assignment_valid THEN 'directory_assignment_missing'::text END
    ],NULL)::text[] AS issue_codes,
    now() AS checked_at,
    c.created_at AS business_created_at
  FROM checked c
  WHERE cardinality(array_remove(ARRAY[
    CASE WHEN c.duplicate_rank>1 THEN 'duplicate_name'::text END,
    CASE WHEN char_length(coalesce(c.name,''))>40 THEN 'name_too_long'::text END,
    CASE WHEN NOT c.specialty_valid THEN 'specialty_missing_or_inactive'::text END,
    CASE WHEN NOT c.category_valid THEN 'category_inactive'::text END,
    CASE WHEN char_length(coalesce(c.description,''))<5 OR char_length(coalesce(c.description,''))>500 THEN 'description_length_invalid'::text END,
    CASE WHEN coalesce(c.public_phone,'') !~ '^01[0125][0-9]{8}$' THEN 'phone_invalid'::text END,
    CASE WHEN c.area_id IS NULL OR c.area_id NOT IN ('n1','n2') THEN 'area_invalid'::text END,
    CASE WHEN NOT c.directory_assignment_valid THEN 'directory_assignment_missing'::text END
  ],NULL)::text[])>0;

  INSERT INTO nargis_private.business_compliance_findings(
    business_id,issue_codes,checked_at,business_created_at
  )
  SELECT business_id,issue_codes,checked_at,business_created_at
  FROM pg_temp.nargis_business_compliance_scan
  ON CONFLICT (business_id) DO UPDATE SET
    issue_codes=EXCLUDED.issue_codes,
    checked_at=EXCLUDED.checked_at,
    business_created_at=EXCLUDED.business_created_at;
  GET DIAGNOSTICS v_upserted = ROW_COUNT;

  DELETE FROM nargis_private.business_compliance_findings f
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_temp.nargis_business_compliance_scan s
    WHERE s.business_id=f.business_id
  );

  DROP TABLE pg_temp.nargis_business_compliance_scan;
  RETURN v_upserted;
END
$function$;
REVOKE ALL ON FUNCTION nargis_private.refresh_business_compliance_findings_v1() FROM PUBLIC,anon,authenticated;

-- Populate once during migration, then refresh every 15 minutes without involving merchant clients.
SELECT nargis_private.refresh_business_compliance_findings_v1();
DO $schedule$
DECLARE
  v_job record;
BEGIN
  FOR v_job IN SELECT jobid FROM cron.job WHERE jobname='nargis-business-compliance-scan-v1'
  LOOP
    PERFORM cron.unschedule(v_job.jobid);
  END LOOP;
  PERFORM cron.schedule(
    'nargis-business-compliance-scan-v1',
    '*/15 * * * *',
    'select nargis_private.refresh_business_compliance_findings_v1();'
  );
END
$schedule$;

CREATE OR REPLACE FUNCTION public.admin_business_compliance_feed_v1()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_items jsonb;
  v_counts jsonb;
  v_total bigint;
  v_checked_at timestamptz;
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

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'business_id',b.id,
    'business_name',b.name,
    'status',b.status,
    'paused',b.paused,
    'created_at',b.created_at,
    'area_id',b.area_id,
    'area_name',a.name,
    'category_id',b.category_id,
    'category_name',c.name,
    'issue_codes',f.issue_codes
  ) ORDER BY b.created_at ASC,b.id ASC),'[]'::jsonb),
    count(*),
    max(f.checked_at)
  INTO v_items,v_total,v_checked_at
  FROM nargis_private.business_compliance_findings f
  JOIN public.businesses b ON b.id=f.business_id AND b.deleted_at IS NULL
  LEFT JOIN public.areas a ON a.id=b.area_id
  LEFT JOIN public.categories c ON c.id=b.category_id;

  SELECT coalesce(jsonb_object_agg(issue_code,issue_count),'{}'::jsonb)
  INTO v_counts
  FROM (
    SELECT unnest(f.issue_codes) AS issue_code,count(*) AS issue_count
    FROM nargis_private.business_compliance_findings f
    JOIN public.businesses b ON b.id=f.business_id AND b.deleted_at IS NULL
    GROUP BY 1
  ) counts;

  RETURN jsonb_build_object(
    'state','ready',
    'checked_at',v_checked_at,
    'total',coalesce(v_total,0),
    'counts',coalesce(v_counts,'{}'::jsonb),
    'items',coalesce(v_items,'[]'::jsonb)
  );
END
$function$;
REVOKE ALL ON FUNCTION public.admin_business_compliance_feed_v1() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_business_compliance_feed_v1() TO authenticated;
