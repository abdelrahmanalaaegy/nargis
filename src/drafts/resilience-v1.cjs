'use strict';

// Isolated draft helpers. Nothing imports this module in the live application.
// Only public, non-user-specific responses may use the SWR helper.
const publicCache = new Map();
const publicInflight = new Map();

async function loadPublicStaleWhileRevalidate({
  key, fetcher, onState = () => {}, now = Date.now,
  maxStaleMs = 5 * 60 * 1000, publicDataOnly = false,
}) {
  if (publicDataOnly !== true || typeof key !== 'string' || !key.startsWith('public:')) {
    throw new Error('SWR is restricted to explicitly public, non-user-specific data.');
  }
  if (typeof fetcher !== 'function') throw new TypeError('fetcher must be a function.');
  const cached = publicCache.get(key);
  const freshEnough = cached && now() - cached.at <= maxStaleMs;

  const refresh = () => {
    const existing = publicInflight.get(key);
    if (existing) return existing;
    const task = Promise.resolve().then(fetcher).then(value => {
      publicCache.set(key, { at: now(), value });
      onState({ state: 'fresh', value, refreshing: false });
      return value;
    }).catch(error => {
      onState({ state: cached ? 'stale-error' : 'error', value: cached?.value, error, refreshing: false });
      if (!cached) throw error;
      return undefined;
    }).finally(() => {
      if (publicInflight.get(key) === task) publicInflight.delete(key);
    });
    publicInflight.set(key, task);
    return task;
  };

  if (freshEnough) {
    onState({ state: 'stale', value: cached.value, refreshing: true });
    void refresh();
    return { value: cached.value, stale: true, refreshing: true };
  }
  onState({ state: 'loading', refreshing: false });
  const value = await refresh();
  if (value === undefined && !cached) throw new Error('Fresh public data unavailable.');
  return { value: value === undefined ? cached.value : value, stale: false, refreshing: false };
}

function clearPublicStaleCache(key) {
  if (key) publicCache.delete(key);
  else publicCache.clear();
}

function nextAdaptivePollMs({
  baseMs = 60000, lastDurationMs = 0, consecutiveFailures = 0,
  maxMs = 300000, maxFailures = 3,
} = {}) {
  if (consecutiveFailures >= maxFailures) return null;
  const slow = Number(lastDurationMs) > 3000;
  const exponent = Math.max(slow ? 1 : 0, Math.max(0, consecutiveFailures));
  return Math.min(maxMs, baseMs * (2 ** exponent));
}

module.exports = { loadPublicStaleWhileRevalidate, clearPublicStaleCache, nextAdaptivePollMs };
