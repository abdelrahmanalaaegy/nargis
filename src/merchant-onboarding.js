export function merchantProfileRouteDecision(state, hash) {
  const route = String(hash || '');
  if (state === 'incomplete') {
    if (route === '#profile' || route.startsWith('#merchant-terms') || route.startsWith('#account-requests')) return null;
    return '#profile';
  }
  if (state === 'complete' && (route === '#profile' || route === '#account')) return '#mine';
  return null;
}
