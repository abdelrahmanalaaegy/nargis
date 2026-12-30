# Nargis V2 — React and Vite

The current development branch builds three separate Arabic RTL PWA entry points from a shared React/Vite shell:

- `index.html` — النرجس (residents)
- `business.html` — النرجس بيزنس (shops, professionals, food and home businesses)
- `control.html` — إدارة النرجس (moderation and administration)

Run `npm ci`, `npm run dev`, or `npm run build`. Build output is `dist/`. The existing Supabase authorization, business flows, moderation, community posts, search, recovery, and session logic is retained while the presentation shell and role entry points move to React. The route-level screens are still progressively integrated from the existing classic JavaScript modules; the V2 build is not evidence that every route has been rewritten in React or accepted end to end.

The shared design uses Tajawal, Arabic-first layouts, six primary discovery shortcuts, role-specific Nargis flower branding, responsive WebP editorial illustrations, and distinct PWA manifests/icons. No shopping cart, checkout, payment, order management, delivery fleet, or sales commission is included. Sample businesses remain explicitly labelled as examples and are not database records.

Service worker shell caching is public static content only. Supabase requests and private account data are not cached. The three route paths use separate app IDs and role-aware menus but share the existing development backend. Admin access still depends on existing server-side membership/invitation checks.

## Historical notes and current state

Older N01–N19 documents are retained as project history, not as current build or release instructions. Their migration and backup gates describe an earlier checkpoint and are superseded by the current development state.

N12–N17 are already applied in the development database. Their canonical, timestamped migration files remain under `supabase/migrations/`; duplicate `supabase/pending/` copies were removed to prevent accidental replay. Do not rerun those migrations. No database changes were made during the current cleanup.

Current V2 progress, verification evidence, and remaining release blockers are tracked in [docs/NARGIS-V2-DELIVERY.md](docs/NARGIS-V2-DELIVERY.md). Build and test the current React/Vite app with `npm run build` and `npm test`.

## Cleanup V4 distribution

Classic modules remain source files and are concatenated in their existing order into `legacy-runtime.js`. The V4 static build no longer publishes the 19 duplicate standalone JavaScript files. `scripts/cleanup-v4-build-size.cjs` verifies the distribution contract. The three React entry points, offline cache and isolated backend remain unchanged.


## Admin taxonomy review workspace (staging)

The admin route `#taxonomy` provides a human-reviewed queue for missing specialties and high-confidence category mismatches. It is intentionally not an automatic bulk-correction job: each decision requires an authenticated active admin session and a reason, and approved changes are guarded by a business revision check and written to the audit trail.

The review workflow migration is `supabase/migrations/20261221060000_nargis_taxonomy_review_workflow_v1.sql`. Apply it only to the isolated Nargis staging project while validating this PR. The migration creates the review queue and audit infrastructure; it does not bulk-update business taxonomy. Do not apply it to production as part of preview testing.

For a safe staging walkthrough:
1. Sign in with an authorized staging admin account.
2. Open the Admin shortcuts and choose “التصنيفات والتخصصات” (route `#taxonomy`).
3. Confirm the missing-specialty and category-mismatch queues load from the admin RPC.
4. Inspect a proposal without making a decision; verify current/proposed category and specialty, rationale, confidence, and revision state.
5. Exercise approve/reject/defer/request-info only against disposable staging records, and confirm the audit trail records reviewer, reason, and before/after values.
6. Verify stale proposals cannot be approved and that non-admin/anonymous requests are rejected.

A green CI run or successful static build is not a substitute for this authenticated browser walkthrough. Keep the PR in draft until the staging UI and RPC flow have been exercised end to end.
