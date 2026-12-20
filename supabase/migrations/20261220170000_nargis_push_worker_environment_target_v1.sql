-- Resolve the scheduled push worker endpoint per Supabase environment.
-- Each project stores its own function URL in Vault; never let Production dispatch to Staging.
CREATE OR REPLACE FUNCTION nargis_growth_private.kick_push_worker_v1()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $function$
DECLARE
  worker_token text;
  worker_url text;
  request_id bigint;
BEGIN
  IF EXISTS (SELECT 1 FROM nargis_growth_private.push_config_v1)
     AND NOT EXISTS (
       SELECT 1
       FROM nargis_growth_private.push_jobs_v1
       WHERE available_at <= now()
         AND next_attempt <= now()
         AND attempts < 4
         AND (state='pending' OR (state='leased' AND lease_until <= now()))
     ) THEN
    RETURN NULL;
  END IF;

  SELECT decrypted_secret INTO worker_token
  FROM vault.decrypted_secrets
  WHERE name='nargis-smart-push-worker-v1';

  IF worker_token IS NULL THEN
    RAISE EXCEPTION 'worker token missing';
  END IF;

  SELECT decrypted_secret INTO worker_url
  FROM vault.decrypted_secrets
  WHERE name='nargis-smart-push-function-url-v1';

  IF worker_url IS NULL
     OR worker_url !~ '^https://[a-z0-9-]+[.]supabase[.]co/functions/v1/nargis-smart-push-v1$' THEN
    RAISE EXCEPTION 'push worker endpoint is not configured for this environment';
  END IF;

  SELECT net.http_post(
    url:=worker_url,
    headers:=jsonb_build_object(
      'Content-Type','application/json',
      'X-Nargis-Worker',worker_token
    ),
    body:='{}'::jsonb,
    timeout_milliseconds:=90000
  ) INTO request_id;

  RETURN request_id;
END
$function$;
