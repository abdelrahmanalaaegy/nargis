const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');

const read=file=>readFileSync(path.join(__dirname,file),'utf8');
const migration=read('../supabase/migrations/20261231120000_nargis_unified_moderation_submissions_v1.sql');
const fixture=read('./sql/unified-moderation-v1-fixture.sql');
const assertions=read('./sql/unified-moderation-v1-assertions.sql');
const workflow=read('../.github/workflows/nargis-unified-moderation-postgres17.yml');

test('one immutable submission attempt groups proposed entity data and photos',()=>{
  for(const table of ['moderation_submission_groups_v1','moderation_submissions_v1']){
    assert.match(migration,new RegExp('create table if not exists public\\.'+table,'i'));
  }
  for(const field of ['attempt_no','proposed_data','proposed_photos','previous_data','previous_photos','auto_review_status','rejection_reason','decided_by']){
    assert.match(migration,new RegExp('\\b'+field+'\\b','i'));
  }
  assert.match(migration,/unique\\s*\\(group_id,attempt_no\\)/i);
  assert.match(migration,/current_attempt_no/);
});

test('submission history is owner/admin readable only and writes go through guarded RPCs',()=>{
  assert.match(migration,/enable row level security/i);
  assert.match(migration,/moderation_submission_groups_owner_read_v1[\\s\\S]*?auth\\.uid\\(\\)/i);
  assert.match(migration,/moderation_submission_groups_admin_read_v1[\\s\\S]*?admin_members/i);
  assert.match(migration,/moderation_submissions_owner_read_v1[\\s\\S]*?auth\\.uid\\(\\)/i);
  assert.match(migration,/moderation_submissions_admin_read_v1[\\s\\S]*?admin_members/i);
  assert.match(migration,/revoke all on public\\.moderation_submission_groups_v1,public\\.moderation_submissions_v1 from public,anon,authenticated/i);
  assert.match(migration,/create or replace function public\\.submit_moderation_submission_v1[\\s\\S]*?security definer[\\s\\S]*?set search_path = ''/i);
  assert.match(migration,/create or replace function public\\.decide_moderation_submission_v1[\\s\\S]*?admin membership required/i);
});

test('product automatic evaluation is reusable and does not require mutating the published row',()=>{
  assert.match(migration,/create or replace function nargis_private\\.evaluate_catalog_item_proposal_v1/i);
  assert.match(migration,/create or replace function nargis_private\\.auto_review_catalog_item_v1[\\s\\S]*?evaluate_catalog_item_proposal_v1/i);
  assert.match(migration,/submit_moderation_submission_v1[\\s\\S]*?evaluate_catalog_item_proposal_v1/i);
  assert.match(migration,/auto_review_status/);
  assert.match(migration,/proposed_data/);
});

test('admin approval and rejection are single atomic decisions with required rejection reason',()=>{
  assert.match(migration,/create or replace function nargis_private\\.apply_moderation_submission_v1/i);
  assert.match(migration,/create or replace function public\\.decide_moderation_submission_v1[\\s\\S]*?p_decision='reject'[\\s\\S]*?rejection reason is required[\\s\\S]*?apply_moderation_submission_v1/i);
  assert.match(migration,/for update/);
  assert.match(migration,/previous_data/);
  assert.match(migration,/previous_photos/);
});

test('isolated PostgreSQL acceptance covers rollback, retry, revisions, history, and published media',()=>{
  assert.match(workflow,/image: postgres:17/);
  assert.match(workflow,/Apply unified moderation migration twice/);
  for(const section of ['$business_review$','$rollback_test$','$rollback_retry$','$catalog_review$','$offer_review$','$stale_revision$','$owner_rls$','$other_rls$','$admin_rls$']){
    assert.ok(assertions.includes(section),'missing SQL acceptance section '+section);
  }
  for(const phrase of ['published business data or cover changed before decision','failed approval did not roll back both data and photo','resubmission history was not retained','product rejection changed published data or photo','stale business revision was incorrectly approved']){
    assert.ok(assertions.includes(phrase),'missing behavioral assertion: '+phrase);
  }
  assert.ok(fixture.includes('moderation_submissions_v1')===false,'fixture must create base schema only; migration owns moderation tables');
});

test('Google Maps is outside the unified moderation migration',()=>{
  assert.doesNotMatch(migration,/google_maps_url|p_google_maps_url|maps\\.app\\.goo/i);
});
