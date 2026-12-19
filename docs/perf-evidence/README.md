# NARGIS staging performance evidence (sanitized)

Collected: 2026-12-20 UTC from currently retained Supabase logs and read-only Staging SQL.
Project: Staging only. No Production access or writes.

## Log retention observed

All five service-log sources currently available are from 2026-12-19 only. Their observed UTC ranges and counts at the final collection pass:

| Source | First UTC | Last UTC | Records |
|---|---|---|---:|
| edge_logs | 01:43:00.711 | 21:55:36.178 | 1,570 |
| postgres_logs | 00:00:00.009 | 22:57:00.060 | 3,480 |
| postgrest_logs | 01:44:24.382 | 20:44:31.679 | 137 |
| pgbouncer_logs | 00:08:46.851 | 22:14:17.199 | 69 |
| auth_logs | 01:43:33 | 21:55:35 | 129 |

## Files

- `edge-20261219-1303-1308.csv`: selected endpoint/status/minute latency aggregates.
- `edge-second-by-second-20261219-1303-1308.csv`: all 68 seconds with at least one Edge request; any unlisted second in 13:03:00–13:08:29 had zero requests.
- `postgres-20261219-1303-1308.csv`: timestamp-minute/backend/severity/SQLSTATE aggregates only.
- `postgrest-20261219-1303-1308.csv`: per-minute record counts.
- `pgbouncer-20261219-1303-1308.csv`: empty excerpt; no Pgbouncer records in the window.
- `auth-20261219-1303-1308.csv`: per-minute component/status/duration aggregates.
- `cron-hourly-all-20261210-20261219.csv`: every UTC hour from Dec 10 through Dec 19, including zero-run hours.
- `cron-episodes-all-20261210-20261219.csv`: every abnormal Cron episode, grouped when consecutive abnormal records are no more than 3 minutes apart.
- `cron-latest-episodes-20261210-20261219.csv`: eight latest episodes for quick review.

No raw log lines, request bodies, IP addresses, user IDs, emails, JWTs, bearer tokens, session IDs, or request IDs were exported. Edge paths are endpoint templates with query strings and UUID-like path segments removed.

## Incident window summary

- User video interval supplied by the owner: 13:03–13:07 UTC.
- Edge: 226 request records from 13:03:00 through 13:08:29; 220 responses 2xx, 6 responses 4xx, 0 responses 5xx.
- Edge origin-time p95: 4,996.75 ms; max: 7,798 ms.
- First request with origin_time >= 1,000 ms: 13:04:08.803 UTC.
- Last such request: 13:07:45.787 UTC.
- 68 of 330 seconds had requests; the other 262 seconds had zero.
- Highest same-second arrival count: 9 (13:03:19 UTC). This is not measured in-flight concurrency.
- Postgres first 57014 in the window: 13:05:15.862 UTC. The 13:03 and 13:04 records before it are shown in the Postgres CSV.
- PostgREST records: 13:05=6, 13:06=30, 13:07=4, 13:08=14.
- PgBouncer: no records in 13:03–13:09.
- Auth: one API success at 13:05 with recorded duration 3,504.046 ms; 13:03 API records remained under 100 ms max.

## Cron historical map

Read-only query window: start_time >= 2026-12-10 00:00 UTC and < 2026-12-20 00:00 UTC.
- 14,431 runs; 94 failed; 164 runs exceeded one second.
- 66 abnormal episodes using the explicit 3-minute gap rule above.
- Worst hour: 2026-12-14 18:00 UTC: 62 runs, 26 failed, 37 >1s, max 304.987s.
- Episode counts by start hour are spread across the day; most frequent were 16:00 (11 episodes) and 08:00 (7). Not a single recurring clock-hour pattern.
- Latest episode: 2026-12-19 13:05:03–13:08:11 UTC, three successful-but-slow runs, max 2.828s; it overlaps the user video and Edge/Postgres incident.
- Next latest on Dec 19: 12:49:00–12:49:10 (one failure, 10.114s), 12:28:01–12:28:03 (one slow success, 1.299s), 08:58–09:00 (four slow runs, two failed, max 11.866s).

## Interpretation limits

- Edge counts are platform request log records, not verified unique user actions.
- The maximum same-second count is not true concurrency. Available log fields do not establish reliable in-flight intervals.
- Postgres log export contains timestamp, backend, severity, and SQLSTATE only because the available parsed attributes did not expose the message field. Searching accessible parsed attributes for restart/OOM/fork/FATAL/PANIC terms on Dec 19 returned zero hits; this is not proof that no restart or OOM occurred.
- No historical CPU, memory, or IO telemetry was available through the connected Supabase Management API tools. Dashboard Reports screenshots are required for those metrics.
