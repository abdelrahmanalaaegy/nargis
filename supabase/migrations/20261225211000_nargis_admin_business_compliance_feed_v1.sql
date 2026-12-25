-- Admin-only live compliance feed. It reports data issues without modifying or suspending activities.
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

  WITH ranked AS (
    SELECT b.id,b.owner_id,b.name,b.category_id,b.subcategory_id,b.created_at,b.status,b.paused,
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
  ), issue_rows AS (
    SELECT c.id,c.name,c.status,c.paused,c.created_at,c.area_id,a.name AS area_name,
      c.category_id,cat.name AS category_name,
      array_remove(ARRAY[
        CASE WHEN c.duplicate_rank>1 THEN 'duplicate_name'::text END,
        CASE WHEN char_length(coalesce(c.name,''))>40 THEN 'name_too_long'::text END,
        CASE WHEN NOT c.specialty_valid THEN 'specialty_missing_or_inactive'::text END,
        CASE WHEN NOT c.category_valid THEN 'category_inactive'::text END,
        CASE WHEN char_length(coalesce(c.description,''))<5 OR char_length(coalesce(c.description,''))>500 THEN 'description_length_invalid'::text END,
        CASE WHEN coalesce(c.public_phone,'') !~ '^01[0125][0-9]{8}$' THEN 'phone_invalid'::text END,
        CASE WHEN c.area_id IS NULL OR c.area_id NOT IN ('n1','n2') THEN 'area_invalid'::text END,
        CASE WHEN NOT c.directory_assignment_valid THEN 'directory_assignment_missing'::text END
      ],NULL)::text[] AS issue_codes
    FROM checked c
    LEFT JOIN public.areas a ON a.id=c.area_id
    LEFT JOIN public.categories cat ON cat.id=c.category_id
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'business_id',id,
    'business_name',name,
    'status',status,
    'paused',paused,
    'created_at',created_at,
    'area_id',area_id,
    'area_name',area_name,
    'category_id',category_id,
    'category_name',category_name,
    'issue_codes',issue_codes
  ) ORDER BY created_at ASC,id ASC),'[]'::jsonb)
  INTO v_items
  FROM issue_rows
  WHERE cardinality(issue_codes)>0;

  WITH ranked AS (
    SELECT b.id,b.owner_id,b.name,b.category_id,b.subcategory_id,b.created_at,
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
  ), issue_rows AS (
    SELECT array_remove(ARRAY[
      CASE WHEN c.duplicate_rank>1 THEN 'duplicate_name'::text END,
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
  SELECT count(*) INTO v_total FROM issue_rows WHERE cardinality(issue_codes)>0;

  WITH ranked AS (
    SELECT b.id,b.owner_id,b.name,b.category_id,b.subcategory_id,b.created_at,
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
  ), issue_rows AS (
    SELECT array_remove(ARRAY[
      CASE WHEN c.duplicate_rank>1 THEN 'duplicate_name'::text END,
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
  SELECT coalesce(jsonb_object_agg(issue_code,issue_count),'{}'::jsonb)
  INTO v_counts
  FROM (
    SELECT unnest(issue_codes) AS issue_code,count(*) AS issue_count
    FROM issue_rows
    GROUP BY 1
  ) counts;

  RETURN jsonb_build_object(
    'state','ready',
    'checked_at',now(),
    'total',coalesce(v_total,0),
    'counts',coalesce(v_counts,'{}'::jsonb),
    'items',coalesce(v_items,'[]'::jsonb)
  );
END
$function$;

REVOKE ALL ON FUNCTION public.admin_business_compliance_feed_v1() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_business_compliance_feed_v1() TO authenticated;
