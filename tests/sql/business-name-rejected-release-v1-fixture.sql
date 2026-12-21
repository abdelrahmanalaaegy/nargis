-- Disposable PostgreSQL fixture for rejected-name release tests.
DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS nargis_private;
CREATE OR REPLACE FUNCTION auth.uid()
RETURNS uuid LANGUAGE sql STABLE
AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
CREATE TABLE public.businesses (
 id uuid PRIMARY KEY,
 name text NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','suspended')),
 deleted_at timestamptz
);

-- Normalizer is installed by the previous production migration.
CREATE OR REPLACE FUNCTION nargis_private.normalize_business_name_v1(p_name text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path=''
AS $$
 SELECT regexp_replace(
   regexp_replace(
     translate(lower(normalize(coalesce(p_name,''), NFKC)),'أإآٱؤئىةـ','ااااوييه'),
     U&'[\064B-\065F\0670]','','g'
   ),
   '[[:space:][:punct:][:cntrl:]]+','','g'
 );
$$;
