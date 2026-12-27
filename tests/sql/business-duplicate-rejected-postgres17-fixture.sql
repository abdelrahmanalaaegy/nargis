-- Disposable PostgreSQL 17 fixture for the rejected-activity duplicate policy.
-- This schema is isolated from production and contains only the objects used by the migration.
CREATE SCHEMA nargis_private;

CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;

CREATE OR REPLACE FUNCTION nargis_private.refresh_business_compliance_findings_v1()
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path=''
AS $$
  SELECT 0;
$$;
REVOKE ALL ON FUNCTION nargis_private.refresh_business_compliance_findings_v1() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION nargis_private.normalize_business_name_v1(p_name text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT regexp_replace(lower(btrim(coalesce(p_name, ''))), '\s+', ' ', 'g');
$$;

CREATE TABLE public.categories (
  id uuid PRIMARY KEY,
  business_enabled boolean NOT NULL
);

CREATE TABLE public.business_subcategories (
  id uuid PRIMARY KEY,
  category_id uuid NOT NULL,
  enabled boolean NOT NULL
);

CREATE TABLE public.businesses (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  owner_id uuid NOT NULL,
  status text NOT NULL,
  category_id uuid NOT NULL,
  subcategory_id uuid,
  created_at timestamptz NOT NULL,
  deleted_at timestamptz,
  description text,
  public_phone text,
  area_id text
);

CREATE TABLE public.business_directory_sections (
  business_id uuid NOT NULL,
  section_id uuid NOT NULL
);

CREATE TABLE nargis_private.business_compliance_findings (
  business_id uuid PRIMARY KEY,
  issue_codes text[] NOT NULL,
  checked_at timestamptz NOT NULL
);

CREATE TABLE nargis_private.business_compliance_scan_state (
  id boolean PRIMARY KEY,
  checked_at timestamptz NOT NULL,
  checked_activities integer NOT NULL,
  flagged_activities integer NOT NULL
);

INSERT INTO public.categories (id, business_enabled)
VALUES ('10000000-0000-0000-0000-000000000001', true);

INSERT INTO public.businesses
  (id, name, owner_id, status, category_id, created_at, description, public_phone, area_id)
VALUES
  ('20000000-0000-0000-0000-000000000001', 'Alpha Cafe', '30000000-0000-0000-0000-000000000001', 'rejected', '10000000-0000-0000-0000-000000000001', '2026-01-01T00:00:00Z', 'Valid description', '01012345678', 'n1'),
  ('20000000-0000-0000-0000-000000000002', 'Alpha Cafe', '30000000-0000-0000-0000-000000000002', 'approved', '10000000-0000-0000-0000-000000000001', '2026-01-02T00:00:00Z', 'Valid description', '01012345678', 'n1'),
  ('20000000-0000-0000-0000-000000000003', 'Beta Cafe', '30000000-0000-0000-0000-000000000003', 'approved', '10000000-0000-0000-0000-000000000001', '2026-01-01T00:00:00Z', 'Valid description', '01012345678', 'n1'),
  ('20000000-0000-0000-0000-000000000004', 'Beta Cafe', '30000000-0000-0000-0000-000000000004', 'pending', '10000000-0000-0000-0000-000000000001', '2026-01-02T00:00:00Z', 'Valid description', '01012345678', 'n1'),
  ('20000000-0000-0000-0000-000000000005', 'Gamma Cafe', '30000000-0000-0000-0000-000000000005', 'approved', '10000000-0000-0000-0000-000000000001', '2026-01-01T00:00:00Z', 'Valid description', '01012345678', 'n1'),
  ('20000000-0000-0000-0000-000000000006', 'Gamma Cafe', '30000000-0000-0000-0000-000000000006', 'suspended', '10000000-0000-0000-0000-000000000001', '2026-01-02T00:00:00Z', 'Valid description', '01012345678', 'n1'),
  ('20000000-0000-0000-0000-000000000007', 'Rejected activity with an intentionally overlong name', '30000000-0000-0000-0000-000000000007', 'rejected', '10000000-0000-0000-0000-000000000001', '2026-01-03T00:00:00Z', 'Valid description', '01012345678', 'n1');

INSERT INTO public.business_directory_sections (business_id, section_id)
SELECT id, category_id FROM public.businesses;

-- A stale duplicate finding must be removed when the rejected row is rescanned.
INSERT INTO nargis_private.business_compliance_findings (business_id, issue_codes, checked_at)
VALUES ('20000000-0000-0000-0000-000000000001', ARRAY['duplicate_name'], now());
