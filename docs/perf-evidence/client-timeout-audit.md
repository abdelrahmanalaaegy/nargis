# Client timeout audit and 57014 / Edge reconciliation

Source revision: `1f7fad37f35003c390ea98d9fb600a756c981061`.

## Effective client deadlines
- `backend.js:149-150`: generic `request()` defaults to 10,000ms for GET and 15,000ms for non-GET. Explicit `timeoutMs` overrides, with a 500ms minimum.
- `backend.js:174-184`: AbortController cancels the browser fetch when that deadline expires.
- Read lists such as `account_notices`, `businesses`, and `smart_notice_inbox_v1`: GET default 10s unless caller override. The request cache is independent of the timeout.
- `auth/v1/user`: `api.user({verify:true})` can issue GET /auth/v1/user with the generic GET deadline of 10s. `sessionUser()` defaults to a 2,600ms local access/session check; that is not itself an HTTP request to /auth/v1/user.
- RPC: `api.rpc()` sends POST, default 15s unless explicitly overridden. `merchant_metrics` has no caller override and therefore uses 15s. Explicit rating RPC overrides found: summaries 4.5s, feedback 6.5s, quality metrics 6.5s, public comments 4.5s.
- `src/role-home-feed.jsx`: UI feed race timeout is 22s for business/control and 10s for admin review; underlying HTTP deadlines still apply independently.

## Could the video show a client timeout while Edge later records 2xx?
Yes, it is plausible for requests with explicit 4.5s/6.5s deadlines, or when the user navigates away/cancels. The slow Edge request window reached 7,798ms. A default GET 10s or RPC 15s deadline would not abort a 7.8s request by itself. The `#manage` merchant metrics RPC uses 15s, so its timeout alone does not explain a 7.8s Edge request.
No client-side request diagnostics from the exact video session were correlated to request IDs, so the actual cause of the visible “تعذر التحميل” state remains unproven.

## 57014 / Edge reconciliation — 2026-12-19 13:03–13:08 UTC
See `incident-57014-edge-reconciliation.csv` and `incident-edge-endpoints.csv`.
- Postgres 57014: 13:03=0, 13:04=0, 13:05=3, 13:06=14, 13:07=3, 13:08=6; 26 total.
- All 26 are ERROR from `PostgREST 17.1`, `client backend`; 24 command tag BIND, 2 SELECT. No Cron/launcher/worker app was the source.
- PostgREST service records: 13:05=6, 13:06=30, 13:07=4, 13:08=14 (54 total). These records have path `/` and source_type `http_server`, but no usable HTTP status or request ID.
- Edge: 13:03=78 (72 x 200, 6 x 405); 13:04=45 x 200; 13:05=43 x 200; 13:06=40 x 200; 13:07=20 x 200; 13:08=0. No Edge 5xx in the sampled window.
- Therefore these cancellations came from PostgREST client sessions, not Cron. A one-to-one match to Edge is unavailable. In particular, 13:08 has 14 PostgREST log records and 6 SQLSTATE 57014 records but zero Edge records. Incomplete/uncorrelated Edge coverage or a PostgREST failure/cancel not represented as Edge 5xx remain possible; evidence does not yet distinguish them.
- Client cancellation followed by a later Edge 2xx is plausible for short-deadline requests, but not proven for this exact session.
