export const ROLE_HOME_CACHE_TTL_MS = 5 * 60 * 1000;

export function makeRoleHomeCacheKey(role, identity) {
  return String(role || 'unknown') + '|' + String(identity || 'anon');
}

export function roleHomeCacheSnapshot(entry, now = Date.now()) {
  if (!entry || !entry.value) return null;
  const ageMs = Math.max(0, now - Number(entry.at));
  return { value: entry.value, ageMs, fresh: Number.isFinite(ageMs) && ageMs < ROLE_HOME_CACHE_TTL_MS };
}

export function roleHomeCacheFailure(entry) {
  if (!entry || !entry.value) return null;
  return { ...entry.value, cacheStatus: 'stale-error' };
}
