\set ON_ERROR_STOP on
BEGIN;
DO $assert_lookup_acl$
DECLARE
  v_view oid := to_regclass('nargis_public_lookup.visible_business_ids');
BEGIN
  IF v_view IS NULL
     OR NOT has_schema_privilege('authenticated','nargis_public_lookup','USAGE')
     OR NOT has_table_privilege('authenticated',v_view,'SELECT')
     OR NOT has_table_privilege('anon',v_view,'SELECT') THEN
    RAISE EXCEPTION 'public business lookup grants do not match the intended anon/authenticated access';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_class c,
      LATERAL aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) acl
    WHERE c.oid=v_view AND acl.grantee=0 AND acl.privilege_type='SELECT'
  ) THEN
    RAISE EXCEPTION 'public business lookup must not be readable by PUBLIC';
  END IF;
END
$assert_lookup_acl$;
SET LOCAL ROLE authenticated;
SELECT count(*) FROM nargis_public_lookup.visible_business_ids;
RESET ROLE;
ROLLBACK;
