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

test('business cards use local fallback artwork and never request base64 photos',()=>{
  assert.ok(main.includes("function ApprovedBusinessPhoto({index=0,className='',art='store'})"));
  assert.match(main,/resident-business-photo-fallback/);
  assert.doesNotMatch(main,/IntersectionObserver|nargisApprovedBusinessPhoto/);
  assert.ok(reference.includes('window.nargisApprovedBusinessPhoto=async function'));
  const photo=reference.slice(reference.indexOf('window.nargisApprovedBusinessPhoto=async'),reference.indexOf('// V5 listing photographs'));
  assert.match(photo,/return ''/);
  assert.doesNotMatch(photo,/api\\.rest|image_b64|entity_photos/);
  assert.ok(main.includes('ReferenceCategoryArt name={art}'));
});

test('merchant feed errors show a safe Arabic reason and retry triggers a new feed cycle',()=>{
  assert.match(feed,/const stale=epoch===roleHomeCacheEpoch\?roleHomeCacheFailure\(cached\):null/);
  assert.match(feed,/setFeed\(stale\?\{\.\.\.stale,message\}:\{state:'error',message\}\)/);
  assert.match(feed,/return \{feed,retry:\(\)=>setReload\(x=>x\+1\)\}/);
  assert.match(home,/feed\.message\|\|'تحقق من الاتصال وحاول مرة أخرى\.'/);
  assert.match(home,/onClick=\{retry\}/);
});
