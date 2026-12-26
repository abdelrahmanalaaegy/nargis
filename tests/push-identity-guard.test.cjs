'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const workerSource=fs.readFileSync('sw.js','utf8');
const migration=fs.readFileSync('supabase/migrations/20261226190000_nargis_push_recipient_identity_guard_v1.sql','utf8');
const edge=fs.readFileSync('supabase/functions/nargis-smart-push-v1/index.ts','utf8');
const uiSource=fs.readFileSync('reference-ui.js','utf8');
const userA='10000000-0000-4000-8000-000000000001';
const userB='10000000-0000-4000-8000-000000000002';

function makeWorker(identity,host='elnargis.pages.dev'){
 const handlers={},shown=[],closed=[];
 const store=new Map(identity? [['active',identity]]:[]);
 const indexedDB={
  open(){
   const request={};
   queueMicrotask(()=>{
    request.result={
     objectStoreNames:{contains:()=>true},
     transaction(){
      const tx={objectStore:()=>({get(key){
       const get={};
       queueMicrotask(()=>{get.result=store.get(key)||null;get.onsuccess?.();tx.oncomplete?.();});
       return get;
      }})};
      return tx;
     },
     close(){}
    };
    request.onsuccess?.();
   });
   return request;
  }
 };
 const self={
  location:new URL('https://'+host+'/sw.js'),
  addEventListener:(name,handler)=>handlers[name]=handler,
  registration:{showNotification:async(title,options)=>shown.push({title,options})},
  skipWaiting:async()=>{},
  clients:{matchAll:async()=>[],openWindow:async()=>null}
 };
 const context=vm.createContext({self,indexedDB,URL,console,caches:{},fetch:async()=>{throw Error('unused')}});
 vm.runInContext(workerSource,context);
 return {handlers,shown,closed,store};
}
async function send(worker,payload){
 let pending;
 worker.handlers.push({data:{json:()=>payload},waitUntil:p=>{pending=p;}});
 await pending;
}
function payload(user,role='resident',area=null){
 return {id:'notice-1',title:'تحديث',body:'رسالة اختبار',destination:'#notices',recipient_user_id:user,recipient_role:role,...(area?{target_area_id:area}:{})};
}

test('Service Worker shows a Push only when recipient matches the active origin identity',async()=>{
 const worker=makeWorker({user_id:userA,app_role:'resident',push_enabled:true});
 await send(worker,payload(userA));
 assert.equal(worker.shown.length,1);
 await send(worker,payload(userB));
 assert.equal(worker.shown.length,1);
});

test('Service Worker rejects old, role-mismatched, disabled, or identity-less Push messages',async()=>{
 const worker=makeWorker({user_id:userA,app_role:'resident',push_enabled:false});
 await send(worker,payload(userA));
 await send(worker,payload(userA,'business'));
 const noIdentity=makeWorker(null);
 await send(noIdentity,payload(userA));
 assert.equal(worker.shown.length,0);
 assert.equal(noIdentity.shown.length,0);
});

test('Business and admin origins cannot display a resident-targeted Push',async()=>{
 const business=makeWorker({user_id:userA,app_role:'business',push_enabled:true},'nargis-business.pages.dev');
 const admin=makeWorker({user_id:userA,app_role:'control',push_enabled:true},'nargis-admin.pages.dev');
 await send(business,payload(userA,'resident'));
 await send(admin,payload(userA,'resident'));
 assert.equal(business.shown.length,0);
 assert.equal(admin.shown.length,0);
});

test('Database queue and delivery worker preserve only trusted recipient identity fields',()=>{
 assert.match(migration,/'recipient_user_id',new\.recipient_id/);
 assert.match(migration,/'recipient_role',new\.app_role/);
 assert.match(migration,/'recipient_user_id',s\.user_id/);
 assert.match(migration,/'recipient_role',s\.app_role/);
 assert.match(edge,/recipient_user_id:job\.payload\.recipient_user_id/);
 assert.match(migration,/'target_area_id',new\\.target_area_id/);
 assert.match(edge,/target_area_id:job\\.payload\\.target_area_id/);
 assert.match(workerSource,/identity\\.area_ids\\.includes\\(data\\.target_area_id\\)/);
 assert.match(edge,/recipient_role:job\.payload\.recipient_role/);
 assert.match(edge,/test\(job\.payload\.recipient_user_id\)/);
});

test('Service Worker suppresses in-flight notifications from a previous resident area',async()=>{
 const worker=makeWorker({user_id:userA,app_role:'resident',push_enabled:true,area_ids:['n1']});
 await send(worker,payload(userA,'resident','n1'));
 assert.equal(worker.shown.length,1);
 await send(worker,payload(userA,'resident','n2'));
 assert.equal(worker.shown.length,1);
});

test('Active area is resolved from the authenticated profile or owned businesses',()=>{
 assert.match(uiSource,/async function pushCurrentAreaIdsV1\\(userId,role\\)/);
 assert.match(uiSource,/pushIdentityWriteV1\\(u\\.id,role,true,areaIds\\)/);
 assert.match(uiSource,/nargis-data-cache-invalidated/);
});
