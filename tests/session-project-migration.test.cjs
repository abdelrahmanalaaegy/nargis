'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const projectRef='tvjghotcgsdzafnkeudn';
const projectUrl='https://'+projectRef+'.supabase.co';
const projectSessionKey='nargis-session-v2:'+projectRef;
const legacySessionKey='nargis-session-v2';
const source=fs.readFileSync('backend.js','utf8').replace(
  "const url='https://bgvexegmjzzwjnovikqx.supabase.co',key='sb_publishable_BSDwTgInsTY6Y4vLm6Cm_g_h4esrJkh',sessionKey='nargis-session-v2';",
  "const url='"+projectUrl+"',key='sb_publishable_test_fixture_1234567890',sessionKey='"+projectSessionKey+"';"
);
assert.notEqual(source,fs.readFileSync('backend.js','utf8'),'test must instrument the active project config');

function tokenFor(ref, claims={}){
  const payload=Buffer.from(JSON.stringify({iss:'https://'+ref+'.supabase.co/auth/v1',ref,...claims})).toString('base64url');
  return 'header.'+payload+'.signature';
}
function makeClient(initial){
  const values=new Map(initial?[[legacySessionKey,JSON.stringify(initial)]]:[]);
  const storage={
    getItem:key=>values.has(key)?values.get(key):null,
    setItem:(key,value)=>values.set(key,String(value)),
    removeItem:key=>values.delete(key)
  };
  const context=vm.createContext({
    Date,URL,URLSearchParams,TextDecoder,Uint8Array,atob,
    localStorage:storage,
    fetch:async()=>({ok:true,status:200,text:async()=>'[]'})
  });
  vm.runInContext(source+'\nglobalThis.apiUnderTest=api;',context);
  return {api:context.apiUnderTest,values};
}

test('migrates a legacy browser session only when its JWT issuer matches the active Supabase project',()=>{
  const session={access_token:tokenFor(projectRef),refresh_token:'valid-refresh',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'same-project-user'}};
  const {api,values}=makeClient(session);
  assert.equal(api.hasSession(),true);
  assert.equal(JSON.parse(values.get(projectSessionKey)).user.id,'same-project-user');
  assert.equal(values.has(legacySessionKey),false);
});

test('discards a legacy browser session issued by a different Supabase project',()=>{
  const session={access_token:tokenFor('bgvexegmjzzwjnovikqx'),refresh_token:'old-refresh',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'old-project-user'}};
  const {api,values}=makeClient(session);
  assert.equal(api.hasSession(),false);
  assert.equal(values.has(projectSessionKey),false);
  assert.equal(values.has(legacySessionKey),false);
});

test('rejects a foreign issuer even when an untrusted ref claim names the active project',()=>{
  const session={access_token:tokenFor('foreign-project',{ref:projectRef}),refresh_token:'foreign-refresh',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'foreign-user'}};
  const {api,values}=makeClient(session);
  assert.equal(api.hasSession(),false);
  assert.equal(values.has(projectSessionKey),false);
  assert.equal(values.has(legacySessionKey),false);
});
