'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=path=>fs.readFileSync(path,'utf8');
const migration=read('supabase/migrations/20270101090000_nargis_unified_content_review_v1.sql');
const runtime=read('reference-ui.js');
const merchant=read('src/business-workspace.jsx');
const photos=read('src/business-photo-workspace.jsx');
const reviewUi=read('src/content-review-workspace.jsx');
const businessRoutes=read('src/business-routes.jsx');
const controlRoutes=read('src/control-routes.jsx');
const main=read('src/main.jsx');
const legacyModeration=read('n07.js');
const catalogAuto=read('supabase/migrations/20261223190000_nargis_catalog_auto_moderation_v1.sql');

test('unified review requests are private, owner-bound, idempotent, and one-pending-per-entity',()=>{
 assert.match(migration,/create table if not exists nargis_private\.content_review_requests/i);
 assert.match(migration,/alter table nargis_private\.content_review_requests enable row level security/i);
 assert.match(migration,/revoke all on nargis_private\.content_review_requests[^;]*authenticated/i);
 assert.match(migration,/unique\(owner_id,idempotency_key\)/);
 assert.match(migration,/content_review_requests_one_pending_entity_idx[\s\S]*?where status='pending'/);
 assert.match(migration,/where owner_id=v_owner and idempotency_key=p_idempotency_key/);
 assert.match(migration,/where entity_type=p_entity_type and entity_id=p_entity_id and status='pending'[\s\S]*?for update/);
});

test('multiple merchant edits before a decision merge into the same request',()=>{
 assert.match(migration,/Multiple edits submitted before the decision join the same pending request/);
 assert.match(migration,/payload=payload\|\|p_payload,assets=assets\|\|p_assets/);
 assert.match(migration,/v_request\.base_revision<>v_revision/);
 assert.match(migration,/unique\(case_id,attempt_no\)/);
});

test('new activities and offers enter review atomically with their initial images',()=>{
 assert.match(migration,/merchant_create_business_review_v1/);
 assert.match(migration,/merchant_create_offer_review_v1/);
 assert.match(runtime,/merchant_create_business_review_v1/);
 assert.match(runtime,/merchant_create_offer_review_v1/);
 assert.match(migration,/status='pending'[\s\S]*?merchant_submit_content_review_v1/);
 assert.match(migration,/operation text not null check \(operation in \('create','update'\)\)/);
});

test('approval applies the complete business or offer snapshot and media atomically',()=>{
 assert.match(migration,/if p_decision='approved' then[\s\S]*?update public\.businesses set/);
 assert.match(migration,/update public\.businesses set[\s\S]*?delete from public\.business_directory_sections/);
 assert.match(migration,/insert into public\.entity_photos\(business_id,photo_kind,image_b64,status\)/);
 assert.match(migration,/update public\.offers set[\s\S]*?status='approved'/);
 assert.match(migration,/on conflict\(offer_id\) do update set image_b64=excluded\.image_b64/);
 assert.match(migration,/insert into nargis_private\.content_review_audit/);
});

test('published content is not written by merchant edit paths before approval',()=>{
 const start=runtime.indexOf('window.nargisSaveBusiness=async');
 const end=runtime.indexOf('window.nargisMerchantTermsStatus=',start);
 const submit=runtime.slice(start,end);
 assert.ok(start>=0&&end>start,'business save function must remain present');
 assert.match(submit,/if\(editing\)[\s\S]*?merchant_submit_content_review_v1/);
 assert.match(submit,/merchant_create_business_review_v1/);
 assert.match(submit,/p_assets:form\.photos\|\|\{\}/);
 assert.match(runtime,/window\.nargisSaveBusinessPhoto=async function[\s\S]*?merchant_submit_content_review_v1/);
 assert.match(migration,/if p_decision='approved' then[\s\S]*?update public\.businesses set/);
 assert.match(migration,/if p_decision='approved' then[\s\S]*?update public\.offers set/);
});

test('offer copy and replacement image are submitted in one request for create and edit',()=>{
 assert.match(runtime,/if\(type==='offers'\)[\s\S]*?p_entity_type:'offer'[\s\S]*?p_assets:assets/);
 assert.match(runtime,/merchant_create_offer_review_v1/);
 assert.match(merchant,/review_image:type==='offers'\?preparedPhoto:''/);
 assert.match(merchant,/preparedPhoto&&type!=='offers'/);
});

test('merchant and admin workspaces expose history, field comparison, media comparison, and safe decisions',()=>{
 assert.match(runtime,/window\.nargisMerchantContentReviewFeed=async function/);
 assert.match(runtime,/window\.nargisAdminContentReviewFeed=async function/);
 assert.match(runtime,/window\.nargisAdminDecideContentReview=async function/);
 assert.match(reviewUi,/function FieldComparison/);
 assert.match(reviewUi,/row\.current_labels\?\./);
 assert.match(migration,/content_review_business_labels_v1/);
 assert.match(reviewUi,/function MediaComparison/);
 assert.match(reviewUi,/decision==='rejected'&&reason\.length<10/);
 assert.match(reviewUi,/تعديل وإعادة الإرسال/);
 assert.match(businessRoutes,/routeHash==='#content-reviews'/);
 assert.match(controlRoutes,/routeHash==='#content-reviews-admin'/);
 assert.match(main,/hash==='#content-reviews'/);
 assert.match(main,/hash==='#content-reviews-admin'/);
});

test('activity photo workspace keeps the published image visible and labels the proposed version',()=>{
 assert.match(photos,/تم إرسال الصورة للمراجعة/);
 assert.match(photos,/نسخة جديدة قيد المراجعة — الصورة المنشورة لم تتغير/);
 assert.match(photos,/data\.pending\?\.\[kind\]/);
});

test('catalog products, menu, and services remain under automated moderation only',()=>{
 assert.match(catalogAuto,/auto_review_catalog_item_v1/);
 assert.match(catalogAuto,/catalog-rules-v1/);
 assert.match(legacyModeration,/if\(table==='catalog_items'\)[\s\S]*?لا توجد موافقة إدارية يدوية/);
 assert.doesNotMatch(controlRoutes,/#moderate\/catalog_items/);
 assert.match(runtime,/merchant_content_review_feed_v1/);
 assert.match(migration,/Catalog items keep their automated rules engine/);
 assert.match(migration,/nargis_private\.catalog_item_auto_review_audit/);
});

test('admin decisions require a current revision and a reason for rejection',()=>{
 assert.match(migration,/p_decision='rejected' and \(p_reason is null or char_length\(btrim\(p_reason\)\) not between 10 and 500\)/);
 assert.match(migration,/p_expected_revision is null or p_expected_revision<>r\.base_revision/);
 assert.match(migration,/b\.review_revision<>r\.base_revision/);
 assert.match(migration,/o\.review_revision<>r\.base_revision/);
 assert.match(migration,/v_last_status not in \('rejected','superseded'\)/);
 assert.match(migration,/if r\.status<>'pending' then return jsonb_build_object\('state','already_decided'/);
 assert.match(runtime,/p_expected_revision:Number\(expected_revision\)/);
});
