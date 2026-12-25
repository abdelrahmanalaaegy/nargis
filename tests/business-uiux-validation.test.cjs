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
