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

test('activity photo editor produces independent square and 4:3 variants in the browser',()=>{
 assert.match(workspace,/card:\{width:800,height:800/);
 assert.match(workspace,/cover:\{width:1200,height:900/);
 assert.match(workspace,/canvas\.toDataURL\('image\/webp'/);
 assert.match(workspace,/PHOTO_LIMIT=128000/);
 assert.match(workspace,/file\.size/);
 assert.match(workspace,/onPointerDown/);
 assert.match(workspace,/onPointerMove/);
 assert.match(workspace,/blur\(24px\)/);
 assert.match(workspace,/إظهار الصورة كاملة/);
 assert.match(workspace,/استخدم صورة واحدة للمكانين/);
 assert.match(workspace,/حفظ وإرسال للمراجعة/);
 assert.match(workspace,/إعادة محاولة رفع الصور المتعثرة/);
});

test('new business photos are inserted as separate pending rows without replacing approved originals',()=>{
 assert.match(api,/window\.nargisSaveBusinessPhoto=async function/);
 assert.match(api,/api\.rest\('entity_photos',[\s\S]*?method:'POST',[\s\S]*?photo_kind:kind/);
 assert.doesNotMatch(api,/nargisSaveBusinessPhoto[\s\S]{0,800}method:'PATCH'/);
 assert.match(api,/status==='approved'\?approved:row\.status==='pending'\?pending/);
 assert.match(api,/photo_kind==='card'/);
 assert.match(api,/photo_kind==='cover'/);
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
 assert.match(css,/review-photo-card\\{aspect-ratio:1\\/1/);
 assert.match(css,/review-photo-cover\\{aspect-ratio:4\\/3/);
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
 assert.match(css,/resident-store-hero \.resident-store-photo[\s\S]*aspect-ratio:4\/3/);
 assert.match(css,/\.lock-card-cover\{aspect-ratio:1\/1/);
});
