\set ON_ERROR_STOP on
DO $$
DECLARE
  issues record;
  found_duplicate boolean := false;
  found_long boolean := false;
  found_specialty boolean := false;
BEGIN
  IF (SELECT name FROM public.categories WHERE id='food') <> 'مطاعم وأكل' THEN
    RAISE EXCEPTION 'food category label was not updated';
  END IF;
  IF (SELECT name FROM public.business_subcategories WHERE id='34da7f2c-defb-437e-9b68-ba37d5a4fd53') <> 'مطاعم' THEN
    RAISE EXCEPTION 'existing specialty label changed unexpectedly';
  END IF;
  IF (SELECT count(*) FROM public.businesses) <> 5 THEN
    RAISE EXCEPTION 'business records were modified or deleted';
  END IF;
  IF (SELECT count(*) FROM public.business_directory_sections) <> 4 THEN
    RAISE EXCEPTION 'primary directory assignments were not created';
  END IF;
  PERFORM set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
  PERFORM set_config('request.jwt.claims','{"session_id":"20000000-0000-4000-8000-000000000002"}',false);
  FOR issues IN SELECT * FROM public.get_my_business_compliance_v1() LOOP
    IF issues.business_id='00000000-0000-4000-8000-000000000002' AND issues.issue_codes @> ARRAY['duplicate_name'] THEN found_duplicate:=true; END IF;
    IF issues.business_id='00000000-0000-4000-8000-000000000003' AND issues.issue_codes @> ARRAY['name_too_long'] THEN found_long:=true; END IF;
    IF issues.business_id='00000000-0000-4000-8000-000000000004' AND issues.issue_codes @> ARRAY['specialty_missing_or_inactive'] THEN found_specialty:=true; END IF;
    IF issues.business_id='00000000-0000-4000-8000-000000000001' THEN RAISE EXCEPTION 'oldest duplicate must retain the name'; END IF;
  END LOOP;
  IF NOT found_duplicate OR NOT found_long OR NOT found_specialty THEN
    RAISE EXCEPTION 'expected compliance issues were not returned: duplicate %, long %, specialty %',found_duplicate,found_long,found_specialty;
  END IF;
  IF (SELECT count(*) FROM public.business_subcategories) < 53 THEN RAISE EXCEPTION 'expanded specialty catalog was not seeded'; END IF;
  IF EXISTS(SELECT 1 FROM public.get_my_business_compliance_v1() WHERE business_id='00000000-0000-4000-8000-000000000001') THEN
    RAISE EXCEPTION 'compliance RPC exposed another owner activity';
  END IF;
  IF EXISTS(SELECT 1 FROM public.get_my_business_compliance_v1() WHERE business_id='00000000-0000-4000-8000-000000000005') THEN
    RAISE EXCEPTION 'deleted activity must not enter compliance or duplicate ranking';
  END IF;
  -- The deleted 2025 record is older than both active duplicates; it must not demote
  -- the oldest active 2026 record from its name priority.
  PERFORM set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
  IF EXISTS(
    SELECT 1 FROM public.get_my_business_compliance_v1()
    WHERE business_id='00000000-0000-4000-8000-000000000001'
      AND issue_codes @> ARRAY['duplicate_name']
  ) THEN
    RAISE EXCEPTION 'older deleted duplicate incorrectly displaced the oldest active activity';
  END IF;
END
$$;
