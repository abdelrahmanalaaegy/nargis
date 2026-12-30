export function merchantProfileRouteDecision(state, hash, allowSupportRoutes = false) {
  const route = String(hash || '');
  if (state === 'incomplete') {
    if (route === '#profile') return null;
    if (allowSupportRoutes && (route.startsWith('#merchant-terms') || route.startsWith('#account-requests'))) return null;
    return '#profile';
  }
  if (state === 'complete' && !allowSupportRoutes && (route === '#profile' || route === '#account')) return '#mine';
  return null;
}
