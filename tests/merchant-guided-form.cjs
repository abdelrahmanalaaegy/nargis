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

test('merchant activity form is split into four guided steps', () => {
  const form = read('src/business-workspace.jsx');
  assert.match(form, /الخطوة "\+step\+" من 4/);
  for (const step of [1, 2, 3, 4]) {
    assert.match(form, new RegExp('data-step="' + step + '"'));
  }
  assert.match(form, /if\(step!==4\|\|saving\|\|partialSaved\)return/);
  assert.match(form, /if\(editId\)moveStep\(index\+1\)/);
});

test('directory evidence stays automatic and is not exposed as a merchant field', () => {
  const form = read('src/business-workspace.jsx');
  assert.doesNotMatch(form, /الأدلة التي يظهر فيها نشاطك/);
  assert.match(form, /directory_section_ids:\[id\]/);
  assert.match(form, /directory_section_ids:\[current\.category_id,\.\.\.mapped\]/);
});

test('quality check retries a transient client-side network failure once', () => {
  const referenceUi = read('reference-ui.js');
  assert.match(referenceUi, /const runCheck=\(\)=>api\.rpc\('get_my_business_compliance_v1'/);
  assert.match(referenceUi, /const transient=error\?\.status===0/);
  assert.match(referenceUi, /rows=await runCheck\(\)/);
});
