# Nargis V2 — React and Vite

The current development branch builds three separate Arabic RTL PWA entry points from a shared React/Vite shell:

- `index.html` — النرجس (residents)
- `business.html` — النرجس بيزنس (shops, professionals, food and home businesses)
- `control.html` — إدارة النرجس (moderation and administration)

Run `npm ci`, `npm run dev`, or `npm run build`. Build output is `dist/`. The existing Supabase authorization, business flows, moderation, community posts, search, recovery, and session logic is retained while the presentation shell and role entry points move to React. The route-level screens are still progressively integrated from the existing classic JavaScript modules; the V2 build is not evidence that every route has been rewritten in React or accepted end to end.

The shared design uses Tajawal, Arabic-first layouts, six primary discovery shortcuts, role-specific Nargis flower branding, responsive WebP editorial illustrations, and distinct PWA manifests/icons. No shopping cart, checkout, payment, order management, delivery fleet, or sales commission is included. Sample businesses remain explicitly labelled as examples and are not database records.

Service worker shell caching is public static content only. Supabase requests and private account data are not cached. The three route paths use separate app IDs and role-aware menus but share the existing development backend. Admin access still depends on existing server-side membership/invitation checks.

## Historical implementation notes

The following sections describe earlier checkpoints and remain as historical evidence. Do not replay the previously applied migrations.

## Foundation (N01)
Arabic RTL, mobile-first starter for Nargis 1 (645 feddans) and Nargis 2 (309 feddans).

Run locally: `python3 -m http.server 8080` in this folder, then open http://localhost:8080. No dependencies or environment variables required. Static shell only; region selection and ad drafts are local storage. Search matches category names and aliases, not merchant records. Public publication, sign-in, reviews, merchant profiles, favorites, database, admin and deployment are not implemented. No fake shops, ratings or offers. Service worker caches shell only, not personal data.

Brand and slogan provisional. See docs/PRODUCT.md. No relation to other projects. Do not commit service secrets; repo currently public. A real deployment requires GitHub Contents write access, backend RLS and acceptance review. Old site unchanged.

## N02
See docs/N02.md. Remote migration already applied; never rerun blindly.

## N03 checkpoint
See docs/N03.md. Both development migrations already applied. Serve the static files over HTTPS for full PWA and auth integration. Run `node --test tests/*.cjs`. No new preview or remote commit has been verified.

## N04 checkpoint
See docs/N04.md. Do not reapply migration 20261203123930.

## N05 checkpoint
See docs/N05.md. Four migrations are applied; do not rerun. Run `node --test tests/*.cjs`. Use the separate static preview ZIP with Cloudflare Pages Direct Upload project `nargis-dev-preview`; no deployment yet. Full package contains source and SQL, not secrets.

## N06 checkpoint
See docs/N06.md. Five remote migrations applied; do not rerun. Use the N06 static preview archive for direct upload to the existing development-only Cloudflare Pages project. No real deployment or auth acceptance yet.

## N07 checkpoint
See docs/N07.md. Six migrations applied; do not rerun. Upload N07 preview ZIP to the existing nargis-dev-preview Pages project. Verify Auth URL configuration before actual signup. No deployment or live browser acceptance yet.

## N08 checkpoint
See docs/N08.md. Seven remote migrations applied; do not rerun. Owner invitation pending verified account. Demo fixtures are local and visibly labelled, not database records.

## N09 checkpoint
See docs/N09.md. Eight remote migrations applied; do not rerun. Cloudflare confirmed deploy success on the independent preview project and all 15 static assets present. Live browser and real auth/approval flows still require acceptance. Images and recovery are implemented; data remains demo-first in the development UI.

## N10 — 2026-12-03
Latest preview: https://1562e1bb.nargis-dev-preview.pages.dev — Cloudflare deploy success, real browser acceptance pending. See docs/N10.md and docs/N10-tests.txt. Weighted estimate 68%. No migration added.

## N11 — 2026-12-03
Current preview: https://d8a6c2cb.nargis-dev-preview.pages.dev — Cloudflare deploy success; real browser and account acceptance pending. See docs/N11.md and docs/N11-tests.txt. Ninth migration already applied, do not repeat. Weighted estimate 69%.

## N12 — Rapid Development Mode
Development-only source; see docs/N12.md. Do not deploy until the staged SQL under `supabase/pending/` has been applied and validated on development, and owner-requested final integration acceptance has passed. Existing N11 preview is unchanged. No comprehensive tests or release performed in N12.

## N13 — Rapid Development Mode
See docs/N13.md. Source-only development with specialties, in-app notices, bulk catalog availability and simplified publishing. Apply pending N12 then N13 SQL during integration; do not deploy this version yet. No remote changes. Last verified baseline 69% (N11).

## N14 — Rapid Development Mode
See docs/N14.md. Local staged lifecycle, moderation reasons, appeals, admin queues and account privacy. Four pending SQL scripts; nine historical applied migrations unchanged. Do not deploy until functional scope and integration are approved. Last verified weighted baseline 69%.

## N15 — Rapid Development Mode
See docs/N15.md for the scope audit and remaining decisions. Local staged account restriction/reinstatement, private verification details, exact-item review, pagination and RTL refinements. Five pending scripts; nine historical applied migrations unchanged. Do not deploy before remaining functional work and integration acceptance. Verified baseline remains 69% (N11).

## N16 — Rapid Development Mode
See docs/N16.md for local post expiry/renewal and review protection, merchant list pagination, exact-card search, consolidated navigation and the final scope disposition. Six pending SQL scripts, nine historical applied migrations unchanged. No deployment or integration; last verified weighted baseline remains 69%. Permanent deletion/retention and verification-document policy remain owner decisions, not automatically executed.

## N17 — V1 functional scope frozen (local)
See `docs/RELEASE-V1.md` for approved release policy and `docs/N17.md` for source review, safety fixes and deferred integration gates. Seven pending SQL scripts; nine historical migrations unchanged. Do not apply, test comprehensively, deploy or release without explicit owner authorization. Last verified baseline 69%; preview remains unchanged.

## N18 integration acceptance
See `docs/N18.md`, `docs/N18-tests.txt`, `docs/N18-migration-preflight.json`, and `docs/N18-db-reference-snapshot.json`. 76/76 automated tests passed. Seven pending migrations remain unapplied due to the backup gate; no deployment or launch. Reference snapshot is not a recoverable full backup.

## N19 integration handoff
See [docs/N19.md](docs/N19.md) and [scripts/n19-backup.sh](scripts/n19-backup.sh). Backup and real restore remain required before any pending migrations. No launch.
