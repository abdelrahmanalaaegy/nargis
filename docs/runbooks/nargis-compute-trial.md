# Staging Compute trial — approval-gated runbook (DO NOT EXECUTE)

## Hard prerequisites

1. **Verify an actual backup exists before the trial.** Record project ref, backup timestamp (UTC), method, artifact location, and verification result.
2. Owner must explicitly write **"تم الـ backup"** after the backup check. This phrase is not inferred from a plan or a screenshot alone.
3. Owner explicitly approves the exact Compute tier and price/cost period. No inferred or blanket cost approval.
4. Choose a low-traffic UTC window and announce a short maintenance window to testers.
5. Confirm this is the Staging project only (`tvjghotcgsdzafnkeudn`). Production remains read-only.
6. No migrations, SQL writes, schema changes, schedule changes, code changes, or timeout changes during the trial.

## Backup method A — Supabase CLI logical dump

Use a protected local environment and a connection string from the Dashboard Connect panel. Do not paste the connection string or password into chat, commit it, or write it to a repository file. Prefer a session-pooler connection string when direct IPv6 connectivity is unavailable.

The current CLI reference supports `--remote=<db-url>`; legacy `--db-url` flags are deprecated/removed in newer CLI versions. Create separate role, schema, and data dumps:

```sh
supabase db dump --remote="$SUPABASE_DB_URL" -f roles.sql --role-only
supabase db dump --remote="$SUPABASE_DB_URL" -f schema.sql
supabase db dump --remote="$SUPABASE_DB_URL" -f data.sql --data-only --use-copy -x "storage.buckets_vectors" -x "storage.vector_indexes"
sha256sum roles.sql schema.sql data.sql > SHA256SUMS
sha256sum -c SHA256SUMS
```

Verification requirements:
- All expected files exist and are non-empty; checksums verify.
- Restore the dump into an isolated disposable local/temporary database, never into Production or the current Staging project, and verify core application tables and representative row counts.
- Record the restore test date, target, and outcome.

Security requirements:
- Treat every dump as sensitive production-like data. Encrypt it at rest, restrict access to the owner/operators who need it, keep it outside the repository and public/shared folders, and securely remove temporary plaintext copies after verification.
- Never paste dump contents, credentials, or connection strings into chat or commit them to Git.


**Important scope limit:** Supabase documents that `supabase db dump` excludes Supabase-managed schemas such as `auth` and `storage` (and extension schemas). It is therefore a logical backup of the included application schemas, not a complete Supabase project backup. It does not include Storage object bytes. If Auth users or Storage objects must be recoverable for this trial, the CLI dump alone is insufficient; use the Dashboard backup route below and separately preserve Storage objects as required.

## Backup method B — Supabase Pro daily backup in Dashboard

- This route requires a project on the Pro plan (or higher); do not upgrade the current project or incur a cost as part of this runbook.
- The current Staging project is on the Free plan, so a Pro daily backup must not be assumed to exist. This option remains unavailable unless the owner separately approves a plan change and a completed backup is actually visible in the Dashboard before the trial.
- Open **Database → Backups** in the Staging Dashboard.
- Confirm a completed daily backup entry exists for the correct Staging project and that its timestamp is later than the pre-trial checkpoint and earlier than the planned Compute change.
- Record the displayed backup timestamp and status. A missing, pending, or failed entry does not satisfy the prerequisite.
- If the backup is being relied on for full recovery, confirm the restore process and separately account for Storage object bytes; Supabase notes that Database backups do not include Storage API objects.

## Expected impact

Changing Compute can restart/reprovision the database instance and terminate existing database connections. Plan for a temporary interruption / connection resets; the exact duration is provider- and operation-dependent and is not guaranteed. During the change, the app may show temporary loading failures. Do not repeatedly refresh or generate extra traffic. Use normal bounded retries and show a clear temporary-unavailable message. Do not write user content while the database is unavailable; allow the user to retry explicitly after recovery. Do not silently convert failed requests into empty data.

## Seven-day minimum measurement protocol

- **Minimum duration: 7 consecutive complete UTC days** after the new tier reports healthy. A quiet 24-hour period is not a success signal.
- Keep app code, DB schema, schedules, timeouts, and test traffic unchanged.
- Capture Dashboard Reports for CPU, memory, disk IO/IO budget, database connections, and available pool metrics. Keep the local collector at 60 seconds if it has been separately approved and configured.
- Keep the same Edge endpoint/minute aggregates and Cron daily counters. No load test against Staging.
- Compare both baseline variants in `docs/perf-evidence/baseline-weekly-comparison.md`.
- Overall pass requires, for the full 7-day window: **zero Cron failures/startup timeouts; no more than 12 runs >1s; no more than 5 episodes; no more than 8 estimated freeze minutes**, and at least 80% of expected Cron volume (about 8,081 runs). Report the all-10-day and excluding-Dec-14 comparisons separately.
- If the week is quiet, has insufficient Cron volume, has material traffic/schedule differences, or the collector/Reports evidence is incomplete, mark the outcome **inconclusive**. Never declare success from a single quiet day.
- Edge p95 remains a supporting metric until a complete comparable Edge baseline exists; do not claim baseline-derived improvement from the partial Dec 19 sample.

## Rollback

- If the instance remains unhealthy, resource graphs do not improve, app error rate rises, or cost exceeds the approved amount, stop the trial.
- Owner approves rollback explicitly. Restore the previous Compute tier on Staging only, expecting another possible restart/connection interruption.
- Verify health, connections, Cron execution, and app read paths after rollback. Do not change schema or timeouts to compensate.
- Record exact tier, start/end UTC, billed cost, interruption duration, and before/after metrics.

## Authority

This document is a plan only. It does not authorize a Compute change. The assistant must not decide to upgrade or roll back without explicit owner approval.

## Provider references

- [Supabase CLI — db dump](https://supabase.com/docs/reference/cli/supabase-db-dump): `--remote`, role/schema/data dump options, and managed-schema exclusions.
- [Supabase database backups](https://supabase.com/docs/guides/platform/backups): plan-dependent daily backups and backup/restore behavior.
- [Supabase backups FAQ](https://supabase.com/docs/guides/platform/backups#what-is-not-included-in-database-backups): Storage API object bytes are not included in database backups.
