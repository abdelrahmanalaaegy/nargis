# Merchant offer lifecycle RLS repair

Migration `20261228020000_nargis_merchant_offer_lifecycle_rls_repair_v1.sql`
repairs the offer lifecycle changes introduced by PR #267 and PR #268.

## Proven issues repaired

- PR #268 attempted to remove `offers_ends_at_check`, while production may use
  `offers_check1`. The repair removes both known legacy names only, then adds
  `offers_end_mode_v1_check`.
- Legacy policies such as `offers_read_v2`, `offers_anon_read`, and
  `offers_authenticated_read` could expose rows outside the merchant lifecycle.
  The repair replaces the public, owner, and admin offer policies with exact
  lifecycle predicates.
- `listing_photo_public_v5` now applies offer pause, soft-delete, expiry,
  merchant status, and business visibility consistently.
- `can_read_listing_photo_v2` and
  `can_manage_listing_photo_parent_v1` now follow offer lifecycle and deletion
  rules without changing catalog photo behavior.
- Merchant and publication triggers now preserve moderation state when a merchant
  edits offer copy or lifecycle fields.
- Favorite and personal-interest notification triggers recognize
  `until_sold_out=true` and retain event-key deduplication.

## Safety

The migration is additive and idempotent. It does not modify old migrations,
does not disable RLS, does not grant service roles to client roles, and does
not delete existing offer or photo rows.
