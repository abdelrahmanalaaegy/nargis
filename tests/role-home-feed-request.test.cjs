'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

let helpers;
test.before(async () => { helpers = await import('../src/role-home-feed-request.js'); });

test('preload preserves an inner state:error instead of reporting a false ready result', () => {
  const failure = new Error('feed rejected');
  const result = helpers.normalizeRoleHomePreloadResult({ state: 'error', error: failure });
  assert.equal(result.state, 'error');
  assert.equal(result.error, failure);
  assert.equal(result.value.state, 'error');
});

test('preload keeps expected signed-out and profile-required feed states as feed data', () => {
  for (const state of ['signed-out', 'profile-required', 'unauthorized']) {
    const value = { state };
    const result = helpers.normalizeRoleHomePreloadResult(value);
    assert.equal(result.state, 'ready');
    assert.equal(result.value, value);
  }
});

test('aborting one shared-request consumer does not cancel another active consumer', async () => {
  const registry = helpers.createSharedRequestRegistry();
  const first = new AbortController();
  const second = new AbortController();
  let underlyingSignal;
  let resolveRequest;
  let calls = 0;
  const create = signal => {
    calls++;
    underlyingSignal = signal;
    return new Promise(resolve => { resolveRequest = resolve; });
  };

  const firstRequest = registry.request('business|user', first.signal, create);
  const secondRequest = registry.request('business|user', second.signal, create);
  await Promise.resolve();
  first.abort();
  await assert.rejects(firstRequest, error => error.name === 'AbortError' && error.code === 'NARGIS_ABORTED');
  assert.equal(underlyingSignal.aborted, false);
  assert.equal(calls, 1);

  resolveRequest({ state: 'ready', businesses: [] });
  assert.deepEqual(await secondRequest, { state: 'ready', businesses: [] });
  assert.equal(underlyingSignal.aborted, false);
});

test('shared underlying request aborts when its final consumer cancels', async () => {
  const registry = helpers.createSharedRequestRegistry();
  const first = new AbortController();
  const second = new AbortController();
  let underlyingSignal;
  const create = signal => {
    underlyingSignal = signal;
    return new Promise(() => {});
  };
  const firstRequest = registry.request('business|user', first.signal, create);
  const secondRequest = registry.request('business|user', second.signal, create);
  await Promise.resolve();
  first.abort();
  second.abort();
  await Promise.all([
    assert.rejects(firstRequest, error => error.name === 'AbortError'),
    assert.rejects(secondRequest, error => error.name === 'AbortError')
  ]);
  assert.equal(underlyingSignal.aborted, true);
});
