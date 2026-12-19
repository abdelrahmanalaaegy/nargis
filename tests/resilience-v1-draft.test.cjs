'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  loadPublicStaleWhileRevalidate,
  clearPublicStaleCache,
  nextAdaptivePollMs,
} = require('../src/drafts/resilience-v1.cjs');

test('SWR returns a fresh public cache hit without another request', async () => {
  clearPublicStaleCache();
  let calls = 0;
  await loadPublicStaleWhileRevalidate({ key: 'public:home', publicDataOnly: true, now: () => 1000, fetcher: async () => { calls++; return 'v1'; } });
  const result = await loadPublicStaleWhileRevalidate({
    key: 'public:home', publicDataOnly: true, now: () => 2000, fetcher: async () => { calls++; return 'v2'; },
  });
  assert.equal(result.value, 'v1');
  assert.equal(result.stale, false);
  assert.equal(calls, 1);
});

test('SWR returns the last public value immediately and publishes fresh value after revalidation', async () => {
  clearPublicStaleCache();
  const states = [];
  await loadPublicStaleWhileRevalidate({ key: 'public:home', publicDataOnly: true, now: () => 1000, fetcher: async () => 'v1' });
  const result = await loadPublicStaleWhileRevalidate({
    key: 'public:home', publicDataOnly: true, now: () => 61000,
    fetcher: async () => 'v2', onState: state => states.push(state),
  });
  assert.equal(result.value, 'v1');
  assert.equal(result.stale, true);
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(states.some(state => state.state === 'fresh' && state.value === 'v2'));
});

test('SWR rejects non-public or non-namespaced cache keys', async () => {
  await assert.rejects(loadPublicStaleWhileRevalidate({
    key: 'user:123', publicDataOnly: false, fetcher: async () => [],
  }), /explicitly public/);
});

test('SWR does not turn a first-load failure into an empty success', async () => {
  clearPublicStaleCache();
  const failure = new Error('network unavailable');
  await assert.rejects(loadPublicStaleWhileRevalidate({
    key: 'public:directory', publicDataOnly: true, fetcher: async () => { throw failure; },
  }), error => error === failure);
});

test('SWR preserves stale data but reports a refresh failure explicitly', async () => {
  clearPublicStaleCache();
  await loadPublicStaleWhileRevalidate({ key: 'public:directory', publicDataOnly: true, now: () => 1000, fetcher: async () => ['old'] });
  const states = [];
  const result = await loadPublicStaleWhileRevalidate({
    key: 'public:directory', publicDataOnly: true, now: () => 61000,
    fetcher: async () => { throw new Error('refresh failed'); }, onState: state => states.push(state),
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(result.value, ['old']);
  assert.ok(states.some(state => state.state === 'stale-error' && state.value[0] === 'old'));
});

test('SWR does not fall back to data older than maxStaleMs', async () => {
  clearPublicStaleCache();
  await loadPublicStaleWhileRevalidate({ key: 'public:old', publicDataOnly: true, now: () => 1000, fetcher: async () => ['old'] });
  await assert.rejects(loadPublicStaleWhileRevalidate({
    key: 'public:old', publicDataOnly: true, now: () => 601000,
    fetcher: async () => { throw new Error('must surface'); },
  }), /must surface/);
});

test('polling doubles after a request takes more than three seconds', () => {
  assert.equal(nextAdaptivePollMs({ lastDurationMs: 3001 }), 120000);
});

test('polling interval is capped at five minutes', () => {
  assert.equal(nextAdaptivePollMs({ baseMs: 100000, lastDurationMs: 9000, consecutiveFailures: 2 }), 300000);
});

test('polling stops after three consecutive failures', () => {
  assert.equal(nextAdaptivePollMs({ consecutiveFailures: 3 }), null);
});

test('healthy response returns to the base interval', () => {
  assert.equal(nextAdaptivePollMs({ lastDurationMs: 800, consecutiveFailures: 0 }), 60000);
});
