'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createResidentStoreCardCache}=await import('../src/resident-store-card-cache.js');
test('re-remembering an activity preserves its photo and does not start a duplicate request',async()=>{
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
 const empty=createResidentStoreCardCache({loadPhoto:()=>Promise.resolve('')});
 empty.remember({id:'business-empty',name:'بدون صورة'});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(empty.get('business-empty').photoState,'empty');
 const failed=createResidentStoreCardCache({loadPhoto:()=>Promise.reject(new Error('offline'))});
 failed.remember({id:'business-failed',name:'تعذر تحميلها'});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(failed.get('business-failed').photoState,'error');
});
