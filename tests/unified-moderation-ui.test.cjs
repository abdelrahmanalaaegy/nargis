const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const runtime=fs.readFileSync('reference-ui.js','utf8');
const merchant=fs.readFileSync('src/business-workspace.jsx','utf8');
const admin=fs.readFileSync('src/unified-moderation-admin.jsx','utf8');
const routes=fs.readFileSync('src/control-routes.jsx','utf8');
const businessRoutes=fs.readFileSync('src/business-routes.jsx','utf8');
const migration=fs.readFileSync('supabase/migrations/20261231120000_nargis_unified_moderation_submissions_v1.sql','utf8');

function block(source,startMarker,endMarker){
 const start=source.indexOf(startMarker),end=source.indexOf(endMarker,start);
 assert.ok(start>=0&&end>start,'expected source block '+startMarker);
 return source.slice(start,end);
}

test('business edit deep links extract only the entity id and preserve focus suffixes',()=>{
 assert.ok(merchant.includes("routeHash.startsWith('#edit/')?(decodeURIComponent(routeHash.slice(6).split('/')[0]||'')||'__invalid__')"));
 assert.ok(merchant.includes("const focusField=editParts[2]||'';"));
 const idFromRoute=route=>route.startsWith('#edit/')?decodeURIComponent(route.slice(6).split('/')[0]||''):'';
 const focusFromRoute=route=>route.slice(1).split('/')[2]||'';
 for(const field of ['name','image','description','public_phone']){
  const route='#edit/123e4567-e89b-12d3-a456-426614174000/'+field;
  assert.equal(idFromRoute(route),'123e4567-e89b-12d3-a456-426614174000');
  assert.equal(focusFromRoute(route),field);
 }
});
test('merchant activity create and edit submit proposed fields and both activity photos in one RPC',()=>{
 const save=block(runtime,'window.nargisSaveBusiness=async function','window.nargisMerchantTermsStatus');
 assert.match(save,/nargisSubmitModerationV1\('businesses',targetId\|\|null,targetBusinessId\|\|null,payload,\{\.\.\.\(form\.moderation_photos\|\|\{\}\),\.\.\.photos\},form\.moderation_group_id\|\|null\)/);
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
 assert.match(admin,/loadHistory=async row/);
 assert.match(routes,/#unified-moderation/);
 assert.doesNotMatch(routes,/#moderate\/(?:catalog_items|offers)\/all\/0/);
});

test('submission approval applies business mall fields atomically and retains published snapshots',()=>{
 assert.match(migration,/'mall_place_id',b\.mall_place_id/);
 assert.match(migration,/mall_place_id=case when s\.proposed_data \? 'mall_place_id'/);
 assert.match(migration,/moderation_current_data_snapshot_v1\(s\.entity_type,s\.entity_id\) is distinct from s\.previous_data/);
 assert.match(migration,/moderation_current_photo_snapshot_v1\(s\.entity_type,s\.entity_id\) is distinct from s\.previous_photos/);
});

// Regression coverage: latest group state, entity identity, and attempt history must survive resubmission.
test('merchant can track and resubmit rejected submissions while preserving the original group',()=>{
 assert.ok(runtime.includes("api.rest('moderation_submissions_v1',{select:'id,group_id,attempt_no,entity_type,entity_id,business_id,status,proposed_data,rejection_reason,submitted_at',owner_id:'eq.'+user.id,order:'submitted_at.desc,attempt_no.desc,id.desc',limit:'100'"));
 assert.ok(runtime.includes("const submissions=[...latestByGroup.values()].filter(row=>['pending','rejected'].includes(row.status))"));
 assert.match(runtime,/window\.nargisMerchantSubmissionData=async function/);
 assert.match(runtime,/window\.nargisResubmitModerationV1=async function/);
 assert.match(runtime,/p_group_id:groupId\|\|null/);
 assert.match(merchant,/submissionId/);
 assert.match(runtime,/moderation_group_id/);
 assert.match(runtime,/moderation_entity_id:moderationSubmission\.entity_id/);
 assert.match(runtime,/moderation_business_id:moderationSubmission\.business_id/);
 assert.match(runtime,/const targetId=id\|\|form\.moderation_entity_id/);
 assert.match(runtime,/targetBusinessId\|\|null/);
 assert.match(businessRoutes,/#edit-submission\//);
 assert.match(businessRoutes,/#submission\//);
});
test('admin queue filters pending rows, paginates, and loads group history on demand',()=>{
 const queue=block(runtime,'window.nargisAdminModerationQueueV1=async function','window.nargisAdminModerationHistoryV1');
 assert.match(queue,/status:'eq\.pending'/);
 assert.match(queue,/limit:'50'/);
 assert.match(queue,/offset:String\(safeOffset\)/);
 assert.match(runtime,/window\.nargisAdminModerationHistoryV1=async function/);
 assert.match(admin,/loadHistory=async row/);
 assert.match(admin,/load\(page\+1\)/);
});
test('all unified moderation SECURITY DEFINER write functions require active sessions',()=>{
 for(const [schema,name] of [['nargis_private.','apply_moderation_submission_v1'],['public.','submit_moderation_submission_v1'],['public.','decide_moderation_submission_v1']]){
  const start=migration.toLowerCase().indexOf('function '+schema+name);
  assert.ok(start>=0,name+' definition must exist');
  const body=migration.slice(start,migration.indexOf('$function$;',start)+11);
  assert.ok(body.indexOf('perform nargis_private.require_active_session();')>body.indexOf('begin'),name+' must guard before work');
 }
 const fixture=fs.readFileSync('tests/sql/unified-moderation-v1-fixture.sql','utf8');
 const assertions=fs.readFileSync('tests/sql/unified-moderation-v1-assertions.sql','utf8');
 assert.match(fixture,/create or replace function nargis_private\.require_active_session/);
 assert.match(assertions,/revoked owner session unexpectedly submitted content/);
 assert.match(assertions,/revoked admin session unexpectedly executed/);
});

test('submission routes are owned by React, mounted by AppShell, and styled as merchant React routes',()=>{
 const main=fs.readFileSync('src/main.jsx','utf8');
 const ownership=block(main,'window.nargisReactOwnsRoute=()=>','export function mountNargisApp');
 const shell=block(main,'function AppShell(','window.nargisReactOwnsRoute=()=>');
 const routeModule=fs.readFileSync('src/business-routes.jsx','utf8');
 for(const route of ['#edit-submission/','#submission/']){
  assert.ok(ownership.includes("hash.startsWith('"+route+"')"),route+' must be owned by the business React router');
  assert.ok(shell.includes("routeHash.startsWith('"+route+"')"),route+' must receive merchant-main-react styling');
  assert.ok(shell.includes('businessReactRoute&&<main'), 'AppShell must mount BusinessRoutes only through the ownership gate');
  assert.ok(routeModule.includes("routeHash.startsWith('"+route+"')"),route+' must map to a rendered React route');
 }
 assert.match(shell,/businessReactRoute&&<main[^]*?<BusinessRoutes routeHash=\{routeHash\}/);
 assert.match(routeModule,/routeHash\.startsWith\('#edit-submission\/'\)&&<LazyRoute[^]*?<BusinessForm/);
 assert.match(routeModule,/routeHash\.startsWith\('#submission\/'\)&&<LazyRoute[^]*?<MerchantSubmissionForm/);
});

test('admin decisions restart pending pagination so offset shifts cannot skip submissions',async()=>{
 const decide=block(admin,'const decide=async(row,decision)=>{',' if(state===\'loading\')');
 assert.match(decide,/await window\.nargisDecideModerationV1\(row\.id,decision,reason\);const refreshed=await load\(0\)/);
 assert.doesNotMatch(decide,/setRows\(current=>current\.filter\(x=>x\.id!==row\.id\)\)/);
 assert.match(admin,/setPage\(nextPage\)/);
 assert.match(admin,/offset:nextPage\*50/);
 // A decision removes one pending row server-side. Restarting at offset 0
 // makes the next page continue after the refreshed first 50, not skip the
 // item shifted from the old page boundary.
 const pending=Array.from({length:102},(_,i)=>'submission-'+(i+1));
 const firstPage=pending.slice(0,50);
 const remaining=pending.filter(id=>id!==firstPage[0]);
 const refreshedFirstPage=remaining.slice(0,50);
 const followingPage=remaining.slice(50,100);
 assert.equal(refreshedFirstPage[49],'submission-51');
 assert.equal(followingPage[0],'submission-52');
 assert.ok(!followingPage.includes('submission-52')===false);
});
