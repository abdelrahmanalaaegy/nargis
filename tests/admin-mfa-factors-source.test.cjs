'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const backend=fs.readFileSync('backend.js','utf8');
const adminRoutes=fs.readFileSync('n18.js','utf8');
const gatePath='src/admin-mfa-gate.jsx';
const policyPath='src/admin-mfa-policy.js';
const main=fs.readFileSync('src/main.jsx','utf8');
const adminLegacy=fs.readFileSync('n05.js','utf8');

test('administrator authorization is based on authenticated membership, not MFA state',()=>{
 assert.match(adminLegacy,/async function needAdmin\(v\)[\s\S]*?admin_members[\s\S]*?if\(!Array\.isArray\(membership\)\|\|!membership\.length\)/);
 assert.doesNotMatch(adminLegacy,/mfaAdminState|aal2|mfaFactors|تطبيق المصادقة/);
});

test('the retired MFA gate and policy modules are absent from the application',()=>{
 assert.equal(fs.existsSync(gatePath),false);
 assert.equal(fs.existsSync(policyPath),false);
 assert.doesNotMatch(main,/AdminMfaGate|admin-mfa-gate|admin-mfa-policy/);
 assert.match(main,/role==='control'&&<LazyRoute key="control-routes"><ControlRoutes/);
});

test('legacy admin routes no longer expose MFA enrollment or verification UI',()=>{
 assert.doesNotMatch(adminRoutes,/adminSecurity18|admin-security|إعداد المصادقة الثنائية|رمز التحقق المكوّن من 6 أرقام|mfaEnroll\(|mfaChallenge\(|mfaVerify\(/);
});

test('retired MFA endpoints are not called by admin route code',()=>{
 assert.doesNotMatch(adminRoutes,/mfaFactors\(|mfaAdminState\(|mfaEnroll\(|mfaChallenge\(|mfaVerify\(/);
 assert.match(backend,/admin_members/);
});
