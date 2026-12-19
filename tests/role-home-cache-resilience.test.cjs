'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const feedSource = fs.readFileSync('src/role-home-feed.jsx', 'utf8');
const businessSource = fs.readFileSync('src/business-home-workspace.jsx', 'utf8');
const controlSource = fs.readFileSync('src/control-home-workspace.jsx', 'utf8');

test('role home cache is isolated by role and authenticated identity', async () => {
  const { makeRoleHomeCacheKey } = await import('../src/role-home-cache-state.js');
  assert.notEqual(makeRoleHomeCacheKey('business', 'user-a'), makeRoleHomeCacheKey('business', 'user-b'));
  assert.notEqual(makeRoleHomeCacheKey('business', 'user-a'), makeRoleHomeCacheKey('control', 'user-a'));
});

test('role home cache is fresh for five minutes and expires at the boundary', async () => {
  const { ROLE_HOME_CACHE_TTL_MS, roleHomeCacheSnapshot } = await import('../src/role-home-cache-state.js');
  const entry = { at: 1000, value: { state: 'ready', businesses: [] } };
  assert.equal(ROLE_HOME_CACHE_TTL_MS, 300000);
  assert.equal(roleHomeCacheSnapshot(entry, 300999).fresh, true);
  assert.equal(roleHomeCacheSnapshot(entry, 301000).fresh, false);
});

test('failed refresh retains cached data with a visible stale-error state', async () => {
  const { roleHomeCacheFailure } = await import('../src/role-home-cache-state.js');
  const entry = { at: 1, value: { state: 'ready', businesses: [{ id: 'b1' }] } };
  const fallback = roleHomeCacheFailure(entry);
  assert.equal(fallback.state, 'ready');
  assert.equal(fallback.businesses[0].id, 'b1');
  assert.equal(fallback.cacheStatus, 'stale-error');
});

test('retry does not delete the identity-scoped stale cache', () => {
  assert.match(feedSource, /roleHomeCacheFailure\(cached\)/);
  assert.match(feedSource, /return \{feed,retry:\(\)=>setReload\(x=>x\+1\)\}/);
  assert.match(feedSource, /ROLE_HOME_CACHE_TTL_MS|roleHomeCacheSnapshot/);
  assert.match(businessSource, /تعذر التحديث/);
  assert.match(controlSource, /تعذر التحديث/);
  assert.match(businessSource, /onClick=\{retry\}/);
  assert.match(controlSource, /onClick=\{retry\}/);
});
