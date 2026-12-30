'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const directory=fs.readFileSync('src/resident-directory-workspace.jsx','utf8');
const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
const shared=fs.readFileSync('src/resident-catalog-shared.jsx','utf8');
const runtime=fs.readFileSync('reference-ui.js','utf8');
const photos=fs.readFileSync('src/listing-photo-v5.jsx','utf8');
const shell=fs.readFileSync('src/main.jsx','utf8');
const commerce=fs.readFileSync('src/commerce-v4.css','utf8');
const navigation=fs.readFileSync('src/navigation-core.jsx','utf8');

test('resident directory restores bounded cached results and refreshes them after visibility changes',()=>{
 assert.match(directory,/residentDirectoryResultCache/);
 assert.match(directory,/RESIDENT_DIRECTORY_CACHE_TTL_MS=30000/);
 assert.match(directory,/readResidentDirectoryResult\(requestKey\)/);
 assert.match(directory,/rememberResidentDirectoryResult\(requestKey/);
 assert.match(directory,/nargis-data-cache-invalidated/);
 assert.match(navigation,/positions=new Map\(\)/);
 assert.match(navigation,/origins.get\(lastHash\)===next/);
});

test('activity opens from the selected card summary while one shared refresh validates visibility',()=>{
 assert.match(shared,/export function rememberResidentStoreCard/);
 assert.match(shared,/export function getResidentStoreCard/);
 assert.match(shared,/nargisCachedApprovedBusinessPhoto/);
 assert.match(store,/residentStoreDataCache/);
 assert.match(store,/residentStoreInflight/);
 assert.match(store,/getResidentStoreCard\(id\)/);
 assert.match(store,/state:'partial'/);
 assert.match(store,/getResidentStoreTask/);
 assert.match(runtime,/status:'eq.approved',paused:'eq.false',deleted_at:'is.null'/);
 assert.match(runtime,/forceRefresh:true/);
});

test('store refresh excludes disabled and deleted offers and reuses the photo request',()=>{
 assert.match(runtime,/itemParams\.status='eq.approved'/);
 assert.match(runtime,/itemParams\.merchant_deleted_at='is.null'/);
 assert.match(runtime,/itemParams\.admin_deleted_at='is.null'/);
 assert.match(runtime,/itemParams\['businesses\.paused'\]='eq.false'/);
 assert.match(runtime,/offerParams\.status='eq.approved'/);
 assert.match(runtime,/offerParams\.merchant_enabled='eq.true'/);
 assert.match(runtime,/offerParams\.merchant_deleted_at='is.null'/);
 assert.match(runtime,/offerParams\['businesses\.paused'\]='eq.false'/);
 assert.match(runtime,/window\.nargisApprovedBusinessPhoto\(id,\{signal\}\)/);
 assert.match(runtime,/window\.nargisCachedApprovedBusinessPhoto/);
 assert.match(runtime,/limit:'24'/);
});

test('activity cards retain category art beneath the loading approved photo and offer photos have a stable box',()=>{
 assert.match(shell,/resident-business-photo-frame/);
 assert.match(photos,/listing-photo-pending/);
 assert.match(photos,/setResolved\(true\)/);
 assert.match(photos,/nargis-data-cache-invalidated/);
 assert.match(commerce,/resident-store \.offers-grid/);
 assert.match(commerce,/height:144px/);
});