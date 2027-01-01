'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const cacheModule=()=>import('../src/resident-store-card-cache.js');

test('Resident activity aggregate cache restores products and offers after route remount',async()=>{
 const {createResidentStoreAggregateCache}=await cacheModule();
 let now=1000;
 const cache=createResidentStoreAggregateCache({now:()=>now,ttlMs:5000,maxEntries:2});
 const result={state:'ready',business:{id:'store-1',name:'Farida foods'},items:[{id:'p1'}],offers:[{id:'o1'}],itemPage:0,offerPage:0,itemsState:'ready',offersState:'ready',extrasState:'ready'};
 cache.remember('store-1',result);
 assert.deepEqual(cache.read('store-1').items.map(x=>x.id),['p1']);
 assert.deepEqual(cache.read('store-1').offers.map(x=>x.id),['o1']);
 now+=5000;
 assert.equal(cache.read('store-1'),null);
});

test('aggregate cache merges later pages without duplicating existing products or offers',async()=>{
 const {createResidentStoreAggregateCache}=await cacheModule();
 const cache=createResidentStoreAggregateCache();
 cache.remember('store-1',{state:'ready',business:{id:'store-1'},items:[{id:'p1'},{id:'p2'}],offers:[{id:'o1'}],itemPage:0,offerPage:0,itemsState:'ready',offersState:'ready',extrasState:'ready'});
 cache.remember('store-1',{business:{id:'store-1'},items:[{id:'p2',name:'updated'},{id:'p3'}],offers:[{id:'o2'}],itemPage:1,offerPage:1,itemsState:'ready',offersState:'ready',extrasState:'ready'});
 const value=cache.read('store-1');
 assert.deepEqual(value.items.map(x=>x.id),['p1','p2','p3']);
 assert.equal(value.items[1].id,'p2');
 assert.deepEqual(value.offers.map(x=>x.id),['o1','o2']);
});

test('catalog and offers retain independent loading states when only one request fails',async()=>{
 const {mergeResidentStoreResult}=await cacheModule();
 const value=mergeResidentStoreResult({state:'ready',business:{id:'store-1'},items:[],offers:[],itemsState:'loading',offersState:'loading',extrasState:'loading'},{
  items:[{id:'p1'}],offers:[],itemsState:'ready',offersState:'error',extrasState:'partial'
 });
 assert.equal(value.itemsState,'ready');
 assert.equal(value.offersState,'error');
 assert.equal(value.extrasState,'partial');
 assert.deepEqual(value.items.map(x=>x.id),['p1']);
});

test('Resident detail uses the aggregate cache and does not replace a warm detail with a card-only snapshot',()=>{
 const source=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 assert.match(source,/function getResidentStoreCardSnapshot\(id\)\{const cached=residentStoreAggregateCache\.read\(id\);return cached\?\{\.\.\.cached,metadataRefreshing:true\}/);
 assert.match(source,/const warm=!!cached&&Number\(cached\.itemPage\|\|0\)===itemPage/);
 assert.match(source,/if\(warm\)return/);
 assert.match(source,/window\.nargisResidentStoreData\(id,itemPage,offerPage/);
 assert.match(source,/setSnapshotResult\(cached\?\{\.\.\.cached,metadataRefreshing:true\}/);
 assert.match(source,/residentStoreAggregateCache\.remember\(id,extras\)/);
});

test('Resident activity cover renders the fetched image immediately and falls back after an image error',()=>{
 const source=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 assert.match(source,/result\.photoState==='ready'&&result\.photoCover/);
 assert.match(source,/onError=\{\(\)=>\{residentStoreAggregateCache\.clear\(id\)/);
 assert.match(source,/const coverPending=!coverPhoto&&\(result\.photoState==='loading'\|\|!result\.photoState\)/);
 assert.doesNotMatch(source,/return \{\.\.\.merged,photoState:'loading'\}/);
});

test('Resident store extras requests settle independently and expose per-section states',()=>{
 const runtime=fs.readFileSync('reference-ui.js','utf8');
 const start=runtime.indexOf('window.nargisResidentStoreData=async function');
 const end=runtime.indexOf('// Restore the approved loyalty workflow',start);
 const source=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(source,/Promise\.allSettled\(/);
 assert.match(source,/itemsState:itemsResult\.status==='fulfilled'\?'ready':'error'/);
 assert.match(source,/offersState:offersResult\.status==='fulfilled'\?'ready':'error'/);
 assert.match(source,/extrasState:itemsResult\.status==='fulfilled'&&offersResult\.status==='fulfilled'\?'ready':'partial'/);
});

test('a failed catalog or offer refresh preserves previously loaded rows',async()=>{
 const {mergeResidentStoreResult}=await cacheModule();
 const previous={state:'ready',business:{id:'store-1'},items:[{id:'p1'}],offers:[{id:'o1'}],itemPage:0,offerPage:0,itemsState:'ready',offersState:'ready',extrasState:'ready'};
 const next=mergeResidentStoreResult(previous,{items:[],offers:[],itemsState:'error',offersState:'ready',extrasState:'partial',itemPage:0,offerPage:0});
 assert.deepEqual(next.items.map(x=>x.id),['p1']);
 assert.deepEqual(next.offers.map(x=>x.id),['o1']);
 assert.equal(next.itemsState,'error');
 assert.equal(next.offersState,'ready');
});

test('a transient photo request error keeps an already visible activity cover',async()=>{
 const {mergeResidentStoreResult}=await cacheModule();
 const value=mergeResidentStoreResult({state:'ready',business:{id:'store-1'},photoCover:'data:image/png;base64,old',photoState:'ready'},{
  photoCover:null,photoState:'error'
 });
 assert.equal(value.photoCover,'data:image/png;base64,old');
 assert.equal(value.photoState,'ready');
});

test('activity detail cache is isolated across auth and demo changes',()=>{
 const source=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 assert.match(source,/nargis-auth-changed',\(\)=>\{residentStoreCoverCache\.clear\(\);residentStoreAggregateCache\.clear\(\);\}/);
 assert.match(source,/nargis-demo-change',\(\)=>\{residentStoreCoverCache\.clear\(\);residentStoreAggregateCache\.clear\(\);\}/);
});

test('an empty optional photo lookup does not discard a cover already supplied by the detail response',async()=>{
 const {mergeResidentStoreResult}=await cacheModule();
 const value=mergeResidentStoreResult({state:'ready',business:{id:'store-1'},photoCover:'data:image/png;base64,provided',photoState:'ready'},{
  photoCover:null,photoCard:null,photoState:'empty'
 });
 assert.equal(value.photoCover,'data:image/png;base64,provided');
 assert.equal(value.photoState,'ready');
});

test('warm detail metadata refresh keeps cached products and offers ready',async()=>{
 const {mergeResidentStoreResult}=await cacheModule();
 const previous={state:'ready',business:{id:'store-1',mall_place_id:null},items:[{id:'p1'}],offers:[{id:'o1'}],itemPage:0,offerPage:0,itemsState:'ready',offersState:'ready',extrasState:'ready',photoState:'ready'};
 const next=mergeResidentStoreResult(previous,{state:'ready',business:{id:'store-1',mall_place_id:'mall-1'},items:[],offers:[],itemsState:'loading',offersState:'loading',extrasState:'loading',itemPage:0,offerPage:0,loadExtras:async()=>({})});
 assert.equal(next.business.mall_place_id,'mall-1');
 assert.deepEqual(next.items.map(x=>x.id),['p1']);
 assert.deepEqual(next.offers.map(x=>x.id),['o1']);
 assert.equal(next.itemsState,'ready');
 assert.equal(next.offersState,'ready');
 assert.equal(next.extrasState,'ready');
});

test('cached metadata refresh suppresses stale related suggestions until the current business row returns',()=>{
 const source=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 assert.match(source,/metadataRefreshing:true/);
 assert.match(source,/metadataRefreshing:false/);
 assert.match(source,/result\.metadataRefreshing/);
});
