-- DRAFT ONLY — DO NOT APPLY BEFORE EXPLICIT BACKUP CONFIRMATION ("تم الـ backup").
-- Read-only evidence at drafting time: 14,423 rows, 2,712 kB total,
-- oldest 2026-12-10 UTC; latest 2026-12-19 UTC; no retention job found.
-- This candidate deletes at most 500 old rows per invocation. It is intentionally
-- NOT scheduled here. Review cron permissions, retention policy, and rollback plan first.
-- No DROP/TRUNCATE, no schema removal, no timeout changes.

CREATE OR REPLACE FUNCTION nargis_growth_private.cleanup_cron_job_run_details_v1()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $draft$
DECLARE
  deleted_count integer;
BEGIN
  WITH batch AS (
    SELECT ctid
    FROM cron.job_run_details
    WHERE start_time < now() - interval '3 days'
    ORDER BY start_time
    LIMIT 500
  )
  DELETE FROM cron.job_run_details d
  USING batch
  WHERE d.ctid = batch.ctid;

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END
$draft$;

-- Proposed schedule only after backup and review:
-- SELECT cron.schedule(
--   'nargis-cron-history-retention-v1',
--   '17 3 * * *',
--   'SELECT nargis_growth_private.cleanup_cron_job_run_details_v1();'
-- );
--
-- Expected impact: bounded cleanup of historical run metadata; one daily call
-- removes at most 500 rows, so backlog catch-up time depends on backlog size.
-- Measure before/after: relation bytes, row count, dead tuples, DELETE duration,
-- WAL bytes, and API p95 during a quiet window. Do not run on Staging now.
