# NARGIS staging performance evidence (sanitized)

Collected: 2026-12-20 UTC from the currently available Supabase log retention and read-only Staging queries.
Project: Staging only. No Production access or writes.

## Export scope

The currently queryable service logs are concentrated on 2026-12-19. The evidence exports below are focused excerpts for 2026-12-19 13:03:00–13:09:00 UTC, not a claim that older service logs still exist.

| Source | Available range observed (UTC) | Records observed for 2026-12-19 | Export |
|---|---|---:|---|
| edge_logs | 01:43:00.711–21:55:36.178 | 1,570 | edge-20261219-1303-1308.csv |
| postgres_logs | 00:00:00.009–22:54:37.122 (latest query through 23:59) | 3,478 | postgres-20261219-1303-1308.csv |
| postgrest_logs | 01:44:24.382–20:44:31.679 | 137 | postgrest-20261219-1303-1308.csv |
| pgbouncer_logs | 00:08:46.851–22:14:17.199 | 69 | pgbouncer-20261219-1303-1308.csv |
| auth_logs | 01:43:33–21:55:35 | 129 | auth-20261219-1303-1308.csv |

The CSVs contain aggregates or operational metadata only. No raw log lines, request bodies, IP addresses, user identifiers, emails, JWTs, bearer tokens, session IDs, or request IDs were exported. Edge paths are endpoint templates; query strings and identifier path segments are excluded.

## Incident window summary

- User video interval supplied by the owner: 13:03–13:07 UTC.
- Edge: 226 request records from 13:03:00 through 13:08:29; 220 responses 2xx, 6 responses 4xx, 0 responses 5xx.
- Edge origin-time p95: 4,996.75 ms; max: 7,798 ms.
- First request with origin_time >= 1,000 ms: 13:04:08.803 UTC.
- Last such request: 13:07:45.787 UTC.
- Highest requests recorded in one second: 9 (13:03:19 UTC). This is same-second arrival count, not measured in-flight concurrency.
- Postgres first 57014 in the window: 13:05:15.862 UTC. The 13:03 and 13:04 records before it are shown in the Postgres CSV.
- PostgREST records: 13:05=6, 13:06=30, 13:07=4, 13:08=14.
- PgBouncer: no records in 13:03–13:09.
- Auth: one API success at 13:05 with recorded duration 3,504.046 ms; 13:03 API records remained under 100 ms max.

## Interpretation limits

- The Edge count includes platform log records, not a verified count of unique end-user actions.
- The maximum same-second count is not true concurrency. The available log schema does not establish request start/end intervals sufficiently to calculate reliable in-flight concurrency.
- Postgres log export contains timestamp, backend, severity, and SQLSTATE only because the available parsed log attributes did not expose the message field. Keyword searches across the accessible parsed attributes on 2026-12-19 returned zero hits for restart/OOM/fork/FATAL/PANIC terms; this is not proof that no restart or OOM occurred.
- No historical CPU, memory, or IO telemetry was available through the connected Supabase Management API tools. Dashboard Reports screenshots are still required for those metrics.
