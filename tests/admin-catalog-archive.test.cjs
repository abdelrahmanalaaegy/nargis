const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const migration=fs.readFileSync('supabase/migrations/20261224163000_nargis_admin_catalog_soft_delete_v1.sql','utf8');
const hardeningMigration=fs.readFileSync('supabase/migrations/20261224170000_nargis_admin_catalog_archive_policy_hardening_v1.sql','utf8');
const photoVisibilityMigration=fs.readFileSync('supabase/migrations/20261224173000_nargis_admin_archived_photo_visibility_v1.sql','utf8');
const nullGuardMigration=fs.readFileSync('supabase/migrations/20261224180000_nargis_admin_catalog_archive_null_guards_v1.sql','utf8');
const runtime=fs.readFileSync('reference-ui.js','utf8');
const workspace=fs.readFileSync('src/admin-catalog-archive.jsx','utf8');
const routes=fs.readFileSync('src/control-routes.jsx','utf8');
const home=fs.readFileSync('src/control-home-workspace.jsx','utf8');
const roleGuard=fs.readFileSync('scripts/n29-roles.js','utf8');

test('admin catalog archive is reversible and never hard-deletes the catalog row',()=>{
  assert.match(migration,/admin_deleted_at timestamptz/);
  assert.match(migration,/admin_deleted_by uuid/);
  assert.match(migration,/admin_deleted_reason text/);
  assert.match(migration,/admin_deleted_previous_status text/);
  assert.match(migration,/admin_deleted_previous_available boolean/);
  assert.match(migration,/available=false/);
  assert.match(migration,/admin_deleted_at=null/);
  assert.doesNotMatch(migration,/delete from public\.catalog_items/i);
  assert.doesNotMatch(migration,/truncate .*catalog_items/i);
});

test('archive and restore require admin membership, active session, reason and optimistic revision',()=>{
  assert.match(migration,/exists\(select 1 from public\.admin_members a where a\.user_id=v_actor\)/);
  assert.match(migration,/nargis_private\.is_account_access_allowed\(v_actor,v_session\)/);
  assert.match(migration,/char_length\(btrim\(p_reason\)\) not between 5 and 500/);
  assert.match(migration,/v_item\.review_revision<>p_expected_revision/);
  assert.match(migration,/catalog_item_admin_archive_audit/);
  assert.match(migration,/grant execute on function nargis_private\.admin_catalog_archive_decide_v1/);
  assert.match(migration,/revoke all on function nargis_private\.admin_catalog_archive_decide_v1/);
});

test('archiving preserves reports, photo rows and auto-review history',()=>{
  assert.match(migration,/report_count/);
  assert.match(migration,/catalog_item_auto_review_audit/);
  assert.match(migration,/catalog_item_admin_archive_audit/);
  assert.doesNotMatch(migration,/delete from public\.reports/i);
  assert.doesNotMatch(migration,/delete from public\.listing_photos_v5/i);
  assert.doesNotMatch(migration,/delete from nargis_private\.catalog_item_auto_review_audit/i);
});

test('merchant policies cannot edit or re-publish an administratively archived product',()=>{
  assert.match(migration,/admin_deleted_at is null/);
  assert.match(migration,/drop policy if exists nargis_deep_update_auth/);
  assert.match(hardeningMigration,/drop policy if exists catalog_items_owner_update/);
  assert.match(migration,/catalog_items_authenticated_read/);
});

test('archive audit is private and protected by RLS with no direct client grants',()=>{
  assert.match(migration,/alter table nargis_private\.catalog_item_admin_archive_audit enable row level security/);
  assert.match(migration,/revoke all on nargis_private\.catalog_item_admin_archive_audit from public, anon, authenticated/);
});

test('admin archive UI uses server-backed feed and requires a documented reason',()=>{
  assert.match(workspace,/nargisAdminCatalogArchiveFeed/);
  assert.match(workspace,/nargisAdminCatalogArchiveDecision/);
  assert.match(workspace,/سبب الأرشفة — مطلوب للتوثيق/);
  assert.match(workspace,/سبب الاستعادة — مطلوب للتوثيق/);
  assert.match(workspace,/expected_revision:selected\.review_revision/);
});

test('admin archive workspace is reachable from the control app',()=>{
  assert.match(routes,/#catalog-archive/);
  assert.match(home,/أرشيف المنتجات/);
  assert.ok(roleGuard.includes("const admin=new Set(") && roleGuard.includes("'catalog-archive'"));
});

test('archived products are hidden from merchant editing and photo management',()=>{
  assert.match(runtime,/admin_deleted_at:'is.null'/);
  assert.match(runtime,/merchant_deleted_at:'is.null',admin_deleted_at:'is.null'/);
  assert.match(hardeningMigration,/c\.admin_deleted_at is null/);
  assert.match(hardeningMigration,/drop policy if exists catalog_items_owner_update/);
});

test('archived product photos remain available to admins but not public or merchant readers',()=>{
  assert.match(photoVisibilityMigration,/c\.admin_deleted_at is null/);
  assert.match(photoVisibilityMigration,/public\.admin_members/);
});

test('null archive actions and scopes fail closed',()=>{
  assert.match(nullGuardMigration,/p_action is null or p_action not in/);
  assert.match(nullGuardMigration,/p_scope is null or p_scope not in/);
});
