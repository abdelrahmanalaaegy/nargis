# NARGIS performance evidence — one-page summary

Collected 2026-12-20 UTC from retained Supabase logs, read-only Staging SQL, GitHub history, and Cloudflare Pages deployment history. Staging only; Production read-only.

## What is established

- Dec 10–19 Cron baseline: **14,431 runs, 94 failures, 164 runs >1s, 66 abnormal episodes, 124.787 estimated episode-span minutes**.
- Dec 14 alone accounts for 60/94 failures, 90/164 slow runs, and 30/66 episodes. Both the all-days and Dec-14-excluded weekly baselines and thresholds are in `baseline-weekly-comparison.md`.
- The 26 SQLSTATE 57014 records from Dec 19 13:05–13:08 are all server-side statement timeouts: `event_message` is `canceling statement due to statement timeout` for 26/26. User-request cancellations: 0; other messages: 0. All are client-backend ERRORs (24 BIND, 2 SELECT). `parsed.message` is empty; the full text is in top-level `event_message`.
- In the six-minute incident window, Edge logged 226 requests: 220 HTTP 200, 6 HTTP 405, and 0 HTTP 5xx. The 30 slowest Edge requests on Dec 19 all returned 200.
- The six selected Edge histogram windows contain 694 requests: 688 2xx, 6 4xx, and 0 5xx. Windows: 07:18–07:23, 08:57–09:01, 12:27–12:30, 12:48–12:51, 13:03–13:10, and 13:46–13:50 UTC. Four requests fall in 7.5–8.0s; all four are HTTP 200. Two share the exact minute with 57014 at 13:05 and 13:07; two are adjacent-minute pairs (12:27 request/12:28 Postgres, 13:47 request/13:48 Postgres). No request IDs permit a join.
- The Cron episode CSV contains **four** Dec 19 Cron episodes; the separate Postgres evidence contains **six** Dec 19 SQLSTATE clusters. They are kept distinct in the correlation report.
- The change-correlation report covers the ten longest Cron episodes and all six Dec 19 SQLSTATE clusters. It includes main commits, Production/Preview Pages deployments, the four-function Staging inventory, all 63 migration versions grouped by day, and hourly counts for new `businesses`, `catalog_items`, and `auth.users`. No migration fell within ±30 minutes of a selected window. Temporal overlap is not causal proof.

## Application resilience changes on this branch

- `merchant_metrics`: explicit ready/error state; zero only on a successful empty result; “تعذر تحميل الإحصاءات” and a metrics-only retry on failure/timeout.
- `roleHomeCache`: identity-scoped five-minute freshness; stale data is retained on refresh failure with “تعذر التحديث” and manual retry.
- Notification bell: 60 → 120 → 240 → 300 second adaptive backoff for slow/failing requests; stop after three consecutive failures; resume on focus, session change, or manual retry. Existing pause while hidden or on the notifications screen remains.
- Public-list SWR is wired only to home/explore behind `window.__NARGIS_FEATURE_FLAGS__.publicListSWR`; the flag is **false unless explicitly set true**. SWR is not enabled.

## What is not established

- Postgres-to-Edge request mapping and why no Edge 5xx appears despite confirmed server statement timeouts.
- Historical Edge Function deployment history beyond current `updated_at` metadata.
- A complete historical CPU/memory/IO baseline. Dashboard Reports screenshots remain necessary.
- Any causal link between a deployment, commit, migration, user activity, and freeze episode.

## Key evidence and runbooks

- `incident-57014-message-limitations.md`
- `incident-57014-edge-reconciliation.csv`
- `incident-edge-top30-20261219.csv`
- `incident-edge-window-histogram-20261219.csv`
- `incident-change-correlation-20261210-20261219.md`
- `baseline-weekly-comparison.md`
- `docs/runbooks/nargis-compute-trial.md`

## Merge and experiment gates

- Keep PR #113 Draft until the exact current HEAD has completed PR CI, Security Baseline, Progressive App Shell, and Quality isolated acceptance successfully. A green result on an older SHA does not carry forward.
- Thumbnails remain a merge blocker; the current local artwork fallback is temporary until the approved Storage-path migration/backfill is verified.
- No verified backup is recorded. The Compute runbook requires an actual backup, a restore/verification record, explicit `تم الـ backup`, exact cost approval, a low-traffic window, and at least seven complete comparable days.
- No Staging writes/migrations, Production changes, timeout changes, Cron deletion, Compute changes, merge, or manual deployment were performed. Cloudflare created Preview records for the branch on all three Pages projects with stage status `idle`; no successful Preview or Production deployment exists for the current HEAD.
