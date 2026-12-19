'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const home = fs.readFileSync('src/resident-home-workspace.jsx', 'utf8');
const directory = fs.readFileSync('src/resident-directory-workspace.jsx', 'utf8');

test('public list SWR feature flag is disabled by default and opt-in only', async () => {
  const { isPublicListSWREnabled } = await import('../src/public-list-swr.js');
  assert.equal(isPublicListSWREnabled({}), false);
  assert.equal(isPublicListSWREnabled({ __NARGIS_FEATURE_FLAGS__: { publicListSWR: false } }), false);
  assert.equal(isPublicListSWREnabled({ __NARGIS_FEATURE_FLAGS__: { publicListSWR: true } }), true);
});

test('public list SWR rejects user-scoped cache keys', async () => {
  const { startPublicListSWR } = await import('../src/public-list-swr.js');
  assert.throws(() => startPublicListSWR({ key: 'user:account:123', fetcher: async () => [] }), /public:/);
});

test('public list SWR returns cached public data immediately and revalidates it', async () => {
  const { startPublicListSWR, clearPublicListSWRCache } = await import('../src/public-list-swr.js');
  clearPublicListSWRCache();
  const first = startPublicListSWR({ key: 'public:home:all', fetcher: async () => ({ rows: ['old'] }) });
  await first.refreshPromise;
  const values = [], statuses = [];
  const second = startPublicListSWR({
    key: 'public:home:all',
    fetcher: async () => ({ rows: ['fresh'] }),
    onValue: value => values.push(value.rows[0]),
    onStatus: status => statuses.push(status)
  });
  assert.deepEqual(values, ['old']);
  assert.equal(statuses[0], 'refreshing');
  await second.refreshPromise;
  assert.deepEqual(values, ['old', 'fresh']);
  assert.equal(statuses.at(-1), 'ready');
});

test('public list SWR preserves stale public data and exposes refresh failure', async () => {
  const { startPublicListSWR, clearPublicListSWRCache } = await import('../src/public-list-swr.js');
  clearPublicListSWRCache();
  const first = startPublicListSWR({ key: 'public:directory:q', fetcher: async () => ({ items: ['saved'] }) });
  await first.refreshPromise;
  const values = [], statuses = [];
  const second = startPublicListSWR({
    key: 'public:directory:q',
    fetcher: async () => { throw new Error('offline'); },
    onValue: value => values.push(value.items[0]),
    onStatus: status => statuses.push(status)
  });
  assert.deepEqual(values, ['saved']);
  await assert.rejects(second.refreshPromise, /offline/);
  assert.equal(statuses.at(-1), 'error');
});

test('home and explore integrate public-only SWR behind the disabled-by-default flag', () => {
  assert.match(home, /isPublicListSWREnabled\(window\)/);
  assert.match(home, /key:'public:home:'/);
  assert.match(home, /جاري التحديث/);
  assert.match(home, /تعذر التحديث/);
  assert.match(directory, /isPublicListSWREnabled\(window\)/);
  assert.match(directory, /key:'public:directory:'/);
  assert.match(directory, /جاري تحديث النتائج/);
  assert.match(directory, /تعذر التحديث/);
});
