-- Assertions for global normalized name uniqueness.
SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);

INSERT INTO public.businesses(id,name)
VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','أَبُو النُّور');

DO $$
BEGIN
  IF nargis_private.normalize_business_name_v1('أَبُو النُّور')
     <> nargis_private.normalize_business_name_v1('ابو النور') THEN
    RAISE EXCEPTION 'Arabic diacritics and punctuation were not normalized';
  END IF;

  IF public.check_business_name_available_v1('ابو النور',NULL) THEN
    RAISE EXCEPTION 'Existing name was incorrectly reported as available';
  END IF;

  IF NOT public.check_business_name_available_v1('ابو النور','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') THEN
    RAISE EXCEPTION 'Editing the same business should exclude its own row';
  END IF;

  IF NOT public.check_business_name_available_v1('نشاط مختلف',NULL) THEN
    RAISE EXCEPTION 'A genuinely different name should be available';
  END IF;
END;
$$;

DO $$
BEGIN
  BEGIN
    INSERT INTO public.businesses(id,name)
    VALUES ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','ابو النور');
    RAISE EXCEPTION 'Duplicate name insert unexpectedly succeeded';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  BEGIN
    UPDATE public.businesses
       SET name='ابو النور'
     WHERE id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    -- Same unchanged name is intentionally permitted for ordinary edits.
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Unchanged name should not block ordinary edits: %', SQLERRM;
  END;
END;
$$;

INSERT INTO public.businesses(id,name)
VALUES ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','نشاط مختلف');
