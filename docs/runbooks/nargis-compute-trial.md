# Staging Compute trial — approval-gated runbook (DO NOT EXECUTE)

## Hard prerequisites
1. Owner manually creates a current backup and verifies that it can be restored. Do not proceed until the owner explicitly writes: **"تم الـ backup"**.
2. Owner explicitly approves the exact Compute tier and its price/cost period. No inferred or blanket cost approval.
3. Choose a low-traffic UTC window and announce a short maintenance window to testers.
4. Confirm this is the Staging project only (`tvjghotcgsdzafnkeudn`). Production remains read-only.
5. Capture the pre-change Dashboard Reports and the 48-hour pre-change metrics baseline. No migrations, SQL writes, or code changes during the trial.

## Expected impact
Changing Compute can restart/reprovision the database instance and terminate existing database connections. Plan for a short interruption / connection resets; the exact duration is provider- and operation-dependent and is not guaranteed. During the change, the app may show temporary loading failures. Do not repeatedly refresh or generate extra traffic. Use normal bounded retries and show a clear temporary-unavailable message. Do not write user content while the database is unavailable; allow the user to retry explicitly after recovery. Do not silently convert failed requests into empty data.

## 48-hour measurement protocol
- Start timestamp in UTC immediately after the new tier reports healthy.
- Keep app code, DB schema, schedules, timeouts, and test traffic unchanged.
- Run the local collector at 60 seconds (or 30–60 seconds if explicitly selected) for the full 48 hours.
- Capture Supabase Dashboard Reports for CPU, memory, disk IO/IO budget, database connections, and any available pool metrics.
- Keep the same Edge endpoint/minute aggregates and Cron daily counters. No load test against Staging.
- Compare like-for-like active windows; record request counts and p50/p95/p99, not only averages.
- Apply guardrails in `docs/perf-evidence/baseline-daily.md`: zero Cron failures/startup timeouts; <=13 Cron runs >1s per 48h; <=2 episodes; no >10s episode; Edge p95 <=500ms overall and no key endpoint minute-p95 >2s; 0 application-route 5xx.
- If usage is materially different from baseline, mark comparison inconclusive rather than claiming improvement.

## Rollback
- If the instance remains unhealthy, resource graphs do not improve, app error rate rises, or cost exceeds the approved amount, stop the trial.
- Owner approves rollback explicitly. Restore the previous Compute tier on Staging only, expecting another possible restart/connection interruption.
- Verify health, connections, Cron execution, and app read paths after rollback. Do not change schema or timeouts to compensate.
- Record exact tier, start/end UTC, billed cost, interruption duration, and before/after metrics.

## Authority
This document is a plan only. It does not authorize a Compute change. The assistant must not decide to upgrade or roll back without explicit owner approval.
