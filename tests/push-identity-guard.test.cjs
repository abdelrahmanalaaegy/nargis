'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const workerSource=fs.readFileSync('sw.js','utf8');
const migration=fs.readFileSync('supabase/migrations/20261226172313_nargis_push_recipient_identity_guard_v1.sql','utf8');
const edge=fs.readFileSync('supabase/functions/nargis-smart-push-v1/index.ts','utf8');
const uiSource=fs.readFileSync('reference-ui.js','utf8');
const userA='10000000-0000-4000-8000-000000000001';
const userB='10000000-0000-4000-8000-000000000002';

function makeWorker(identity,host='elnargis.pages.dev',permission='granted'){
 const handlers={},shown=[],closed=[],clients=[{messages:[],postMessage(message){this.messages.push(message);}}];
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
  clients:{matchAll:async()=>clients,openWindow:async()=>null}
 };
 const context=vm.createContext({self,indexedDB,URL,Notification:{permission},console,caches:{},fetch:async()=>{throw Error('unused')}});
 vm.runInContext(workerSource,context);
 return {handlers,shown,closed,store,clients};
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

test('Service Worker uses system permission, not retired in-app push preferences',async()=>{
 const worker=makeWorker({user_id:userA,app_role:'resident',push_enabled:false});
 await send(worker,payload(userA));
 await send(worker,payload(userA,'business'));
 const noIdentity=makeWorker(null);
 await send(noIdentity,payload(userA));
 const denied=makeWorker({user_id:userA,app_role:'resident',push_enabled:true},'elnargis.pages.dev','denied');
 await send(denied,payload(userA));
 assert.equal(worker.shown.length,1);
 assert.equal(noIdentity.shown.length,0);
 assert.equal(denied.shown.length,0);
 assert.match(workerSource,/Notification\.permission!=='granted'/);
 assert.doesNotMatch(workerSource,/identity\.push_enabled===false/);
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
 assert.match(migration,/'target_area_id',new\.target_area_id/);
 assert.match(edge,/target_area_id:job\.payload\.target_area_id/);
 assert.match(workerSource,/identity\.area_ids\.includes\(data\.target_area_id\)/);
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
 assert.match(uiSource,/async function pushCurrentAreaIdsV1\(userId,role\)/);
 assert.match(uiSource,/pushIdentityWriteV1\(u\.id,role,true,areaIds\)/);
 assert.match(uiSource,/nargis-data-cache-invalidated/);
});

test('IndexedDB Push identity updates area and system-permission state before later delivery',async()=>{
 const start=uiSource.indexOf('function pushIdentityDbOpenV1(){');
 const end=uiSource.indexOf('function decodePushKeyV1',start);
 assert.ok(start>=0&&end>start);
 const helpers=uiSource.slice(start,end);
 const data=new Map();let closed=0;
 const indexedDB={open(){
  const request={};
  setImmediate(()=>{
   request.result={
    objectStoreNames:{contains:()=>true},
    transaction(){
     const tx={};
     tx.objectStore=()=>({
      get(key){const result={};setImmediate(()=>{result.result=data.get(key)||null;result.onsuccess?.();tx.oncomplete?.();});return result;},
      put(value,key){data.set(key,value);setImmediate(()=>tx.oncomplete?.());},
      delete(key){data.delete(key);setImmediate(()=>tx.oncomplete?.());}
     });
     return tx;
    },
    close(){}
   };
   request.onsuccess?.();
  });
  return request;
 }};
 const reg={getNotifications:async()=>[{close(){closed++;}}]};
 const api=new Function('d',`
  const indexedDB=d.indexedDB,navigator=d.navigator;
  ${helpers}
  return {write:pushIdentityWriteV1,read:pushIdentityReadV1,clear:pushIdentityClearV1};
 `)({indexedDB,navigator:{serviceWorker:{getRegistration:async()=>reg}}});
 await api.write(userA,'resident',true,['n1']);
 assert.deepEqual(data.get('active').area_ids,['n1']);
 await api.write(userA,'resident',true,['n2']);
 assert.deepEqual(data.get('active').area_ids,['n2']);
 assert.equal(closed,1);
 await api.write(userA,'resident',false,['n2']);
 assert.equal(data.get('active').push_enabled,false);
 assert.equal(closed,2);
 await api.write(userB,'resident',true,['n2']);
 assert.equal(data.get('active').user_id,userB);
 assert.equal(closed,3);
 await api.clear();
 assert.equal(data.has('active'),false);
});

test('Foreground Push immediately refreshes the open app unread counter',async()=>{
 const worker=makeWorker({user_id:userA,app_role:'resident',push_enabled:true,area_ids:['n1']});
 await send(worker,payload(userA));
 assert.equal(worker.clients[0].messages[0]?.type,'NARGIS_NOTICE_RECEIVED');
 assert.match(uiSource,/data\.type==='NARGIS_NOTICE_RECEIVED'/);
});

test('Push registration, logout and account replacement share the same Web Lock',()=>{
 assert.ok(uiSource.includes("navigator.locks?.request"));
 assert.ok(uiSource.includes("pushIdentityLockV1(()=>pushLinkCurrentSubscriptionV1())"));
 assert.ok(uiSource.includes("api.isCurrentSession?.(u.id)"));
});

test('a granted system permission registers the first signed-in account without a saved subscription',()=>{
 assert.match(uiSource,/if\(!saved&&u\?\.id&&typeof Notification!=='undefined'&&Notification\.permission==='granted'\)pushRememberPendingV1\(true\)/);
 assert.match(uiSource,/pushRememberPendingV1\(typeof Notification!=='undefined'&&Notification\.permission==='granted'\)/);
});
test('area reconciliation and system permission serialize with Push identity changes',()=>{
 assert.match(uiSource,/pushReconcilePromiseV1=pushIdentityLockV1\(async\(\)=>\{/);
 assert.match(uiSource,/window\.nargisNoticePreferencesSave=async function\(\)\{\s*if\(typeof Notification!=='undefined'&&Notification\.permission==='granted'\)return window\.nargisSyncPushRegistration\(\)/);
 const reconcile=uiSource.slice(uiSource.indexOf('async function reconcilePushOwnerV1'),uiSource.indexOf("window.addEventListener('nargis-auth-changed'"));
 assert.doesNotMatch(reconcile,/notification_delivery_preferences_v3|push_enabled/);
});
