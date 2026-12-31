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

test('activity detail receives resolved photo and confirmed empty states from its snapshot',async()=>{
 const {mergeResidentStoreCardSnapshot,clearResidentStoreCardSnapshot}=await import('../src/resident-store-card-cache.js');
 const partial={state:'partial',photoState:'loading',photoCover:null,business:{id:'b1',name:'نشاط'}};
 const photo=mergeResidentStoreCardSnapshot(partial,{state:'partial',photoState:'ready',photoCover:'data:image/jpeg;base64,AAAA',photoCoverLegacy:false,business:{id:'b1',name:'نشاط'}});
 assert.equal(photo.photoState,'ready');
 assert.equal(photo.photoCover,'data:image/jpeg;base64,AAAA');
 const empty=mergeResidentStoreCardSnapshot(partial,{state:'partial',photoState:'empty',photoCover:null,business:{id:'b1',name:'نشاط'}});
 assert.equal(empty.photoState,'empty');
 const cleared=clearResidentStoreCardSnapshot({...photo,state:'ready',_residentCardSnapshotPhoto:true});
 assert.equal(cleared.photoState,'loading');
});

test('detail data refresh keeps a cached activity thumbnail until a new cover is available',async()=>{
 const {mergeResidentStoreResult}=await import('../src/resident-store-card-cache.js');
 const snapshot={state:'partial',business:{id:'b1',name:'نشاط'},photoCover:'data:image/jpeg;base64,AAAA',photoState:'ready',extrasState:'loading'};
 const data={state:'ready',business:{id:'b1',name:'نشاط محدث'},photoCover:null,extrasState:'loading'};
 const merged=mergeResidentStoreResult(snapshot,data);
 assert.equal(merged.photoCover,snapshot.photoCover);
 assert.equal(merged.photoState,'ready');
 assert.equal(merged.business.name,'نشاط محدث');
});
