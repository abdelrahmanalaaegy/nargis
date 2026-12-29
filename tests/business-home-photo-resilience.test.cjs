'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=path=>fs.readFileSync(path,'utf8');

const feed=read('src/role-home-feed.jsx');
const home=read('src/business-home-workspace.jsx');
const main=read('src/main.jsx');
const reference=read('reference-ui.js');

test('merchant home feed is metadata-only and never waits for image queries',()=>{
  const start=reference.indexOf('window.nargisRoleHomeFeed=async function(role,{signal}={})');
  assert.notEqual(start,-1,'legacy role feed source must exist');
  const end=reference.indexOf('window.nargisAdminSectionsFeed=',start);
  const source=reference.slice(start,end);
  assert.match(source,/api\.rest\('businesses',[\s\S]*?select:'id,name,status,category_id,area_id,paused,deleted_at'/);
  assert.doesNotMatch(source,/image_b64|listing_photos_v5|nargisApprovedBusinessPhoto|nargisListingPhotoV5/);
  assert.match(source,/api\.sessionUser\(\{timeoutMs:10000/);
  assert.match(source,/api\.rest\('profiles',[\s\S]*?timeoutMs:10000/);
  assert.match(source,/api\.rest\('businesses',[\s\S]*?timeoutMs:10000/);
  assert.match(feed,/const ROLE_HOME_TIMEOUT_MS = 22000/);
  assert.match(home,/filteredBusinesses\.map\([\s\S]*?ApprovedBusinessPhoto/);
});

test('business photos are requested only after their card intersects and failures keep a placeholder',()=>{
  assert.match(main,/new IntersectionObserver\(entries=>\{if\(entries\.some\(entry=>entry\.isIntersecting\)\)\{observer\.disconnect\(\);load\(\);\}\}/);
  assert.match(reference,/async function flushApprovedBusinessPhotos/);
  assert.match(reference,/api\.rest\('entity_photos'/);
  assert.match(reference,/function approvedBusinessPhotoBatchCanAbort\(batch\)/);
  assert.match(reference,/batch\.controller\.abort\(\)/);
  assert.match(reference,/signal\.addEventListener\('abort',consumer\.onAbort,\{once:true\}\)/);
  assert.match(main,/onError=\{\(\)=>\{approvedBusinessPhotoCache\.delete\(String\(businessId\)\);setPhoto\(null\);setResolved\(true\);\}\}/);
  assert.match(main,/photo\?\.id===businessId&&photo\.src/);
});

test('merchant feed errors show a safe Arabic reason and retry triggers a new feed cycle',()=>{
  assert.match(feed,/setFeed\(\{state:'error',message\}\)/);
  assert.match(feed,/retry:\(\)=>\{if\(role==='control'\|\|role==='business'\)\{clearRoleHomeMemoryCache\(\);if\(role==='business'\)removeRoleHomePersistentCache\(roleHomeKey\(role\)\);\}setReload\(x=>x\+1\);\}/);
  assert.match(feed,/function clearRoleHomePersistentCache/);
  assert.match(feed,/nargis-auth-changed/);
  assert.match(home,/feed\.message\|\|'تحقق من الاتصال وحاول مرة أخرى\.'/);
  assert.doesNotMatch(home,/feed\.compliancePending/,'business dashboard must not render a transient quality-check banner');
  assert.doesNotMatch(home,/جاري فحص جودة بيانات الأنشطة/,'quality check progress must stay out of the scrolling dashboard');
  assert.doesNotMatch(home,/feed\.complianceError|compliancePending/);
  const roleFeedStart=reference.indexOf('window.nargisRoleHomeFeed=async function(role,{signal}={})');
  const roleFeedEnd=reference.indexOf('window.nargisAdminSectionsFeed=',roleFeedStart);
  assert.ok(roleFeedStart>=0&&roleFeedEnd>roleFeedStart);
  assert.doesNotMatch(reference.slice(roleFeedStart,roleFeedEnd),/get_my_business_compliance_v1/,'quality checks are loaded only after an activity is opened');
  assert.match(home,/onClick=\{retry\}/);
});
