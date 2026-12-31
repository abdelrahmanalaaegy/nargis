-- Canonical NARGIS directory taxonomy alignment from the approved Staging reference set.
-- Copies reference taxonomy only; no users, profiles, businesses, offers, posts or other user records.
-- Property, sale, rent and finishing classifications are deliberately excluded.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.businesses) THEN
    RAISE EXCEPTION 'Production contains businesses; taxonomy replacement requires an explicit data-preserving migration.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.business_directory_sections) THEN
    RAISE EXCEPTION 'Production contains directory assignments; taxonomy replacement is blocked.';
  END IF;
END
$$;

INSERT INTO public.categories(id,name,business_enabled) VALUES
('beauty','تجميل',true),
('car_services','سيارات',true),
('community','مبادرات الجيران',false),
('delivery','توصيل ونقل',true),
('education','تعليم',true),
('food','مطاعم وأكل',true),
('games','رياضة وترفيه',true),
('grocery','سوبر ماركت وأغذية',true),
('health','صحة',true),
('home_services','خدمات منزلية وعامة',true),
('homebiz','مشروعات منزلية وشغل يدوي',true),
('jobs','الوظائف',false),
('lost','المفقودات',false),
('news','أخبار المنطقة',false),
('offers','العروض',false),
('requests','مين عنده؟',false),
('services','صنايعية',true),
('shops','محلات',true),
('used','سوق المستعمل',false)
ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,business_enabled=EXCLUDED.business_enabled;

INSERT INTO public.app_sections(id,name,description,sort_order,is_enabled) VALUES
('beauty','تجميل','الكوافير ومراكز التجميل ومستحضرات العناية',40,true),
('car_services','سيارات','جميع خدمات السيارات والصيانة وقطع الغيار',70,true),
('community','مبادرات الجيران','المبادرات المجتمعية',150,true),
('delivery','توصيل ونقل','توصيل الطلبات والمشاوير ونقل الأغراض',110,true),
('education','تعليم','الحضانات والدروس واللغات والتحفيظ والتدريب',80,true),
('food','مطاعم وأكل','المطاعم والكافيهات والوجبات والحلويات والمخبوزات',10,true),
('games','رياضة وترفيه','الجيم والأكاديميات الرياضية وأماكن الترفيه',90,true),
('grocery','سوبر ماركت وأغذية','السوبر ماركت والأسماك والدواجن والألبان والعطارة',20,true),
('health','صحة','الصيدليات والعيادات والتحاليل والعلاج والطب البيطري',30,true),
('home_services','خدمات منزلية وعامة','التنظيف والمغاسل ومكافحة الحشرات والنقل والتصوير والخدمات العامة',60,true),
('homebiz','مشروعات منزلية وشغل يدوي','المشروعات المنزلية والخياطة والتطريز والطباعة والهدايا',120,true),
('jobs','الوظائف','فرص العمل والتوظيف',110,true),
('lost','المفقودات','المفقودات والمعثورات',100,true),
('news','أخبار المنطقة','أخبار وتنبيهات المنطقة',90,true),
('offers','العروض','العروض المنشورة',30,true),
('requests','مين عنده؟','طلبات واحتياجات السكان',60,true),
('services','صنايعية','الحرف والصيانة والتشطيبات والأعمال الفنية',50,true),
('shops','محلات','المتاجر والأدوات المنزلية والملابس والألعاب والزهور',100,true),
('used','سوق المستعمل','البيع والشراء المستعمل',80,true)
ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,description=EXCLUDED.description,sort_order=EXCLUDED.sort_order,is_enabled=EXCLUDED.is_enabled;

CREATE TABLE IF NOT EXISTS public.business_subcategory_directory_sections (
  subcategory_id uuid NOT NULL REFERENCES public.business_subcategories(id) ON DELETE CASCADE,
  section_id text NOT NULL REFERENCES public.app_sections(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  PRIMARY KEY (subcategory_id,section_id)
);
CREATE INDEX IF NOT EXISTS business_subcategory_directory_sections_section_idx
  ON public.business_subcategory_directory_sections(section_id);
ALTER TABLE public.business_subcategory_directory_sections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.business_subcategory_directory_sections FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.business_subcategory_directory_sections TO anon,authenticated;
DROP POLICY IF EXISTS business_subcategory_directory_sections_read ON public.business_subcategory_directory_sections;
CREATE POLICY business_subcategory_directory_sections_read
  ON public.business_subcategory_directory_sections FOR SELECT TO anon,authenticated
  USING (EXISTS (SELECT 1 FROM public.app_sections a WHERE a.id=section_id AND a.is_enabled));
DROP POLICY IF EXISTS nargis_active_session_guard ON public.business_subcategory_directory_sections;
CREATE POLICY nargis_active_session_guard
  ON public.business_subcategory_directory_sections AS RESTRICTIVE FOR ALL TO authenticated
  USING (nargis_private.is_account_access_allowed((SELECT auth.uid()),NULLIF((SELECT auth.jwt())->>'session_id','')::uuid))
  WITH CHECK (nargis_private.is_account_access_allowed((SELECT auth.uid()),NULLIF((SELECT auth.jwt())->>'session_id','')::uuid));

DELETE FROM public.business_subcategory_directory_sections;
DELETE FROM public.business_subcategories;
INSERT INTO public.business_subcategories(id,category_id,name,enabled) VALUES
('f37e2d7d-bb26-4479-9f11-524ff4b8c8fb','beauty','حلاقة رجالي',true),
('5aa9c4ef-d368-4b1a-afd4-9a79757665ca','beauty','كوافير حريمي',true),
('5cd34204-6372-4374-a3dc-6cea259d6d49','beauty','مراكز تجميل',true),
('d6989a0f-421b-4dc7-ac22-eaacb1d22630','beauty','مستحضرات',true),
('3072c712-86ea-4e86-82cc-4909f9ac1497','car_services','إطارات وبطاريات',true),
('042c41fc-bec3-4e75-8be1-cc0471805684','car_services','زينة وإكسسوارات السيارات',true),
('ca5af0f9-5bf9-4aa2-b899-6bcef025d361','car_services','غسيل وتلميع السيارات',true),
('234ebdf5-6b43-4ba7-a88e-b74ba4fd7de9','car_services','فحص السيارات',true),
('26ce2f82-7d75-434c-a260-8b90265112df','car_services','قطع غيار السيارات',true),
('7875a333-04f9-4528-acfc-625675c8550c','car_services','كهرباء السيارات',true),
('85af964f-d2e9-4c38-ac8c-67c862319247','car_services','مراكز صيانة السيارات',true),
('5c9f03de-7667-46bd-bc39-7be980568b30','car_services','ميكانيكا السيارات',true),
('a117a8bf-25f3-4cb8-bf20-ca1a93d35e5a','delivery','توصيل طلبات',true),
('9cd1b9fb-da6b-4175-a46c-afb7ee5dd563','delivery','مشاوير ونقل محلي',true),
('be7c6c5e-5589-4610-bf9d-8e2d70e7be5f','delivery','نقل أغراض',true),
('85dd2105-649c-4e11-88df-be6ffa44923e','education','تأسيس أطفال',true),
('f0257465-ffdf-449d-9992-1795ae9d7350','education','تحفيظ قرآن',true),
('628b7d6a-128d-4790-afdb-2ca7aaee50ea','education','تخاطب وتنمية مهارات',true),
('ff08a1ba-e659-4e86-85b2-6cb2523641fe','education','تدريب',true),
('c90587a9-45e8-46b3-a01f-86a8bc16572e','education','حضانة',true),
('2a6d8070-6426-46d9-8c29-fb924a3bd184','education','دروس',true),
('50126de3-790b-4a79-8411-b51a4f18683e','education','لغات',true),
('3676365e-c3a7-49f7-9358-16a775cd4680','education','مراكز تعليمية',true),
('287831f2-dfb0-4d54-8eeb-bbac6e9f41e7','food','حلويات',true),
('1778ecaa-70f4-43a8-bbfa-bd7820a464d7','food','عصائر',true),
('0312d8e0-0644-4e67-a16a-b7b3a30fa792','food','كافيهات',true),
('8c65ee80-7fab-4435-8d0e-c16bf52e9288','food','مخبوزات',true),
('34da7f2c-defb-437e-9b68-ba37d5a4fd53','food','مطاعم',true),
('e01e9c28-7743-497d-b60e-4eeccbe733ac','food','وجبات مجمدة',true),
('c24b5487-f308-4f3e-b9f0-319720981a5e','food','وجبات منزلية',true),
('d266690a-e724-48f0-a91c-8883a85b6b23','games','أكاديميات رياضية',true),
('0426f1c2-8e13-439e-aa09-0cf3bdce39b2','games','أماكن الترفيه والألعاب',true),
('9f2858f0-2818-46a3-9836-75a7c007b3aa','games','جيم ولياقة بدنية',true),
('5b8cfa20-9540-454c-a45b-96cd3b2fd287','games','متاجر ألعاب الفيديو',true),
('59bda7e1-f532-4351-a673-ac7e2c588140','games','محلات ألعاب الأطفال',true),
('6399c1aa-32bd-4378-a555-6e15c7b5e242','games','مراكز الأنشطة الترفيهية',true),
('9d5cd23f-5e9d-4634-9a66-425c68ed9114','grocery','أسماك',true),
('b4de2d40-b651-4831-9f1c-6fec4742c9b4','grocery','ألبان وأجبان',true),
('db5cf28c-0a4b-489a-a518-040e7e16ac4d','grocery','جزارة',true),
('22fe8678-b223-46d9-a038-0d968c33ebfb','grocery','خضار وفاكهة',true),
('7e4cdb03-ba96-4189-97e5-c05c5dfc6f81','grocery','دواجن',true),
('01efb463-08ea-4183-ba60-6f7df48d6126','grocery','سوبر ماركت',true),
('5c99aad1-191d-4e48-9946-7e2b89d3f548','grocery','عطارة',true),
('b115cc13-ac5c-4173-b1f7-644fa624acc6','health','أطفال',true),
('f60d35f7-35a8-4988-85a7-9481e7f884d5','health','باطنة',true),
('a7f478ec-7760-4217-8ca8-9617735734c2','health','تحاليل',true),
('5523bfab-fbc3-4c42-8278-0b3121a385ca','health','تغذية علاجية',true),
('0b92359b-47fa-409f-97ee-c0de1e7027ba','health','جلدية',true),
('651aafa9-06b3-4c80-a144-eeef7ff86ae2','health','صيدليات',true),
('a736e358-92cf-48cb-a8a6-43aeb3a93a2c','health','علاج طبيعي',true),
('8fc28786-dd8e-49a7-b611-0c1ede83ae12','health','عيادات',true),
('98db21ae-0764-4da7-bc83-a84e22104bb8','health','عيادات أسنان',true),
('78327947-a3f6-4064-a434-5e5cad4f1118','health','عيادات بيطرية',true),
('5fae33a0-d3e7-4438-aee7-42311c670466','health','مراكز أشعة',true),
('e949a6c1-41ea-4614-8b65-61414c7b8c93','health','نساء وتوليد',true),
('afa30766-dcca-4612-af5a-1f4db63a7536','home_services','تصوير فوتوغرافي',true),
('ef85249c-9405-4397-adde-d1997d85e9b5','home_services','تنظيف',true),
('269519fc-06de-48b8-b7f7-f10454bed33a','home_services','حدائق وزراعة',true),
('28b7c82b-6a4a-4783-998b-48b5e42bdb14','home_services','مغسلة وكي ملابس',true),
('c9f7513c-e08f-4d3d-b73d-f6fccbc807d0','home_services','مكافحة حشرات',true),
('1002b2b0-3691-4e64-8ca1-250027a0d3f9','home_services','نقل عفش',true),
('7a00fccc-26e3-4176-b1bc-fe01ba7dac5c','homebiz','تطريز وتفصيل',true),
('b3f725ca-f45b-4c38-9412-5c59424ff0db','homebiz','خياطة',true),
('1fdd08ea-c5db-4a54-956a-5a854026f137','homebiz','طباعة وهدايا',true),
('c26406f0-35f3-43a8-a9bd-8e0e52172000','homebiz','منتجات منزلية',true),
('6d4340c5-a5c5-4c99-a2c0-f6dcda0aec82','homebiz','هدايا وأعمال يدوية',true),
('c20e847c-1761-452a-9be1-b4cb1c0eb899','services','أقفال ومفاتيح',true),
('8a2493e0-b26c-4fdd-97ec-6f5c4d929ffb','services','ألوميتال',true),
('360c5fd2-8422-47a7-8ecd-b9345d01b678','services','تصليح أحذية وشنط',true),
('729a7a54-4aeb-4777-bbf8-c9657549f21b','services','تكييف وتبريد',true),
('9daddd68-77ef-4bc3-b650-3fd2f7a6175b','services','دهانات',true),
('92bc8f3a-38b5-45d2-8bf2-2845b6bed9a4','services','سباكة',true),
('eeb1eebd-ab50-4b26-ae2f-34de10d43cd3','services','صيانة أجهزة',true),
('cf828718-5194-4027-8b72-e37b1e4aa7c0','services','صيانة موبايلات وكمبيوتر',true),
('0b343e67-c6d7-4b7d-8acd-3e7a9692bca3','services','كهرباء',true),
('6f68e12d-6b5c-4d0e-8c59-716e4e05fb9d','services','نجارة',true),
('4e3ebc7e-23fe-4664-801e-83504f1a6845','shops','أحذية وشنط',true),
('f5fbd6e3-768f-40a4-b03c-f25b8f7882e8','shops','أدوات سباكة',true),
('1ca62641-9578-435f-927e-9092282a592f','shops','أدوات كهربائية',true),
('156c8442-1a8a-4c34-820b-09396023cc00','shops','أدوات منزلية',true),
('d76b2aa5-816e-44c2-8555-6bb5a5a35cbf','shops','زهور وهدايا',true),
('92831c0e-932f-45eb-a541-11cab2e66625','shops','متاجر ألعاب الفيديو',true),
('603f4fe1-cf7e-4187-b434-d408ab254a8e','shops','محلات ألعاب الأطفال',true),
('1b97b85d-6814-423b-927e-6d6f02122d7b','shops','مستلزمات حيوانات أليفة',true),
('9597eca1-c586-44d6-b76e-b1a46e5ef72d','shops','مكتبة وأدوات مدرسية',true),
('c43460a5-12ef-48d3-b105-075b1f955c39','shops','ملابس',true),
('9f9223d4-3852-4503-b43c-67d661596557','shops','موبايلات وإكسسوارات',true);

INSERT INTO public.business_subcategory_directory_sections(subcategory_id,section_id) VALUES
('287831f2-dfb0-4d54-8eeb-bbac6e9f41e7','homebiz'),
('8c65ee80-7fab-4435-8d0e-c16bf52e9288','homebiz'),
('c24b5487-f308-4f3e-b9f0-319720981a5e','homebiz'),
('e01e9c28-7743-497d-b60e-4eeccbe733ac','homebiz'),
('1ca62641-9578-435f-927e-9092282a592f','services'),
('f5fbd6e3-768f-40a4-b03c-f25b8f7882e8','services'),
('01efb463-08ea-4183-ba60-6f7df48d6126','shops'),
('042c41fc-bec3-4e75-8be1-cc0471805684','shops'),
('1fdd08ea-c5db-4a54-956a-5a854026f137','shops'),
('22fe8678-b223-46d9-a038-0d968c33ebfb','shops'),
('26ce2f82-7d75-434c-a260-8b90265112df','shops'),
('3072c712-86ea-4e86-82cc-4909f9ac1497','shops'),
('5c99aad1-191d-4e48-9946-7e2b89d3f548','shops'),
('6d4340c5-a5c5-4c99-a2c0-f6dcda0aec82','shops'),
('7e4cdb03-ba96-4189-97e5-c05c5dfc6f81','shops'),
('9d5cd23f-5e9d-4634-9a66-425c68ed9114','shops'),
('b4de2d40-b651-4831-9f1c-6fec4742c9b4','shops'),
('c26406f0-35f3-43a8-a9bd-8e0e52172000','shops'),
('d6989a0f-421b-4dc7-ac22-eaacb1d22630','shops'),
('db5cf28c-0a4b-489a-a518-040e7e16ac4d','shops')
ON CONFLICT DO NOTHING;

INSERT INTO public.areas(id,name,feddans) VALUES
('n1','النرجس 1 · 645 عمارة',645),
('n2','النرجس 2 · 309 عمارة',309)
ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,feddans=EXCLUDED.feddans;

CREATE OR REPLACE FUNCTION nargis_private.validate_business_subcategory()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  IF NEW.subcategory_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND NEW.subcategory_id IS NOT DISTINCT FROM OLD.subcategory_id
     AND NEW.category_id IS NOT DISTINCT FROM OLD.category_id THEN RETURN NEW; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.business_subcategories s
    WHERE s.id=NEW.subcategory_id AND s.category_id=NEW.category_id AND s.enabled
  ) THEN
    RAISE EXCEPTION 'inactive specialty' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION nargis_private.validate_business_subcategory() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS business_subcategory_check ON public.businesses;
CREATE TRIGGER business_subcategory_check
  BEFORE INSERT OR UPDATE OF category_id,subcategory_id ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION nargis_private.validate_business_subcategory();

CREATE OR REPLACE FUNCTION nargis_private.sync_business_directory_taxonomy()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  INSERT INTO public.business_directory_sections(business_id,section_id)
  VALUES(NEW.id,NEW.category_id) ON CONFLICT DO NOTHING;
  DELETE FROM public.business_directory_sections m
  WHERE m.business_id=NEW.id AND m.section_id<>NEW.category_id
    AND NOT EXISTS (
      SELECT 1 FROM public.business_subcategory_directory_sections x
      WHERE x.subcategory_id=NEW.subcategory_id AND x.section_id=m.section_id
    );
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION nargis_private.sync_business_directory_taxonomy() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS businesses_primary_directory_section ON public.businesses;
CREATE TRIGGER businesses_primary_directory_section
  AFTER INSERT OR UPDATE OF category_id,subcategory_id ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION nargis_private.sync_business_directory_taxonomy();

DROP POLICY IF EXISTS businesses_owner_insert ON public.businesses;
CREATE POLICY businesses_owner_insert ON public.businesses FOR INSERT TO authenticated
WITH CHECK (
  owner_id=(SELECT auth.uid()) AND status='pending' AND subcategory_id IS NOT NULL
  AND EXISTS (SELECT 1 FROM public.categories c WHERE c.id=businesses.category_id AND c.business_enabled)
  AND EXISTS (SELECT 1 FROM public.business_subcategories s
    WHERE s.id=businesses.subcategory_id AND s.category_id=businesses.category_id AND s.enabled)
);

DROP POLICY IF EXISTS nargis_deep_update_auth ON public.businesses;
CREATE POLICY nargis_deep_update_auth ON public.businesses FOR UPDATE TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id=(SELECT auth.uid()))
  OR (owner_id=(SELECT auth.uid()) AND status IN ('pending','approved','rejected'))
)
WITH CHECK (
  (
    EXISTS (SELECT 1 FROM public.admin_members a WHERE a.user_id=(SELECT auth.uid()))
    OR (owner_id=(SELECT auth.uid()) AND status IN ('pending','approved') AND subcategory_id IS NOT NULL)
  )
  AND EXISTS (SELECT 1 FROM public.categories c WHERE c.id=businesses.category_id AND c.business_enabled)
  AND EXISTS (SELECT 1 FROM public.business_subcategories s
    WHERE s.id=businesses.subcategory_id AND s.category_id=businesses.category_id AND s.enabled)
);

CREATE OR REPLACE FUNCTION public.save_business_directory_sections(p_business_id uuid,p_section_ids text[])
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  b public.businesses%rowtype;
  inserted_count integer;
  selected_count integer;
BEGIN
  PERFORM nargis_private.require_active_session();
  IF auth.uid() IS NULL OR NOT nargis_private.is_account_access_allowed(
      (SELECT auth.uid()),(SELECT NULLIF((SELECT auth.jwt())->>'session_id','')::uuid)
  ) THEN
    RAISE EXCEPTION 'active session required' USING ERRCODE='42501';
  END IF;
  IF p_business_id IS NULL OR p_section_ids IS NULL
     OR cardinality(p_section_ids)<1 OR cardinality(p_section_ids)>3
     OR array_position(p_section_ids,NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'invalid directory selection' USING ERRCODE='22023';
  END IF;
  SELECT * INTO b FROM public.businesses
  WHERE id=p_business_id AND owner_id=(SELECT auth.uid())
    AND status IN ('pending','approved','rejected');
  IF NOT FOUND THEN RAISE EXCEPTION 'business not owned or unavailable' USING ERRCODE='42501'; END IF;
  IF b.subcategory_id IS NULL THEN RAISE EXCEPTION 'specialty required' USING ERRCODE='23514'; END IF;
  SELECT count(DISTINCT x) INTO selected_count FROM unnest(p_section_ids) x;
  IF selected_count<>cardinality(p_section_ids) THEN RAISE EXCEPTION 'duplicate directory selection' USING ERRCODE='22023'; END IF;
  IF NOT (b.category_id=ANY(p_section_ids)) THEN RAISE EXCEPTION 'primary directory is required' USING ERRCODE='23514'; END IF;
  IF EXISTS (SELECT 1 FROM unnest(p_section_ids) x
    WHERE NOT EXISTS (SELECT 1 FROM public.app_sections s WHERE s.id=x AND s.is_enabled)) THEN
    RAISE EXCEPTION 'directory is unavailable' USING ERRCODE='23514';
  END IF;
  IF EXISTS (SELECT 1 FROM unnest(p_section_ids) x
    WHERE x<>b.category_id AND NOT EXISTS (
      SELECT 1 FROM public.business_subcategory_directory_sections m
      WHERE m.subcategory_id=b.subcategory_id AND m.section_id=x
    )) THEN
    RAISE EXCEPTION 'unrelated directory selection' USING ERRCODE='23514';
  END IF;
  DELETE FROM public.business_directory_sections m WHERE m.business_id=p_business_id;
  INSERT INTO public.business_directory_sections(business_id,section_id)
  SELECT p_business_id,x FROM unnest(p_section_ids) x ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS inserted_count=ROW_COUNT;
  RETURN inserted_count;
END
$$;
REVOKE ALL ON FUNCTION public.save_business_directory_sections(uuid,text[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_business_directory_sections(uuid,text[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_business_directory_sections(p_business_id uuid)
RETURNS TABLE(section_id text) LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  PERFORM nargis_private.require_active_session();
  IF auth.uid() IS NULL OR NOT nargis_private.is_account_access_allowed(
      (SELECT auth.uid()),(SELECT NULLIF((SELECT auth.jwt())->>'session_id','')::uuid)
  ) THEN
    RAISE EXCEPTION 'active session required' USING ERRCODE='42501';
  END IF;
  IF p_business_id IS NULL THEN RAISE EXCEPTION 'business id required' USING ERRCODE='22023'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id=p_business_id AND (b.owner_id=(SELECT auth.uid())
      OR EXISTS(SELECT 1 FROM public.admin_members a WHERE a.user_id=(SELECT auth.uid())))
  ) THEN
    RAISE EXCEPTION 'business access denied' USING ERRCODE='42501';
  END IF;
  RETURN QUERY SELECT m.section_id FROM public.business_directory_sections m
    WHERE m.business_id=p_business_id ORDER BY m.section_id;
END
$$;
REVOKE ALL ON FUNCTION public.get_business_directory_sections(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_business_directory_sections(uuid) TO authenticated;
