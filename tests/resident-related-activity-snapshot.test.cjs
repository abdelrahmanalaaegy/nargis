const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const shared = fs.readFileSync('src/resident-catalog-shared.jsx', 'utf8');
const store = fs.readFileSync('src/resident-store-workspace.jsx', 'utf8');

test('related activity click snapshots the card before changing route', () => {
  const start = store.indexOf('function ResidentRelatedCard');
  const end = store.indexOf('function StoreLoyalty', start);
  const card = store.slice(start, end);
  assert.ok(card.includes('rememberResidentStoreCard(row)'));
  assert.ok(card.indexOf('rememberResidentStoreCard(row)') < card.indexOf('window.location.hash=href.slice(1)'));
});

test('card snapshot cache stores only real activities and expires old entries', () => {
  assert.match(shared, /if\(!row\|\|row\.demo\|\|!row\.id\)return/);
  assert.match(shared, /RESIDENT_STORE_CARD_CACHE_TTL_MS=120000/);
  assert.match(shared, /Date\.now\(\)-entry\.at>=RESIDENT_STORE_CARD_CACHE_TTL_MS/);
  assert.match(shared, /RESIDENT_STORE_CARD_CACHE_MAX=32/);
});

test('snapshot cache is invalidated when business or approved photo data changes', () => {
  assert.match(shared, /nargis-data-cache-invalidated/);
  assert.match(shared, /nargis-auth-changed/);
  assert.match(shared, /nargis-demo-change/);
  assert.match(shared, /\/rest\/v1\/businesses/);
  assert.match(shared, /\/rest\/v1\/entity_photos/);
});

test('store detail paints cached summary first and keeps loading full details', () => {
  assert.match(store, /getResidentStoreCard\(id\)/);
  assert.match(store, /residentStoreCardSnapshot\(cardSummary\)/);
  assert.match(store, /state:'partial'/);
  assert.match(store, /result\.state==='partial'/);
  assert.match(store, /refreshError:true/);
});
