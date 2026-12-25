const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('business form validates both steps and blocks silent submission', () => {
  const source = read('src/business-workspace.jsx');
  assert.match(source, /noValidate/);
  assert.match(source, /collectStepErrors\(1\)/);
  assert.match(source, /collectStepErrors\(2\)/);
  assert.match(source, /focusValidationError/);
  assert.match(source, /scrollIntoView\?\.\(\{behavior:'smooth',block:'center'\}\)/);
  assert.match(source, /business-validation-summary/);
  assert.match(source, /data-invalid=/);
  assert.match(source, /business-field-error/);
});
test('business social links are named and forced to LTR', () => {
  const source = read('src/business-workspace.jsx');
  for (const name of ['facebook','instagram','tiktok','youtube','website','whatsapp_group']) assert.match(source, new RegExp('name="'+name+'"'));
  assert.equal((source.match(/dir="ltr"/g)||[]).length, 6);
});
test('business category selection is a compact searchable sheet', () => {
  const source = read('src/business-specialty-picker.jsx');
  assert.match(source, /business-category-sheet/);
  assert.match(source, /type="search"/);
  assert.match(source, /business-category-sheet-option/);
  assert.doesNotMatch(source, /business-category-guide-grid/);
});
test('dashboard does not duplicate add-activity actions on the empty state', () => {
  const source = read('src/business-home-workspace.jsx');
  assert.match(source, /businesses\.length>0\?<a href="#business\/new">إضافة نشاط<\/a>:null/);
});

test('activity management is organized into four clear tabs and sensitive actions live in settings', () => {
  const source = read('src/business-workspace.jsx');
  assert.match(source, /business-activity-tabs/);
  for (const key of ['overview','products','offers','settings']) assert.match(source, new RegExp("\\['"+key+"'"));
  assert.match(source, /activeTab==='settings'&&<section className="business-settings-panel"/);
  assert.match(source, /حذف النشاط نهائيًا/);
  assert.match(source, /permanentDeleteName\.trim\(\)!==String\(data\.business\?\.name\|\|''\)/);
  assert.match(source, /activeTab==='overview'&&!deleted&&data\.business\?\.status==='approved'/);
  assert.match(source, /لا توجد إحصائيات موثوقة متاحة حاليًا/);
  assert.doesNotMatch(source, /metricValue\(key\)/);
});
test('saving a new product keeps the form ready for the next product and preserves photo editing', () => {
  const source = read('src/business-workspace.jsx');
  assert.match(source, /!itemId&&type==='catalog_items'/);
  assert.match(source, /setSavedItemId\(saved\?\.id\|\|''\)/);
  assert.match(source, /setItem\(\{name:'',title:'',kind:'product'/);
  assert.match(source, /إضافة المنتج التالي مباشرة/);
  assert.match(source, /ListingPhotoEditor key=\{\'saved-\'\+savedItemId\}/);
});
test('activity tabs and controls retain spacing on narrow screens', () => {
  const css = read('src/merchant-redesign.css');
  assert.match(css, /\.business-activity-tabs/);
  assert.match(css, /gap:12px/);
  assert.match(css, /@media\(max-width:420px\)/);
  assert.match(css, /overflow-wrap:anywhere/);
});
