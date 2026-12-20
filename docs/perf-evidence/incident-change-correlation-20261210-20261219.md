# Incident/change correlation — read-only, UTC

Scope: the 10 longest Cron episodes by episode duration from `cron-episodes-all-20261210-20261219.csv`, plus all six distinct Dec 19 SQLSTATE 57014 clusters found in the retained logs. Each activity count is restricted to the episode center ±30 minutes and shown as `businesses / catalog_items / auth.users`, split by UTC hour. No row identifiers or user content were retrieved.

Cloudflare Pages deployment history was checked for all three projects and both environments. Production lists were fully covered (101–104 deployments each); preview lists were paged through the Dec 11 window boundary (81 pages, covering every requested window). GitHub main commit history was paged through the same boundary. Staging migrations were read from `supabase_migrations.schema_migrations`. Edge Function timestamps below are current function metadata `created_at`/`updated_at`, not a complete historical deployment audit.

| Episode / window | What occurred within ±30 minutes | New rows per UTC hour (businesses / catalog / users) | Possible relation (not causality) |
|---|---|---|---|
| Dec 14 18:00 (Cron span 1,444.987s) | No main commit, Pages deployment, migration, or Edge Function update in window. | 17:00 0/11/0; 18:00 0/0/0 | No change event observed; activity counts alone do not explain the episode. |
| Dec 14 18:28 (758.373s) | No main commit, Pages deployment, migration, or Edge Function update. | 18:00 0/0/0; 19:00 0/0/0 | No change event observed. |
| Dec 13 21:56 (722.943s) | No main commit, Pages deployment, migration, or Edge Function update. | 21:00 2/4/1; 22:00 0/1/1 | No code/deploy event observed; modest row creation is only an activity indicator. |
| Dec 14 16:56 (490.290s) | No main commit, Pages deployment, migration, or Edge Function update. | 16:00 0/4/0; 17:00 0/5/0 | No change event observed. |
| Dec 15 08:11 (303.123s) | 12 Preview deployments per Pages project from 07:48–08:36 on `work/nargis-startup-reliability-v1` (1 success, 11 idle). Current Edge Function metadata shows `nargis-startup-diagnostics-v1` updated 08:25:03. No main commit, Production deployment, or migration. | 07:00 0/0/0; 08:00 0/5/0 | Temporal overlap with Preview activity and a function metadata update; no shared trace or proof that either caused the Cron episode. |
| Dec 15 16:35 (302.824s) | No main commit, Pages deployment, migration, or Edge Function update. | 16:00 0/5/0; 17:00 0/1/0 | No change event observed. |
| Dec 14 08:03 (251.026s) | No main commit, Pages deployment, migration, or Edge Function update. | 07:00 4/1/4; 08:00 7/4/5 | Elevated new-row counts are not proof of load or contention. |
| Dec 14 15:25 (250.818s) | No main commit, Pages deployment, migration, or Edge Function update. | 14:00 0/0/1; 15:00 7/5/2 | Activity is present, but no change event is observed. |
| Dec 14 07:54 (250.124s) | No main commit, Pages deployment, migration, or Edge Function update. | 07:00 5/1/5; 08:00 5/2/5 | Activity is present; overlapping window with the 08:03 episode means counts are not independent. |
| Dec 12 00:11 (248.396s) | Five main commits between 00:05–00:09 (resident/business/control route-style loading and isolated browser acceptance). Six Preview deployments per Pages project from Dec 11 23:43–Dec 12 00:09 on `work/nargis-resident-hardening-v1`; all idle. No Production deployment, migration, or Edge Function update. | Dec 11 23:00 0/0/0; Dec 12 00:00 0/0/0 | Commit/Preview timing overlaps the episode; Preview deployments were idle. This is an association only. |
| Dec 19 07:19–07:22 (57014 cluster) | Main commits at 07:14:52 (security baseline) and 07:19:38 (push worker secret-key auth). All three Pages projects had Production deployments at 07:14:54 and 07:19:41. Six Preview deployments per project from 07:10:57–07:15:53, all idle. `nargis-smart-push-v1` metadata updated 07:19:54. No migration. | 06:00 0/0/0; 07:00 0/0/0 | Strong temporal co-occurrence of main commits, Production/Preview deploys and function metadata update; no request ID or causal proof. |
| Dec 19 08:58–09:00 (57014 cluster; Cron episode 08:58) | Main commit at 08:54:46 (admin TOTP enrollment) and Production deployment at 08:54:48 on all three Pages projects. 48 Preview deployments per project from 08:33:42–09:24:28 on admin TOTP branches; all idle. No migration or Edge Function update. | 08:00 3/0/0; 09:00 0/0/0 | Deployment activity precedes/overlaps the cluster; timing alone does not establish impact. |
| Dec 19 12:28 (57014 cluster; Cron episode 12:28) | Three Preview deployments per project at 12:46–12:55 on `fix/nargis-service-connectivity-awareness-v1`; all idle. No main commit, Production deployment, migration, or Edge Function update. | 11:00 0/0/0; 12:00 0/0/0 | Preview activity follows the first cluster within the ±30-minute window. |
| Dec 19 12:49 (57014 cluster; Cron episode 12:49) | Same three Preview deployments per project at 12:46–12:55 on the service-connectivity branch; all idle. No main commit, Production deployment, migration, or Edge Function update. | 12:00 0/0/0; 13:00 0/0/0 | Preview activity overlaps the window, but deployments were idle and there is no causal link. |
| Dec 19 13:05–13:08 (26-record 57014 cluster; Cron episode) | All 26 Postgres messages are `canceling statement due to statement timeout` (3 at 13:05, 14 at 13:06, 3 at 13:07, 6 at 13:08); none are user-request cancellations. Five Preview deployments per project from 12:46–13:31 across service-connectivity and critical-loading branches; all idle. No main commit, Production deployment, migration, or Edge Function update. | 12:00 0/0/0; 13:00 0/0/0 | Server-side statement timeout is confirmed; the lack of a matching Edge 5xx remains unexplained because no request IDs link the logs. |
| Dec 19 13:47–13:48 (57014 cluster) | 28 Preview deployments per project from 13:31–14:17 on posts/explore and critical-loading branches; all idle. No main commit, Production deployment, migration, or Edge Function update. | 13:00 0/0/0; 14:00 0/0/0 | Preview activity overlaps the wider window; the 7.854s Edge request at 13:47:32 preceded the 57014 record at 13:48:09. No causal proof. |

## Staging migration ledger

Read-only query of `supabase_migrations.schema_migrations`, versions from 2026-12-10 inclusive to 2026-12-20 exclusive: **63 migrations**.

| UTC date | Migration versions | Time range (UTC) |
|---|---:|---|
| 2026-12-10 | 21 | 04:26–09:31 |
| 2026-12-11 | 26 | 02:30–15:45 |
| 2026-12-12 | 3 | 20:47–23:29 |
| 2026-12-13 | 5 | 00:05–15:36 |
| 2026-12-14 | 2 | 10:58–10:59 |
| 2026-12-15 | 0 | — |
| 2026-12-16 | 4 | 11:29–12:11 |
| 2026-12-17 | 1 | 19:00 |
| 2026-12-18 | 0 | — |
| 2026-12-19 | 1 | 20:49 |

No migration version timestamp fell within ±30 minutes of any listed episode/cluster. The Dec 19 20:49 migration is outside all incident windows.

## Current Staging Edge Function inventory

Read-only list endpoint; timestamps are function metadata, not proof of an invocation or full deployment history.

| Function | Version | Created (UTC) | Updated (UTC) |
|---|---:|---|---|
| `nargis-phone-recovery` | 2 | 2026-12-08 06:28:19.929 | 2026-12-08 09:29:27.600 |
| `nargis-superadmin-auth-control` | 1 | 2026-12-11 12:41:49.817 | 2026-12-11 12:41:49.817 |
| `nargis-startup-diagnostics-v1` | 2 | 2026-12-15 08:23:20.342 | 2026-12-15 08:25:03.378 |
| `nargis-smart-push-v1` | 4 | 2026-12-10 05:13:11.229 | 2026-12-19 07:19:54.189 |

## Coverage and limits

- The Cron episode CSV contains **four** Dec 19 Cron episodes (08:58, 12:28, 12:49, 13:05). The separate Postgres 57014/Edge evidence contains **six** Dec 19 time clusters (07:19, 08:58, 12:28, 12:49, 13:05–08, 13:47). They are not interchangeable; all six SQLSTATE clusters are shown above to avoid dropping evidence.
- The 26-record message-classification query uses top-level `event_message`. `parsed.message` is empty and is not the full-message source.
- Current Edge Function metadata is not a complete historical function deployment audit.
- Preview deployment records with stage status `idle` are not evidence that a new preview build was successfully served.
- Activity counts are counts only. They do not measure active connections, request concurrency, query cost, or row-update intensity.
- No correlation in this table is asserted as causation.
