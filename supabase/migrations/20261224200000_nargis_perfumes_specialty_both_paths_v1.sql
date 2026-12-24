-- Add perfume as a specialty for both retail shops and home-based businesses.
-- This intentionally adds specialties only; no top-level category is created.

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.categories
    WHERE id = 'shops' AND business_enabled = true
  ) OR NOT EXISTS (
    SELECT 1 FROM public.categories
    WHERE id = 'homebiz' AND business_enabled = true
  ) THEN
    RAISE EXCEPTION 'Required business categories shops/homebiz are missing or disabled';
  END IF;
END
$migration$;

INSERT INTO public.business_subcategories (id, category_id, name, enabled)
VALUES
  ('2c9a87e1-5c3a-4d3d-9d8f-5f7d2a1b6c01'::uuid, 'shops', 'العطور', true),
  ('2c9a87e1-5c3a-4d3d-9d8f-5f7d2a1b6c02'::uuid, 'homebiz', 'العطور', true)
ON CONFLICT (category_id, name)
DO UPDATE SET enabled = true;
