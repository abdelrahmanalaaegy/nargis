import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('resident and business app labels use only Nargis 1 and Nargis 2 names', async () => {
  const [legacyProfile, businessWorkspace] = await Promise.all([
    readFile(new URL('../n02.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/business-workspace.jsx', import.meta.url), 'utf8'),
  ]);

  for (const source of [legacyProfile, businessWorkspace]) {
    assert.doesNotMatch(source, /645\\s*فدان|309\\s*فدان/);
  }

  assert.match(legacyProfile, /النرجس 1/);
  assert.match(legacyProfile, /النرجس 2/);
  assert.match(businessWorkspace, /<option value="n1">النرجس 1<\\/option>/);
  assert.match(businessWorkspace, /<option value="n2">النرجس 2<\\/option>/);
});
