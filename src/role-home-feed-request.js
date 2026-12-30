export function createSharedRequestRegistry() {
  const entries = new Map();
  const abortError = () => Object.assign(new Error('Request cancelled'), { name: 'AbortError', code: 'NARGIS_ABORTED' });

  function request(key, signal, create) {
    if (signal?.aborted) return Promise.reject(abortError());
    let entry = entries.get(key);
    if (entry?.controller.signal.aborted) {
      if (entries.get(key) === entry) entries.delete(key);
      entry = null;
    }
    if (!entry) {
      const controller = new AbortController();
      entry = { controller, consumers: new Set(), settled: false, promise: null };
      const current = entry;
      current.promise = Promise.resolve().then(() => {
        if (controller.signal.aborted) throw abortError();
        return create(controller.signal);
      }).finally(() => {
        current.settled = true;
        if (entries.get(key) === current) entries.delete(key);
      });
      entries.set(key, current);
    }

    return new Promise((resolve, reject) => {
      const consumer = { active: true, onAbort: null };
      const release = () => {
        if (!consumer.active) return false;
        consumer.active = false;
        entry.consumers.delete(consumer);
        signal?.removeEventListener('abort', consumer.onAbort);
        if (!entry.settled && entry.consumers.size === 0) entry.controller.abort();
        return true;
      };
      consumer.onAbort = () => {
        if (release()) reject(abortError());
      };
      entry.consumers.add(consumer);
      signal?.addEventListener('abort', consumer.onAbort, { once: true });
      entry.promise.then(value => {
        if (release()) resolve(value);
      }, error => {
        if (release()) reject(error);
      });
      if (signal?.aborted) consumer.onAbort();
    });
  }

  return { request, clear: () => entries.clear() };
}

export function normalizeRoleHomePreloadResult(value) {
  if (value?.state === 'error') {
    return {
      state: 'error',
      error: value.error instanceof Error ? value.error : new Error(String(value.message || 'Role home feed returned state:error')),
      value
    };
  }
  return { state: 'ready', value, cached: false };
}
