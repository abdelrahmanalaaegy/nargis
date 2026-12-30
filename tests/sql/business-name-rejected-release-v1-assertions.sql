-- Assertions: rejected rows do not reserve names; active states still do.
SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);

INSERT INTO public.businesses(id,name,status)
VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','محل النور','rejected');

DO $$
BEGIN
 IF NOT public.check_business_name_available_v1('محل النور',NULL) THEN
   RAISE EXCEPTION 'Rejected row incorrectly reserves name';
 END IF;
END $$;

-- A new pending submission may reuse a rejected name.
INSERT INTO public.businesses(id,name,status)
VALUES ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','محل النور','pending');

DO $$
BEGIN
 IF public.check_business_name_available_v1('محل النور',NULL) THEN
   RAISE EXCEPTION 'Pending row did not reserve name';
 END IF;
 BEGIN
   INSERT INTO public.businesses(id,name,status)
   VALUES ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','مَحَل النُّور','pending');
   RAISE EXCEPTION 'Normalized duplicate insert succeeded';
 EXCEPTION WHEN unique_violation THEN NULL;
 END;
END $$;

-- Rejected submissions becoming pending/approved must re-enter uniqueness checks.
DO $$
BEGIN
 BEGIN
   UPDATE public.businesses SET status='approved'
   WHERE id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
   RAISE EXCEPTION 'Rejected-to-approved duplicate transition succeeded';
 EXCEPTION WHEN unique_violation THEN NULL;
 END;
END $$;

-- Deleted rows remain reusable; restoring one is checked.
UPDATE public.businesses SET deleted_at=now()
WHERE id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
DO $$
BEGIN
 IF NOT public.check_business_name_available_v1('محل النور',NULL) THEN
   RAISE EXCEPTION 'Soft-deleted row incorrectly reserves name';
 END IF;
END $$;
INSERT INTO public.businesses(id,name,status)
VALUES ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','محل النور','approved');
DO $$
BEGIN
 BEGIN
   UPDATE public.businesses SET deleted_at=NULL
   WHERE id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
   RAISE EXCEPTION 'Restoring duplicate deleted row succeeded';
 EXCEPTION WHEN unique_violation THEN NULL;
 END;
END $$;

-- Suspended and approved activities still reserve names.
INSERT INTO public.businesses(id,name,status)
VALUES ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','نشاط محجوز','suspended');
DO $$
BEGIN
 IF public.check_business_name_available_v1('نشاط محجوز',NULL) THEN
   RAISE EXCEPTION 'Suspended row should reserve name';
 END IF;
END $$;
