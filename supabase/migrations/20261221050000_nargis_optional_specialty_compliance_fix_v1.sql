-- Keep specialty optional, matching the existing owner insert/update policies.
-- A null specialty is valid; only a supplied inactive or cross-category specialty needs correction.

CREATE OR REPLACE FUNCTION public.get_my_business_compliance_v1()
RETURNS TABLE(business_id uuid,business_name text,issue_codes text[])
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $function$
BEGIN
  PERFORM nargis_private.require_active_session();
  IF auth.uid() IS NULL OR NOT nargis_private.is_account_access_allowed(
    (SELECT auth.uid()),
    (SELECT NULLIF((SELECT auth.jwt())->>'session_id','')::uuid)
  ) THEN
    RAISE EXCEPTION 'active session required' USING ERRCODE='42501';
  END IF;

  RETURN QUERY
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
      (r.subcategory_id IS NULL OR EXISTS(SELECT 1 FROM public.business_subcategories s WHERE s.id=r.subcategory_id AND s.category_id=r.category_id AND s.enabled)) AS specialty_valid,
      EXISTS(SELECT 1 FROM public.business_directory_sections d WHERE d.business_id=r.id AND d.section_id=r.category_id) AS directory_assignment_valid
    FROM ranked r
    JOIN public.businesses b ON b.id=r.id
  )
  SELECT c.id,c.name,
    array_remove(ARRAY[
      CASE WHEN c.duplicate_rank>1 THEN 'duplicate_name'::text END,
      CASE WHEN char_length(coalesce(c.name,''))>40 THEN 'name_too_long'::text END,
      CASE WHEN NOT c.specialty_valid THEN 'specialty_missing_or_inactive'::text END,
      CASE WHEN NOT c.category_valid THEN 'category_inactive'::text END,
      CASE WHEN char_length(coalesce(c.description,''))<5 OR char_length(coalesce(c.description,''))>500 THEN 'description_length_invalid'::text END,
      CASE WHEN coalesce(c.public_phone,'') !~ '^01[0125][0-9]{8}$' THEN 'phone_invalid'::text END,
      CASE WHEN c.area_id IS NULL OR c.area_id NOT IN ('n1','n2') THEN 'area_invalid'::text END,
      CASE WHEN NOT c.directory_assignment_valid THEN 'directory_assignment_missing'::text END
    ],NULL)::text[]
  FROM checked c
  WHERE c.owner_id=(SELECT auth.uid())
    AND (c.duplicate_rank>1 OR char_length(coalesce(c.name,''))>40 OR NOT c.specialty_valid OR NOT c.category_valid
      OR char_length(coalesce(c.description,''))<5 OR char_length(coalesce(c.description,''))>500
      OR coalesce(c.public_phone,'') !~ '^01[0125][0-9]{8}$'
      OR c.area_id IS NULL OR c.area_id NOT IN ('n1','n2') OR NOT c.directory_assignment_valid)
  ORDER BY c.created_at ASC,c.id ASC;
END
$function$;

REVOKE ALL ON FUNCTION public.get_my_business_compliance_v1() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_my_business_compliance_v1() TO authenticated;

COMMENT ON FUNCTION public.get_my_business_compliance_v1() IS
  'Returns only the caller-owned activities requiring correction. Duplicate-name priority is determined by oldest created_at then UUID; no other owner or activity identity is exposed.';
