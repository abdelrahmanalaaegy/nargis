'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../src/resident-business-photo-cache.js');
test('approved business photos are reused from the in-memory cache',async()=>{
 let calls=0;
 global.window={addEventListener(){},nargisApprovedBusinessPhoto:async id=>{calls++;return {src:'https://cdn.example/'+id+'.webp',legacy:false};}};
 const {loadResidentBusinessPhoto,readResidentBusinessPhotoCache}=await load();
 assert.equal(readResidentBusinessPhotoCache('b1').hit,false);
 const first=await loadResidentBusinessPhoto('b1');
 const second=await loadResidentBusinessPhoto('b1');
 assert.equal(first.src,'https://cdn.example/b1.webp');
 assert.equal(second.src,first.src);
 assert.equal(calls,1);
 assert.equal(readResidentBusinessPhotoCache('b1').hit,true);
 delete global.window;
});
test('approved business photo cache survives the Resident directory return window',async()=>{
 const originalNow=Date.now;let now=1000000;Date.now=()=>now;
 try{
  global.window={addEventListener(){},nargisApprovedBusinessPhoto:async()=>({src:'https://cdn.example/return.webp',legacy:false})};
  const {loadResidentBusinessPhoto,readResidentBusinessPhotoCache}=await import('../src/resident-business-photo-cache.js?return-window');
  const first=await loadResidentBusinessPhoto('return-b1');
  now+=300000;
  const restored=readResidentBusinessPhotoCache('return-b1');
  assert.equal(restored.hit,true);
  assert.equal(restored.photo.src,first.src);
  now+=301000;
  assert.equal(readResidentBusinessPhotoCache('return-b1').hit,false);
 } finally {Date.now=originalNow;delete global.window;}
});
test('photo cache shares an in-flight approved-photo request',async()=>{
 let calls=0,resolvePhoto;
 global.window={addEventListener(){},nargisApprovedBusinessPhoto:()=>{calls++;return new Promise(resolve=>{resolvePhoto=resolve;});}};
 const {loadResidentBusinessPhoto}=await load();
 const a=loadResidentBusinessPhoto('b2'),b=loadResidentBusinessPhoto('b2');
 await Promise.resolve();
 assert.equal(calls,1);
 resolvePhoto({src:'https://cdn.example/b2.webp'});
 const [first,second]=await Promise.all([a,b]);
 assert.equal(first.src,second.src);
 delete global.window;
});

test('approved photo API data URLs are retained as real photos',async()=>{
 global.window={addEventListener(){},nargisApprovedBusinessPhoto:async()=> 'data:image/jpeg;base64,AAAA'};
 const {loadResidentBusinessPhoto,readResidentBusinessPhotoCache}=await load();
 const photo=await loadResidentBusinessPhoto('b3');
 assert.equal(photo.src,'data:image/jpeg;base64,AAAA');
 assert.equal(readResidentBusinessPhotoCache('b3').photo.src,photo.src);
 delete global.window;
});
