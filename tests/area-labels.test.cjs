const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('resident and business app labels use only Nargis 1 and Nargis 2 names', () => {
  const legacyProfile = fs.readFileSync(path.join(__dirname, '../n02.js'), 'utf8');
  const businessWorkspace = fs.readFileSync(path.join(__dirname, '../src/business-workspace.jsx'), 'utf8');

  for (const source of [legacyProfile, businessWorkspace]) {
    assert.equal(/645\\s*فدان|309\\s*فدان/.test(source), false);
  }

  assert.ok(legacyProfile.includes("const areaName=id=>id==='n1'?'النرجس 1':id==='n2'?'النرجس 2':'';"));
  assert.ok(businessWorkspace.includes('<option value="n1">النرجس 1</option>'));
  assert.ok(businessWorkspace.includes('<option value="n2">النرجس 2</option>'));
});
