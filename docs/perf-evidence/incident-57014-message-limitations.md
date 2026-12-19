# SQLSTATE 57014 message classification — 2026-12-19 13:03–13:08 UTC

## Result

The 26 records in this incident window cannot be classified by full error message using the retained Supabase Postgres log data.

- 13:05 UTC: 3 records
- 13:06 UTC: 14 records
- 13:07 UTC: 3 records
- 13:08 UTC: 6 records
- Total: 26

All 26 have SQLSTATE `57014`, severity `ERROR`, backend type `client backend`; 24 command tags are `BIND` and 2 are `SELECT`.

## Missing evidence

The available parsed log map contains no non-empty full-message field. Both `parsed.message` and `message` were queried and returned empty strings for every record. The log attributes expose timestamp, SQLSTATE, severity, backend type, and command tag, but not the text required to distinguish:

- `canceling statement due to statement timeout`
- `canceling statement due to user request`
- another cancellation/error message

Therefore the counts for each message class are **unavailable**, not zero. The attached reconciliation CSV records all 26 under `message_unavailable`.

## Edge status interpretation

In the same six-minute window, Edge logged 226 requests: 220 HTTP 200, 6 HTTP 405, and 0 HTTP 5xx. No request IDs are present to join a Postgres record to an Edge response.

A client/user-request cancellation is consistent with the absence of an Edge 5xx because the client may terminate the request before an HTTP error response is logged. A server statement-timeout cancellation may also fail to appear as an Edge 5xx if the corresponding Edge row is missing or the request is not represented in the same sample. The available records cannot distinguish these explanations.

**Conclusion:** no causal attribution and no message-class split can be claimed from the retained evidence.
