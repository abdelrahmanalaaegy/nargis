'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

async function loadRequestEngine() {
  return import('../src/resident-directory-request.js');
}

test('request gate aborts the previous request and rejects its late result', async () => {
  const { createResidentDirectoryRequestGate } = await loadRequestEngine();
  const gate = createResidentDirectoryRequestGate();
  const first = gate.begin();
  let firstResultApplied = false;
  const second = gate.begin();

  assert.equal(first.signal.aborted, true);
  assert.equal(first.isCurrent(), false);
  assert.equal(second.signal.aborted, false);
  assert.equal(second.isCurrent(), true);

  if (first.isCurrent()) firstResultApplied = true;
  assert.equal(firstResultApplied, false);

  second.cancel();
  assert.equal(second.signal.aborted, true);
  assert.equal(second.isCurrent(), false);
});

test('request gate cancellation invalidates the active request', async () => {
  const { createResidentDirectoryRequestGate } = await loadRequestEngine();
  const gate = createResidentDirectoryRequestGate();
  const request = gate.begin();

  gate.cancel();

  assert.equal(request.signal.aborted, true);
  assert.equal(request.isCurrent(), false);
});

test('scheduled request can be cancelled before its callback starts', async () => {
  const { scheduleResidentDirectoryRequest } = await loadRequestEngine();
  let scheduledCallback;
  let cancelledTimer;
  let calls = 0;
  const cancelScheduled = scheduleResidentDirectoryRequest(
    () => { calls += 1; },
    400,
    {
      schedule: callback => { scheduledCallback = callback; return 17; },
      cancel: timer => { cancelledTimer = timer; }
    }
  );

  cancelScheduled();
  cancelScheduled();
  scheduledCallback();

  assert.equal(cancelledTimer, 17);
  assert.equal(calls, 0);
});

test('scheduled request runs once when it is not cancelled', async () => {
  const { scheduleResidentDirectoryRequest } = await loadRequestEngine();
  let scheduledCallback;
  let calls = 0;
  scheduleResidentDirectoryRequest(
    () => { calls += 1; },
    0,
    { schedule: callback => { scheduledCallback = callback; return 1; }, cancel: () => {} }
  );

  scheduledCallback();
  assert.equal(calls, 1);
});

test('request runner publishes base results before extras and then completes', async () => {
  const { runResidentDirectoryRequest } = await loadRequestEngine();
  const events = [];
  const initial = { items: [{ id: 'a' }], hasMore: true };
  const extras = { listings: [{ id: 'p1', type: 'product' }], posts: [] };
  const result = await runResidentDirectoryRequest({
    fetchPage: async () => ({ ...initial, loadExtras: async () => extras }),
    isCurrent: () => true,
    onBase: (data, hasExtras) => events.push(['base', data, hasExtras]),
    onComplete: data => events.push(['complete', data])
  });

  assert.equal(events.length, 2);
  assert.deepEqual(events[0], ['base', initial, true]);
  assert.deepEqual(events[1], ['complete', { ...initial, ...extras }]);
  assert.deepEqual(result, { ...initial, ...extras });
});

test('request runner ignores a late base response after cancellation', async () => {
  const { runResidentDirectoryRequest } = await loadRequestEngine();
  let resolvePage;
  let current = true;
  let baseCalls = 0;
  const pending = runResidentDirectoryRequest({
    fetchPage: () => new Promise(resolve => { resolvePage = resolve; }),
    isCurrent: () => current,
    onBase: () => { baseCalls += 1; }
  });

  current = false;
  resolvePage({ items: [{ id: 'old' }] });

  assert.equal(await pending, null);
  assert.equal(baseCalls, 0);
});

test('request runner ignores extras that arrive after the request becomes stale', async () => {
  const { runResidentDirectoryRequest } = await loadRequestEngine();
  let resolveExtras;
  let current = true;
  const events = [];
  const pending = runResidentDirectoryRequest({
    fetchPage: async () => ({
      items: [{ id: 'a' }],
      loadExtras: () => new Promise(resolve => { resolveExtras = resolve; })
    }),
    isCurrent: () => current,
    onBase: () => events.push('base'),
    onComplete: () => events.push('complete'),
    onError: () => events.push('error')
  });

  await new Promise(resolve => setImmediate(resolve));
  current = false;
  resolveExtras({ listings: [{ id: 'late' }] });

  assert.equal(await pending, null);
  assert.deepEqual(events, ['base']);
});

test('request runner reports an extras failure without treating the request as stale', async () => {
  const { runResidentDirectoryRequest } = await loadRequestEngine();
  const failure = new Error('extras unavailable');
  const errors = [];
  const completed = await runResidentDirectoryRequest({
    fetchPage: async () => ({ items: [], loadExtras: async () => { throw failure; } }),
    isCurrent: () => true,
    onError: error => errors.push(error)
  });

  assert.equal(completed, null);
  assert.deepEqual(errors, [failure]);
});

test('page merge deduplicates every result collection while preserving order', async () => {
  const { mergeResidentDirectoryPage } = await loadRequestEngine();
  const previous = {
    state: 'ready', scopeKey: 'same', page: 0,
    items: [{ id: 1 }, { id: 2 }],
    listings: [{ id: 1, type: 'product' }, { id: 1, type: 'offer' }],
    posts: [{ id: 'post-1' }],
    places: [{ id: 'place-1' }]
  };
  const next = {
    state: 'ready', scopeKey: 'same', page: 1,
    items: [{ id: 2 }, { id: 3 }],
    listings: [{ id: 1, type: 'product' }, { id: 2, type: 'product' }],
    posts: [{ id: 'post-1' }, { id: 'post-2' }],
    places: [{ id: 'place-1' }, { id: 'place-2' }]
  };

  const merged = mergeResidentDirectoryPage(previous, next);

  assert.deepEqual(merged.items.map(row => row.id), [1, 2, 3]);
  assert.deepEqual(merged.listings.map(row => row.type + ':' + row.id), ['product:1', 'offer:1', 'product:2']);
  assert.deepEqual(merged.posts.map(row => row.id), ['post-1', 'post-2']);
  assert.deepEqual(merged.places.map(row => row.id), ['place-1', 'place-2']);
});

test('page merge does not combine different search scopes or non-forward pages', async () => {
  const { mergeResidentDirectoryPage } = await loadRequestEngine();
  const previous = { state: 'ready', scopeKey: 'search-a', page: 0, items: [{ id: 'old' }] };
  const differentScope = { state: 'ready', scopeKey: 'search-b', page: 1, items: [{ id: 'new' }] };
  const samePage = { state: 'ready', scopeKey: 'search-a', page: 0, items: [{ id: 'replacement' }] };

  assert.equal(mergeResidentDirectoryPage(previous, differentScope), differentScope);
  assert.equal(mergeResidentDirectoryPage(previous, samePage), samePage);
});
