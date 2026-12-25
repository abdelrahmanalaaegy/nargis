const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('hard-delete audit action is allowed by the production audit constraint', () => {
  const migration = read('supabase/migrations/20261225110000_nargis_business_hard_delete_audit_action_v1.sql');
  const fixture = read('tests/sql/business-permanent-delete-fixture.sql');
  assert.match(migration, /admin_control_audit_action_check/i);
  assert.match(migration, /business_hard_delete/);
  assert.match(fixture, /action text not null check \(action in \([\s\S]*business_hard_delete[\s\S]*\)\)/i);
});

test('permanent business deletion is a guarded database RPC, not a client-side delete', () => {
  const sql = read('supabase/migrations/20261225090000_nargis_business_permanent_delete_v1.sql');
  assert.match(sql, /create or replace function nargis_private\.delete_business_permanently_v1/i);
  assert.match(sql, /security definer\s+set search_path = ''/i);
  assert.match(sql, /require_active_session\(\)/i);
  assert.match(sql, /is_account_access_allowed\(v_actor, v_session\)/i);
  assert.match(sql, /v_business\.owner_id <> v_actor and not v_is_admin/i);
  assert.match(sql, /btrim\(p_confirmation_name\) is distinct from v_business\.name/i);
  assert.match(sql, /p_expected_revision is not null/i);
  assert.match(sql, /revoke all on function public\.delete_business_permanently_v1/i);
  assert.match(sql, /grant execute on function public\.delete_business_permanently_v1[\s\S]*to authenticated/i);
});

test('hard deletion preserves required ad ledgers while redacting activity-identifying payloads', () => {
  const sql = read('supabase/migrations/20261225090000_nargis_business_permanent_delete_v1.sql');
  assert.match(sql, /ad_campaigns_v1_business_id_fkey[\s\S]*on delete set null/i);
  assert.match(sql, /ad_merchant_requests_v2_business_id_fkey[\s\S]*on delete set null/i);
  assert.match(sql, /creative_b64 = null[\s\S]*transfer_number = null[\s\S]*proof_b64 = null/i);
  assert.match(sql, /target_kind = 'external'[\s\S]*target_value = 'https:\/\/deleted\.invalid\/'[\s\S]*enabled = false[\s\S]*lifecycle_status = 'cancelled'/i);
  assert.match(sql, /delete from public\.ad_creatives_v1[\s\S]*where campaign_id in \([\s\S]*business_id = p_business_id/i);
  assert.doesNotMatch(sql, /delete from public\.ad_campaigns_v1/i);
  assert.match(sql, /blocked_pending_payment/);
  assert.match(sql, /blocked_pending_booking/);
  assert.match(sql, /blocked_linked_ad_request/);
  assert.match(sql, /blocked_trial_award/);
  assert.match(sql, /protected_business_control_allowlist/);
  assert.match(sql, /update nargis_private\.admin_control_audit[\s\S]*reason = 'تم حذف النشاط نهائيًا'/i);
});

test('taxonomy history and a minimal deletion audit survive without retaining the business row', () => {
  const sql = read('supabase/migrations/20261225090000_nargis_business_permanent_delete_v1.sql');
  const queueClose = read('supabase/migrations/20261225093000_nargis_business_permanent_delete_queue_close_v1.sql');
  const auditRetention = read('supabase/migrations/20261225094500_nargis_business_delete_audit_actor_retention_v1.sql');
  assert.match(sql, /create table if not exists nargis_private\.business_deletion_audit/i);
  assert.match(sql, /business_taxonomy_admin_change_audit[\s\S]*on delete set null/i);
  assert.match(sql, /business_taxonomy_review_audit[\s\S]*on delete set null/i);
  assert.match(sql, /catalog_item_admin_archive_audit[\s\S]*alter column catalog_item_id drop not null/i);
  assert.match(sql, /catalog_item_auto_review_audit[\s\S]*set catalog_item_id = null,[\s\S]*reason = null/i);
  assert.match(sql, /rationale = 'تم حذف النشاط نهائيًا'/i);
  assert.match(queueClose, /state = 'deferred'[\s\S]*reviewed_at = now\(\)[\s\S]*reviewed_by = null/i);
  assert.match(queueClose, /v_previous_ads_action text := current_setting\('nargis\.ads_lifecycle_action',true\)/i);
  assert.match(queueClose, /v_actor_role := case when v_is_admin and \(v_business\.owner_id <> v_actor or p_reason is not null\) then 'admin' else 'merchant' end/i);
  assert.match(queueClose, /insert into nargis_private\.admin_control_audit[\s\S]*case when v_actor_role = 'admin' then 'حذف نهائي للنشاط' else 'حذف نهائي بطلب صاحب النشاط' end/i);
  assert.match(queueClose, /placements = ARRAY\['A01'\]::text\[\][\s\S]*topics = '\{\}'[\s\S]*keywords = '\{\}'[\s\S]*areas = ARRAY\['all'\]::text\[\][\s\S]*pause_reason = null/i);
  assert.match(queueClose, /rejection_reason = case when status = 'rejected' then 'تم حذف النشاط نهائيًا' else null end/i);
  assert.match(queueClose, /alter table public\.reports[\s\S]*num_nonnulls\(business_id,post_id,offer_id,catalog_id\)=0 and status in \('resolved','dismissed'\)/i);
  assert.match(queueClose, /update public\.reports r[\s\S]*status = 'resolved'[\s\S]*review_revision = r\.review_revision \+ 1/i);
  assert.match(queueClose, /review_reason = case when r\.status = 'resolved' then r\.review_reason else null end/i);
  assert.match(queueClose, /set_config\('nargis\.ads_lifecycle_action',coalesce\(v_previous_ads_action,''\),true\)/i);
  assert.match(auditRetention, /alter column actor_id drop not null[\s\S]*on delete set null/i);
  assert.match(sql, /update nargis_private\.business_taxonomy_review_queue[\s\S]*set business_id = null/i);
  assert.match(sql, /insert into nargis_private\.business_deletion_audit/i);
  assert.match(sql, /business_hard_delete/);
  assert.match(sql, /when foreign_key_violation then[\s\S]*blocked_dependency/i);
});

test('merchant and admin UIs require typing the exact activity name before permanent deletion', () => {
  const merchant = read('src/business-workspace.jsx');
  const admin = read('n18.js');
  const api = read('reference-ui.js');
  const roleSplit = read('scripts/legacy-role-split.mjs');
  assert.match(merchant, /permanentDeleteName\.trim\(\)!==String\(data\.business\?\.name\|\|''\)/);
  assert.match(merchant, /حذف النشاط نهائيًا/);
  assert.match(merchant, /settingsView==='delete'/);
  assert.match(admin, /data-business-name=/);
  assert.match(admin, /confirmationName!==form\.dataset\.businessName/);
  assert.match(admin, /data-action="delete"/);
  assert.match(api, /nargisDeleteBusinessPermanentlyV1/);
  assert.match(api, /delete_business_permanently_v1/);
  assert.match(roleSplit, /nargisDeleteBusinessPermanentlyV1/);
  assert.match(admin, /business_soft_delete:'أرشف نشاطًا'/);
  assert.match(admin, /business_hard_delete:'حذف نشاطًا نهائيًا'/);
});
