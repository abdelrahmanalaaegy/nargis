'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=path=>fs.readFileSync(path,'utf8');

const adminUi=read('n18.js');
const moderationUi=read('n07.js');
const ownerSaveUi=read('reference-ui.js');
const ownerHome=read('src/business-home-workspace.jsx');
const controlMigration=read('supabase/migrations/20261224150325_nargis_rawnaq_superadmin_control_allowlist_v1.sql');
const detailEdit=read('supabase/migrations/20261224151342_nargis_admin_business_edit_v1.sql');
const auditFix=read('supabase/migrations/20261224151402_nargis_admin_business_edit_audit_fix_v1.sql');
const grants=read('supabase/migrations/20261224151542_nargis_admin_business_edit_exec_grants_v1.sql');
const archiveState=read('supabase/migrations/20261224151622_nargis_admin_business_owner_archive_state_v1.sql');
const adminScope=read('supabase/migrations/20261224151921_nargis_rawnaq_admin_member_scope_v1.sql');
const safeFields=read('supabase/migrations/20261224151947_nargis_admin_business_edit_safe_fields_v1.sql');
const identityGuard=read('supabase/migrations/20261224152217_nargis_admin_business_edit_identity_guard_v1.sql');
const protectedFinalScope=read('supabase/migrations/20261224152622_nargis_protected_business_control_final_scope_v1.sql');
const emailPrivacy=read('supabase/migrations/20261224152426_nargis_admin_business_email_privacy_v1.sql');
const acl=read('supabase/migrations/20261224151653_nargis_admin_business_list_acl_v1.sql');

test('Rawnaq owner duplicate points to approved non-deleted primary without merging records',()=>{
  assert.match(ownerHome,/const duplicateRecords=useMemo/);
  assert.match(ownerHome,/item\.status==='approved'/);
  assert.match(ownerHome,/duplicate\.primary\.id/);
  assert.match(ownerHome,/فتح النشاط الأساسي/);
  assert.match(ownerHome,/merchant-home-business-entry/);
  assert.match(ownerHome,/اسم مشابه لنشاط آخر/);
  assert.match(ownerHome,/normalize\('NFKC'\)/);
  assert.match(ownerHome,/u064B/);
  assert.doesNotMatch(ownerHome,/690b7849-de04-476a-b608-a85b610df24e/);
});

test('protected activity control stays limited to the explicit Rawnaq allowlist',()=>{
  assert.match(controlMigration,/nargis_private\.v5_is_super_admin\(\)/);
  assert.match(controlMigration,/protected_business_control_allowlist/);
  assert.match(controlMigration,/690b7849-de04-476a-b608-a85b610df24e/);
  assert.match(controlMigration,/protected owner activity/);
  assert.match(controlMigration,/review_revision<>p_revision/);
});

test('admin editor only changes approved editable fields and preserves moderation and relations',()=>{
  assert.match(detailEdit,/admin_business_detail_v1/);
  assert.match(detailEdit,/admin_business_update_v1/);
  assert.match(detailEdit,/nargis_private\.v5_is_super_admin\(\)/);
  assert.match(detailEdit,/review_revision<>p_expected_revision/);
  assert.match(detailEdit,/status,.*paused/s);
  assert.match(detailEdit,/business_admin_edit/);
  assert.match(adminScope,/can_manage_business_v1/);
  assert.match(adminScope,/public\.admin_members/);
  assert.match(adminScope,/protected_business_control_allowlist/);
  assert.match(protectedFinalScope,/nargis_private\.v5_is_super_admin\(\)/);
  assert.match(protectedFinalScope,/public\.admin_members/);
  assert.match(protectedFinalScope,/protected_business_control_allowlist/);
  assert.match(protectedFinalScope,/is_super and not exists\(select 1 from nargis_private\.owner_invitation/);
  assert.match(protectedFinalScope,/is_super or exists\(select 1 from public\.admin_members/);
  assert.match(safeFields,/key_name not in \('name','description','public_phone','public_location','hours_text','service_mode'\)/);
  assert.doesNotMatch(safeFields,/social_links/);
  assert.match(identityGuard,/key_name not in \('description','public_phone','public_location','hours_text','service_mode'\)/);
  assert.doesNotMatch(identityGuard,/set name=/i);
  assert.doesNotMatch(detailEdit,/set status=|status\s*=\s*'pending'/i);
  assert.doesNotMatch(detailEdit,/delete from public\.(entity_photos|catalog_items)/i);
  assert.match(auditFix,/v_before:=jsonb_build_object/);
  assert.match(grants,/grant execute on function nargis_private\.admin_business_detail_v1/);
  assert.match(grants,/jsonb_object_keys\(p_payload\) as keys\(key_name\)/);
});

test('admin UI provides edit workflow with revision check, audit reason and visible owner-archive state',()=>{
  assert.match(adminUi,/data-admin-edit-business/);
  assert.match(adminUi,/business admin access required/);
  assert.match(adminUi,/#moderate\/businesses\/all\/0\/'\+encodeURIComponent\(r\.name\)/);
  assert.match(adminUi,/admin_business_detail_v1/);
  assert.match(adminUi,/admin_business_update_v1/);
  assert.match(adminUi,/p_expected_revision:Number\(detail\.review_revision\)/);
  assert.match(adminUi,/سبب التعديل الإداري/);
  assert.doesNotMatch(adminUi,/روابط التواصل \(JSON\)/);
  assert.match(adminUi,/التعديل يحافظ على حالة النشر الحالية/);
  assert.match(adminUi,/اسم النشاط \(للعرض فقط\)/);
  assert.doesNotMatch(adminUi,/const payload=\{name:String\(data\.get\('name'\)/);
  assert.match(adminUi,/ownerDeleted=!!r\.merchant_deleted_at/);
  assert.match(adminUi,/const owner=String\(row\.owner_id\|\|''\)/);
  assert.match(emailPrivacy,/case when is_super then u\.email::text else null::text end/);
  assert.match(adminUi,/مخفي بواسطة صاحب النشاط/);
});

test('admin list distinguishes owner soft-delete from administrative archive and limits RPC ACL',()=>{
  assert.match(archiveState,/merchant_deleted_at timestamptz/);
  assert.match(archiveState,/b\.deleted_at/);
  assert.match(acl,/revoke all on function nargis_private\.admin_businesses_control_v1/);
  assert.match(acl,/grant execute on function nargis_private\.admin_businesses_control_v1/);
});

test('owner identity edits require review while activity photos enter their own admin queue',()=>{
  const start=ownerSaveUi.indexOf('window.nargisSaveBusiness=async function');
  const end=ownerSaveUi.indexOf('window.nargisSoftDeleteBusiness',start);
  const save=ownerSaveUi.slice(start,end);
 assert.match(save,/nargisSubmitModerationV1\('businesses',targetId\|\|null,targetBusinessId\|\|null,payload,\{\.\.\.\(form\.moderation_photos\|\|\{\}\),\.\.\.photos\},form\.moderation_group_id\|\|null\)/);
  assert.match(save,/String\(form\.original_name/);
 assert.match(save,/nargisSubmitModerationV1\('businesses',targetId\|\|null,targetBusinessId\|\|null,payload,\{\.\.\.\(form\.moderation_photos\|\|\{\}\),\.\.\.photos\},form\.moderation_group_id\|\|null\)/);
  assert.match(save,/for\(const kind of \['cover','card'\]\)/);
});

test('admin moderation route supports rejection with a required reason',()=>{
  assert.match(moderationUi,/async function moderate07/);
  assert.match(moderationUi,/\['rejected','suspended','dismissed'\]/);
  assert.match(moderationUi,/await write05\(table,\{status:next,review_reason:reason\}/);
  assert.match(moderationUi,/سبب قرار المراجعة/);
  assert.match(moderationUi,/data-save-reason07/);
});
