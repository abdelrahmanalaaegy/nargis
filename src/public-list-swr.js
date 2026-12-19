const publicListCache = new Map();
export const PUBLIC_LIST_SWR_TTL_MS = 30_000;
const PUBLIC_LIST_SWR_MAX_ENTRIES = 100;

export function isPublicListSWREnabled(host = globalThis) {
  return host?.__NARGIS_FEATURE_FLAGS__?.publicListSWR === true;
}

export function clearPublicListSWRCache() {
  publicListCache.clear();
}

export function startPublicListSWR({ key, fetcher, onValue = () => {}, onStatus = () => {}, shouldCache = () => true }) {
  if (typeof key !== 'string' || !key.startsWith('public:')) {
    throw new Error('Public-list SWR only accepts public: cache keys');
  }
  if (typeof fetcher !== 'function') throw new TypeError('A public-list fetcher is required');
  const cached = publicListCache.get(key) || null;
  const ageMs = cached ? Math.max(0, Date.now() - cached.at) : 0;
  if (cached) onValue(cached.value, { stale: ageMs >= PUBLIC_LIST_SWR_TTL_MS, ageMs });
  onStatus(cached ? 'refreshing' : 'loading', { hasStale: Boolean(cached) });
  let cancelled = false;
  const refreshPromise = Promise.resolve().then(fetcher).then(value => {
    if (value === null || value === undefined) {
      if (!cancelled) onStatus('idle', { hasStale: Boolean(cached) });
      return value;
    }
    if (shouldCache(value)) {
      if (!publicListCache.has(key) && publicListCache.size >= PUBLIC_LIST_SWR_MAX_ENTRIES) {
        publicListCache.delete(publicListCache.keys().next().value);
      }
      publicListCache.set(key, { at: Date.now(), value });
    }
    if (!cancelled) {
      onValue(value, { stale: false, ageMs: 0 });
      onStatus('ready', { cached: Boolean(shouldCache(value)) });
    }
    return value;
  }).catch(error => {
    if (!cancelled) onStatus('error', { hasStale: Boolean(cached) });
    throw error;
  });
  return {
    initial: cached?.value ?? null,
    refreshPromise,
    cancel() { cancelled = true; }
  };
}
