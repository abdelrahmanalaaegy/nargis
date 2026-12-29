# Nargis mobile performance — baseline and first remediation

Date: 2026-12-29  
Base: `main` at `8f510ee3294b7e0929340460922f33b3103a4c67`  
Work branch: `perf/nargis-mobile-performance-v2`

## Baseline evidence collected before code changes

### Supabase request telemetry

Read-only aggregation of the last 24 hours of Unified Logs on the existing Nargis project. No rows, accounts, phone numbers, tokens, or other user payloads were inspected.

| Signal | Count |
|---|---:|
| Edge log entries | 30,309 |
| Postgres log entries | 3,856 |
| Function log entries | 1,003 |
| Function edge log entries | 681 |
| Auth log entries | 524 |
| PostgREST log entries | 29 |

Highest-volume Data API paths and origin time (milliseconds):

| Request | Count | Average origin | P95 origin | 5xx |
|---|---:|---:|---:|---:|
| GET /businesses | 2,861 | 119.2 | 274 | 0 |
| OPTIONS /businesses | 2,735 | 2.4 | 9 | 0 |
| POST /rpc/notification_unread_count_v3 | 2,699 | 101.5 | 227.1 | 0 |
| GET /listing_photos_v5 | 1,448 | 123.7 | 256.3 | 0 |
| GET /profiles | 1,055 | 98.0 | 214 | 0 |
| GET /offers | 799 | 179.8 | 382 | 0 |
| GET /catalog_items | 635 | 203.3 | 457 | 0 |
| GET /entity_photos | 617 | 192.2 | 464 | 0 |
| GET /app_sections | 308 | 120.2 | 341.1 | 0 |

These are Supabase origin processing times from edge telemetry, not end-to-end mobile timings. They exclude device rendering, download time, and the full multi-request critical path. The high OPTIONS volume is separately visible and should be considered when counting requests on mobile networks.

### Source-level findings

- Resident directory search already has a 400 ms debounce, AbortController cancellation, server-side query filters, and 24-row pagination. Re-adding these mechanisms would duplicate existing behavior.
- Before this change, a text search waited for the business directory request before starting four independent searches (catalog, offers, community posts, and important places). This serialized the critical path.
- Before this change, opening a resident activity waited for the business row and then for products, offers, photos, and availability before the React screen received any data. The business name, description, and contact details were therefore blocked by secondary content.
- The activity loader allowed up to 20 photo rows and selected extra metadata. A read-only aggregate of the current dataset found 63 photos across 47 businesses, an average of 1.34 photos per business and a maximum of 3; average base64 payload was about 94.5 KB per photo, maximum about 126 KB, with a maximum of about 359 KB per business. Therefore the current data does **not** support a claim that the 20-row limit is causing a 2 MB image burst. The change caps the query at the actual observed maximum, selects only the fields needed by the loader, and—most importantly—moves photo retrieval off the activity's first-render critical path.
- The build already reports role-specific initial/deferred JS sizes through the Vite build output. A fresh CI build is needed to record the exact current bundle numbers for this branch.

### Controlled browser before/after results

The final CI comparison completed successfully on Chromium at a 360×800 mobile viewport with simulated 4G (80 ms RTT, 200 KiB/s down, 94 KiB/s up) and 4× CPU slowdown. Supabase responses were mocked with delays based on the observed endpoint latency bands. Sampling was one cold-load sample per role and two Resident journey samples per variant; treat these as controlled directional measurements, not real-device percentiles.

| Journey | Main baseline | Performance branch | Change |
|---|---:|---:|---:|
| Resident React shell ready | 856.8 ms | 867.4 ms | +1.2% |
| Resident legacy runtime ready | 1,719.9 ms | 1,724.2 ms | +0.3% |
| Business React shell ready | 885.0 ms | 845.7 ms | -4.4% |
| Business legacy runtime ready | 2,055.8 ms | 2,021.7 ms | -1.7% |
| Admin React shell ready | 878.6 ms | 869.4 ms | -1.0% |
| Admin legacy runtime ready | 1,758.8 ms | 1,758.3 ms | ~0% |
| Resident first search result | 888 ms | 602 ms | -32.2% |
| Resident all search groups ready | 911 ms | 815 ms | -10.5% |
| Activity essential data visible | 817 ms | 499 ms | -38.9% |
| Activity products/offers ready | 858 ms | 841 ms | -2.0% |

Request and response-size comparison from the same mocked journeys:

| Journey | Requests before → after | Response body bytes before → after |
|---|---:|---:|
| Search | 5 → 5 | 1,570 → 1,570 |
| Activity detail | 9 → 9 | 285,527 → 285,090 (-437 bytes) |

The search body-byte figure is fixture-specific and is not a production payload estimate. Activity bytes are dominated by the three photo payloads; the 437-byte reduction comes from narrower row projections. Request counts remain unchanged because the same content groups are still fetched.

**Interpretation:** the user-visible first business result and essential activity content arrive materially earlier, while complete search is modestly faster. Full activity completion changes little because the secondary work still has to finish. App-shell and legacy-runtime readiness are effectively unchanged; this PR does not solve cold-start time.

### Candidate asset profile

| App | Initial JS raw / gzip | Initial CSS raw / gzip | Initial total raw |
|---|---:|---:|---:|
| Resident | 295,128 / 95,679 bytes | 177,476 / 34,303 bytes | 472,604 bytes |
| Business | 254,874 / 79,968 bytes | 287,179 / 49,142 bytes | 542,053 bytes |
| Admin | 254,873 / 79,967 bytes | 177,476 / 34,303 bytes | 432,349 bytes |

The shared `legacy-runtime.js` is ~107.6 KB transferred and the main JS bundle is ~80.2 KB transferred. Route-level chunks are already present; the global legacy runtime remains on the startup path. CSS coverage profiling found substantial styles unused in the measured first view (Resident ~195.9 KB, Business ~578.6 KB, Admin ~198.2 KB), but these include styles that may be needed on other routes and must not be removed without route-by-route validation.

**Remaining startup work:** a separate, carefully tested effort is needed to split or defer legacy runtime responsibilities and reduce route CSS without delaying required behavior. No dependency was removed because the audit did not establish a safe unused dependency. No additional code-splitting change was made in this PR.

### Read-only RLS query-plan inspection

Representative `EXPLAIN (ANALYZE, BUFFERS)` runs were executed as the `anon` role inside rolled-back, read-only transactions:

| Query | Execution time | Shared buffer hits | Notes |
|---|---:|---:|---|
| Business name/description search | ~47.6 ms | ~1,237 | Uses the active directory lookup index; public visibility checks repeat across candidate businesses. |
| Catalog item search with active-business join | ~147 ms | ~6,474 | RLS visibility subplan executes about 420 times for candidate catalog rows. |
| Same catalog query in privileged diagnostic context | ~11.5 ms | ~21 | Diagnostic contrast only; privileged execution bypasses RLS and is not a user-facing latency target. |
| Offer search | ~12 ms | ~695 | Existing discovery and title/description indexes are used. |
| Important-place search | ~0.7 ms | single-digit buffers | Existing public active/sort index is used. |

The largest remaining database-side cost is the catalog search RLS visibility path. The policy checks visible businesses through `nargis_public_lookup.visible_business_ids`, directory-section membership, enabled sections, and merchant-term visibility. The repeated subplan work explains much of the gap between the catalog query under `anon` and the privileged diagnostic run.

**Security decision:** no RLS policy was weakened or changed. No new index was added blindly: the relevant business, catalog, offer, community-post, and important-place indexes already exist, and the plan points to repeated RLS visibility evaluation rather than a missing basic lookup index. A safe database-side optimization would need a separately reviewed design (for example, a carefully maintained visibility projection or policy rewrite), explicit correctness tests for public visibility and merchant-term rules, and user approval before any migration. It is intentionally outside this PR.

### Existing database safeguards

Read-only catalog inspection found existing indexes for:
- Business discovery and name/description trigram search.
- Catalog item name/description trigram search and business feed ordering.
- Offer title/description trigram search and business feed ordering.
- Community post title/description trigram search.

Existing RLS policies include public visibility constraints, owner/admin boundaries, and the active-session restrictive guard. No policy was changed or weakened. No index or schema change is proposed in this PR based on the current evidence; query plans still need to be checked against the exact live search predicates before any index recommendation.

## First remediation in this PR

- Start the business search and the independent catalog/offer/community/places searches concurrently, retaining existing filters, ranking, cursors, cancellation, and pagination.
- Return the resident activity's essential business data as soon as that request finishes. Fetch products, offers, photos, and availability afterward in parallel; the related-business RPC remains independently loaded.
- Limit the activity photo read to the relevant cover/legacy image rows and select only the fields the screen uses.
- Replace the remaining wildcard reads found in the runtime review/merchant tools with explicit per-table column lists.
- Add regression tests for the concurrent search path, progressive activity rendering, and bounded review reads.
- Extend the Chromium before/after harness to measure Resident search and activity primary/complete readiness, request counts, OPTIONS counts, and mocked response-body bytes over three iterations on simulated 4G and 4x CPU.

## Measurements still outstanding

- CI browser timings for cold app open, first and complete Resident search results, and primary/complete activity readiness on a mid-range mobile profile with weak-network throttling; final values are recorded in the controlled before/after section.
- Real-device request count and transferred bytes for each of those three user journeys. CI captures mocked response-body bytes and request counts for search/detail, while the current 24-hour production telemetry is aggregate and cannot be attributed to a single journey.
- Fresh CI raw/gzip JS and CSS bundle sizes, image transfer sizes, and preview browser evidence.
- EXPLAIN (ANALYZE, BUFFERS) for the actual search and detail SQL under safe, representative staging data.
- A complete repository-wide search for dynamically constructed wildcard projections; the runtime modules inspected so far no longer contain the identified literal `select: '*'` reads.
- Visual and behavioral acceptance of the Resident, Business, and Admin flows.

## Safety

- No production migration, SQL write, RLS change, Supabase configuration change, Cloudflare configuration change, manual deploy, or merge.
- No paid service or new dependency.
- Existing app layout, role gates, filters, ranking, and publication rules are retained.
