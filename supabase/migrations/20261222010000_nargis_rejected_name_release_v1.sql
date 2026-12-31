-- Release rejected activity names from global uniqueness reservations.
-- Rejected submissions remain in the audit history but do not block a new submission.
-- Pending, approved, and suspended non-deleted activities continue to reserve names.

DROP INDEX IF EXISTS public.businesses_name_normalized_v1_idx;
CREATE INDEX businesses_name_normalized_v1_idx
  ON public.businesses (nargis_private.normalize_business_name_v1(name))
  WHERE deleted_at IS NULL AND status <> 'rejected';

CREATE OR REPLACE FUNCTION nargis_private.enforce_global_business_name_v1()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $$
DECLARE
  normalized_name text;
BEGIN
  IF NEW.deleted_at IS NOT NULL OR NEW.status = 'rejected' THEN
    RETURN NEW;
  END IF;

  -- A rejected row becoming active must be checked even if its name did not change.
  IF TG_OP='UPDATE'
     AND OLD.deleted_at IS NULL
     AND OLD.status <> 'rejected'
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
      AND b.status <> 'rejected'
      AND nargis_private.normalize_business_name_v1(b.name)=normalized_name
  ) THEN
    RAISE EXCEPTION 'business name already registered'
      USING ERRCODE='23505',
            CONSTRAINT='businesses_name_unique_global';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS businesses_global_name_unique_v1 ON public.businesses;
CREATE TRIGGER businesses_global_name_unique_v1
  BEFORE INSERT OR UPDATE OF name, deleted_at, status ON public.businesses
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
      AND b.status <> 'rejected'
      AND nargis_private.normalize_business_name_v1(b.name)=normalized_name
  );
END;
$$;

COMMENT ON FUNCTION public.check_business_name_available_v1(text,uuid) IS
  'Returns whether a normalized name is available. Rejected and soft-deleted activities do not reserve names; matching records are never disclosed.';
