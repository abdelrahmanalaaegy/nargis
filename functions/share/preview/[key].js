import { PREVIEW_IMAGES } from './_assets.js';

const ALLOWED_KEYS = new Set(['product', 'activity', 'admin', 'business', 'resident']);

function decodeWebp(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export async function onRequest({ request, params }) {
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }

  const key = String(params?.key || '').toLowerCase();
  if (!ALLOWED_KEYS.has(key) || !PREVIEW_IMAGES[key]) {
    return new Response('Not found', { status: 404 });
  }

  try {
    const image = decodeWebp(PREVIEW_IMAGES[key]);
    return new Response(request.method === 'HEAD' ? null : image, {
      headers: {
        'Content-Type': 'image/webp',
        'Content-Length': String(image.byteLength),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'CDN-Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  } catch {
    return new Response('Preview image unavailable', {
      status: 500,
      headers: { 'Cache-Control': 'no-store' }
    });
  }
}
