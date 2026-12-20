-- Expose a narrowly guarded first-owner bootstrap to authenticated sessions.
-- The private function remains the authority; the public wrapper only delegates.
CREATE OR REPLACE FUNCTION nargis_private.claim_first_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $function$
DECLARE
  uid uuid := auth.uid();
BEGIN
  PERFORM nargis_private.require_active_session();

  IF uid IS NULL OR NOT nargis_private.v5_verified_google(uid) THEN
    RETURN false;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM nargis_private.owner_invitation i
    JOIN public.admin_members a ON a.user_id=i.claimed_by
    WHERE i.singleton AND i.claimed_at IS NOT NULL AND i.claimed_by=uid
  ) THEN
    RETURN true;
  END IF;

  UPDATE nargis_private.owner_invitation i
  SET claimed_by=uid, claimed_at=now()
  WHERE i.singleton
    AND i.claimed_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM public.admin_members)
    AND EXISTS (
      SELECT 1 FROM auth.users u
      JOIN auth.identities identity ON identity.user_id=u.id
      WHERE u.id=uid
        AND lower(u.email)=i.email
        AND lower(i.email)='abdelrahmanalaaegy@gmail.com'
        AND u.email_confirmed_at IS NOT NULL
        AND identity.provider='google'
    );

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  INSERT INTO public.admin_members(user_id)
  VALUES(uid)
  ON CONFLICT DO NOTHING;

  RETURN true;
END
$function$;

CREATE OR REPLACE FUNCTION public.claim_first_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path=''
AS $function$
  SELECT nargis_private.claim_first_admin()
$function$;

REVOKE ALL ON FUNCTION public.claim_first_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.claim_first_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.claim_first_admin() TO authenticated;
