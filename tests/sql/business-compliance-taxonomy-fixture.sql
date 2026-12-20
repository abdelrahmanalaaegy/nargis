\set ON_ERROR_STOP on
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA nargis_private;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claims',true),''),'{}')::jsonb
$$;
CREATE OR REPLACE FUNCTION nargis_private.require_active_session() RETURNS void LANGUAGE plpgsql AS $$ BEGIN RETURN; END $$;
CREATE OR REPLACE FUNCTION nargis_private.is_account_access_allowed(uuid,uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT true $$;
CREATE OR REPLACE FUNCTION nargis_private.normalize_business_name_v1(p_name text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
 SELECT regexp_replace(lower(normalize(coalesce(p_name,''),NFKC)),'[[:space:][:punct:][:cntrl:]]+','','g')
$$;

CREATE TABLE public.categories(id text PRIMARY KEY,name text NOT NULL,business_enabled boolean NOT NULL);
CREATE TABLE public.app_sections(id text PRIMARY KEY,name text NOT NULL,description text NOT NULL,sort_order integer NOT NULL,is_enabled boolean NOT NULL);
CREATE TABLE public.business_subcategories(id uuid PRIMARY KEY,category_id text NOT NULL,name text NOT NULL,enabled boolean NOT NULL);
CREATE TABLE public.business_directory_sections(business_id uuid NOT NULL,section_id text NOT NULL,PRIMARY KEY(business_id,section_id));
CREATE TABLE public.business_subcategory_directory_sections(subcategory_id uuid NOT NULL,section_id text NOT NULL,PRIMARY KEY(subcategory_id,section_id));
CREATE TABLE public.businesses(
 id uuid PRIMARY KEY,owner_id uuid NOT NULL,name text NOT NULL,category_id text NOT NULL,
 subcategory_id uuid,description text,public_phone text,area_id text,created_at timestamptz NOT NULL DEFAULT now(),deleted_at timestamptz
);

INSERT INTO public.categories(id,name,business_enabled) VALUES
 ('beauty','تجميل',true),('car_services','سيارات',true),('delivery','توصيل',true),
 ('education','تعليم',true),('food','مطاعم',true),('games','ترفيه',true),
 ('grocery','بقالة',true),('health','صحة',true),('home_services','خدمات منزلية',true),
 ('homebiz','مشروعات منزلية',true),('services','صنايعية',true),('shops','محلات',true);
INSERT INTO public.app_sections(id,name,description,sort_order,is_enabled)
SELECT id,name,'وصف قديم',10,true FROM public.categories;
INSERT INTO public.business_subcategories(id,category_id,name,enabled) VALUES
 ('f37e2d7d-bb26-4479-9f11-524ff4b8c8fb','beauty','حلاقة رجالي',true),
 ('34da7f2c-defb-437e-9b68-ba37d5a4fd53','food','مطاعم',true),
 ('c43460a5-12ef-48d3-b105-075b1f955c39','shops','ملابس',true);
INSERT INTO public.business_subcategories(id,category_id,name,enabled) VALUES
 ('287831f2-dfb0-4d54-8eeb-bbac6e9f41e7','food','حلويات',true),
 ('8c65ee80-7fab-4435-8d0e-c16bf52e9288','food','مخبوزات',true),
 ('c24b5487-f308-4f3e-b9f0-319720981a5e','food','وجبات منزلية',true),
 ('e01e9c28-7743-497d-b60e-4eeccbe733ac','food','وجبات مجمدة',true),
 ('01efb463-08ea-4183-ba60-6f7df48d6126','grocery','سوبر ماركت',true),
 ('9d5cd23f-5e9d-4634-9a66-425c68ed9114','grocery','أسماك',true),
 ('b4de2d40-b651-4831-9f1c-6fec4742c9b4','grocery','ألبان وأجبان',true),
 ('db5cf28c-0a4b-489a-a518-040e7e16ac4d','grocery','جزارة',true),
 ('22fe8678-b223-46d9-a038-0d968c33ebfb','grocery','خضار وفاكهة',true),
 ('7e4cdb03-ba96-4189-97e5-c05c5dfc6f81','grocery','دواجن',true),
 ('5c99aad1-191d-4e48-9946-7e2b89d3f548','grocery','عطارة',true),
 ('1ca62641-9578-435f-927e-9092282a592f','shops','أدوات كهربائية',true),
 ('f5fbd6e3-768f-40a4-b03c-f25b8f7882e8','shops','أدوات سباكة',true),
 ('7a00fccc-26e3-4176-b1bc-fe01ba7dac5c','homebiz','تطريز وتفصيل',true),
 ('b3f725ca-f45b-4c38-9412-5c59424ff0db','homebiz','خياطة',true),
 ('1fdd08ea-c5db-4a54-956a-5a854026f137','homebiz','طباعة وهدايا',true),
 ('c26406f0-35f3-43a8-a9bd-8e0e52172000','homebiz','منتجات منزلية',true),
 ('6d4340c5-a5c5-4c99-a2c0-f6dcda0aec82','homebiz','هدايا وأعمال يدوية',true);
INSERT INTO public.businesses(id,owner_id,name,category_id,subcategory_id,description,public_phone,area_id,created_at,deleted_at) VALUES
 ('00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','مطعم النرجس','food','34da7f2c-defb-437e-9b68-ba37d5a4fd53','وصف مطعم صالح','01012345678','n1','2026-01-01T00:00:00Z',NULL),
 ('00000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','مطعم النرجس','food','34da7f2c-defb-437e-9b68-ba37d5a4fd53','وصف مطعم صالح','01012345678','n1','2026-02-01T00:00:00Z',NULL),
 ('00000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000002','اسم نشاط تجاري تجريبي طويل جدًا يتجاوز أربعين حرفًا بوضوح','shops','c43460a5-12ef-48d3-b105-075b1f955c39','وصف متجر صالح','01012345678','n1','2026-03-01T00:00:00Z',NULL),
 ('00000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000002','نشاط بدون تخصص','shops',NULL,'وصف نشاط صالح','01012345678','n1','2026-04-01T00:00:00Z',NULL),
 ('00000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000002','مطعم النرجس','food','34da7f2c-defb-437e-9b68-ba37d5a4fd53','سجل محذوف لا يملك الاسم','01012345678','n1','2025-01-01T00:00:00Z','2025-02-01T00:00:00Z',NULL);
