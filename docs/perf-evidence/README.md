# NARGIS performance evidence — one-page summary

Collected 2026-12-20 UTC from retained Supabase logs, read-only Staging SQL, GitHub history, and Cloudflare Pages deployment history. Staging only; Production read-only.

## What is established

- Dec 10–19 Cron baseline: **14,431 runs, 94 failures, 164 runs >1s, 66 abnormal episodes, 124.787 estimated episode-span minutes**.
- Dec 14 alone accounts for 60/94 failures, 90/164 slow runs, and 30/66 episodes. A dual baseline is documented in `baseline-weekly-comparison.md`.
- The 26 SQLSTATE 57014 records from Dec 19 13:05–13:08 are all client-backend ERRORs (24 BIND, 2 SELECT). The retained log representation has empty `parsed.message` and `message` fields, so timeout-vs-user-request classification is unavailable.
- In the six-minute incident window, Edge logged 226 requests: 220 HTTP 200, 6 HTTP 405, 0 HTTP 5xx. The 30 slowest Edge requests on Dec 19 all returned 200.
- Five Dec 19 freeze/incident windows were initially discussed, but the current sources expose **four Cron episodes** and **six distinct SQLSTATE clusters**. The evidence table keeps these separate.
- The histogram windows contain 597 Edge requests: 591 2xx, 6 4xx, 0 5xx. Four requests fall in 7.5–8.0s; all four are HTTP 200. Two share the exact minute with 57014 in the 13:05–13:08 cluster; two are adjacent-minute pairs (12:27 request/12:28 Postgres, 13:47 request/13:48 Postgres). No request IDs permit a join.
- Change correlation is documented in `incident-change-correlation-20261210-20261219.md`. Main commits, production/preview deployments, Edge Function metadata updates, migrations, and per-hour activity counts are shown for the ten longest Cron episodes and all six Dec 19 SQLSTATE clusters. Temporal overlap is not causal proof.

## What is not established

- The exact full 57014 message class, request-to-Postgres mapping, and cause of the missing Edge 5xx.
- Historical Edge Function deployment history beyond current `updated_at` metadata.
- A complete historical CPU/memory/IO baseline. Dashboard Reports screenshots remain necessary.
- A causal link between any deployment, commit, migration, user activity, and freeze episode.

## Key evidence files

- `incident-57014-message-limitations.md`
- `incident-57014-edge-reconciliation.csv`
- `incident-edge-top30-20261219.csv`
- `incident-edge-window-histogram-20261219.csv`
- `incident-change-correlation-20261210-20261219.md`
- `baseline-weekly-comparison.md`
- `baseline-daily.csv` and `cron-episodes-all-20261210-20261219.csv`

## Current gates

- PR #113 remains Draft. Latest SHA `069fb909` had all four CI workflows successful; new commits require fresh completed CI.
- Thumbnails remain a merge blocker; current local artwork fallback is deliberate until the approved Storage-path migration/backfill is verified.
- No verified backup, no Compute change, no Staging writes/migrations, no timeout changes, no Cron deletion, no merge, and no deployment.
- The Compute runbook now requires a verified backup, explicit `تم الـ backup`, exact cost approval, and at least seven full days of comparable measurement.
