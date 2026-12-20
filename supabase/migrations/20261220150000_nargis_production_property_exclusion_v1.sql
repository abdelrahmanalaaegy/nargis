-- Enforce the approved NARGIS product scope: no real-estate directory or finishing subcategory.
-- This migration refuses to delete any classification that is still referenced by business data.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.category_id = 'property'
       OR b.subcategory_id IN (
         SELECT s.id FROM public.business_subcategories s WHERE s.category_id = 'property'
       )
  ) THEN
    RAISE EXCEPTION 'Property classifications are still referenced by businesses; manual reassignment is required.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.smart_broadcasts_v1 b
    WHERE b.category_id = 'property'
  ) THEN
    RAISE EXCEPTION 'Property classification is still referenced by broadcasts; manual reassignment is required.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.smart_notice_inbox_v1 n
    WHERE n.category_id = 'property'
  ) THEN
    RAISE EXCEPTION 'Property classification is still referenced by notices; manual reassignment is required.';
  END IF;

  DELETE FROM public.business_subcategories WHERE category_id = 'property';
  DELETE FROM public.categories WHERE id = 'property';

  IF EXISTS (
    SELECT 1 FROM public.businesses b
    JOIN public.business_subcategories s ON s.id = b.subcategory_id
    WHERE s.name = 'تشطيبات'
  ) THEN
    RAISE EXCEPTION 'Finishing subcategory is still assigned to businesses; manual reassignment is required.';
  END IF;

  UPDATE public.business_subcategories
  SET enabled = false
  WHERE name = 'تشطيبات' AND enabled;
END
$$;
