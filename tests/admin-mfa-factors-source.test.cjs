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

test('MFA policy allows non-admin and AAL2, requires enrollment for admins without a verified factor',()=>{
 assert.match(policy,/isAdmin!==true\)return 'allow'/);
 assert.match(policy,/aal==='aal2'\)return 'allow'/);
 assert.match(policy,/verified\.length===0\)return 'enrollment'/);
 assert.match(gate,/decision==='enrollment'/);
 assert.match(gate,/state==='enrollment'/);
 assert.match(gate,/href="#admin-security"/);
 assert.match(adminRoutes,/إعداد المصادقة الثنائية/);
});

test('MFA policy requires a challenge for admin AAL1 sessions with verified TOTP',()=>{
 assert.match(policy,/return 'required'/);
 assert.match(gate,/decision==='allow'/);
 assert.match(gate,/setState\('required'\)/);
});
