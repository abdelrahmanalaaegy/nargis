-- Global business-name uniqueness.
-- This migration reserves normalized activity names across every account and area.
-- Existing rows are not rewritten or deleted; existing duplicate groups should be audited
-- separately. A matching row blocks new registrations and name changes across all accounts.

CREATE OR REPLACE FUNCTION nargis_private.normalize_business_name_v1(p_name text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path=''
AS $$
  SELECT regexp_replace(
    regexp_replace(
      translate(
        lower(normalize(coalesce(p_name,''), NFKC)),
        'أإآٱؤئىةـ',
        'ااااوييه'
      ),
      U&'[\064B-\065F\0670]',
      '',
      'g'
    ),
    '[[:space:][:punct:][:cntrl:]]+',
    '',
    'g'
  );
$$;

REVOKE ALL ON FUNCTION nargis_private.normalize_business_name_v1(text)
  FROM PUBLIC, anon, authenticated;

CREATE INDEX IF NOT EXISTS businesses_name_normalized_v1_idx
  ON public.businesses (nargis_private.normalize_business_name_v1(name))
  WHERE deleted_at IS NULL;

CREATE OR REPLACE FUNCTION nargis_private.enforce_global_business_name_v1()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $$
DECLARE
  normalized_name text;
BEGIN
  IF NEW.deleted_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP='UPDATE' AND OLD.deleted_at IS NULL
     AND NEW.name IS NOT DISTINCT FROM OLD.name THEN
    RETURN NEW;
  END IF;

  normalized_name := nargis_private.normalize_business_name_v1(NEW.name);
  IF char_length(normalized_name)<2 THEN
    RAISE EXCEPTION 'business name is too short after normalization'
      USING ERRCODE='22023';
  END IF;

  -- Serialize concurrent registrations of the same normalized name.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(normalized_name, 20261220)
  );

  IF EXISTS (
    SELECT 1
    FROM public.businesses b
    WHERE b.id IS DISTINCT FROM NEW.id
      AND b.deleted_at IS NULL
      AND nargis_private.normalize_business_name_v1(b.name)=normalized_name
  ) THEN
    RAISE EXCEPTION 'business name already registered'
      USING ERRCODE='23505',
            CONSTRAINT='businesses_name_unique_global';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION nargis_private.enforce_global_business_name_v1()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS businesses_global_name_unique_v1 ON public.businesses;
CREATE TRIGGER businesses_global_name_unique_v1
  BEFORE INSERT OR UPDATE OF name, deleted_at ON public.businesses
  FOR EACH ROW
  EXECUTE FUNCTION nargis_private.enforce_global_business_name_v1();

CREATE OR REPLACE FUNCTION public.check_business_name_available_v1(
  p_name text,
  p_exclude_business_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path=''
AS $$
DECLARE
  normalized_name text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE='42501';
  END IF;

  normalized_name := nargis_private.normalize_business_name_v1(p_name);
  IF char_length(normalized_name)<2 THEN
    RETURN true;
  END IF;

  RETURN NOT EXISTS (
    SELECT 1
    FROM public.businesses b
    WHERE b.id IS DISTINCT FROM p_exclude_business_id
      AND b.deleted_at IS NULL
      AND nargis_private.normalize_business_name_v1(b.name)=normalized_name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_business_name_available_v1(text,uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_business_name_available_v1(text,uuid)
  TO authenticated;

COMMENT ON FUNCTION public.check_business_name_available_v1(text,uuid) IS
  'Returns only whether a normalized activity name is available; it never reveals the matching business or its owner.';
