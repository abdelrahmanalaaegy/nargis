# Supabase Metrics API notes

- Use the current Management API route: `GET /v1/projects/{ref}/analytics/metrics`. The previous `/analytics/endpoints/metrics` route is explicitly deprecated; both currently return the same response and share one rate limit. Do not use the deprecated route.
- The endpoint returns Prometheus/OpenMetrics text, roughly 200 Postgres performance/health series, including CPU, IO, WAL, connections, and query statistics. It returns the full metric set each time; official guidance says scrape once per minute.
- A scoped PAT needs Project access to this Staging project and Project → Logs → Read only (`analytics_logs_read`). The endpoint allows up to 10 requests/minute/user/project; the collector defaults to 60 seconds and allows 30–60 seconds.
- The endpoint request to the project times out after 10 seconds; the collector uses a 15-second client timeout.
- Supabase announced on 2026-12-17 that Auth and PostgREST metrics will be removed from Metrics API endpoints per project, early 2027 through March 1, 2027. Database/compute metrics may remain; the full affected list is pending. Dashboard Reports are not affected.
- The collector drops all metric labels and records only timestamp, metric name, series index, and value. This avoids exporting dynamic identifiers in labels. It never writes to Supabase or uploads the CSV.

References:
- https://supabase.com/docs/reference/api/v1-scrape-project-metrics
- https://supabase.com/docs/reference/api/v1-scrape-project-metrics-legacy
- https://supabase.com/docs/guides/observability/metrics
- https://supabase.com/changelog
