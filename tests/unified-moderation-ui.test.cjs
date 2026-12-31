const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const runtime=fs.readFileSync('reference-ui.js','utf8');
const merchant=fs.readFileSync('src/business-workspace.jsx','utf8');
const admin=fs.readFileSync('src/unified-moderation-admin.jsx','utf8');
const routes=fs.readFileSync('src/control-routes.jsx','utf8');
const migration=fs.readFileSync('supabase/migrations/20261231120000_nargis_unified_moderation_submissions_v1.sql','utf8');

function block(source,startMarker,endMarker){
 const start=source.indexOf(startMarker),end=source.indexOf(endMarker,start);
 assert.ok(start>=0&&end>start,'expected source block '+startMarker);
 return source.slice(start,end);
}

test('merchant activity create and edit submit proposed fields and both activity photos in one RPC',()=>{
 const save=block(runtime,'window.nargisSaveBusiness=async function','window.nargisMerchantTermsStatus');
 assert.match(save,/nargisSubmitModerationV1\('businesses',id\|\|null,id\|\|null,payload,photos\)/);
 assert.doesNotMatch(save,/api\.rest\('businesses'.*method:/s);
 assert.match(save,/mall_place_id/);
 const submit=block(merchant,'const submit=async e=>','  return <div className="business-form-page">');
 assert.match(submit,/encodeActivityPhoto/);
 assert.match(submit,/nargisSaveBusiness\(editId/);
});

test('catalog products and offers submit entity data and optional image together without direct row writes',()=>{
 const save=block(runtime,'window.nargisSaveBusinessItem=async function','window.nargisDeleteBusinessPermanentlyV1');
 assert.match(save,/nargisSubmitModerationV1\(type,itemId\|\|null,businessId,payload,photos\)/);
 assert.doesNotMatch(save,/api\.rest\(type,.*method:/s);
 const submit=block(merchant,'const submit=async e=>','  const changeOfferState=async(row,action)=>');
 assert.match(submit,/nargisSaveBusinessItem\(type,businessId,itemId,item,preparedPhoto\?\{image:preparedPhoto\}:\{\}\)/);
 assert.doesNotMatch(submit,/nargisSaveListingPhotoV5\(/);
});

test('the shared RPC wrapper submits photos as part of the same submission and only invalidates public caches after auto-publication',()=>{
 const submit=block(runtime,'window.nargisSubmitModerationV1=async function','window.nargisAdminModerationQueueV1');
 assert.match(submit,/submit_moderation_submission_v1/);
 assert.match(submit,/p_proposed_data:proposedData,p_proposed_photos:normalized/);
 assert.match(submit,/result\.status==='approved'/);
});

test('admin queue loads submission history and makes one atomic approve or reject decision',()=>{
 assert.match(runtime,/window\.nargisAdminModerationQueueV1=async function/);
 assert.match(runtime,/window\.nargisDecideModerationV1=async function/);
 assert.match(runtime,/decide_moderation_submission_v1/);
 assert.match(admin,/سبب الرفض \(إلزامي عند الرفض\)/);
 assert.match(admin,/اعتماد البيانات والصور معًا/);
 assert.match(admin,/رفض الطلب بالكامل/);
 assert.match(admin,/history=rows\.filter\(x=>x\.group_id===row\.group_id\)/);
 assert.match(routes,/#unified-moderation/);
 assert.doesNotMatch(routes,/#moderate\/(?:catalog_items|offers)\/all\/0/);
});

test('submission approval applies business mall fields atomically and retains published snapshots',()=>{
 assert.match(migration,/'mall_place_id',b\.mall_place_id/);
 assert.match(migration,/mall_place_id=case when s\.proposed_data \? 'mall_place_id'/);
 assert.match(migration,/moderation_current_data_snapshot_v1\(s\.entity_type,s\.entity_id\) is distinct from s\.previous_data/);
 assert.match(migration,/moderation_current_photo_snapshot_v1\(s\.entity_type,s\.entity_id\) is distinct from s\.previous_photos/);
});
