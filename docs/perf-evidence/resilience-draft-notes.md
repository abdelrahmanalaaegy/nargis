# Resilience draft v1 — integration notes

This branch contains an isolated helper module and unit tests only. It is not imported by the running app and therefore changes no live behavior.

## Public-list stale-while-revalidate
- Eligible: anonymous/public home and discovery lists only.
- Cache key must use a `public:` namespace. Never cache profile, owner, favorite, account, notice, session, or token data here.
- On a stale cached hit: render the last successful result immediately and show a non-blocking “جاري التحديث” indicator while refreshing.
- On successful refresh: replace cached data and clear the indicator.
- On refresh failure: keep stale content visible but surface an explicit stale/error state; do not show an empty success.
- On first load without cache: preserve the real error state and retry affordance. No error-to-empty conversion.

## Notification polling backoff
- Base interval: 60 seconds.
- Last request >3,000ms: double the interval.
- Cap: 300,000ms (5 minutes).
- Three consecutive failures: stop polling until a visibility/focus/auth/manual-retry event resumes it.
- A successful request resets the interval to 60 seconds.
- Never run a queued immediate refresh after a slow request; coalesce to the next scheduled tick.

## User-specific notifications
The public SWR helper is explicitly disallowed for these. After locating the real implementations, use identity-scoped in-flight dedupe and short TTL caches, cleared on auth change. Keep failures visible on the primary inbox; secondary cards may fail independently only if the UI reports that partial state.

## Scope
The helper is not yet wired into `resident-home-workspace.jsx` or `resident-directory-workspace.jsx`, and the adaptive interval is not yet wired into `NotificationBell`. This is deliberate: the complete fetcher definitions and every consumer must be reviewed before integration.
