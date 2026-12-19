# Frontend call-site trace — verified source paths

Inspected branch source at `1f7fad3`. Historical counts 656 / 250 / 181 refer to the earlier broad log window, not Dec 19 alone. Edge totals include OPTIONS preflight rows.

## account_notices — historical 656 Edge rows
- `src/main.jsx:235-243`: `NotificationBell` calls `window.nargisUnreadV51()` on shell readiness, every 60 seconds, on auth/session events, on `nargis-notices-changed`, and when the tab becomes visible. It pauses while the notices route is open or the document is hidden; `busy/queued` prevents simultaneous polling, but a queued refresh can run immediately after a slow in-flight request.
- `reference-ui.js:394-401`: unread check first calls `api.rest('account_notices', ... limit:'1')`; if an unread account notice exists it returns immediately. Otherwise it checks `nargisSmartInbox(user,true)`, then role tasks and relevant notices.
- `backend.js:134-146`: `account_notices` GET has a 20-second request-cache TTL. This reduces duplicate reads but does not cover the 60-second polling interval.
- `n13.js:39`: entering the notices screen loads the account notice page (25 rows, 24-row page step) together with tasks, relevant notices, and the full smart inbox.
- Dec 19 Edge: GET 75 + OPTIONS 79. Earlier 656 is the broader historical window.

## merchant_metrics — historical 250 Edge rows
- Exact screen: `#manage/<businessId>`, implemented by `BusinessManage` in `src/business-workspace.jsx:66-88`.
- On each screen activation/open (and explicit retry), its effect calls `window.nargisBusinessManageFeed(businessId)`.
- `reference-ui.js:337-345`: after ownership validation, the feed runs catalog items, offers, and `api.rpc('merchant_metrics',{p_business:id})` in one `Promise.all`.
- No timeout override: RPC is POST and uses the generic 15,000ms client deadline. `merchant_metrics` is not in the read-only RPC memo allowlist, so there is no completed-response memo or read-only RPC in-flight coalescing for this call. It is not polled periodically; it repeats when the manage screen is reopened or retried.
- Important existing failure masking: the RPC uses `.catch(()=>null)`; `BusinessManage.metricValue()` renders `٠` when metrics are absent. A failed metrics request can therefore look like a real zero. This must be changed to an explicit “تعذر تحميل الإحصاءات” state before any resilience change is activated.
- Dec 19 Edge: POST 13 + OPTIONS 13. Earlier 250 is the broader historical window.

## businesses filtered by owner — historical 181 Edge rows
There are at least two confirmed callers:
1. `#mine` business home: `src/role-home-feed.jsx` calls `window.nargisRoleHomeFeed('business')`; `reference-ui.js:184-188` loads profile and businesses filtered by `owner_id`, limit 25. `roleHomeCache` is identity-scoped and cleared on auth/data invalidation, but has no age expiry. Each route activation still starts a network refresh. If a cached response exists and the refresh fails, the catch preserves stale data without showing a refresh-error state.
2. `#notices` relevant feed: `notices-v52.js:48` loads businesses filtered by owner, limit 12. The relevant-feed cache has a 120-second TTL, but `n13.js:39` calls the relevant-feed loader with forced refresh, bypassing the normal cache.
- `backend.js:144` only caches businesses requests with limit 6; these limit-25 and limit-12 owner queries are not covered by that request cache.
- Dec 19 Edge: GET 99 + OPTIONS 110, plus PATCH 2 and POST 3. These are all `businesses` endpoint rows, not all confirmed owner-filtered reads. Earlier 181 is a broader aggregate.

## smart_notice_inbox_v1
- `reference-ui.js:622-625`: `nargisSmartInbox(user, unread)` queries the current recipient and role, filters `available_at`, and returns 1 row for unread polling or up to 50 for the inbox.
- Called by `nargisUnreadV51` every 60 seconds only when no unread `account_notices` row was found, and by `n13.js:39` when the notices screen opens.
- `backend.js:139`: `smart_notice_inbox_v1` has no completed GET cache TTL. The request layer may coalesce an identical request while it is still in flight, but a later poll/screen entry performs another read.
- Dec 19 Edge: GET 21 + OPTIONS 25. Earlier aggregate is broader.
- The unread check currently catches smart-inbox errors and treats them as empty for that secondary signal. Do not expand this behavior. The full inbox screen should surface its own failure state.

## Safe optimization proposals — not activated
- Keep account-notice polling at 60s normally; use the adaptive 120s → 240s → 300s backoff after >3s latency, and stop after 3 consecutive failures. Resume on visibility/focus/auth/manual retry. Remove immediate queued refresh after a slow call.
- Add a 30–60s identity+role+unread-keyed cache and in-flight dedupe for smart inbox; invalidate on auth changes and `nargis-notices-changed`. Show a visible load/refresh error.
- Add a 30–60s identity+business-keyed cache and in-flight dedupe for merchant metrics. Replace `.catch(()=>null)` / displayed zero with an explicit unavailable state; cache successful responses only.
- Reuse owner-business results between `#mine` and `#notices` only with identity-scoped cache keys and explicit stale/refresh/error UI. Preserve the 120s relevant-feed policy unless measured freshness requirements justify changing it.
- The public SWR helper is not suitable for any of these user-specific endpoints. It is restricted to anonymous/public home and discovery data.
