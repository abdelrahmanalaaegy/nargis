# Nargis V2 — controlled beta handoff
Date: 2026-12-08
Deployed source: c27673ba4590939f36a1336472960cfe5a06f47e
Verified artifact: 16139615721 (SHA256 4aced9aeb238d5424585f503f73aa984e30746c48c4eef18d8ce866f255fcc7f)
Preview deployment: 7b211a79-354b-4f77-949b-961fd97897e6
Rollback reference: 82b88744-b329-4b43-a630-66e7d6adc331 (older PWA defects; rollback only if necessary).
Production canonical deployment unchanged: d8a6c2cb-0e7e-467f-bf2e-d064c0b016a2.

## Evidence
- 108 source tests and three role builds, previously verified.
- 28 published routes and 11 isolated browser test groups: https://github.com/abdelrahmanalaaegy/nargis/actions/runs/47976652971
- 17 canonical migrations and isolated SQL role lifecycle; live negative-auth checks: https://github.com/abdelrahmanalaaegy/nargis/actions/runs/47994546490
- Actual disposable local Supabase signup, login, invitation, merchant submission, admin approval, resident visibility, product/offer approvals, favorites isolation, session refresh/revocation: https://github.com/abdelrahmanalaaegy/nargis/actions/runs/47995361472
- Corrected manifest/service worker and offline startup on actual deployed preview: https://github.com/abdelrahmanalaaegy/nargis/actions/runs/47996306030
- Live public auth configuration: email signup enabled, confirmation required; public confirmation landing returns 200; CSP/nosniff pass: https://github.com/abdelrahmanalaaegy/nargis/actions/runs/47996793828 (auth-configuration job)
- Isolated recovery callback with mocked API at both canonical callback and preview: https://github.com/abdelrahmanalaaegy/nargis/actions/runs/47996936317 (recovery-callback job)
- Disposable pg_dump/pg_restore with 27 public tables, 95 public policies, fixture rows and exact reviewed CHECK deparser normalization, plus invalid media rejection: https://github.com/abdelrahmanalaaegy/nargis/actions/runs/47997020594
- Remote schema migration list has 17 entries; public tables without RLS: 0. Security advisor: four INFO-only private-schema tables without permissive policies. Do not add permissive policies simply to silence INFO.

## Gate status
TECHNICAL_STAGING=PASS
CONTROLLED_BETA=CONDITIONAL
PUBLIC_RELEASE=NOT_APPROVED
REMOTE_DATA_MUTATIONS=0
ADDITIONAL_PAID_SERVICES=0

## Owner acceptance (requires real inbox/device; not completed)
1. Open the control preview, create an account with the existing invited email, confirm it, sign in, complete the profile if needed and select تفعيل دعوة الإدارة in الحساب.
2. Confirm owner-only review controls are available. Do not grant administrative roles by editing user metadata or bypassing invitation.
3. A real merchant and resident create accounts and confirm delivery before invitations are broadened. Confirm a merchant submits a real authorized test listing, owner approves, resident sees it, and sign-out/login and password reset work.
4. Install each PWA on a real Android phone, verify separate launcher identities and offline startup; offline shell does not imply live data updates.
5. Check delivery/rate limits with the existing email provider before expanding the cohort. Never assume unlimited transactional mail.
6. Keep scope to staging; no main merge, production promotion, migration replay, or paid changes.

## Stable preview links
- Resident: https://7b211a79.nargis-dev-preview.pages.dev/
- Business: https://7b211a79.nargis-dev-preview.pages.dev/business
- Control: https://7b211a79.nargis-dev-preview.pages.dev/control

No user account or invitation consumed in the hosted project. No application identity changes during final gate review. The confirmation callback points to the older canonical site; recovery landing was verified there with intercepted API, not actual email delivery. Local backup restoration is not a hosted production backup.
