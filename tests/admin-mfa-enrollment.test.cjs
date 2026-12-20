'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const backend = fs.readFileSync('backend.js', 'utf8');
const adminRoutes = fs.readFileSync('n18.js', 'utf8');
const main = fs.readFileSync('src/main.jsx', 'utf8');
const adminLegacy = fs.readFileSync('n05.js', 'utf8');
const controlHome = fs.readFileSync('src/control-home-workspace.jsx', 'utf8');

test('administrator access remains restricted by authenticated admin membership', () => {
  assert.match(adminLegacy, /async function needAdmin\(v\)[\s\S]*?needUser\(v\)[\s\S]*?admin_members[\s\S]*?if\(!Array\.isArray\(membership\)\|\|!membership\.length\)/);
  assert.doesNotMatch(adminLegacy, /mfaAdminState|aal2|تطبيق المصادقة|التحقق من حماية الإدارة/);
  assert.match(backend, /admin_members/);
});

test('admin MFA enrollment and verification screens are removed from legacy routes', () => {
  assert.doesNotMatch(adminRoutes, /adminSecurity18|admin-security|إعداد المصادقة الثنائية|رمز التحقق المكوّن من 6 أرقام|mfaEnroll\(|mfaChallenge\(|mfaVerify\(/);
  assert.doesNotMatch(controlHome, /#admin-security|أمان حسابات الإدارة/);
});

test('React admin routing does not mount an MFA gate', () => {
  assert.doesNotMatch(main, /AdminMfaGate|admin-mfa-gate/);
  assert.match(main, /role==='control'&&<LazyRoute key="control-routes"><ControlRoutes/);
});

test('Google-only sign-in does not bypass administrator authorization', () => {
  assert.match(adminLegacy, /admin_members/);
  assert.match(backend, /signInGoogle/);
  assert.match(backend, /admin_members/);
});
