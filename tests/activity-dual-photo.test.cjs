'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=path=>fs.readFileSync(path,'utf8');
const workspace=read('src/business-photo-workspace.jsx');
const api=read('reference-ui.js');
const main=read('src/main.jsx');
const store=read('src/resident-store-workspace.jsx');
const admin=read('n09.js');
const proposal=read('docs/proposals/activity-dual-photo-schema.sql');
const css=read('src/commerce-v4.css');

test('activity photo editor uses square 1:1 cover and main image slots without cropping',()=>{
 assert.match(workspace,/card:\{width:800,height:800,label:'الصورة الخارجية',ratio:'1:1'/);
 assert.match(workspace,/cover:\{width:800,height:800,label:'صورة الكوفر',ratio:'1:1'/);
 assert.match(workspace,/canvas\.toDataURL\('image\/webp'/);
 assert.match(workspace,/PHOTO_LIMIT=128000/);
 assert.match(workspace,/const scale=Math\.min\(spec\.width\/image\.naturalWidth,spec\.height\/image\.naturalHeight\)/);
 assert.match(workspace,/file\.size/);
 assert.match(workspace,/المقاس المناسب: \{spec\.ratio\}/);
 assert.match(workspace,/exists\?'تعديل':'حفظ'/);
 assert.match(workspace,/const useExternalAsCover=kind==='cover'&&!approved&&!!data\.approved\?\.card/);
 assert.match(workspace,/current=approved\|\|\(kind==='cover'&&data\.approved\?\.card\)\|\|data\.approved\?\.legacy\|\|null/);
 assert.match(workspace,/style=\{\{aspectRatio:'1 \/ 1'\}\}/);
 assert.ok(workspace.indexOf('<PhotoSlot kind="card"')<workspace.indexOf('<PhotoSlot kind="cover"'));
 assert.match(workspace,/تم حفظ الصورة ونشرها مباشرة/);
 assert.doesNotMatch(workspace,/onPointerDown|onPointerMove|إظهار الصورة كاملة|استخدم صورة واحدة للمكانين|حفظ وإرسال للمراجعة|إعادة محاولة رفع الصور المتعثرة/);
});


test('pending cover never replaces the approved resident-visible cover fallback',()=>{
 assert.match(workspace,/function resolvePhotoSlotState\(kind,data\)/);
 const resolver=workspace.slice(workspace.indexOf('function resolvePhotoSlotState'),workspace.indexOf('function PhotoSlot'));
 assert.match(resolver,/const approved=data\.approved\?\.\[kind\]\|\|null/);
 assert.match(resolver,/current=approved\|\|\(kind==='cover'&&data\.approved\?\.card\)\|\|data\.approved\?\.legacy\|\|null/);
 assert.match(resolver,/pending:data\.pending\?\.\[kind\]\|\|null/);
 assert.doesNotMatch(resolver,/data\.pending\?\.\[kind\].*current/);
 assert.match(workspace,/pending\?\.src\?/);
 assert.match(workspace,/صورة جديدة بانتظار المراجعة — لم تُعتمد بعد/);
 assert.match(workspace,/src=\{pending\.src\}/);
});
 
test('square contain geometry preserves square, portrait and landscape images at 360px and 390px',()=>{
 const listing=read('src/listing-photo-v5.jsx');
 assert.match(listing,/const scale=Math\.min\(size\/width,size\/height\)/);
 assert.match(workspace,/const scale=Math\.min\(spec\.width\/image\.naturalWidth,spec\.height\/image\.naturalHeight\)/);
 const contain=(w,h,size)=>{const scale=Math.min(size/w,size/h);return {width:w*scale,height:h*scale};};
 for(const size of [360,390]){
  for(const [width,height] of [[800,800],[800,1600],[1600,800]]){
   const fitted=contain(width,height,size);
   assert.ok(fitted.width<=size&&fitted.height<=size);
   assert.ok(Math.abs(Math.max(fitted.width,fitted.height)-size)<1e-8);
  }
 }
});

test('business photos publish immediately and update the matching photo kind without weakening ownership checks',()=>{
 assert.match(api,/window\.nargisSaveBusinessPhoto=async function/);
 assert.match(api,/api\.rest\('businesses',[\s\S]*?owner_id:'eq\.'\+user\.id[\s\S]*?deleted_at:'is\.null'/);
 assert.match(api,/api\.rest\('entity_photos',[\s\S]*?photo_kind:'eq\.'\+kind[\s\S]*?status:'neq\.suspended'/);
 assert.match(api,/method:existing\?'PATCH':'POST'/);
 assert.match(api,/existing\?\{image_b64,status:'approved'\}:\{business_id:id,photo_kind:kind,image_b64,status:'approved'\}/);
 assert.match(api,/rows\[0\]\.status!=='approved'/);
 assert.match(api,/const kind=row\.photo_kind\|\|'legacy',target=row\.status==='approved'\?approved:row\.status==='pending'\?pending:null/);
 assert.match(api,/if\(kind==='card'&&!current\.card\)current\.card=src/);
 assert.match(api,/if\(kind==='cover'&&!current\.cover\)current\.cover=src/);
 assert.match(api,/\['card','cover'\]\.includes\(kind\)/);
 assert.match(api,/status==='approved'\?approved:row\.status==='pending'\?pending/);
});

test('legacy activity photos remain available as uncropped fallback for both views',()=>{
 assert.match(proposal,/default 'legacy'/);
 assert.match(api,/kind==='legacy'/);
 assert.match(main,/resident-business-photo-legacy/);
 assert.match(store,/photoCoverLegacy/);
 assert.match(css,/resident-business-photo-legacy,.resident-store-photo-legacy\{object-fit:contain!important/);
});

test('admin review distinguishes card and cover photos while preserving existing review flow',()=>{
 assert.match(admin,/r\.photo_kind==='card'\?'صورة الكارت':r\.photo_kind==='cover'\?'صورة الغلاف'/);
 assert.match(admin,/photo_kind,status,review_revision/);
 assert.match(admin,/data-photo-review/);
 assert.match(admin,/review-photo-card/);
 assert.match(css,/review-photo-card\{aspect-ratio:1\/1/);
 assert.match(css,/Unified resident media[\s\S]*review-photo-cover[\s\S]*aspect-ratio:1\/1/);
 assert.match(admin,/review_revision/);
 assert.match(admin,/startsWith\('UklGR'\)/);
 assert.match(admin,/approved=\(rows\|\|\[\]\)\.filter\(row=>row\.status==='approved'\)/);
 assert.match(admin,/pending=\(rows\|\|\[\]\)\.find\(row=>row\.status==='pending'\)/);
});

test('production schema proposal is additive, explicitly approval-gated, and does not change Storage',()=>{
 assert.match(proposal,/DO NOT APPLY to production until the owner approves/);
 assert.match(proposal,/drop constraint if exists entity_photos_business_id_key/);
 assert.match(proposal,/UklGR/);
 assert.match(proposal,/photos_owner_insert_pending_dual_v1/);
 assert.match(proposal,/grant insert \(business_id, post_id, image_b64, photo_kind\)/);
 assert.doesNotMatch(proposal,/storage\.buckets|storage\.objects|create bucket/i);
 assert.doesNotMatch(proposal,/update public\.entity_photos|delete from public\.entity_photos/i);
});

test('activity detail uses square fallback artwork and hides no-photo copy',()=>{
 assert.match(store,/\.some\(value=>String\(value\|\|''\)\.trim\(\)\)/);
 assert.doesNotMatch(store,/<span>\{result\.items\.length\}/);
 assert.doesNotMatch(store,/لا توجد صورة منشورة/);
 assert.match(store,/coverFailed\|\|coverKnownMissing/);
 assert.match(css,/Unified resident media[\s\S]*resident-store-photo-stack[\s\S]*aspect-ratio:1\/1/);
 assert.match(css,/\.lock-card-cover\{aspect-ratio:1\/1/);
 assert.match(css,/object-fit:contain!important/);
 assert.match(css,/aspect-ratio:1\/1/);
 assert.match(css,/@media\(max-width:390px\)/);
});
