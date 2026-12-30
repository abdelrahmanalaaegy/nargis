const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const read = file => readFileSync(path.join(__dirname, '..', file), 'utf8');

test('preview demo is enabled only on the exact Business PR alias over HTTPS', () => {
  const html = read('business.html');
  const demo = read('business-preview-demo.js');
  assert.match(html, /<script src="\.\/business-preview-demo\.js" defer><\/script>/);
  assert.match(demo, /const allowedHost = 'fix-nargis-business-onboardi\.nargis-business\.pages\.dev'/);
  assert.match(demo, /location\.protocol !== 'https:'/);
  assert.match(demo, /window\.nargisBusinessPreviewDemo = true/);
  assert.doesNotMatch(demo, /fb042de0\.nargis-business\.pages\.dev|\*\.nargis-business\.pages\.dev/);
});

test('preview demo intercepts Supabase fetches locally and rejects every write method', () => {
  const demo = read('business-preview-demo.js');
  assert.match(demo, /url\.hostname !== 'supabase\.co' && !url\.hostname\.endsWith\('\.supabase\.co'\)/);
  assert.match(demo, /new Response\('\[\]'/);
  assert.match(demo, /NARGIS_PREVIEW_READ_ONLY/);
  assert.match(demo, /isolationPolicy\.content = "connect-src 'self';"/);
  assert.match(demo, /status: 403/);
  assert.match(demo, /window\.fetch = \(input, init = \{\}\)/);
});

test('merchant authentication, terms, and profile gates are bypassed only in explicit demo mode', () => {
  const main = read('src/main.jsx');
  assert.match(main, /window\.nargisBusinessPreviewDemo===true\?'authenticated':'checking'/);
  assert.match(main, /window\.nargisBusinessPreviewDemo===true\?\{state:'accepted'/);
  assert.match(main, /window\.nargisBusinessPreviewDemo===true\?'complete':'checking'/);
  assert.match(main, /role!=='business'\|\|window\.nargisBusinessPreviewDemo===true\|\|!legacyReady/);
});

test('demo dashboard uses synthetic merchant records and never persists them to the role-home cache', () => {
  const feed = read('src/role-home-feed.jsx');
  assert.match(feed, /business\|preview-demo/);
  assert.match(feed, /window\.nargisRoleHomeFeed!=='function'&&window\.nargisBusinessPreviewDemo!==true/);
  assert.match(feed, /role==='business'&&window\.nargisBusinessPreviewDemo===true/);
  assert.match(feed, /preview-demo-business-01/);
  assert.match(feed, /preview-demo-business-02/);
  assert.match(feed, /preview-demo-business-03/);
  assert.match(feed, /result\?\.state==='ready'&&\!\(role==='business'&&window\.nargisBusinessPreviewDemo===true\)/);
});
