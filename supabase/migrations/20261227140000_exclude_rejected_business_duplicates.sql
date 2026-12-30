-- Rejected activities must never create or participate in duplicate-name findings.
-- They remain eligible for other integrity checks; this migration does not change business rows.
CREATE OR REPLACE FUNCTION nargis_private.refresh_business_compliance_findings_v1()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $function$
DECLARE
  v_checked integer;
  v_flagged integer;
BEGIN
  DROP TABLE IF EXISTS pg_temp.nargis_business_compliance_scan;
  CREATE TEMP TABLE nargis_business_compliance_scan ON COMMIT DROP AS
  WITH ranked AS (
    SELECT b.id,
      row_number() OVER (
        PARTITION BY nargis_private.normalize_business_name_v1(b.name)
        ORDER BY b.created_at ASC,b.id ASC
      ) AS duplicate_rank
    FROM public.businesses b
    WHERE b.deleted_at IS NULL
      AND b.status <> 'rejected'
  ), checked AS (
    SELECT b.id,b.name,b.category_id,b.subcategory_id,b.created_at,
      r.duplicate_rank,
      b.description,b.public_phone,b.area_id,
      EXISTS(SELECT 1 FROM public.categories c WHERE c.id=b.category_id AND c.business_enabled) AS category_valid,
      (b.subcategory_id IS NULL OR EXISTS(
        SELECT 1 FROM public.business_subcategories s
        WHERE s.id=b.subcategory_id AND s.category_id=b.category_id AND s.enabled
      )) AS specialty_valid,
      EXISTS(
        SELECT 1 FROM public.business_directory_sections d
        WHERE d.business_id=b.id AND d.section_id=b.category_id
      ) AS directory_assignment_valid
    FROM public.businesses b
    LEFT JOIN ranked r ON r.id=b.id
    WHERE b.deleted_at IS NULL
  ), with_issues AS (
    SELECT c.id AS business_id,
      array_remove(ARRAY[
        CASE WHEN coalesce(c.duplicate_rank,1)>1 THEN 'duplicate_name'::text END,
        CASE WHEN char_length(coalesce(c.name,''))>40 THEN 'name_too_long'::text END,
        CASE WHEN NOT c.specialty_valid THEN 'specialty_missing_or_inactive'::text END,
        CASE WHEN NOT c.category_valid THEN 'category_inactive'::text END,
        CASE WHEN char_length(coalesce(c.description,''))<5 OR char_length(coalesce(c.description,''))>500 THEN 'description_length_invalid'::text END,
        CASE WHEN coalesce(c.public_phone,'') !~ '^01[0125][0-9]{8}$' THEN 'phone_invalid'::text END,
        CASE WHEN c.area_id IS NULL OR c.area_id NOT IN ('n1','n2') THEN 'area_invalid'::text END,
        CASE WHEN NOT c.directory_assignment_valid THEN 'directory_assignment_missing'::text END
      ],NULL)::text[] AS issue_codes
    FROM checked c
  )
  SELECT business_id,issue_codes,now() AS checked_at
  FROM with_issues
  WHERE cardinality(issue_codes)>0;

  INSERT INTO nargis_private.business_compliance_findings(business_id,issue_codes,checked_at)
  SELECT business_id,issue_codes,checked_at
  FROM pg_temp.nargis_business_compliance_scan
  ON CONFLICT (business_id) DO UPDATE SET
    issue_codes=EXCLUDED.issue_codes,
    checked_at=EXCLUDED.checked_at;

  DELETE FROM nargis_private.business_compliance_findings f
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_temp.nargis_business_compliance_scan s
    WHERE s.business_id=f.business_id
  );

  SELECT count(*) INTO v_checked
  FROM public.businesses b
  WHERE b.deleted_at IS NULL;
  SELECT count(*) INTO v_flagged
  FROM pg_temp.nargis_business_compliance_scan;

  INSERT INTO nargis_private.business_compliance_scan_state(id,checked_at,checked_activities,flagged_activities)
  VALUES (true,now(),coalesce(v_checked,0),coalesce(v_flagged,0))
  ON CONFLICT (id) DO UPDATE SET
    checked_at=EXCLUDED.checked_at,
    checked_activities=EXCLUDED.checked_activities,
    flagged_activities=EXCLUDED.flagged_activities;

  DROP TABLE pg_temp.nargis_business_compliance_scan;
  RETURN coalesce(v_flagged,0);
END
$function$;

-- Rebuild findings immediately so previously flagged rejected activities stop appearing as duplicates.
SELECT nargis_private.refresh_business_compliance_findings_v1();
