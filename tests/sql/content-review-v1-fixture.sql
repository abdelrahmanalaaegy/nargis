\set ON_ERROR_STOP on
CREATE EXTENSION IF NOT EXISTS pgcrypto;
DO $roles$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
END
$roles$;

CREATE SCHEMA IF NOT EXISTS nargis_private;
DO $auth_fixture$
BEGIN
 IF to_regclass('auth.users') IS NULL OR to_regprocedure('auth.uid()') IS NULL THEN
  RAISE EXCEPTION 'Supabase auth schema is required for this isolated test';
 END IF;
END
$auth_fixture$;
INSERT INTO auth.users(id,aud,role,email,encrypted_password,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
VALUES
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','authenticated','authenticated','review-owner@example.test','','{}'::jsonb,'{}'::jsonb,now(),now()),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','authenticated','authenticated','review-admin@example.test','','{}'::jsonb,'{}'::jsonb,now(),now()),
 ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','authenticated','authenticated','review-other@example.test','','{}'::jsonb,'{}'::jsonb,now(),now())
ON CONFLICT(id) DO NOTHING;
CREATE OR REPLACE FUNCTION nargis_private.require_active_session() RETURNS void
LANGUAGE plpgsql AS $require_session$ BEGIN IF auth.uid() IS NULL THEN RAISE EXCEPTION 'active session required' USING ERRCODE='42501'; END IF; END $require_session$;

CREATE TABLE public.areas(id text PRIMARY KEY,name text NOT NULL);
INSERT INTO public.areas VALUES ('n1','النرجس 1'),('n2','النرجس 2');
CREATE TABLE public.categories(id text PRIMARY KEY,name text,business_enabled boolean NOT NULL DEFAULT true);
INSERT INTO public.categories VALUES ('shops','محلات',true),('food','مطاعم',true);
CREATE TABLE public.business_subcategories(id uuid PRIMARY KEY,category_id text NOT NULL REFERENCES public.categories(id),name text NOT NULL,enabled boolean NOT NULL DEFAULT true);
INSERT INTO public.business_subcategories VALUES ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','shops','متاجر',true);
CREATE TABLE public.app_sections(id text PRIMARY KEY,name text NOT NULL,is_enabled boolean NOT NULL DEFAULT true);
INSERT INTO public.app_sections VALUES ('shops','محلات',true),('food','مطاعم',true);
CREATE TABLE public.business_subcategory_directory_sections(subcategory_id uuid NOT NULL REFERENCES public.business_subcategories(id),section_id text NOT NULL REFERENCES public.app_sections(id),PRIMARY KEY(subcategory_id,section_id));
INSERT INTO public.business_subcategory_directory_sections VALUES ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','food');
CREATE TABLE public.business_directory_sections(business_id uuid NOT NULL,section_id text NOT NULL,PRIMARY KEY(business_id,section_id));
CREATE TABLE public.profiles(id uuid PRIMARY KEY REFERENCES auth.users(id),display_name text NOT NULL);
INSERT INTO public.profiles VALUES
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','تاجر الاختبار'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','مراجع الاختبار'),
 ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','تاجر آخر');
CREATE TABLE public.admin_members(user_id uuid PRIMARY KEY REFERENCES auth.users(id));
INSERT INTO public.admin_members VALUES ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

CREATE TABLE public.businesses(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES auth.users(id),
 name text NOT NULL,description text NOT NULL,category_id text NOT NULL REFERENCES public.categories(id),
 subcategory_id uuid REFERENCES public.business_subcategories(id),area_id text NOT NULL REFERENCES public.areas(id),
 public_phone text NOT NULL,contact_consent boolean NOT NULL,
 public_location text,hours_text text,service_mode text NOT NULL DEFAULT 'contact',
 social_links jsonb NOT NULL DEFAULT '{}'::jsonb,mall_place_id uuid,
 status text NOT NULL DEFAULT 'approved',deleted_at timestamptz,review_reason text,
 review_revision bigint NOT NULL DEFAULT 1,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.offers(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL REFERENCES public.businesses(id),
 title text NOT NULL,description text NOT NULL,price numeric(12,2) NOT NULL,old_price numeric(12,2),
 starts_at timestamptz NOT NULL,ends_at timestamptz,until_sold_out boolean NOT NULL DEFAULT false,
 status text NOT NULL DEFAULT 'approved',merchant_deleted_at timestamptz,
 merchant_enabled boolean NOT NULL DEFAULT true,review_reason text,review_revision bigint NOT NULL DEFAULT 1
);
CREATE TABLE public.entity_photos(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid,post_id uuid,
 photo_kind text,image_b64 text NOT NULL,status text NOT NULL DEFAULT 'approved',
 review_reason text,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.listing_photos_v5(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),catalog_id uuid UNIQUE,offer_id uuid UNIQUE,
 image_b64 text NOT NULL,status text NOT NULL DEFAULT 'approved',review_reason text,
 review_revision bigint NOT NULL DEFAULT 1,check(num_nonnulls(catalog_id,offer_id)=1)
);
CREATE TABLE nargis_private.catalog_item_auto_review_audit(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,catalog_item_id uuid NOT NULL,business_id uuid NOT NULL,
 decision text NOT NULL,reason_code text,reason text,engine_version text NOT NULL,actor_id uuid,created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION nargis_private.test_bump_review_revision()
RETURNS trigger LANGUAGE plpgsql AS $bump_revision$
BEGIN NEW.review_revision:=OLD.review_revision+1; RETURN NEW; END
$bump_revision$;
CREATE TRIGGER test_business_review_revision BEFORE UPDATE ON public.businesses
FOR EACH ROW EXECUTE FUNCTION nargis_private.test_bump_review_revision();
CREATE TRIGGER test_offer_review_revision BEFORE UPDATE ON public.offers
FOR EACH ROW EXECUTE FUNCTION nargis_private.test_bump_review_revision();

CREATE OR REPLACE FUNCTION nargis_private.test_review_reason_guard()
RETURNS trigger LANGUAGE plpgsql AS $review_reason_guard$
BEGIN
 IF NEW.status IS DISTINCT FROM OLD.status THEN
  IF NEW.status='rejected' THEN
   IF NOT EXISTS(SELECT 1 FROM public.admin_members WHERE user_id=auth.uid())
     OR NEW.review_reason IS NULL OR char_length(btrim(NEW.review_reason))<5 THEN
    RAISE EXCEPTION 'valid admin rejection reason required' USING ERRCODE='42501';
   END IF;
  ELSE
   NEW.review_reason:=NULL;
  END IF;
 ELSIF NEW.review_reason IS DISTINCT FROM OLD.review_reason THEN
  RAISE EXCEPTION 'review reason changes require a status transition' USING ERRCODE='42501';
 END IF;
 RETURN NEW;
END
$review_reason_guard$;
CREATE TRIGGER test_business_review_reason_guard BEFORE UPDATE ON public.businesses
FOR EACH ROW EXECUTE FUNCTION nargis_private.test_review_reason_guard();
CREATE TRIGGER test_offer_review_reason_guard BEFORE UPDATE ON public.offers
FOR EACH ROW EXECUTE FUNCTION nargis_private.test_review_reason_guard();

INSERT INTO public.businesses(id,owner_id,name,description,category_id,subcategory_id,area_id,public_phone,contact_consent,status)
VALUES ('10000000-0000-4000-8000-000000000001','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
 'نشاط منشور','وصف النشاط الحالي','shops','dddddddd-dddd-4ddd-8ddd-dddddddddddd','n1','01012345678',true,'approved');
INSERT INTO public.business_directory_sections VALUES ('10000000-0000-4000-8000-000000000001','shops');
INSERT INTO public.entity_photos(business_id,photo_kind,image_b64,status)
VALUES ('10000000-0000-4000-8000-000000000001','cover','UklGRlIAAABXRUJQVlA4','approved');

INSERT INTO public.offers(id,business_id,title,description,price,starts_at,ends_at,status)
VALUES ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',
 'عرض منشور','وصف عرض حالي',50,now()-interval '1 hour',now()+interval '1 day','approved');
INSERT INTO public.listing_photos_v5(offer_id,image_b64,status)
VALUES ('20000000-0000-4000-8000-000000000001','UklGRlIAAABXRUJQVlA4','approved');
