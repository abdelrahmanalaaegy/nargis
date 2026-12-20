-- Data-preserving activity taxonomy refresh and owner correction queue.
-- Stable category/specialty IDs are retained; no business, owner, profile or catalog row is deleted.
-- Existing duplicate names are not renamed automatically. The oldest non-deleted activity keeps
-- the normalized name; only later duplicates are asked to choose a distinct name.

UPDATE public.categories
SET name = CASE id
  WHEN 'beauty' THEN 'كوافير وتجميل'
  WHEN 'car_services' THEN 'خدمات العربيات'
  WHEN 'delivery' THEN 'توصيل ونقل'
  WHEN 'education' THEN 'تعليم وحضانات'
  WHEN 'food' THEN 'مطاعم وأكل'
  WHEN 'games' THEN 'رياضة وخروجات'
  WHEN 'grocery' THEN 'بقالة وأكل'
  WHEN 'health' THEN 'دكاترة وصيدليات'
  WHEN 'home_services' THEN 'خدمات للبيت'
  WHEN 'homebiz' THEN 'شغل من البيت'
  WHEN 'services' THEN 'صنايعية وصيانة'
  WHEN 'shops' THEN 'محلات ومنتجات'
  ELSE name
END
WHERE id IN ('beauty','car_services','delivery','education','food','games','grocery','health','home_services','homebiz','services','shops');

UPDATE public.app_sections
SET name = CASE id
  WHEN 'beauty' THEN 'كوافير وتجميل'
  WHEN 'car_services' THEN 'خدمات العربيات'
  WHEN 'delivery' THEN 'توصيل ونقل'
  WHEN 'education' THEN 'تعليم وحضانات'
  WHEN 'food' THEN 'مطاعم وأكل'
  WHEN 'games' THEN 'رياضة وخروجات'
  WHEN 'grocery' THEN 'بقالة وأكل'
  WHEN 'health' THEN 'دكاترة وصيدليات'
  WHEN 'home_services' THEN 'خدمات للبيت'
  WHEN 'homebiz' THEN 'شغل من البيت'
  WHEN 'services' THEN 'صنايعية وصيانة'
  WHEN 'shops' THEN 'محلات ومنتجات'
  ELSE name
END,
description = CASE id
  WHEN 'beauty' THEN 'كوافير رجالي وحريمي ومراكز تجميل ومستحضرات عناية'
  WHEN 'car_services' THEN 'ميكانيكا وكهرباء وغسيل وصيانة وقطع غيار العربيات'
  WHEN 'delivery' THEN 'توصيل طلبات ومشاوير ونقل أغراض'
  WHEN 'education' THEN 'حضانات ودروس وتأسيس أطفال ولغات وتحفيظ وتدريب'
  WHEN 'food' THEN 'مطاعم وكافيهات ومخبوزات وحلويات وأكل بيتي'
  WHEN 'games' THEN 'جيم وملاعب وأكاديميات رياضية وأماكن ألعاب وخروجات'
  WHEN 'grocery' THEN 'سوبر ماركت وبقالة وخضار وفاكهة وجزار وأسماك وألبان وعطارة'
  WHEN 'health' THEN 'صيدليات وعيادات وتحاليل وأشعة وعلاج طبيعي وبيطري'
  WHEN 'home_services' THEN 'تنظيف ومغاسل وحدائق ومكافحة حشرات وخدمات بتتعمل في البيت'
  WHEN 'homebiz' THEN 'مشروعات من البيت وخياطة وتطريز وهدايا وأكل بيتي'
  WHEN 'services' THEN 'صنايعية وفنيين وسباكة وكهرباء ونجارة وتكييف وصيانة'
  WHEN 'shops' THEN 'محلات ملابس وأحذية وموبايلات وأدوات ومنتجات متنوعة'
  ELSE description
END
WHERE id IN ('beauty','car_services','delivery','education','food','games','grocery','health','home_services','homebiz','services','shops');

UPDATE public.business_subcategories
SET name = CASE id
  WHEN 'f37e2d7d-bb26-4479-9f11-524ff4b8c8fb' THEN 'حلاق رجالي'
  WHEN '5aa9c4ef-d368-4b1a-afd4-9a79757665ca' THEN 'كوافير حريمي'
  WHEN '5cd34204-6372-4374-a3dc-6cea259d6d49' THEN 'مراكز تجميل وعناية'
  WHEN 'd6989a0f-421b-4dc7-ac22-eaacb1d22630' THEN 'مكياج ومستحضرات تجميل'
  WHEN '042c41fc-bec3-4e75-8be1-cc0471805684' THEN 'زينة وإكسسوارات عربيات'
  WHEN 'ca5af0f9-5bf9-4aa2-b899-6bcef025d361' THEN 'غسيل وتلميع عربيات'
  WHEN '234ebdf5-6b43-4ba7-a88e-b74ba4fd7de9' THEN 'فحص عربيات'
  WHEN '26ce2f82-7d75-434c-a260-8b90265112df' THEN 'قطع غيار عربيات'
  WHEN '7875a333-04f9-4528-acfc-625675c8550c' THEN 'كهرباء عربيات'
  WHEN '85af964f-d2e9-4c38-ac8c-67c862319247' THEN 'مراكز صيانة عربيات'
  WHEN '5c9f03de-7667-46bd-bc39-7be980568b30' THEN 'ميكانيكا عربيات'
  WHEN 'a117a8bf-25f3-4cb8-bf20-ca1a93d35e5a' THEN 'توصيل طلبات'
  WHEN '9cd1b9fb-da6b-4175-a46c-afb7ee5dd563' THEN 'توصيل مشاوير'
  WHEN 'be7c6c5e-5589-4610-bf9d-8e2d70e7be5f' THEN 'نقل أغراض وعفش'
  WHEN '85dd2105-649c-4e11-88df-be6ffa44923e' THEN 'تأسيس أطفال'
  WHEN 'f0257465-ffdf-449d-9992-1795ae9d7350' THEN 'تحفيظ قرآن'
  WHEN '628b7d6a-128d-4790-afdb-2ca7aaee50ea' THEN 'تخاطب وتنمية مهارات'
  WHEN 'ff08a1ba-e659-4e86-85b2-6cb2523641fe' THEN 'كورسات وتدريب'
  WHEN 'c90587a9-45e8-46b3-a01f-86a8bc16572e' THEN 'حضانة أطفال'
  WHEN '2a6d8070-6426-46d9-8c29-fb924a3bd184' THEN 'دروس ومجموعات'
  WHEN '50126de3-790b-4a79-8411-b51a4f18683e' THEN 'تعليم لغات'
  WHEN '3676365e-c3a7-49f7-9358-16a775cd4680' THEN 'مراكز تعليمية'
  WHEN '287831f2-dfb0-4d54-8eeb-bbac6e9f41e7' THEN 'حلويات شرقي وغربي'
  WHEN '1778ecaa-70f4-43a8-bbfa-bd7820a464d7' THEN 'عصائر ومشروبات'
  WHEN '0312d8e0-0644-4e67-a16a-b7b3a30fa792' THEN 'كافيهات'
  WHEN '8c65ee80-7fab-4435-8d0e-c16bf52e9288' THEN 'مخابز ومخبوزات'
  WHEN '34da7f2c-defb-437e-9b68-ba37d5a4fd53' THEN 'مطاعم'
  WHEN 'e01e9c28-7743-497d-b60e-4eeccbe733ac' THEN 'أكل مجمد ونصف تسوية'
  WHEN 'c24b5487-f308-4f3e-b9f0-319720981a5e' THEN 'أكل بيتي'
  WHEN 'd266690a-e724-48f0-a91c-8883a85b6b23' THEN 'أكاديميات رياضية'
  WHEN '0426f1c2-8e13-439e-aa09-0cf3bdce39b2' THEN 'أماكن ألعاب وترفيه'
  WHEN '9f2858f0-2818-46a3-9836-75a7c007b3aa' THEN 'جيم ولياقة بدنية'
  WHEN '9d5cd23f-5e9d-4634-9a66-425c68ed9114' THEN 'محلات سمك'
  WHEN 'b4de2d40-b651-4831-9f1c-6fec4742c9b4' THEN 'ألبان وجبن'
  WHEN 'db5cf28c-0a4b-489a-a518-040e7e16ac4d' THEN 'جزارة ولحوم'
  WHEN '22fe8678-b223-46d9-a038-0d968c33ebfb' THEN 'خضار وفاكهة'
  WHEN '7e4cdb03-ba96-4189-97e5-c05c5dfc6f81' THEN 'فراخ ودواجن'
  WHEN '01efb463-08ea-4183-ba60-6f7df48d6126' THEN 'سوبر ماركت وبقالة'
  WHEN '5c99aad1-191d-4e48-9946-7e2b89d3f548' THEN 'عطارة وتوابل'
  WHEN 'b115cc13-ac5c-4173-b1f7-644fa624acc6' THEN 'دكاترة أطفال'
  WHEN 'f60d35f7-35a8-4988-85a7-9481e7f884d5' THEN 'دكاترة باطنة'
  WHEN 'a7f478ec-7760-4217-8ca8-9617735734c2' THEN 'معامل تحاليل'
  WHEN '5523bfab-fbc3-4c42-8278-0b3121a385ca' THEN 'تغذية علاجية'
  WHEN '0b92359b-47fa-409f-97ee-c0de1e7027ba' THEN 'دكاترة جلدية'
  WHEN '651aafa9-06b3-4c80-a144-eeef7ff86ae2' THEN 'صيدليات'
  WHEN 'a736e358-92cf-48cb-a8a6-43aeb3a93a2c' THEN 'مراكز علاج طبيعي'
  WHEN '8fc28786-dd8e-49a7-b611-0c1ede83ae12' THEN 'عيادات طبية'
  WHEN '98db21ae-0764-4da7-bc83-a84e22104bb8' THEN 'دكاترة أسنان'
  WHEN '78327947-a3f6-4064-a434-5e5cad4f1118' THEN 'عيادات بيطرية'
  WHEN '5fae33a0-d3e7-4438-aee7-42311c670466' THEN 'مراكز أشعة'
  WHEN 'e949a6c1-41ea-4614-8b65-61414c7b8c93' THEN 'دكاترة نسا وتوليد'
  WHEN 'afa30766-dcca-4612-af5a-1f4db63a7536' THEN 'تصوير فوتوغرافي'
  WHEN 'ef85249c-9405-4397-adde-d1997d85e9b5' THEN 'تنظيف بيوت ومكاتب'
  WHEN '269519fc-06de-48b8-b7f7-f10454bed33a' THEN 'تنسيق حدائق وزراعة'
  WHEN '28b7c82b-6a4a-4783-998b-48b5e42bdb14' THEN 'مغسلة وكي'
  WHEN 'c9f7513c-e08f-4d3d-b73d-f6fccbc807d0' THEN 'مكافحة حشرات'
  WHEN '1002b2b0-3691-4e64-8ca1-250027a0d3f9' THEN 'نقل عفش'
  WHEN '7a00fccc-26e3-4176-b1bc-fe01ba7dac5c' THEN 'تطريز وتفصيل'
  WHEN 'b3f725ca-f45b-4c38-9412-5c59424ff0db' THEN 'خياطة'
  WHEN '1fdd08ea-c5db-4a54-956a-5a854026f137' THEN 'طباعة وهدايا'
  WHEN 'c26406f0-35f3-43a8-a9bd-8e0e52172000' THEN 'منتجات معمولة في البيت'
  WHEN '6d4340c5-a5c5-4c99-a2c0-f6dcda0aec82' THEN 'هدايا وهاند ميد'
  WHEN 'c20e847c-1761-452a-9be1-b4cb1c0eb899' THEN 'أقفال ومفاتيح'
  WHEN '8a2493e0-b26c-4fdd-97ec-6f5c4d929ffb' THEN 'ألوميتال'
  WHEN '360c5fd2-8422-47a7-8ecd-b9345d01b678' THEN 'تصليح أحذية وشنط'
  WHEN '729a7a54-4aeb-4777-bbf8-c9657549f21b' THEN 'تكييف وتبريد'
  WHEN '9daddd68-77ef-4bc3-b650-3fd2f7a6175b' THEN 'نقاشة ودهانات'
  WHEN '92bc8f3a-38b5-45d2-8bf2-2845b6bed9a4' THEN 'سباكة'
  WHEN 'eeb1eebd-ab50-4b26-ae2f-34de10d43cd3' THEN 'صيانة أجهزة كهربائية'
  WHEN 'cf828718-5194-4027-8b72-e37b1e4aa7c0' THEN 'صيانة موبايلات وكمبيوتر'
  WHEN '0b343e67-c6d7-4b7d-8acd-3e7a9692bca3' THEN 'كهرباء'
  WHEN '6f68e12d-6b5c-4d0e-8c59-716e4e05fb9d' THEN 'نجارة'
  WHEN '4e3ebc7e-23fe-4664-801e-83504f1a6845' THEN 'محلات أحذية وشنط'
  WHEN 'f5fbd6e3-768f-40a4-b03c-f25b8f7882e8' THEN 'أدوات سباكة'
  WHEN '1ca62641-9578-435f-927e-9092282a592f' THEN 'أدوات كهربائية'
  WHEN '156c8442-1a8a-4c34-820b-09396023cc00' THEN 'أدوات منزلية'
  WHEN 'd76b2aa5-816e-44c2-8555-6bb5a5a35cbf' THEN 'زهور وهدايا'
  WHEN '92831c0e-932f-45eb-a541-11cab2e66625' THEN 'محلات ألعاب فيديو'
  WHEN '603f4fe1-cf7e-4187-b434-d408ab254a8e' THEN 'محلات ألعاب أطفال'
  WHEN '1b97b85d-6814-423b-927e-6d6f02122d7b' THEN 'مستلزمات حيوانات أليفة'
  WHEN '9597eca1-c586-44d6-b76e-b1a46e5ef72d' THEN 'مكتبات وأدوات مدرسية'
  WHEN 'c43460a5-12ef-48d3-b105-075b1f955c39' THEN 'ملابس'
  WHEN '9f9223d4-3852-4503-b43c-67d661596557' THEN 'موبايلات وإكسسوارات'
  ELSE name
END;

INSERT INTO public.business_subcategories(id,category_id,name,enabled) VALUES
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110001','food','فطار وسندوتشات',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110002','food','بيتزا وفطير',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110003','food','أكل شرقي وشعبي',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110004','food','بوفيه وتجهيز عزومات',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110005','grocery','مكسرات وتسالي',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110006','grocery','مياه ومشروبات',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110007','shops','أجهزة وإلكترونيات',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110008','shops','مستلزمات أطفال',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110009','shops','مستلزمات مكتبية',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110010','services','سمكرة ودوكو عربيات',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110011','services','فني دش وكاميرات',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110012','home_services','رعاية أطفال في البيت',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110013','home_services','رعاية كبار السن',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110014','home_services','تنظيف خزانات وتعقيم',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110015','health','تمريض منزلي',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110016','health','تحاليل منزلية',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110017','education','كورسات كمبيوتر',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110018','games','ملاعب وتأجير ملاعب',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110019','car_services','تغيير زيت وفلاتر',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110020','car_services','إنقاذ ونقل عربيات',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110021','food','فول وطعمية',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110022','food','مشويات',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110023','food','كشري وأكل شعبي',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110024','food','آيس كريم ومثلجات',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110025','food','كيتيرنج وتجهيز عزومات',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110026','beauty','عناية بالشعر',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110027','beauty','عناية بالبشرة',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110028','beauty','سبا ومساج',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110029','services','محاسب ومسك دفاتر',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110030','services','محامي واستشارات قانونية',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110031','services','تصميم جرافيك وطباعة وإعلانات',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110032','services','شبكات وإنترنت',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110033','services','فني أسانسير',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110034','home_services','تنظيف سجاد وموكيت',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110035','home_services','تنظيم مناسبات',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110036','home_services','تصوير مناسبات',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110037','education','تعليم برمجة',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110038','education','تعليم موسيقى',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110039','education','كورسات لغات',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110040','games','أكاديميات سباحة',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110041','games','ملاعب كرة قدم',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110042','shops','أدوات رياضية',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110043','shops','مستلزمات طبية',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110044','delivery','شحن طرود',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110045','car_services','إطارات وبطاريات',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110046','car_services','تلميع وتنظيف عربيات',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110047','homebiz','ديكور وهاند ميد',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110048','health','دكاترة مخ وأعصاب',true),
('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110049','health','مراكز أسنان',true),
ON CONFLICT (id) DO UPDATE SET category_id=EXCLUDED.category_id,name=EXCLUDED.name,enabled=EXCLUDED.enabled;

-- Secondary discovery placements: keep the primary category and add only genuinely related routes.
-- These are additive memberships; existing owner-selected placements are not removed.
INSERT INTO public.business_subcategory_directory_sections(subcategory_id,section_id) VALUES
 ('287831f2-dfb0-4d54-8eeb-bbac6e9f41e7','homebiz'),
 ('8c65ee80-7fab-4435-8d0e-c16bf52e9288','homebiz'),
 ('c24b5487-f308-4f3e-b9f0-319720981a5e','homebiz'),
 ('e01e9c28-7743-497d-b60e-4eeccbe733ac','homebiz'),
 ('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110025','homebiz'),
 ('01efb463-08ea-4183-ba60-6f7df48d6126','shops'),
 ('9d5cd23f-5e9d-4634-9a66-425c68ed9114','shops'),
 ('b4de2d40-b651-4831-9f1c-6fec4742c9b4','shops'),
 ('db5cf28c-0a4b-489a-a518-040e7e16ac4d','shops'),
 ('22fe8678-b223-46d9-a038-0d968c33ebfb','shops'),
 ('7e4cdb03-ba96-4189-97e5-c05c5dfc6f81','shops'),
 ('5c99aad1-191d-4e48-9946-7e2b89d3f548','shops'),
 ('1ca62641-9578-435f-927e-9092282a592f','services'),
 ('f5fbd6e3-768f-40a4-b03c-f25b8f7882e8','services'),
 ('7a00fccc-26e3-4176-b1bc-fe01ba7dac5c','shops'),
 ('b3f725ca-f45b-4c38-9412-5c59424ff0db','shops'),
 ('1fdd08ea-c5db-4a54-956a-5a854026f137','shops'),
 ('c26406f0-35f3-43a8-a9bd-8e0e52172000','shops'),
 ('6d4340c5-a5c5-4c99-a2c0-f6dcda0aec82','shops'),
 ('b6b8c8e1-5a72-4f21-9d5c-6b6d9c110047','shops')
ON CONFLICT DO NOTHING;

-- Ensure every existing activity is reachable through its primary directory section.
-- This is additive: existing directory memberships are retained.
INSERT INTO public.business_directory_sections(business_id,section_id)
SELECT b.id,b.category_id
FROM public.businesses b
JOIN public.app_sections s ON s.id=b.category_id AND s.is_enabled
WHERE b.deleted_at IS NULL
ON CONFLICT DO NOTHING;

-- Backfill newly valid secondary discovery placements for existing activities without deleting
-- any directory placement previously selected by an owner.
INSERT INTO public.business_directory_sections(business_id,section_id)
SELECT b.id,m.section_id
FROM public.businesses b
JOIN public.business_subcategory_directory_sections m ON m.subcategory_id=b.subcategory_id
JOIN public.app_sections s ON s.id=m.section_id AND s.is_enabled
WHERE b.deleted_at IS NULL
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.get_my_business_compliance_v1()
RETURNS TABLE(business_id uuid,business_name text,issue_codes text[])
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $function$
BEGIN
  PERFORM nargis_private.require_active_session();
  IF auth.uid() IS NULL OR NOT nargis_private.is_account_access_allowed(
    (SELECT auth.uid()),
    (SELECT NULLIF((SELECT auth.jwt())->>'session_id','')::uuid)
  ) THEN
    RAISE EXCEPTION 'active session required' USING ERRCODE='42501';
  END IF;

  RETURN QUERY
  WITH ranked AS (
    SELECT b.id,b.owner_id,b.name,b.category_id,b.subcategory_id,b.created_at,
      nargis_private.normalize_business_name_v1(b.name) AS normalized_name,
      row_number() OVER (
        PARTITION BY nargis_private.normalize_business_name_v1(b.name)
        ORDER BY b.created_at ASC,b.id ASC
      ) AS duplicate_rank
    FROM public.businesses b
    WHERE b.deleted_at IS NULL
  ), checked AS (
    SELECT r.*,
      b.description,b.public_phone,b.area_id,
      EXISTS(SELECT 1 FROM public.categories c WHERE c.id=r.category_id AND c.business_enabled) AS category_valid,
      EXISTS(SELECT 1 FROM public.business_subcategories s WHERE s.id=r.subcategory_id AND s.category_id=r.category_id AND s.enabled) AS specialty_valid,
      EXISTS(SELECT 1 FROM public.business_directory_sections d WHERE d.business_id=r.id AND d.section_id=r.category_id) AS directory_assignment_valid
    FROM ranked r
    JOIN public.businesses b ON b.id=r.id
  )
  SELECT c.id,c.name,
    array_remove(ARRAY[
      CASE WHEN c.duplicate_rank>1 THEN 'duplicate_name'::text END,
      CASE WHEN char_length(coalesce(c.name,''))>40 THEN 'name_too_long'::text END,
      CASE WHEN NOT c.specialty_valid THEN 'specialty_missing_or_inactive'::text END,
      CASE WHEN NOT c.category_valid THEN 'category_inactive'::text END,
      CASE WHEN char_length(coalesce(c.description,''))<5 OR char_length(coalesce(c.description,''))>500 THEN 'description_length_invalid'::text END,
      CASE WHEN coalesce(c.public_phone,'') !~ '^01[0125][0-9]{8}$' THEN 'phone_invalid'::text END,
      CASE WHEN c.area_id IS NULL OR c.area_id NOT IN ('n1','n2') THEN 'area_invalid'::text END,
      CASE WHEN NOT c.directory_assignment_valid THEN 'directory_assignment_missing'::text END
    ],NULL)::text[]
  FROM checked c
  WHERE c.owner_id=(SELECT auth.uid())
    AND (c.duplicate_rank>1 OR char_length(coalesce(c.name,''))>40 OR NOT c.specialty_valid OR NOT c.category_valid
      OR char_length(coalesce(c.description,''))<5 OR char_length(coalesce(c.description,''))>500
      OR coalesce(c.public_phone,'') !~ '^01[0125][0-9]{8}$'
      OR c.area_id IS NULL OR c.area_id NOT IN ('n1','n2') OR NOT c.directory_assignment_valid)
  ORDER BY c.created_at ASC,c.id ASC;
END
$function$;

REVOKE ALL ON FUNCTION public.get_my_business_compliance_v1() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_my_business_compliance_v1() TO authenticated;

COMMENT ON FUNCTION public.get_my_business_compliance_v1() IS
  'Returns only the caller-owned activities requiring correction. Duplicate-name priority is determined by oldest created_at then UUID; no other owner or activity identity is exposed.';
 THEN 'phone_invalid'::text END,
      CASE WHEN c.area_id NOT IN ('n1','n2') THEN 'area_invalid'::text END,
      CASE WHEN NOT c.directory_assignment_valid THEN 'directory_assignment_missing'::text END
    ],NULL)::text[]
  FROM checked c
  WHERE c.owner_id=(SELECT auth.uid())
    AND c.id IS NOT NULL
    AND (c.duplicate_rank>1 OR char_length(coalesce(c.name,''))>40 OR NOT c.specialty_valid OR NOT c.category_valid OR char_length(coalesce(c.description,''))<5 OR char_length(coalesce(c.description,''))>500 OR coalesce(c.public_phone,'') !~ '^01[0125][0-9]{8}
  ORDER BY c.created_at ASC,c.id ASC;
END
$function$;

REVOKE ALL ON FUNCTION public.get_my_business_compliance_v1() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_my_business_compliance_v1() TO authenticated;

COMMENT ON FUNCTION public.get_my_business_compliance_v1() IS
  'Returns only the caller-owned activities requiring correction. Duplicate-name priority is determined by oldest created_at then UUID; no other owner or activity identity is exposed.';
 OR c.area_id NOT IN ('n1','n2') OR NOT c.directory_assignment_valid)
  ORDER BY c.created_at ASC,c.id ASC;
END
$function$;

REVOKE ALL ON FUNCTION public.get_my_business_compliance_v1() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_my_business_compliance_v1() TO authenticated;

COMMENT ON FUNCTION public.get_my_business_compliance_v1() IS
  'Returns only the caller-owned activities requiring correction. Duplicate-name priority is determined by oldest created_at then UUID; no other owner or activity identity is exposed.';
