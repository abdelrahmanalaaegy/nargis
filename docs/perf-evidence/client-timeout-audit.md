# Client timeout audit and 57014 / Edge reconciliation

Branch head inspected: `f69e4e483c1cf51a1ee2e93c45f4ed53d23afcf0`.

## Client timeout values from source
- `backend.js:149-150`: generic `request()` timeout defaults to 10,000ms for GET and 15,000ms for non-GET. Explicit `timeoutMs` overrides, with a 500ms minimum.
- `backend.js:174-184`: the request uses AbortController and aborts the browser fetch at that deadline.
- `backend.js:269-273`: `sessionUser()` defaults to 2,600ms for its local `access()`/session path. It does not itself issue `GET /auth/v1/user`.
- `backend.js:275-309`: `user({verify:true})` can issue `GET /auth/v1/user`, which uses the generic GET deadline (10s) unless a caller override is passed. When the existing verified session/cache is usable, it avoids the network lookup.
- `backend.js:329-340`: `api.rpc()` sends POST to `/rest/v1/rpc/<name>`, so the generic deadline is 15s unless explicitly overridden.
- Explicit RPC overrides found in the current source: rating summaries 4.5s; rating feedback 6.5s; rating quality metrics 6.5s; public rating comments 4.5s.
- `src/role-home-feed.jsx:5,39-41`: the UI-level feed wrapper is 22s for business/control and 10s for admin review. This is a wrapper deadline; underlying HTTP requests still use their own request deadlines.

## What this means for the video
The slow Edge requests reached 7,798ms. A 4.5s or 6.5s caller deadline can abort before those requests finish; a default GET 10s or RPC POST 15s deadline would not explain a 7.8s request by itself. A UI-level 10s/22s feed deadline also would not explain it by itself.

Therefore it is plausible that a short per-call timeout, route change, or other client cancellation showed an error while the server/gateway later logged a successful response. It is not proven for the video: no client-side request diagnostic export for that exact session was correlated to request IDs, and the relevant caller overrides for every route have not been fully traced.

## 57014 and Edge by minute, 2026-12-19 13:03–13:08 UTC

See `incident-57014-edge-reconciliation.csv` and `incident-edge-endpoints.csv`.

- Postgres 57014 counts by minute: 13:03=0, 13:04=0, 13:05=3, 13:06=14, 13:07=3, 13:08=6 (26 total).
- All 26 records were `ERROR`, `PostgREST 17.1`, `client backend`; 24 had command tag BIND and 2 SELECT. No Cron/launcher/backend-worker application was found among these 57014 records.
- PostgREST service log records by minute: 13:03=0, 13:04=0, 13:05=6, 13:06=30, 13:07=4, 13:08=14 (54 total). The parsed PostgREST log attributes expose path and environment but not an HTTP status or SQLSTATE field, so these are record counts, not 54 confirmed HTTP failures.
- Edge records: 13:03=78 (72 x 200, 6 x 405); 13:04=45 x 200; 13:05=43 x 200; 13:06=40 x 200; 13:07=20 x 200; 13:08=0. No Edge 5xx records in this window.
- Edge endpoint rows show the affected requests were spread across businesses, catalog_items, offers, merchant_metrics, notifications, photos, favorites, and other routes. Many requests returned 200 despite high origin_time.

## Why no Edge 5xx?
The evidence rules out option (b) for these 57014 records as Cron/management jobs: their Postgres application name is PostgREST 17.1 and backend type is client backend. It does not prove one-to-one linkage to a specific Edge request. The PostgREST logs do not expose a usable request ID/status in the available attributes, and Edge logs show no 5xx. Options (a) incomplete Edge sample and (c) a PostgREST failure/cancellation that is not represented as an Edge 5xx remain unresolved. A client abort / gateway logging a completed 2xx is plausible but unverified. Do not label the Edge sample incomplete without independent evidence.

Edge includes OPTIONS preflight records. On Dec 19, exact whole-day request-method totals for the four target endpoints were:
- account_notices: GET 75, OPTIONS 79.
- businesses: GET 99, OPTIONS 110, PATCH 2, POST 3.
- merchant_metrics: POST 13, OPTIONS 13.
- smart_notice_inbox_v1: GET 21, OPTIONS 25.
These are Edge log rows, not unique UI actions. Earlier counts 656/250/181 refer to a broader prior log query window and should not be read as Dec 19 daily request totals.
