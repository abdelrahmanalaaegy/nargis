# Supabase Metrics API notes

- The collector uses the official Management API endpoint and a scoped PAT with Project → Logs → Read only. The endpoint emits Prometheus text metrics; the official guide recommends one scrape per minute and allows up to 10 requests/minute per user/project.
- This draft defaults to one scrape every 45 seconds and never exceeds 2 requests/minute.
- Supabase announced on 2026-12-17 that Auth and PostgREST metrics will be removed from the Metrics API endpoint per project as projects move to multi-tenant infrastructure (target early 2027–March 1, 2027). Database/compute metrics may remain; the full affected list is pending. Dashboard Reports are not affected.
- Therefore use the collector for the metrics it still exposes, but use Dashboard Reports as the authoritative CPU/memory/IO source if specific series disappear after the project migration.

References:
- https://supabase.com/docs/guides/observability/metrics
- https://supabase.com/changelog/metrics-api-auth-postgrest-deprecation
