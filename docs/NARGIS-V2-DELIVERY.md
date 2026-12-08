# NARGIS V2 — delivery checkpoint

## Current checkpoint

- Branch: `work/nargis-vibrant-ui-fix`
- Local code checkpoint: `9608d1937f30ab3528575ef173baa86d0a511cf4`
- Pages deployment commit metadata: `55a54f8333ada0532266f284f218c9c1a52174c0` (same integrated source tree; GitHub API branch commit)
- Starting commit: `a3bcf36d454a0dbdba11bc5ed6e79d757326eb25`
- Stack: React 19 + Vite, three independent Arabic RTL PWA entries.
- Development database: the seven N12–N17 migrations are applied. Keep the canonical SQL files under `supabase/migrations/`; never replay them. Duplicate pending copies were removed in the cleanup that follows this checkpoint.

## Integrated screens

- **النرجس:** home, directory/search, offers, and activity details with public products, offers, consented contact links, pagination, and real interaction recording.
- **النرجس بيزنس:** activity dashboard and submission, product/service/offer management, owner-scoped 30-day interaction metrics.
- **إدارة النرجس:** authenticated dashboard with live moderation counts and direct links to the existing review queues.
- Resident home now loads up to three scheduled ad slots from the existing `home_ad_slots` table. Supported media are images, GIF, and MP4; internal targets resolve to a published business/product/offer/post, and external targets require HTTPS. Empty slots stay hidden.
- Control dashboard exposes the three ad slots only to authorized admins, with media-size/type checks, scheduled dates, and published-target selectors. RLS remains the server-side gate.
- Resident navigation remembers its originating route and scroll position when opening a business. Product and offer links deep-link to the intended item and highlight it.
- Existing resident community, account, authentication, moderation, privacy, and lifecycle screens continue through the established data and route modules while migration to React proceeds.

## Evidence

- Current source suite after the feature changes: `npm test` passed 97/97, including four focused home-ad tests.
- Current Vite production build: `npm run build` passed again for deployment (Vite 7.3.8; all three role entry points).
- `git diff --check` passed before the feature commit. No test suite was rerun after it; the build was rerun for deployment.

## Current cleanup

- Removed three provisional SVG crops with no runtime references; retained the current WebP illustrations and the three apps’ logo, icon, maskable, and splash assets.
- Removed duplicate `supabase/pending/` migration copies. The canonical applied migration history is untouched.
- Removed the legacy N26–N28 static preview pipeline and its preview-only guard/backend files; current CI is the N29 React/Vite pipeline.
- Removed obsolete backup/fingerprint scripts explicitly superseded by N25.
- Updated the isolated PostgreSQL rehearsal to use the canonical 16-file schema only; it no longer stages/replays the seven applied migration copies. The rehearsal itself was not run in this environment.
- Updated the N16 lifecycle test to read the canonical applied migration.
- Updated route comments and the README so the old backup/migration gate is not presented as current.

## Release status

Cloudflare Pages development preview deployment `8d90b722-0b99-456d-bbf1-dbf55f57641b` completed successfully on 2026-12-08. Use the deployment-specific URL:

- Resident: `https://8d90b722.nargis-dev-preview.pages.dev/`
- Business: `https://8d90b722.nargis-dev-preview.pages.dev/business`
- Control: `https://8d90b722.nargis-dev-preview.pages.dev/control`

Pages reports the deployment environment as `preview`, its stage as `success`, and 56 manifest files including root `index.html`. The earlier 404s came from a direct-upload manifest using the wrong hash scheme; the assets have now been re-uploaded with the BLAKE3/Base64/extension 32-hex hashes used by Wrangler. The new URL is confirmed by Pages metadata but has not been visually checked after correction because the browser tool hit its retry limit on the site's 404 responses. Do not use prior URLs `work-nargis-vibrant-ui-fix...`, `73224af9...`, or `e3bd5a91...`.

No production or main-branch changes. No database mutation, migration replay, or paid service was used. No demo ads or admin membership were inserted. The dev database currently has no `admin_members` records and no ad rows, so authenticated ad editing and rendering with populated ads were not exercised. Full authenticated business-to-control-to-resident acceptance, PWA installation, real session testing, and broad visual comparison remain open. Do not assign a weighted completion percentage until those checks are evidenced.
