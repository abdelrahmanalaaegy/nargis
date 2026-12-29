-- Remove the last active finishing subcategory without deleting its businesses.
-- The UI already labels specialty as optional; policies and directory RPC must agree.
UPDATE public.businesses b
SET subcategory_id = NULL
WHERE b.category_id = 'services'
  AND b.subcategory_id IN (
    SELECT s.id
    FROM public.business_subcategories s
    WHERE s.category_id = 'services'
      AND s.name = 'تشطيبات'
  );

DELETE FROM public.business_subcategory_directory_sections m
WHERE m.subcategory_id IN (
  SELECT s.id FROM public.business_subcategories s
  WHERE s.category_id='services' AND s.name='تشطيبات'
);

DELETE FROM public.business_subcategories s
WHERE s.category_id='services' AND s.name='تشطيبات';

UPDATE public.app_sections
SET description='الحرف والصيانة والأعمال الفنية'
WHERE id='services' AND description LIKE '%التشطيبات%';

DROP POLICY IF EXISTS businesses_owner_insert ON public.businesses;
CREATE POLICY businesses_owner_insert
ON public.businesses
FOR INSERT TO authenticated
WITH CHECK (
  owner_id = (SELECT auth.uid())
  AND status = 'pending'
  AND EXISTS (
    SELECT 1 FROM public.categories c
    WHERE c.id = businesses.category_id AND c.business_enabled
  )
  AND (
    subcategory_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.business_subcategories s
      WHERE s.id = businesses.subcategory_id
        AND s.category_id = businesses.category_id
        AND s.enabled
    )
  )
);

DROP POLICY IF EXISTS businesses_owner_update ON public.businesses;
DROP POLICY IF EXISTS businesses_admin_update ON public.businesses;
DROP POLICY IF EXISTS nargis_deep_update_auth ON public.businesses;
CREATE POLICY nargis_deep_update_auth
ON public.businesses
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.admin_members a
    WHERE a.user_id = (SELECT auth.uid())
  )
  OR (
    owner_id = (SELECT auth.uid())
    AND status IN ('pending','approved','rejected')
  )
)
WITH CHECK (
  (
    EXISTS (
      SELECT 1 FROM public.admin_members a
      WHERE a.user_id = (SELECT auth.uid())
    )
    OR (
      owner_id = (SELECT auth.uid())
      AND status IN ('pending','approved')
    )
  )
  AND EXISTS (
    SELECT 1 FROM public.categories c
    WHERE c.id = businesses.category_id AND c.business_enabled
  )
  AND (
    subcategory_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.business_subcategories s
      WHERE s.id = businesses.subcategory_id
        AND s.category_id = businesses.category_id
        AND s.enabled
    )
  )
);

CREATE OR REPLACE FUNCTION public.save_business_directory_sections(
  p_business_id uuid,
  p_section_ids text[]
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $function$
DECLARE
  b public.businesses%rowtype;
  inserted_count integer;
  selected_count integer;
BEGIN
  PERFORM nargis_private.require_active_session();

  IF auth.uid() IS NULL OR NOT nargis_private.is_account_access_allowed(
    (SELECT auth.uid()),
    (SELECT NULLIF((SELECT auth.jwt())->>'session_id','')::uuid)
  ) THEN
    RAISE EXCEPTION 'active session required' USING ERRCODE='42501';
  END IF;

  IF p_business_id IS NULL OR p_section_ids IS NULL
     OR cardinality(p_section_ids)<1 OR cardinality(p_section_ids)>3
     OR array_position(p_section_ids,NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'invalid directory selection' USING ERRCODE='22023';
  END IF;

  SELECT * INTO b
  FROM public.businesses
  WHERE id=p_business_id AND owner_id=(SELECT auth.uid())
    AND status IN ('pending','approved','rejected');

  IF NOT FOUND THEN
    RAISE EXCEPTION 'business not owned or unavailable' USING ERRCODE='42501';
  END IF;

  SELECT count(DISTINCT x) INTO selected_count FROM unnest(p_section_ids) x;
  IF selected_count<>cardinality(p_section_ids) THEN
    RAISE EXCEPTION 'duplicate directory selection' USING ERRCODE='22023';
  END IF;

  IF NOT (b.category_id=ANY(p_section_ids)) THEN
    RAISE EXCEPTION 'primary directory is required' USING ERRCODE='23514';
  END IF;

  IF EXISTS (
    SELECT 1 FROM unnest(p_section_ids) x
    WHERE NOT EXISTS (
      SELECT 1 FROM public.app_sections s
      WHERE s.id=x AND s.is_enabled
    )
  ) THEN
    RAISE EXCEPTION 'directory is unavailable' USING ERRCODE='23514';
  END IF;

  IF b.subcategory_id IS NULL AND cardinality(p_section_ids)>1 THEN
    RAISE EXCEPTION 'an active specialty is required for additional directories' USING ERRCODE='23514';
  END IF;

  IF b.subcategory_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM unnest(p_section_ids) x
    WHERE x<>b.category_id
      AND NOT EXISTS (
        SELECT 1 FROM public.business_subcategory_directory_sections m
        WHERE m.subcategory_id=b.subcategory_id AND m.section_id=x
      )
  ) THEN
    RAISE EXCEPTION 'unrelated directory selection' USING ERRCODE='23514';
  END IF;

  DELETE FROM public.business_directory_sections m
  WHERE m.business_id=p_business_id;

  INSERT INTO public.business_directory_sections(business_id,section_id)
  SELECT p_business_id,x FROM unnest(p_section_ids) x
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS inserted_count=ROW_COUNT;
  RETURN inserted_count;
END
$function$;
