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
 ('01efb463-08ea-4183-ba60-6f7df48d6126','grocery','سوبر ماركت',true),
 ('c43460a5-12ef-48d3-b105-075b1f955c39','shops','ملابس',true);
INSERT INTO public.businesses(id,owner_id,name,category_id,subcategory_id,description,public_phone,area_id,created_at) VALUES
 ('00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','مطعم النرجس','food','34da7f2c-defb-437e-9b68-ba37d5a4fd53','وصف مطعم صالح','01012345678','n1','2026-01-01T00:00:00Z'),
 ('00000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','مطعم النرجس','food','34da7f2c-defb-437e-9b68-ba37d5a4fd53','وصف مطعم صالح','01012345678','n1','2026-02-01T00:00:00Z'),
 ('00000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000002','اسم نشاط تجاري تجريبي طويل جدًا يتجاوز أربعين حرفًا بوضوح','shops','c43460a5-12ef-48d3-b105-075b1f955c39','وصف متجر صالح','01012345678','n1','2026-03-01T00:00:00Z'),
 ('00000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000002','نشاط بدون تخصص','shops',NULL,'وصف نشاط صالح','01012345678','n1','2026-04-01T00:00:00Z');
