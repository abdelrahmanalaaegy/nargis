'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('merchant home has no redundant inline add-activity action', () => {
  const home = read('src/business-home-workspace.jsx');
  const styles = read('src/merchant-redesign.css');
  assert.doesNotMatch(home, /merchant-home-add/);
  assert.match(styles, /\.merchant-header-add\{display:none!important\}/);
});

test('merchant activity form is one screen with required core fields and optional extras', () => {
  const form = read('src/business-workspace.jsx');
  assert.doesNotMatch(form, /business-step-indicator|hidden={step!==/);
  for (const step of [1, 2, 3, 4]) assert.match(form, new RegExp('data-step="' + step + '"'));
  assert.match(form, /business-optional-details/);
  assert.match(form, /business-contact-optional/);
  assert.match(form, /if\(saving\|\|partialSaved\)return/);
  assert.match(form, /name="contact_consent" required/);
  assert.match(form, /public_phone:data\.business\.public_phone\|\|window\.nargisMerchantContactPhone/);
});

test('directory evidence stays automatic and is not exposed as a merchant field', () => {
  const form = read('src/business-workspace.jsx');
  assert.doesNotMatch(form, /الأدلة التي يظهر فيها نشاطك/);
  assert.match(form, /directory_section_ids:\[id\]/);
  assert.match(form, /directory_section_ids:\[current\.category_id,\.\.\.mapped\]/);
});

test('add activity remains in the account menu while the home CTA is first-activity only', () => {
  const home = read('src/business-home-workspace.jsx');
  const account = read('n02.js');
  assert.match(home, /businesses\.length\?<>/);
  assert.match(home, /merchant-home-empty[\s\S]*?href="#business\/new"/);
  assert.match(account, /<a href="#business\/new">إضافة نشاط/);
  assert.match(account, /:role==='business'\?`<section class="panel account-menu16">/);
});

test('merchant personal details have a dedicated account shortcut and page', () => {
  const account = read('n02.js');
  const shell = read('src/main.jsx');
  const styles = read('src/merchant-redesign.css');
  assert.match(account, /href="#profile">حسابي<span>‹<\/span><\/a>/);
  assert.doesNotMatch(account, /business-account-shortcuts/);
  assert.doesNotMatch(account, /business-account-shortcut/);
  assert.match(account, /businessProfileOnly=role==='business'&&location\.hash==='#profile'/);
  assert.match(account, /page==='account'\|\|page==='profile'\)job=account\(v\)/);
  assert.match(account, /const extra=\['account','business','edit','mine','admin','profile'\]/);
  assert.match(shell, /\['account','profile','recover'/);
  assert.match(styles, /#main\[data-account-view="menu"\] \[data-admin-member\]\{display:none!important\}/);
  assert.match(styles, /#main\[data-account-view="profile"\] \.account-menu16\{display:none!important\}/);
});


test('successful product save clears the native image picker and confirms the saved photo clearly', () => {
  const workspace = read('src/business-workspace.jsx');
  assert.match(workspace, /const productPhotoInputRef=useRef\(null\)/);
  assert.match(workspace, /ref=\{productPhotoInputRef\} type="file"/);
  assert.match(workspace, /setProductPhotoFile\(null\);if\(productPhotoInputRef\.current\)productPhotoInputRef\.current\.value=''/);
  assert.match(workspace, /وصورته محفوظة/);
  assert.doesNotMatch(workspace, /ومضافت صورته/);
});

test('business account removes the redundant activities icon and keeps profile in the rectangular menu', () => {
  const account = read('n02.js');
  assert.doesNotMatch(account, /business-account-shortcuts|business-account-shortcut/);
  assert.doesNotMatch(account, /تابع أنشطتك|أنشطتي<\/b>/);
  assert.match(account, /href="#profile">حسابي<span>‹<\/span><\/a>/);
  assert.match(account, /<a href="#business\/new">إضافة نشاط/);
  assert.match(account, /businessProfileOnly=role==='business'&&location\.hash==='#profile'/);
});

test('merchant metrics retry independently from the activity feed', () => {
  const workspace = read('src/business-workspace.jsx');
  assert.match(workspace, /const \[metricsAttempt,setMetricsAttempt\]=useState\(0\)/);
  assert.match(workspace, /\[active,ready,mode,businessId,metricsAttempt,deleted\]/);
  assert.match(workspace, /setMetricsAttempt\(value=>value\+1\)/);
});

test('automated compliance is not exposed in the merchant activity interface', () => {
  const workspace = read('src/business-workspace.jsx');
  assert.doesNotMatch(workspace, /business-quality-summary|جودة بيانات النشاط|nargisBusinessQualityFeed/);
});
