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
const photoWorkspaceCss=read('src/business-photo-workspace.css');

test('activity photo editor exposes independent square 1:1 cover and search photo slots',()=>{
 assert.match(workspace,/card:\{width:800,height:800,label:'صورة النشاط في البحث',ratio:'1:1'/);
 assert.match(workspace,/cover:\{width:1200,height:1200,label:'صورة الكوفر',ratio:'1:1'/);
 assert.match(workspace,/canvas\.toDataURL\('image\/webp'/);
 assert.match(workspace,/Math\.min\(spec\.width\/image\.naturalWidth,spec\.height\/image\.naturalHeight\)/);
 assert.match(workspace,/ctx\.fillStyle='#f8fafc'/);
 assert.match(workspace,/إلغاء اختيار الصورة/);
 assert.match(photoWorkspaceCss,/\.activity-photo-stage\{[^}]*aspect-ratio:1\/1/);
 assert.match(photoWorkspaceCss,/\.activity-photo-source\{[^}]*object-fit:contain/);
 assert.match(workspace,/PHOTO_LIMIT=128000/);
 assert.match(workspace,/file\.size/);
 assert.match(workspace,/المقاس المناسب: \{spec\.ratio\}/);
 assert.match(workspace,/exists\?'تعديل':'حفظ'/);
 assert.match(workspace,/تم حفظ الصورة ونشرها مباشرة/);
 assert.doesNotMatch(workspace,/onPointerDown|onPointerMove|إظهار الصورة كاملة|استخدم صورة واحدة للمكانين|حفظ وإرسال للمراجعة|إعادة محاولة رفع الصور المتعثرة/);
});

test('business photos publish immediately and update the matching photo kind without weakening ownership checks',()=>{
 assert.match(api,/window\.nargisSaveBusinessPhoto=async function/);
 assert.match(api,/api\.rest\('businesses',[\s\S]*?owner_id:'eq\.'\+user\.id[\s\S]*?deleted_at:'is\.null'/);
 assert.match(api,/api\.rest\('entity_photos',[\s\S]*?photo_kind:'eq\.'\+kind[\s\S]*?status:'neq\.suspended'/);
 assert.match(api,/method:existing\?'PATCH':'POST'/);
 assert.match(api,/existing\?\{image_b64,status:'approved'\}:\{business_id:id,photo_kind:kind,image_b64,status:'approved'\}/);
 assert.match(api,/rows\[0\]\.status!=='approved'/);
 assert.match(api,/photo_kind==='card'/);
 assert.match(api,/photo_kind==='cover'/);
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
 assert.match(css,/review-photo-cover\{aspect-ratio:1\/1/);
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

test('activity detail does not render empty purple metadata or an unexplained item count',()=>{
 assert.match(store,/\.some\(value=>String\(value\|\|''\)\.trim\(\)\)/);
 assert.doesNotMatch(store,/<span>\{result\.items\.length\}/);
 assert.match(css,/resident-store-hero \.resident-store-photo[\s\S]*aspect-ratio:1\/1/);
 assert.match(css,/\.lock-card-cover\{aspect-ratio:1\/1/);
});

test('pending merchant photos are shown separately and never masquerade as approved images',()=>{
 assert.match(workspace,/function resolvePhotoSlotState\(kind,data\)/);
 const resolver=workspace.slice(workspace.indexOf('function resolvePhotoSlotState'),workspace.indexOf('function PhotoSlot'));
 assert.match(resolver,/const approved=data\.approved\?\.\[kind\]\|\|null/);
 assert.match(resolver,/current=approved\|\|\(kind==='cover'&&data\.approved\?\.card\)\|\|data\.approved\?\.legacy\|\|null/);
 assert.match(resolver,/pending:data\.pending\?\.\[kind\]\|\|null/);
 assert.doesNotMatch(resolver,/data\.pending\?\.\[kind\].*current/);
 assert.match(workspace,/صورة جديدة بانتظار المراجعة — لم تُعتمد بعد/);
 assert.match(workspace,/src=\{pending\.src\}/);
});
test('approved external photo is the cover fallback, while merchant reset remains available',()=>{
 assert.match(workspace,/useExternalAsCover=kind==='cover'&&!approved&&!!data\.approved\?\.card/);
 assert.match(workspace,/الصورة الخارجية هي التي تظهر داخل صفحة النشاط حاليًا/);
 assert.match(workspace,/إلغاء اختيار الصورة/);
 assert.match(workspace,/onReset\(kind\)/);
 assert.match(workspace,/cover:\{width:1200,height:1200,label:'صورة الكوفر',ratio:'1:1'/);
});
