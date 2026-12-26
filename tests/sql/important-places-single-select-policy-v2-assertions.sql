\set ON_ERROR_STOP on

-- Runs after the active-session guard migration in isolated PostgreSQL 17.

-- Public visitors see active rows only.
RESET ROLE;
SET ROLE anon;
DO $block$
DECLARE active_count integer; inactive_count integer;
BEGIN
  SELECT count(*) INTO active_count FROM public.important_places WHERE is_active = true;
  SELECT count(*) INTO inactive_count FROM public.important_places WHERE is_active = false;
  IF active_count < 1 OR inactive_count <> 0 THEN
    RAISE EXCEPTION 'anonymous important-place visibility changed: active %, inactive %',active_count,inactive_count;
  END IF;
END
$block$;

-- A normal signed-in user also sees active rows only.
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',false);
SELECT set_config('request.jwt.claims','{"session_id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"}',false);
DO $block$
DECLARE active_count integer; inactive_count integer;
BEGIN
  SELECT count(*) INTO active_count FROM public.important_places WHERE is_active = true;
  SELECT count(*) INTO inactive_count FROM public.important_places WHERE is_active = false;
  IF active_count < 1 OR inactive_count <> 0 THEN
    RAISE EXCEPTION 'non-admin important-place visibility changed: active %, inactive %',active_count,inactive_count;
  END IF;
END
$block$;

-- An administrator can see inactive rows, and the guarded admin feed still works.
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
SELECT set_config('request.jwt.claims','{"session_id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"}',false);
DO $block$
DECLARE active_count integer; inactive_count integer; select_policies integer;
BEGIN
  SELECT count(*) INTO active_count FROM public.important_places WHERE is_active = true;
  SELECT count(*) INTO inactive_count FROM public.important_places WHERE is_active = false;
  SELECT count(*) INTO select_policies
  FROM pg_policies
  WHERE schemaname='public'
    AND tablename='important_places'
    AND 'authenticated'=ANY(roles)
    AND cmd IN ('SELECT','ALL');

  IF active_count < 1 OR inactive_count < 1 THEN
    RAISE EXCEPTION 'admin important-place visibility changed: active %, inactive %',active_count,inactive_count;
  END IF;
  IF select_policies <> 1 THEN
    RAISE EXCEPTION 'expected one authenticated SELECT policy, found %',select_policies;
  END IF;
  PERFORM * FROM public.important_places_admin_feed_v1();
  PERFORM public.important_place_save_v1(
    NULL,'school','مدرسة بعد توحيد السياسات','','عنوان اختبار',NULL,
    NULL,NULL,NULL,'[]'::jsonb,'',true,90
  );
END
$block$;

-- Authenticated direct writes remain blocked; only the guarded RPC can write.
DO $block$
BEGIN
  BEGIN
    INSERT INTO public.important_places(category,name,is_active)
    VALUES ('school','رفض كتابة مباشرة',true);
    RAISE EXCEPTION 'direct authenticated insert unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$block$;

RESET ROLE;
