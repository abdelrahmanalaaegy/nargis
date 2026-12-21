-- Assertions for global normalized name uniqueness and deleted-row semantics.
SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
INSERT INTO public.businesses(id,name) VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','أَبُو النُّور');
DO $$
BEGIN
 IF nargis_private.normalize_business_name_v1('أَبُو النُّور') <> nargis_private.normalize_business_name_v1('ابو النور') THEN RAISE EXCEPTION 'Arabic normalization failed'; END IF;
 IF public.check_business_name_available_v1('ابو النور',NULL) THEN RAISE EXCEPTION 'Active name incorrectly available'; END IF;
 IF NOT public.check_business_name_available_v1('ابو النور','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') THEN RAISE EXCEPTION 'Self exclusion failed'; END IF;
 IF NOT public.check_business_name_available_v1('نشاط مختلف',NULL) THEN RAISE EXCEPTION 'Different name unavailable'; END IF;
END $$;
DO $$
BEGIN
 BEGIN
  INSERT INTO public.businesses(id,name) VALUES ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','ابو النور');
  RAISE EXCEPTION 'Active duplicate insert succeeded';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 UPDATE public.businesses SET name='ابو النور' WHERE id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
END $$;
UPDATE public.businesses SET deleted_at=now() WHERE id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
DO $$ BEGIN
 IF NOT public.check_business_name_available_v1('ابو النور',NULL) THEN RAISE EXCEPTION 'Deleted activity still blocks name'; END IF;
END $$;
INSERT INTO public.businesses(id,name) VALUES ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','ابو النور');
DO $$
BEGIN
 IF (SELECT count(*) FROM public.businesses WHERE name='ابو النور' AND deleted_at IS NULL) <> 1 THEN RAISE EXCEPTION 'Expected one active reused name'; END IF;
 IF (SELECT count(*) FROM public.businesses WHERE deleted_at IS NOT NULL) <> 1 THEN RAISE EXCEPTION 'Deleted audit row not retained'; END IF;
 BEGIN
  UPDATE public.businesses SET deleted_at=NULL WHERE id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  RAISE EXCEPTION 'Restoring duplicate deleted activity succeeded';
 EXCEPTION WHEN unique_violation THEN NULL; END;
END $$;
INSERT INTO public.businesses(id,name) VALUES ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','نشاط مختلف');
