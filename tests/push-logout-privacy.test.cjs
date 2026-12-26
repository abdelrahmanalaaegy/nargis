'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const backend=fs.readFileSync('backend.js','utf8');
const ui=fs.readFileSync('reference-ui.js','utf8');
const signStart=backend.indexOf(' async function signOut(){');
const signEnd=backend.indexOf('\n async function scopedResponse',signStart);
const pushStart=ui.indexOf('window.nargisDisablePush=async function');
const pushEnd=ui.indexOf('\nlet pushReconcilePromiseV1=null',pushStart);
assert.ok(signStart>=0&&signEnd>signStart,'signOut implementation must exist');
assert.ok(pushStart>=0&&pushEnd>pushStart,'Push shutdown implementation must exist');
const signOutSource=backend.slice(signStart,signEnd);
const pushDisableSource=ui.slice(pushStart,pushEnd);
const signInStart=backend.indexOf(' async function signIn(email,password){');
const signInEnd=backend.indexOf('\n function confirmationURL',signInStart);
const incomingSessionStart=backend.indexOf('async function nargisAcceptIncomingSessionV1(');
const incomingSessionEnd=backend.indexOf('\n // Google OAuth',incomingSessionStart);
assert.ok(signInStart>=0&&signInEnd>signInStart,'password sign-in implementation must exist');
assert.ok(incomingSessionStart>=0&&incomingSessionEnd>incomingSessionStart,'incoming session handoff must exist');
const signInSource=backend.slice(signInStart,signInEnd);
const signUpStart=backend.indexOf(' async function signUp(email,password){');
const signUpEnd=backend.indexOf('\n async function resendConfirmation',signUpStart);
assert.ok(signUpStart>=0&&signUpEnd>signUpStart,'password signup implementation must exist');
const signUpSource=backend.slice(signUpStart,signUpEnd);
const incomingSessionSource=backend.slice(incomingSessionStart,incomingSessionEnd);

function makeSignOut(disable){
 const deps={saved:[],requests:[],cacheCleared:0,window:{nargisDisablePush:disable},sessionStorage:{removeItem(){} }};
 const signOut=new Function('deps',`
  let authAttempt=0,identityEpoch=0,session={access_token:'old-token'};
  const clearRequestCaches=()=>{deps.cacheCleared++};
  const window=deps.window,sessionStorage=deps.sessionStorage,googleKey='test-key';
  function save(value){deps.saved.push(value);session=value;}
  async function request(path,options){deps.requests.push({path,options});return true;}
  ${signOutSource}
  return signOut;
 `)(deps);
 return {signOut,deps};
}
function makePushDisable({unsubscribeResult=true,remainsAfter=false,serverResult=true,hasSubscription=true}={}){
 const calls=[],state={owner:'old-user',endpoint:hasSubscription?'https://push.example/endpoint':'',pending:false};
 let reads=0;
 const sub={endpoint:state.endpoint,unsubscribe:async()=>{calls.push('unsubscribe');return unsubscribeResult;}};
 const registration={pushManager:{getSubscription:async()=>{reads++;calls.push('getSubscription'+reads);return reads===1&&hasSubscription?sub:(remainsAfter?sub:null);}}};
 const window={};
 const fn=new Function('deps',`
  const window=deps.window,navigator=deps.navigator,Notification=deps.Notification;let pushLinkPromiseV1=null;
  const pushSupportedV1=deps.pushSupportedV1,pushRoleV1=deps.pushRoleV1,api=deps.api;
  const pushRememberV1=deps.pushRememberV1,pushRememberEndpointV1=deps.pushRememberEndpointV1;
  const pushRememberPendingV1=deps.pushRememberPendingV1,pushEndpointV1=deps.pushEndpointV1;
  const pushIdentityClearV1=deps.pushIdentityClearV1,pushCloseNotificationsV1=deps.pushCloseNotificationsV1;
  ${pushDisableSource}
  return window.nargisDisablePush;
 `)({
  window,navigator:{locks:{request:async(_name,_options,callback)=>callback()},serviceWorker:{getRegistration:async()=>registration}},Notification:{permission:'granted'},
  pushSupportedV1:()=>true,pushRoleV1:()=>'resident',
  api:{hasSession:()=>true,rpc:async()=>{calls.push('server-rpc');return serverResult;}},
  pushRememberV1:value=>{calls.push('clear-owner');state.owner=value;},
  pushRememberEndpointV1:value=>{calls.push('clear-endpoint');state.endpoint=value;},
  pushRememberPendingV1:value=>{calls.push('pending');state.pending=value;},
  pushIdentityClearV1:async()=>{calls.push('clear-identity');return true;},
  pushCloseNotificationsV1:async()=>{calls.push('close-notifications');return true;},
  pushEndpointV1:()=>state.endpoint
 });
 return {fn,calls,state};
}

test('logout is blocked if the browser cannot confirm local Push detachment',async()=>{
 const {signOut,deps}=makeSignOut(async()=>{throw Object.assign(new Error('local detach failed'),{localDetached:false});});
 await assert.rejects(signOut(),e=>e.code==='NARGIS_PUSH_DETACH_REQUIRED');
 assert.deepEqual(deps.saved,[]);
 assert.equal(deps.requests.length,0);
});

test('logout may continue after local detachment even if server cleanup needs retry',async()=>{
 const {signOut,deps}=makeSignOut(async()=>{throw Object.assign(new Error('server cleanup pending'),{localDetached:true});});
 await signOut();
 assert.deepEqual(deps.saved,[null]);
 assert.equal(deps.requests.length,1);
 assert.match(deps.requests[0].path,/auth\/v1\/logout/);
});

test('local unsubscribe failure never calls the server with a different or current account',async()=>{
 const {fn,calls,state}=makePushDisable({unsubscribeResult:false,remainsAfter:true,serverResult:true});
 await assert.rejects(fn(()=>true),e=>e.code==='NARGIS_PUSH_LOCAL_DETACH_FAILED'&&e.localDetached===false);
 assert.equal(calls.includes('server-rpc'),false);
 assert.equal(state.owner,'old-user');
});

test('server cleanup is attempted only after local detachment and owner metadata is cleared',async()=>{
 const {fn,calls,state}=makePushDisable({unsubscribeResult:true,remainsAfter:false,serverResult:false});
 await assert.rejects(fn(()=>true),e=>e.code==='NARGIS_PUSH_SERVER_CLEANUP_PENDING'&&e.localDetached===true);
 assert.ok(calls.indexOf('unsubscribe')<calls.indexOf('server-rpc'));
 assert.equal(state.owner,'');
 assert.equal(state.endpoint,'');
 assert.equal(state.pending,true);
});

test('successful Push shutdown detaches locally before server cleanup',async()=>{
 const {fn,calls,state}=makePushDisable({unsubscribeResult:true,remainsAfter:false,serverResult:true});
 assert.equal(await fn(()=>true),true);
 assert.ok(calls.indexOf('unsubscribe')<calls.indexOf('server-rpc'));
 assert.equal(state.owner,'');
 assert.equal(state.endpoint,'');
});

test('Google account switch is blocked until the previous local subscription is detached',async()=>{
 const start=backend.indexOf(' async function nargisDetachPriorPushForIncomingAccountV1(');
 const end=backend.indexOf('\n // Google OAuth',start);
 assert.ok(start>=0&&end>start);
 const helper=backend.slice(start,end);
 const state=new Map([['nargis-push-owner-v1','old-user'],['nargis-push-endpoint-v1','https://push.example/e']]);
 let unsubscribeCalls=0;
 const sub={unsubscribe:async()=>{unsubscribeCalls++;return false;}};
 const registration={pushManager:{getSubscription:async()=>sub}};
 const fn=new Function('d',`
  const localStorage=d.storage,navigator=d.navigator,Notification=d.Notification;
  ${helper}
  return nargisDetachPriorPushForIncomingAccountV1;
 `)({storage:{getItem:k=>state.get(k)||null,setItem:(k,v)=>state.set(k,v),removeItem:k=>state.delete(k)},navigator:{locks:{request:async(_name,_options,callback)=>callback()},serviceWorker:{getRegistration:async()=>registration}},Notification:{permission:'granted'}});
 await assert.rejects(fn('new-user'),e=>e.code==='NARGIS_PUSH_DETACH_REQUIRED');
 assert.equal(unsubscribeCalls,1);
 assert.equal(state.get('nargis-push-owner-v1'),'old-user');
});

test('Google account switch clears old Push binding only after confirmed detachment',async()=>{
 const start=backend.indexOf(' async function nargisDetachPriorPushForIncomingAccountV1(');
 const end=backend.indexOf('\n // Google OAuth',start);
 const helper=backend.slice(start,end);
 const state=new Map([['nargis-push-owner-v1','old-user'],['nargis-push-endpoint-v1','https://push.example/e']]);
 let reads=0,unsubscribeCalls=0;
 const sub={unsubscribe:async()=>{unsubscribeCalls++;return true;}};
 const registration={pushManager:{getSubscription:async()=>{reads++;return reads===1?sub:null;}}};
 const fn=new Function('d',`
  const localStorage=d.storage,navigator=d.navigator,Notification=d.Notification;
  ${helper}
  return nargisDetachPriorPushForIncomingAccountV1;
 `)({storage:{getItem:k=>state.get(k)||null,setItem:(k,v)=>state.set(k,v),removeItem:k=>state.delete(k)},navigator:{locks:{request:async(_name,_options,callback)=>callback()},serviceWorker:{getRegistration:async()=>registration}},Notification:{permission:'granted'}});
 assert.equal(await fn('new-user'),true);
 assert.equal(unsubscribeCalls,1);
 assert.equal(state.has('nargis-push-owner-v1'),false);
 assert.equal(state.has('nargis-push-endpoint-v1'),false);
 assert.equal(state.get('nargis-push-pending-v1'),'1');
});

test('same-account Google reauthentication preserves its existing Push subscription',async()=>{
 const start=backend.indexOf(' async function nargisDetachPriorPushForIncomingAccountV1(');
 const end=backend.indexOf('\n // Google OAuth',start);
 const helper=backend.slice(start,end);
 let unsubscribeCalls=0;
 const state=new Map([['nargis-push-owner-v1','same-user'],['nargis-push-endpoint-v1','https://push.example/e']]);
 const sub={unsubscribe:async()=>{unsubscribeCalls++;return true;}};
 const fn=new Function('d',`
  const localStorage=d.storage,navigator=d.navigator,Notification=d.Notification;
  ${helper}
  return nargisDetachPriorPushForIncomingAccountV1;
 `)({storage:{getItem:k=>state.get(k)||null,setItem:(k,v)=>state.set(k,v),removeItem:k=>state.delete(k)},navigator:{serviceWorker:{getRegistration:async()=>({pushManager:{getSubscription:async()=>sub}})}},Notification:{permission:'granted'}});
 assert.equal(await fn('same-user'),true);
 assert.equal(unsubscribeCalls,0);
});

test('account switch fails closed without Web Locks when a previous Push binding exists',async()=>{
 const start=backend.indexOf(' async function nargisDetachPriorPushForIncomingAccountV1(');
 const end=backend.indexOf('\n // Google OAuth',start);
 const helper=backend.slice(start,end);
 const state=new Map([['nargis-push-owner-v1','old-user'],['nargis-push-endpoint-v1','https://push.example/e']]);
 let unsubscribeCalls=0;
 const sub={unsubscribe:async()=>{unsubscribeCalls++;return true;}};
 const registration={pushManager:{getSubscription:async()=>sub}};
 const fn=new Function('d',`
  const localStorage=d.storage,navigator=d.navigator,Notification=d.Notification;
  ${helper}
  return nargisDetachPriorPushForIncomingAccountV1;
 `)({storage:{getItem:k=>state.get(k)||null,setItem:(k,v)=>state.set(k,v),removeItem:k=>state.delete(k)},navigator:{serviceWorker:{getRegistration:async()=>registration}},Notification:{permission:'granted'}});
 await assert.rejects(fn('new-user'),e=>e.code==='NARGIS_PUSH_DETACH_REQUIRED');
 assert.equal(unsubscribeCalls,0);
 assert.equal(state.get('nargis-push-owner-v1'),'old-user');
});

test('cross-tab auth changes invalidate stale sessions before they can rebind Push',()=>{
 assert.ok(backend.includes("addEventListener('storage'"));
 assert.ok(backend.includes("isCurrentSession:userId=>"));
 assert.ok(backend.includes("identityEpoch++;authAttempt++;"));
});

test('logout does not deadlock waiting on a registration promise queued behind its own Web Lock',()=>{
 assert.match(pushDisableSource,/if\(!\(typeof navigator!=='undefined'&&navigator\.locks\?\.request\)&&pushLinkPromiseV1\)/);
 assert.match(signOutSource,/navigator\.locks\.request\('nargis-push-identity-v1'/);
});

test('password login and signup detach a previous account Push binding before accepting a new session',()=>{
 assert.match(signInSource,/nargisAcceptIncomingSessionV1\(s,attempt,epoch\)/);
 assert.match(signUpSource,/nargisAcceptIncomingSessionV1\(s,attempt,epoch\)/);
 assert.match(incomingSessionSource,/nargisDetachPriorPushForIncomingAccountV1\(incoming\.user\.id\)/);
 assert.match(incomingSessionSource,/navigator\.locks\.request\('nargis-push-identity-v1'/);
});

test('incoming password session is accepted only after the old Push binding is detached',async()=>{
 const events=[];
 const helper=new Function('deps',`
  const navigator=deps.navigator,authAttempt=deps.authAttempt,sessionEpoch=deps.sessionEpoch;
  const nargisDetachPriorPushForIncomingAccountV1=deps.detach;
  const accept=deps.accept;
  ${incomingSessionSource}
  return nargisAcceptIncomingSessionV1;
 `)({
  navigator:{locks:{request:async(_name,_options,callback)=>callback()}},
  authAttempt:5,sessionEpoch:7,
  detach:async userId=>{events.push('detach:'+userId);return true;},
  accept:incoming=>{events.push('accept:'+incoming.user.id);return true;}
 });
 const incoming={access_token:'access',refresh_token:'refresh',user:{id:'new-user'}};
 assert.equal(await helper(incoming,5,7),true);
 assert.deepEqual(events,['detach:new-user','accept:new-user']);
});
