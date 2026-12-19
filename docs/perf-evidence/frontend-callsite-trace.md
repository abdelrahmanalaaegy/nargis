# Frontend call-site trace — notification and merchant endpoints

Inspected current branch source at `f69e4e4`; this is a source trace, not a claim that every historical Edge row has a matching frontend call.

## account_notices (historical aggregate: 656 Edge rows in the earlier broader window)
- `src/main.jsx:235-243`: `NotificationBell` calls `window.nargisUnreadV51()` on shell readiness, every 60 seconds, on auth changes, on `nargis-notices-changed`, and when the document becomes visible. It pauses while the notices route is open or the tab is hidden. `busy/queued` prevents overlapping calls but a queued refresh runs immediately after the in-flight call finishes.
- `n13.js:39`: opening the notices screen loads the paged `account_notices` list (25 rows, 24-row page step) in parallel with role tasks, relevant notices, and the smart inbox.
- The implementation of `nargisUnreadV51` itself was not found in the tracked source files searched. Its precise query shape, cache, and caller timeout remain unverified.
- Dec 19 Edge rows: GET 75 + OPTIONS 79. OPTIONS are preflight and are not additional data queries.

## merchant_metrics (historical aggregate: 250 Edge rows in the earlier broader window)
- Dec 19 Edge rows: POST 13 + OPTIONS 13 for `/rest/v1/rpc/merchant_metrics`.
- Business home route is `#mine` (`src/business-routes.jsx`) and renders `BusinessHome` (`src/business-home-workspace.jsx`), which uses `useRoleHomeFeed` (`src/role-home-feed.jsx`). That hook calls `window.nargisRoleHomeFeed(role)`.
- The implementation of `window.nargisRoleHomeFeed` and the exact RPC invocation were not found in tracked files at this branch head. It is a strong route-level candidate, not a confirmed source-to-RPC chain. Do not change or merge cache behavior until that function is located.

## businesses filtered by owner (historical aggregate: 181 Edge rows in the earlier broader window)
- `notices-v52.js:22-28, 78-98`: `nargisRelevantV52` caches relevant cards for 120 seconds per role/user key and coalesces concurrent calls by key.
- `notices-v52.js:48`: for business role, the relevant-feed path reads `businesses` filtered by `owner_id`, approved and not paused, limit 12. This runs when relevant notices are refreshed, including the notices screen's parallel load in `n13.js:39`.
- This path already has a 120-second result cache and in-flight deduplication. It does not prove that all 181 historical rows came from this path; other owner-business reads may exist.

## smart_notice_inbox_v1
- `n13.js:39`: `window.nargisSmartInbox(u)` is invoked when the notices screen loads; its rejection is currently converted to an empty list with `.catch(()=>[])`.
- Dec 19 Edge rows: GET 21 + OPTIONS 25.
- The implementation of `nargisSmartInbox` was not found in the tracked source files searched, so its internal caching, in-flight dedupe, and exact screen-trigger lifecycle remain unverified.
- Existing `.catch(()=>[])` suppresses this secondary inbox's failure in the notices screen. The resilience draft must not expand that behavior or turn primary `account_notices` errors into empty success.

## Recommended follow-up once definitions are found
- Keep account_notices polling at 60s in normal conditions; after a request >3s double the interval up to 5 minutes. Stop after 3 consecutive failures and resume on visibility/focus/auth/manual retry.
- Coalesce merchant_metrics once per role/session and use a short 30–60s session-scoped cache only after the RPC caller and freshness requirements are confirmed.
- Keep the owner-business 120s cache already present; audit other callers before introducing another cache.
- Add a 30–60s in-flight/short cache to smart_notice_inbox only after its definition is located; because it is user-specific, key by identity and clear on auth change. Do not use the public SWR cache for it.
