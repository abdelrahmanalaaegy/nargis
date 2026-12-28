-- Authenticated merchant RLS policies query this narrowly scoped public lookup view.
-- The view exposes only IDs of businesses already eligible for public visibility.
-- Keep anonymous access unchanged and grant the same filtered lookup to signed-in users.
BEGIN;
GRANT USAGE ON SCHEMA nargis_public_lookup TO authenticated;
GRANT SELECT ON nargis_public_lookup.visible_business_ids TO authenticated;
DO $assert_authenticated_lookup_grant$
DECLARE
  v_view oid := to_regclass('nargis_public_lookup.visible_business_ids');
  v_definition text;
BEGIN
  IF v_view IS NULL OR NOT has_schema_privilege('authenticated','nargis_public_lookup','USAGE')
     OR NOT has_table_privilege('authenticated',v_view,'SELECT') THEN
    RAISE EXCEPTION 'authenticated role cannot read the public business visibility lookup';
  END IF;
  IF NOT has_table_privilege('anon',v_view,'SELECT') THEN
    RAISE EXCEPTION 'anonymous public business lookup access was unexpectedly removed';
  END IF;
  SELECT pg_get_viewdef(v_view,true) INTO v_definition;
  IF NOT coalesce((SELECT reloptions @> ARRAY['security_barrier=true'] FROM pg_class WHERE oid=v_view),false)
     OR position('merchant_terms_public_visible_v1' IN coalesce(v_definition,''))=0
     OR position('admin_deleted_at' IN coalesce(v_definition,''))=0
     OR position('deleted_at' IN coalesce(v_definition,''))=0
     OR position('business_directory_sections' IN coalesce(v_definition,''))=0 THEN
    RAISE EXCEPTION 'public business lookup lost its filtered security-barrier definition';
  END IF;
END
$assert_authenticated_lookup_grant$;
COMMIT;
