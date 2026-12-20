# SQLSTATE 57014 full-message classification — 2026-12-19 13:03–13:08 UTC

## Result

The full message is available in the Postgres log column `event_message`. All **26/26** SQLSTATE `57014` records have the exact text:

`canceling statement due to statement timeout`

There are **0** records with `canceling statement due to user request`, and **0** records with another message.

| UTC minute | SQLSTATE 57014 | Statement timeout | User request | Other | Full message unavailable |
|---|---:|---:|---:|---:|---:|
| 13:05 | 3 | 3 | 0 | 0 | 0 |
| 13:06 | 14 | 14 | 0 | 0 | 0 |
| 13:07 | 3 | 3 | 0 | 0 | 0 |
| 13:08 | 6 | 6 | 0 | 0 | 0 |
| **Total** | **26** | **26** | **0** | **0** | **0** |

All 26 are severity `ERROR`, backend type `client backend`; 24 command tags are `BIND` and 2 are `SELECT`. The client application is PostgREST 17.1.

## Why the first extraction missed it

The first pass checked `parsed.message` and `message`, which were empty. It did not select the separate top-level `event_message` column. Re-querying `event_message` exposed the complete error text for all 26 rows. The reconciliation CSV has been corrected; none of these 26 should remain in `message_unavailable`.

## Does this explain the missing Edge 5xx?

No—not by itself.

In the same six-minute window, Edge logged 226 requests: 220 HTTP 200, 6 HTTP 405, and 0 HTTP 5xx. The 26 Postgres errors prove server-side statement-timeout cancellation, not client-request cancellation. Therefore the absence of Edge 5xx cannot be explained by the “user request” cancellation path.

The remaining discrepancy is that no request ID links a timed-out PostgREST statement to an Edge response. The Edge sample may be incomplete/unmatched for these requests, or the corresponding response status may not be represented in the retained Edge sample. The current evidence cannot choose between those possibilities. Four Edge requests in the six selected incident windows took 7.6–8.0s and all returned 200; two were in the same minute as 57014 records (13:05 and 13:07), while two were in adjacent minutes (12:27 before 12:28 and 13:47 before 13:48). This is temporal alignment only, not a request-level join.

**Conclusion:** server statement timeout is confirmed for all 26 records; the Edge 5xx discrepancy remains unresolved.
