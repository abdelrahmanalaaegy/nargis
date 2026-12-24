-- End-to-end assertions for the isolated taxonomy review workflow.
DO $$
DECLARE
  v_feed jsonb;
  v_result jsonb;
  v_review uuid;
  v_revision bigint;
  v_count bigint;
  v_options jsonb;
BEGIN
  PERFORM set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
  PERFORM set_config('request.jwt.claims','{"session_id":"00000000-0000-4000-8000-000000000002"}',false);

  v_feed := public.admin_taxonomy_review_feed_v1();
  IF v_feed->'counts'->>'missing_specialty' <> '21' THEN
    RAISE EXCEPTION 'expected 21 missing-specialty items, got %',v_feed->'counts'->>'missing_specialty';
  END IF;
  IF v_feed->'counts'->>'category_mismatch' <> '7' THEN
    RAISE EXCEPTION 'expected 7 high-confidence category items, got %',v_feed->'counts'->>'category_mismatch';
  END IF;
  IF jsonb_array_length(v_feed->'items') <> 28 THEN
    RAISE EXCEPTION 'expected 28 review items, got %',jsonb_array_length(v_feed->'items');
  END IF;

  SELECT review_id INTO v_review FROM nargis_private.business_taxonomy_review_queue
  WHERE business_id='e1eb9178-3834-4ad1-96bb-e4ec57d7ce99' AND issue_type='missing_specialty';
  v_result := public.admin_taxonomy_review_decision_v1(v_review,'e1eb9178-3834-4ad1-96bb-e4ec57d7ce99','approve','Kids toys is the primary activity.',2);
  IF v_result->>'state'<>'saved' THEN RAISE EXCEPTION 'approval was not saved'; END IF;
  IF (SELECT subcategory_id FROM public.businesses WHERE id='e1eb9178-3834-4ad1-96bb-e4ec57d7ce99') <> '603f4fe1-cf7e-4187-b434-d408ab254a8e'::uuid THEN
    RAISE EXCEPTION 'approved specialty was not applied';
  END IF;
  IF (SELECT review_revision FROM public.businesses WHERE id='e1eb9178-3834-4ad1-96bb-e4ec57d7ce99') <> 3 THEN
    RAISE EXCEPTION 'business revision did not advance exactly once';
  END IF;

  SELECT review_id INTO v_review FROM nargis_private.business_taxonomy_review_queue
  WHERE business_id='43562d1d-7ad7-4863-95d6-ad4184e81996' AND issue_type='missing_specialty';
  BEGIN
    PERFORM public.admin_taxonomy_review_decision_v1(v_review,'43562d1d-7ad7-4863-95d6-ad4184e81996','approve','No safe proposal exists.',2);
    RAISE EXCEPTION 'unsupported proposal approval unexpectedly succeeded';
  EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
  END;

  SELECT review_id INTO v_review FROM nargis_private.business_taxonomy_review_queue
  WHERE business_id='034a1c01-584a-42a7-ac05-d137d2deb535' AND issue_type='missing_specialty';
  UPDATE public.businesses SET description='Updated after proposal creation' WHERE id='034a1c01-584a-42a7-ac05-d137d2deb535';
  SELECT review_revision INTO v_revision FROM public.businesses WHERE id='034a1c01-584a-42a7-ac05-d137d2deb535';
  BEGIN
    PERFORM public.admin_taxonomy_review_decision_v1(v_review,'034a1c01-584a-42a7-ac05-d137d2deb535','approve','Try stale approval.',v_revision);
    RAISE EXCEPTION 'stale proposal approval unexpectedly succeeded';
  EXCEPTION WHEN SQLSTATE '40001' THEN NULL;
  END;
  v_result := public.admin_taxonomy_review_decision_v1(v_review,'034a1c01-584a-42a7-ac05-d137d2deb535','refresh','Recheck the changed business description.',v_revision);
  IF v_result->>'decision'<>'refresh' THEN RAISE EXCEPTION 'stale proposal refresh failed'; END IF;
  IF (SELECT confidence FROM nargis_private.business_taxonomy_review_queue WHERE review_id=v_review)<>'low' THEN
    RAISE EXCEPTION 'refreshed proposal was not downgraded to low confidence';
  END IF;

  SELECT review_id INTO v_review FROM nargis_private.business_taxonomy_review_queue
  WHERE business_id='25f4ead4-0193-4d2b-b128-b6612a640cc7' AND issue_type='category_mismatch';
  v_result := public.admin_taxonomy_review_decision_v1(v_review,'25f4ead4-0193-4d2b-b128-b6612a640cc7','approve','The description confirms clothing sales.',4);
  IF (SELECT category_id FROM public.businesses WHERE id='25f4ead4-0193-4d2b-b128-b6612a640cc7')<>'shops' THEN
    RAISE EXCEPTION 'category correction was not applied';
  END IF;

  SELECT count(*) INTO v_count FROM nargis_private.business_taxonomy_review_audit;
  IF v_count<>3 THEN RAISE EXCEPTION 'expected three audit records, got %',v_count; END IF;
  IF has_function_privilege('anon','public.admin_taxonomy_review_feed_v1()','EXECUTE') THEN
    RAISE EXCEPTION 'anon unexpectedly has feed RPC access';
  END IF;
  IF NOT has_function_privilege('authenticated','public.admin_taxonomy_review_feed_v1()','EXECUTE') THEN
    RAISE EXCEPTION 'authenticated role is missing feed RPC access';
  END IF;

  v_options := public.admin_taxonomy_options_v1();
  IF v_options->>'state'<>'ready' OR jsonb_array_length(v_options->'categories')=0 OR jsonb_array_length(v_options->'specialties')=0 THEN
    RAISE EXCEPTION 'admin taxonomy options are missing';
  END IF;

  SELECT review_id INTO v_review FROM nargis_private.business_taxonomy_review_queue
  WHERE business_id='43562d1d-7ad7-4863-95d6-ad4184e81996' AND issue_type='missing_specialty';
  v_result := public.admin_business_taxonomy_manual_update_v1(
    v_review,'43562d1d-7ad7-4863-95d6-ad4184e81996','shops',
    'c43460a5-12ef-48d3-b105-075b1f955c39',
    'Admin confirmed clothing is the primary activity.',2
  );
  IF v_result->>'state'<>'saved' THEN RAISE EXCEPTION 'manual taxonomy change was not saved'; END IF;
  IF (SELECT category_id FROM public.businesses WHERE id='43562d1d-7ad7-4863-95d6-ad4184e81996')<>'shops'
    OR (SELECT subcategory_id FROM public.businesses WHERE id='43562d1d-7ad7-4863-95d6-ad4184e81996')<>'c43460a5-12ef-48d3-b105-075b1f955c39'::uuid THEN
    RAISE EXCEPTION 'manual taxonomy values were not applied';
  END IF;
  IF (SELECT state FROM nargis_private.business_taxonomy_review_queue WHERE review_id=v_review)<>'approved' THEN
    RAISE EXCEPTION 'manual taxonomy change did not close its review item';
  END IF;
  IF (SELECT count(*) FROM nargis_private.business_taxonomy_admin_change_audit WHERE business_id='43562d1d-7ad7-4863-95d6-ad4184e81996')<>1 THEN
    RAISE EXCEPTION 'manual taxonomy change audit was not written';
  END IF;

  SELECT review_id INTO v_review FROM nargis_private.business_taxonomy_review_queue
  WHERE business_id='034a1c01-584a-42a7-ac05-d137d2deb535' AND issue_type='missing_specialty';
  BEGIN
    PERFORM public.admin_business_taxonomy_manual_update_v1(
      v_review,'034a1c01-584a-42a7-ac05-d137d2deb535','homebiz',
      '1fdd08ea-c5db-4a54-956a-5a854026f137','Stale manual taxonomy change.',7
    );
    RAISE EXCEPTION 'stale manual taxonomy change unexpectedly succeeded';
  EXCEPTION WHEN SQLSTATE '40001' THEN NULL;
  END;

  IF has_function_privilege('anon','public.admin_taxonomy_options_v1()','EXECUTE')
    OR has_function_privilege('anon','public.admin_business_taxonomy_manual_update_v1(uuid,uuid,text,uuid,text,bigint)','EXECUTE') THEN
    RAISE EXCEPTION 'anon unexpectedly has manual taxonomy RPC access';
  END IF;
  IF NOT has_function_privilege('authenticated','public.admin_taxonomy_options_v1()','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.admin_business_taxonomy_manual_update_v1(uuid,uuid,text,uuid,text,bigint)','EXECUTE') THEN
    RAISE EXCEPTION 'authenticated role is missing manual taxonomy RPC access';
  END IF;
  IF has_table_privilege('authenticated','nargis_private.business_taxonomy_admin_change_audit','SELECT') THEN
    RAISE EXCEPTION 'authenticated role unexpectedly has direct manual audit access';
  END IF;
END $$;

SET ROLE anon;
DO $$
BEGIN
  BEGIN
    PERFORM public.admin_taxonomy_review_feed_v1();
    PERFORM public.admin_taxonomy_options_v1();
    RAISE EXCEPTION 'anon call unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
RESET ROLE;
