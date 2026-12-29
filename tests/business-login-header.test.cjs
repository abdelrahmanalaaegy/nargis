'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const main = fs.readFileSync('src/main.jsx', 'utf8');
const styles = fs.readFileSync('reference-ui.css', 'utf8');

test('guest state is declared before the login-only header condition is evaluated', () => {
  const guestState = main.indexOf("const merchantGuest=role==='business'&&merchantAuth!=='authenticated';");
  const loginHeaderState = main.indexOf("const merchantLoginRoute=role==='business'&&merchantGuest&&['#account','#profile'].includes(routeHash||'#account');");
  assert.ok(guestState >= 0 && loginHeaderState > guestState, 'merchantGuest must be initialized before merchantLoginRoute');
});

test('merchant login view hides only the duplicate header sign-in action', () => {
  assert.match(main, /const merchantLoginRoute=role==='business'&&merchantGuest&&\['#account','#profile'\]\.includes\(routeHash\|\|'#account'\)/);
  assert.match(main, /role==='business'&&merchantGuest&&!merchantLoginRoute&&<a className="merchant-header-auth" href="#account">تسجيل الدخول \/ إنشاء حساب<\/a>/);
  assert.match(main, /role==='business'&&\(merchantGuest\|\|merchantTermsGate\)\?<div className="brand"/);
});

test('merchant recovery and callback routes retain the guest login entry point', () => {
  assert.match(main, /\^#\(\?:account\|profile\|recover\|reset-password\|auth-return\)/);
  assert.match(main, /!merchantLoginRoute&&<a className="merchant-header-auth"/);
});

test('empty header actions collapse without changing the brand or Google sign-in flow', () => {
  assert.match(styles, /body\[data-app-role="business"\]\[data-merchant-auth-view="auth"\] #ref-head-actions:empty\{display:none\}/);
  assert.match(fs.readFileSync('n02.js', 'utf8'), /المتابعة باستخدام Google/);
  assert.match(fs.readFileSync('src/main.jsx', 'utf8'), /<BrandLock role=\{role\}/);
});
