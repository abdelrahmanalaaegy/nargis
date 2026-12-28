# Merchant offer lifecycle RLS repair

Migration `20261228020000_nargis_merchant_offer_lifecycle_rls_repair_v1.sql`
repairs the offer lifecycle changes introduced by PR #267 and PR #268.

## Proven issues repaired

- PR #268 attempted to remove `offers_ends_at_check`, while production may use
  `offers_check1`. The repair removes both known legacy names only, then adds
  `offers_end_mode_v1_check`.
- Legacy offer SELECT policies are replaced with exact public, owner, and admin
  predicates. The legacy permissive `nargis_deep_update_auth` UPDATE policy is
  removed entirely; explicit owner and admin policies are the only update paths.
- `listing_photo_public_v5` now applies offer pause, soft-delete, expiry,
  merchant status, and business visibility consistently.
- `can_read_listing_photo_v2` and `can_manage_listing_photo_parent_v1` now reject
  owner access when the business is admin-deleted or the offer is merchant-deleted.
  Catalog photo ownership and visibility remain separate.
- The offer lifecycle trigger runs after the shared publication guard so an owner
  edit to approved offer copy reliably returns the offer to moderation. The owner
  INSERT policy checks the final `pending` row produced by that trigger, while the
  fixture starts from the production pre-repair `approved` policy to catch ordering
  regressions.
- Offer notifications use the same visible-business and enabled-offers-section
  checks as resident-facing offer visibility.
- Favorite and personal-interest notification triggers explicitly watch
  `until_sold_out` as well as the other eligibility columns. PostgreSQL 17
  assertions cover a single-column activation of an expired offer (both notice
  channels fire once), a single-column switch on an already eligible offer
  (deduplicated), and rejection of the reverse one-column switch when no valid
  `ends_at` is supplied (no state change or extra notice). Existing paired
  end-mode transitions continue to verify moderation status is preserved.
- The lifecycle trigger function has no direct `EXECUTE` grant for client roles;
  PostgreSQL invokes it through the installed trigger.
- Lifecycle privilege detection does not trust `request.jwt.claim.role` inside
  the `SECURITY DEFINER` trigger. It checks PostgreSQL's active `role` setting
  (set by the trusted request role switch) or immutable `session_user`, plus the
  explicit `admin_members` allowlist. Assertions forge both JWT role GUCs as
  `authenticated` and verify an approved offer returns to `pending`, while a
  real `SET ROLE service_role` retains the intended bypass.

## Safety

This is a new forward-only migration that runs after
`20261228010000_nargis_merchant_offer_controls_v1.sql`. It is idempotent and
does not rewrite earlier migration files. It replaces only the named offer
and photo policies/functions/triggers needed for the repair, removes the
legacy permissive offer UPDATE path, does not disable RLS, does not grant
service-role privileges to client roles, and does not delete offer or photo
rows.
