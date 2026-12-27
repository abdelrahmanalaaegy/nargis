'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const css=fs.readFileSync('src/control-experiences-v2.css','utf8');
const admin=fs.readFileSync('n18.js','utf8');

test('only the application header is sticky in the admin experience',()=>{
  assert.match(css,/body\[data-app-role="control"\] #ref-header\s*\{/);
  assert.doesNotMatch(css,/body\[data-app-role="control"\]\s+header\s*\{/);
  assert.match(css,/body\[data-app-role="control"\] #ref-header\s*\{[^}]*position:\s*sticky/s);
});

test('permanent activity deletion is disclosed separately inside the activity card',()=>{
  const control=admin.match(/function businessHardDeleteControl18\(r\)\{[\s\S]*?\n\}/)?.[0]||'';
  assert.match(control,/<details class="business-hard-delete-details18">/);
  assert.match(control,/<summary>حذف النشاط نهائيًا<\/summary>/);
  assert.match(control,/data-open-business-hard-delete/);
  assert.match(control,/<dialog class="account-action-sheet18 business-hard-delete-sheet18"/);
  assert.match(admin,/dialog\.parentElement\.querySelector\('\[data-open-business-hard-delete\]'\)/);
});

test('permanent deletion retains its existing server-side guard inputs and RPC',()=>{
  assert.match(admin,/delete_business_permanently_v1/);
  assert.match(admin,/p_confirmation_name:confirmationName/);
  assert.match(admin,/p_reason:reason/);
  assert.match(admin,/p_expected_revision:Number\(form\.dataset\.revision\)/);
  assert.match(admin,/confirmationName!==form\.dataset\.businessName/);
  assert.match(admin,/reason\.length<5/);
});

test('all React admin screens with internal headers are covered by the scoped application-header rule',()=>{
  const screens=[
    'src/important-places.jsx',
    'src/admin-sections.jsx',
    'src/mall-admin-panel.jsx',
    'src/business-recommendation-admin-panel.jsx',
    'src/taxonomy-review.jsx',
    'src/business-compliance-review.jsx',
    'src/admin-catalog-archive.jsx',
    'src/admin-merchant-ads-v2.jsx',
    'src/rating-feedback.jsx',
    'n13.js'
  ];
  for(const file of screens)assert.match(fs.readFileSync(file,'utf8'),/<header\b/,file+' must retain its internal header');
  assert.doesNotMatch(css,/body\[data-app-role="control"\]\s+header\s*\{/,
    'the admin CSS must never apply sticky positioning to every internal header');
});

test('archive and permanent deletion are described as different actions',()=>{
  assert.match(admin,/«أرشفة النشاط» تخفيه مع الاحتفاظ ببياناته وتسمح باستعادته/);
  assert.match(admin,/«حذف النشاط نهائيًا» إجراء منفصل يمسح النشاط ومحتواه المرتبط ولا يمكن التراجع عنه/);
  assert.match(admin,/أرشفة النشاط/);
  assert.match(admin,/حذف النشاط نهائيًا/);
});
