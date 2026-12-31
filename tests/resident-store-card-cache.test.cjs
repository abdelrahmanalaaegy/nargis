'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../src/resident-store-card-cache.js');
test('re-remembering an activity preserves its photo and does not start a duplicate request',async()=>{
 const {createResidentStoreCardCache}=await load();
 let resolvePhoto,calls=0;
 const cache=createResidentStoreCardCache({loadPhoto:()=>{calls++;return new Promise(resolve=>{resolvePhoto=resolve;});}});
 const row={id:'business-1',name:'نشاط تجريبي',category:'مطاعم'};
 cache.remember(row);
 await Promise.resolve();
 assert.equal(calls,1);
 resolvePhoto('https://images.example/photo.webp');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(cache.get('business-1').photo.src,'https://images.example/photo.webp');
 cache.remember({...row,name:'اسم محدث'});
 assert.equal(cache.get('business-1').photo.src,'https://images.example/photo.webp');
 assert.equal(calls,1);
});
test('activity photo cache distinguishes loading, empty and failed photo states',async()=>{
 const {createResidentStoreCardCache}=await load();
 const empty=createResidentStoreCardCache({loadPhoto:()=>Promise.resolve('')});
 empty.remember({id:'business-empty',name:'بدون صورة'});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(empty.get('business-empty').photoState,'empty');
 const failed=createResidentStoreCardCache({loadPhoto:()=>Promise.reject(new Error('offline'))});
 failed.remember({id:'business-failed',name:'تعذر تحميلها'});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(failed.get('business-failed').photoState,'error');
});

test('activity card snapshots update the thumbnail without replacing the detail cover',async()=>{
 const {mergeResidentStoreCardSnapshot,clearResidentStoreCardSnapshot}=await import('../src/resident-store-card-cache.js');
 const partial={state:'partial',photoState:'loading',photoCover:null,photoCard:null,business:{id:'b1',name:'نشاط'}};
 const photo=mergeResidentStoreCardSnapshot(partial,{state:'partial',photoState:'ready',photoCover:null,photoCard:'data:image/jpeg;base64,AAAA',business:{id:'b1',name:'نشاط'}});
 assert.equal(photo.photoState,'loading');
 assert.equal(photo.photoCover,null);
 assert.equal(photo.photoCard,'data:image/jpeg;base64,AAAA');
 const cleared=clearResidentStoreCardSnapshot({...photo,state:'ready',_residentCardSnapshotPhoto:true});
 assert.equal(cleared.photoState,'loading');
 assert.equal(cleared.photoCover,null);
 assert.equal(cleared.photoCard,'data:image/jpeg;base64,AAAA');
});

test('activity card thumbnails stay separate from the detail cover during refresh',async()=>{
 const {mergeResidentStoreResult}=await import('../src/resident-store-card-cache.js');
 const thumbnail='data:image/jpeg;base64,AAAA',cover='https://cdn.example/cover.webp';
 const snapshot={state:'partial',business:{id:'b1',name:'نشاط',description:'وصف متاح فورًا',category_id:'food'},categoryLabel:'مطاعم',photoCover:null,photoCard:thumbnail,photoState:'loading',extrasState:'loading'};
 const data={state:'ready',business:{id:'b1',name:'اسم محدث'},photoCover:cover,photoCoverLegacy:false,photoState:'ready',extrasState:'loading'};
 const merged=mergeResidentStoreResult(snapshot,data);
 assert.equal(merged.photoCover,cover);
 assert.equal(merged.photoCard,thumbnail);
 assert.equal(merged.photoState,'ready');
 assert.equal(merged.business.description,'وصف متاح فورًا');
 assert.equal(merged.business.category_id,'food');
 assert.equal(merged.categoryLabel,'مطاعم');
});
test('confirmed missing detail cover falls back to the cached card thumbnail',async()=>{
 const {mergeResidentStoreResult}=await import('../src/resident-store-card-cache.js');
 const thumbnail='data:image/jpeg;base64,BBBB';
 const snapshot={state:'partial',business:{id:'b2',name:'نشاط'},photoCover:null,photoCard:thumbnail,photoState:'loading'};
 const result=mergeResidentStoreResult(snapshot,{state:'ready',business:{id:'b2',name:'نشاط'},photoCover:null,photoState:'empty'});
 assert.equal(result.photoCover,null);
 assert.equal(result.photoCard,thumbnail);
 assert.equal(result.photoState,'empty');
});

test('detail cover cache restores the resolved cover and caches confirmed empty states',async()=>{
 const {createResidentStoreCoverCache,mergeResidentStoreResult}=await import('../src/resident-store-card-cache.js');
 let decoded=0;const cache=createResidentStoreCoverCache({maxEntries:2,decodeImage:async()=>{decoded++;}});
 const snapshot={state:'partial',business:{id:'b1',name:'نشاط'},photoCover:null,photoCard:'data:image/jpeg;base64,THUMB',photoState:'loading',extrasState:'loading'};
 const loaded=mergeResidentStoreResult(snapshot,{state:'ready',business:{id:'b1',name:'نشاط'},photoCover:'data:image/jpeg;base64,COVER',photoState:'ready',extrasState:'ready'});
 await cache.remember('b1',loaded);
 assert.equal(decoded,1);
 assert.equal(cache.read('b1').photoCover,'data:image/jpeg;base64,COVER');
 assert.equal(cache.read('b1').photoState,'ready');
 const empty=mergeResidentStoreResult(snapshot,{state:'ready',business:{id:'b1',name:'نشاط'},photoCover:null,photoCard:'data:image/jpeg;base64,THUMB',extrasState:'ready'});
 assert.equal(empty.photoState,'empty');
 await cache.remember('b1',empty);
 assert.equal(cache.read('b1').photoState,'empty');
 assert.equal(cache.read('b1').photoCard,'data:image/jpeg;base64,THUMB');
 let finishDecode;const delayed=createResidentStoreCoverCache({decodeImage:()=>new Promise(resolve=>{finishDecode=resolve;})});
 const delayedRead=delayed.remember('wait',{photoCover:'cover-wait'});await Promise.resolve();
 assert.equal(delayed.read('wait'),null);finishDecode();await delayedRead;assert.equal(delayed.read('wait').photoCover,'cover-wait');
 await cache.remember('b2',{photoCover:'cover-2',extrasState:'ready'});
 await cache.remember('b3',{photoCover:'cover-3',extrasState:'ready'});
 assert.equal(cache.read('b1'),null);
 cache.clear();assert.equal(cache.size(),0);
});

test('activity card photo snapshot remains available throughout a longer return session',async()=>{
 let now=1000000;
 const {createResidentStoreCardCache}=await load();
 const cache=createResidentStoreCardCache({now:()=>now,loadPhoto:()=>Promise.resolve('https://images.example/return.webp')});
 cache.remember({id:'return-business',name:'نشاط'});
 await new Promise(resolve=>setImmediate(resolve));
 now+=300000;
 assert.equal(cache.get('return-business').photo.src,'https://images.example/return.webp');
 now+=301000;
 assert.equal(cache.get('return-business'),null);
});
