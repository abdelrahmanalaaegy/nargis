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
  scheduledCallback();
  cancelScheduled();

  assert.equal(cancelledTimer, 17);
  assert.equal(calls, 0);
});

test('scheduled request runs once when its callback is invoked repeatedly', async () => {
  const { scheduleResidentDirectoryRequest } = await loadRequestEngine();
  let scheduledCallback;
  let calls = 0;
  scheduleResidentDirectoryRequest(
    () => { calls += 1; },
    0,
    { schedule: callback => { scheduledCallback = callback; return 1; }, cancel: () => {} }
  );

  scheduledCallback();
  scheduledCallback();
  assert.equal(calls, 1);
});

test('request runner passes its abort signal to base and extras loaders', async () => {
  const { runResidentDirectoryRequest } = await loadRequestEngine();
  const controller = new AbortController();
  let baseSignal;
  let extrasSignal;
  const result = await runResidentDirectoryRequest({
    fetchPage: async ({ signal }) => {
      baseSignal = signal;
      return { items: [], loadExtras: async ({ signal: extrasRequestSignal }) => {
        extrasSignal = extrasRequestSignal;
        return { posts: [] };
      } };
    },
    isCurrent: () => true,
    signal: controller.signal
  });

  assert.equal(baseSignal, controller.signal);
  assert.equal(extrasSignal, controller.signal);
  assert.deepEqual(result, { items: [], posts: [] });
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


test('request runner does not start extras when onBase cancels the request', async () => {
  const { createResidentDirectoryRequestGate, runResidentDirectoryRequest } = await loadRequestEngine();
  const gate = createResidentDirectoryRequestGate();
  const request = gate.begin();
  let extrasStarted = false;
  const result = await runResidentDirectoryRequest({
    fetchPage: async () => ({
      items: [],
      loadExtras: async () => {
        extrasStarted = true;
        return { posts: [] };
      }
    }),
    isCurrent: request.isCurrent,
    signal: request.signal,
    onBase: () => request.cancel()
  });

  assert.equal(result, null);
  assert.equal(extrasStarted, false);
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

test('request runner ignores late base errors after request becomes stale', async () => {
  const { runResidentDirectoryRequest } = await loadRequestEngine();
  let rejectPage;
  let current = true;
  const errors = [];
  const pending = runResidentDirectoryRequest({
    fetchPage: () => new Promise((resolve, reject) => { rejectPage = reject; }),
    isCurrent: () => current,
    onError: error => errors.push(error)
  });

  current = false;
  rejectPage(new Error('late failure'));

  assert.equal(await pending, null);
  assert.deepEqual(errors, []);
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

test('request runner routes callback exceptions to onError', async () => {
  const { runResidentDirectoryRequest } = await loadRequestEngine();
  const failure = new Error('base callback failed');
  const errors = [];
  const result = await runResidentDirectoryRequest({
    fetchPage: async () => ({ items: [] }),
    isCurrent: () => true,
    onBase: () => { throw failure; },
    onError: error => errors.push(error)
  });

  assert.equal(result, null);
  assert.deepEqual(errors, [failure]);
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

test('page merge deduplicates identified records and preserves records without identifiers', async () => {
  const { mergeResidentDirectoryPage } = await loadRequestEngine();
  const previous = {
    state: 'ready', scopeKey: 'same', page: 0,
    items: [{ id: 1 }, { id: 2 }, { title: 'unkeyed-old' }],
    listings: [{ id: 1, type: 'product' }, { id: 1, type: 'offer' }, { title: 'unkeyed-listing' }],
    posts: [{ id: 'post-1' }, { title: 'unkeyed-post-old' }],
    places: [{ id: 'place-1' }, { title: 'unkeyed-place-old' }]
  };
  const next = {
    state: 'ready', scopeKey: 'same', page: 1,
    items: [{ id: 2 }, { id: 3 }, { title: 'unkeyed-new' }],
    listings: [{ id: 1, type: 'product' }, { id: 2, type: 'product' }, { title: 'unkeyed-listing-new' }],
    posts: [{ id: 'post-1' }, { id: 'post-2' }, { title: 'unkeyed-post-new' }],
    places: [{ id: 'place-1' }, { id: 'place-2' }, { title: 'unkeyed-place-new' }]
  };

  const merged = mergeResidentDirectoryPage(previous, next);

  assert.deepEqual(merged.items.map(row => row.id ?? row.title), [1, 2, 'unkeyed-old', 3, 'unkeyed-new']);
  assert.deepEqual(merged.listings.map(row => row.id ?? row.title), [1, 1, 'unkeyed-listing', 2, 'unkeyed-listing-new']);
  assert.deepEqual(merged.posts.map(row => row.id ?? row.title), ['post-1', 'unkeyed-post-old', 'post-2', 'unkeyed-post-new']);
  assert.deepEqual(merged.places.map(row => row.id ?? row.title), ['place-1', 'unkeyed-place-old', 'place-2', 'unkeyed-place-new']);
});

test('page merge rejects invalid scopes and skipped pages while merging same-page refreshes', async () => {
  const { mergeResidentDirectoryPage } = await loadRequestEngine();
  const previous = { state: 'ready', scopeKey: 'search-a', page: 0, items: [{ id: 'old' }] };
  const differentScope = { state: 'ready', scopeKey: 'search-b', page: 1, items: [{ id: 'new' }] };
  const missingScope = { state: 'ready', page: 1, items: [{ id: 'new' }] };
  const skippedPage = { state: 'ready', scopeKey: 'search-a', page: 2, items: [{ id: 'new' }] };
  const samePage = { state: 'ready', scopeKey: 'search-a', page: 0, items: [{ id: 'replacement' }] };

  assert.equal(mergeResidentDirectoryPage(previous, differentScope), differentScope);
  assert.equal(mergeResidentDirectoryPage(previous, missingScope), missingScope);
  assert.equal(mergeResidentDirectoryPage(previous, skippedPage), skippedPage);
  const refreshed=mergeResidentDirectoryPage(previous,samePage);\n  assert.notEqual(refreshed,samePage);\n  assert.deepEqual(refreshed.items.map(row=>row.id),['old','replacement']);
});
