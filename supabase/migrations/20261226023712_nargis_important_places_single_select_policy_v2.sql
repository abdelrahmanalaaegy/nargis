BEGIN;

-- Separate the public active-row read from authenticated admin access.
-- This avoids two permissive SELECT policies being evaluated for authenticated
-- users while preserving the exact visibility rules.
DROP POLICY IF EXISTS important_places_admin_all_v1 ON public.important_places;
DROP POLICY IF EXISTS important_places_public_read_v1 ON public.important_places;

CREATE POLICY important_places_public_read_v2
ON public.important_places
FOR SELECT TO anon
USING (is_active = true);

CREATE POLICY important_places_authenticated_read_v2
ON public.important_places
FOR SELECT TO authenticated
USING (
  is_active = true
  OR EXISTS (
    SELECT 1
    FROM public.admin_members a
    WHERE a.user_id = (SELECT auth.uid())
  )
);

-- Keep admin write policies explicit. Direct table writes remain ungranted to
-- anon/authenticated; admin writes continue through the guarded RPCs.
CREATE POLICY important_places_admin_insert_v2
ON public.important_places
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_members a
    WHERE a.user_id = (SELECT auth.uid())
  )
);

CREATE POLICY important_places_admin_update_v2
ON public.important_places
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.admin_members a
    WHERE a.user_id = (SELECT auth.uid())
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_members a
    WHERE a.user_id = (SELECT auth.uid())
  )
);

CREATE POLICY important_places_admin_delete_v2
ON public.important_places
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.admin_members a
    WHERE a.user_id = (SELECT auth.uid())
  )
);

COMMIT;
