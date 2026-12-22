import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('resident and business app labels use only Nargis 1 and Nargis 2 names', async () => {
  const [legacyProfile, businessWorkspace] = await Promise.all([
    readFile(new URL('../n02.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/business-workspace.jsx', import.meta.url), 'utf8'),
  ]);

  for (const source of [legacyProfile, businessWorkspace]) {
    assert.equal(/645\s*فدان|309\s*فدان/.test(source), false);
  }

  assert.ok(legacyProfile.includes("const areaName=id=>'n1'?'النرجس 1':id==='n2'?'النرجس 2':'';"));
  assert.ok(businessWorkspace.includes('<option value="n1">النرجس 1</option>'));
  assert.ok(businessWorkspace.includes('<option value="n2">النرجس 2</option>'));
});
