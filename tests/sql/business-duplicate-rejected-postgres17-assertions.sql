-- Assertions execute against the real migration function on PostgreSQL 17.
DO $$
DECLARE
  v_codes text[];
  v_checked integer;
  v_flagged integer;
  v_first_result integer;
  v_second_result integer;
  v_is_security_definer boolean;
BEGIN
  SELECT prosecdef INTO v_is_security_definer
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'nargis_private'
    AND p.proname = 'refresh_business_compliance_findings_v1';
  IF NOT coalesce(v_is_security_definer, false)
     OR has_function_privilege('anon', 'nargis_private.refresh_business_compliance_findings_v1()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'nargis_private.refresh_business_compliance_findings_v1()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Compliance scanner SECURITY DEFINER or restricted EXECUTE privileges changed unexpectedly';
  END IF;

  SELECT issue_codes INTO v_codes
  FROM nargis_private.business_compliance_findings
  WHERE business_id = '20000000-0000-0000-0000-000000000001';
  IF FOUND THEN
    RAISE EXCEPTION 'Rejected Alpha row retained a stale finding: %', v_codes;
  END IF;

  SELECT issue_codes INTO v_codes
  FROM nargis_private.business_compliance_findings
  WHERE business_id = '20000000-0000-0000-0000-000000000002';
  IF coalesce('duplicate_name' = ANY(v_codes), false) THEN
    RAISE EXCEPTION 'Published Alpha row was incorrectly marked duplicate: %', v_codes;
  END IF;

  SELECT issue_codes INTO v_codes
  FROM nargis_private.business_compliance_findings
  WHERE business_id = '20000000-0000-0000-0000-000000000004';
  IF NOT coalesce('duplicate_name' = ANY(v_codes), false) THEN
    RAISE EXCEPTION 'Pending Beta row was not marked duplicate: %', v_codes;
  END IF;

  SELECT issue_codes INTO v_codes
  FROM nargis_private.business_compliance_findings
  WHERE business_id = '20000000-0000-0000-0000-000000000006';
  IF NOT coalesce('duplicate_name' = ANY(v_codes), false) THEN
    RAISE EXCEPTION 'Suspended Gamma row was not marked duplicate: %', v_codes;
  END IF;

  SELECT issue_codes INTO v_codes
  FROM nargis_private.business_compliance_findings
  WHERE business_id = '20000000-0000-0000-0000-000000000007';
  IF NOT coalesce('name_too_long' = ANY(v_codes), false)
     OR coalesce('duplicate_name' = ANY(v_codes), false) THEN
    RAISE EXCEPTION 'Rejected row did not retain only its unrelated integrity issue: %', v_codes;
  END IF;

  SELECT checked_activities, flagged_activities
  INTO v_checked, v_flagged
  FROM nargis_private.business_compliance_scan_state
  WHERE id = true;
  IF v_checked <> 7 OR v_flagged <> 3 THEN
    RAISE EXCEPTION 'Unexpected scan counters: checked %, flagged %', v_checked, v_flagged;
  END IF;

  v_first_result := nargis_private.refresh_business_compliance_findings_v1();
  v_second_result := nargis_private.refresh_business_compliance_findings_v1();
  IF v_first_result <> 3 OR v_second_result <> 3 THEN
    RAISE EXCEPTION 'Repeated scans were not stable: first %, second %', v_first_result, v_second_result;
  END IF;
END
$$;
