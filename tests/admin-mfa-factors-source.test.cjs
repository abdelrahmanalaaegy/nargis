'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const backend=fs.readFileSync('backend.js','utf8');
const adminRoutes=fs.readFileSync('n18.js','utf8');
const gate=fs.readFileSync('src/admin-mfa-gate.jsx','utf8');
const policy=fs.readFileSync('src/admin-mfa-policy.js','utf8');

test('MFA factor listing uses the authenticated user response and validates identity',()=>{
 assert.match(backend,/mfaRequest\('\/auth\/v1\/user'\)/);
 assert.match(backend,/payload\.id!==expectedUserId/);
 assert.match(backend,/Array\.isArray\(payload\.factors\)/);
 assert.doesNotMatch(backend,/mfaRequest\('\/auth\/v1\/factors'\)/);
 assert.match(backend,/async function mfaEnroll\(\)\{return mfaRequest\('\/auth\/v1\/factors',\{method:'POST'/);
 assert.match(backend,/async function mfaRemovePending\(factorId\)[\s\S]*?const all=await mfaFactors\(\)/);
 assert.match(adminRoutes,/const factors=\(\)=>Array\.isArray\(payload\)\?payload:\[\]/);
});

test('MFA policy requires a verified second factor only for admin AAL1 sessions',()=>{
 assert.match(policy,/isAdmin!==true/);
 assert.match(policy,/aal==='aal2'/);
 assert.match(policy,/verified\.length===0/);
 assert.match(gate,/getAdminMfaDecision\(\{\.\.\.result,verified\}\)/);
});

test('MFA policy behavior is explicit for admin, non-admin, and upgraded sessions',async()=>{
 const {getAdminMfaDecision}=await import('../src/admin-mfa-policy.js');
 const verified=[{id:'11111111-1111-4111-8111-111111111111'}];
 assert.equal(getAdminMfaDecision({isAdmin:false,aal:'aal1',verified}),'allow');
 assert.equal(getAdminMfaDecision({isAdmin:true,aal:'aal2',verified}),'allow');
 assert.equal(getAdminMfaDecision({isAdmin:true,aal:'aal1',verified}),'required');
 assert.equal(getAdminMfaDecision({isAdmin:true,aal:'aal1',verified:[]}),'allow');
});
