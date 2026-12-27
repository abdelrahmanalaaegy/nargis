const ALLOWED_HOST = 'elnargis.pages.dev';
const FALLBACK_PATH = '/assets/og/product-fallback.webp';

// Backward compatibility for product preview URLs already shared or cached by chat apps.
// New product shares point directly at the static image and do not use this route.
export async function onRequest({ request }) {
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const url = new URL(request.url);
  if (url.hostname.toLowerCase() !== ALLOWED_HOST || url.searchParams.get('image') !== '1') {
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
  return new Response(null, { status: 302, headers: { Location: new URL(FALLBACK_PATH, url.origin).toString(), 'Cache-Control': 'public, max-age=86400, s-maxage=86400', 'X-Content-Type-Options': 'nosniff' } });
}
