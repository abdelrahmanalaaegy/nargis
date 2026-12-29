DO $assert$
DECLARE
  v_feed jsonb;
  v_codes text[];
BEGIN
  IF NOT EXISTS(
    SELECT 1 FROM cron.job
    WHERE jobname='nargis-business-compliance-scan-v1'
      AND schedule='*/15 * * * *'
      AND command ILIKE '%nargis_private.refresh_business_compliance_findings_v1%'
  ) THEN
    RAISE EXCEPTION 'background compliance scan was not scheduled';
  END IF;

  IF NOT EXISTS(
    SELECT 1 FROM nargis_private.business_compliance_scan_state
    WHERE id=true AND checked_activities=2 AND flagged_activities=1
  ) THEN
    RAISE EXCEPTION 'initial background scan metadata is incorrect';
  END IF;

  SELECT issue_codes INTO v_codes
  FROM nargis_private.business_compliance_findings
  WHERE business_id='00000000-0000-4000-8000-000000000012';
  IF v_codes IS NULL OR NOT (v_codes @> ARRAY['duplicate_name','phone_invalid']) THEN
    RAISE EXCEPTION 'expected duplicate and invalid phone findings, got %',v_codes;
  END IF;

  IF EXISTS(
    SELECT 1 FROM nargis_private.business_compliance_findings
    WHERE business_id='00000000-0000-4000-8000-000000000011'
  ) THEN
    RAISE EXCEPTION 'oldest duplicate should remain unflagged';
  END IF;

  PERFORM set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
  PERFORM set_config('request.jwt.claims',
    '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"00000000-0000-4000-8000-000000000002"}',true);
  v_feed:=public.admin_business_compliance_feed_v1();

  IF v_feed->>'state'<>'ready'
     OR (v_feed->>'checked_activities')::integer<>2
     OR (v_feed->>'total')::integer<>1
     OR jsonb_array_length(v_feed->'items')<>1 THEN
    RAISE EXCEPTION 'admin compliance feed returned an unexpected summary: %',v_feed;
  END IF;
  IF v_feed->'items'->0->>'business_name'<>'مخبز النرجس'
     OR NOT (v_feed->'items'->0->'issue_codes' ? 'duplicate_name') THEN
    RAISE EXCEPTION 'admin feed is missing the expected activity or issue: %',v_feed;
  END IF;
  IF v_feed->'items'->0 ? 'owner_email'
     OR v_feed->'items'->0 ? 'contact_phone'
     OR v_feed->'items'->0 ? 'owner_id' THEN
    RAISE EXCEPTION 'admin feed exposed owner contact or identity fields';
  END IF;

  PERFORM set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
  PERFORM set_config('request.jwt.claims',
    '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated","session_id":"00000000-0000-4000-8000-000000000004"}',true);
  BEGIN
    PERFORM public.admin_business_compliance_feed_v1();
    RAISE EXCEPTION 'non-admin unexpectedly accessed compliance feed';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  IF has_table_privilege('authenticated','nargis_private.business_compliance_findings','SELECT') THEN
    RAISE EXCEPTION 'authenticated users must not read private findings directly';
  END IF;
  IF NOT has_function_privilege('authenticated','public.admin_business_compliance_feed_v1()','EXECUTE') THEN
    RAISE EXCEPTION 'authenticated role must be able to call the guarded admin feed';
  END IF;
END
$assert$;
