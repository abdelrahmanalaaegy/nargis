const REQUIRED_SUPABASE_URL = 'https://tvjghotcgsdzafnkeudn.supabase.co';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BOT_UA = /whatsapp|facebookexternalhit|facebot|twitterbot|linkedinbot|telegrambot|slackbot|discordbot|googlebot|bingbot|crawler|spider|preview/i;
const BROWSER_UA = /mozilla[/]|applewebkit|chrome[/]|safari[/]|edg[/]/i;
function isSocialCrawler(userAgent) {
  return BOT_UA.test(userAgent) && (!BROWSER_UA.test(userAgent) || /googlebot|bingbot/i.test(userAgent));
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function decodePhoto(value) {
  if (typeof value !== 'string' || value.length < 16 || value.length > 128000 ||
      value.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
  const type = value.startsWith('UklGR') ? 'image/webp' :
    value.startsWith('/9j/') ? 'image/jpeg' : null;
  if (!type) return null;
  try {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return { bytes, type };
  } catch { return null; }
}

async function publicRows(table, params, env) {
  const supabaseUrl = String(env?.NARGIS_PHONE_STAGING_URL || '');
  const publicKey = String(env?.NARGIS_PHONE_STAGING_KEY || '');
  if (env?.NARGIS_PHONE_STAGING !== '1' || supabaseUrl !== REQUIRED_SUPABASE_URL || !/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(publicKey)) {
    throw new Error('Approved staging bindings are unavailable');
  }
  const url = new URL('/rest/v1/' + table, supabaseUrl);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetch(url, {
    headers: { apikey: publicKey, Authorization: 'Bearer ' + publicKey },
    cf: { cacheTtl: 60, cacheEverything: true }
  });
  if (!response.ok) throw new Error('Public content lookup failed');
  return response.json();
}

async function publishedStore(id, env) {
  const rows = await publicRows('businesses', {
    select: 'id,name,description,category_id,area_id,status,paused,deleted_at',
    id: 'eq.' + id, status: 'eq.approved', paused: 'eq.false',
    deleted_at: 'is.null', limit: '1'
  }, env);
  return Array.isArray(rows) ? rows[0] || null : null;
}

async function approvedStorePhoto(id, env) {
  const rows = await publicRows('entity_photos', {
    select: 'image_b64,photo_kind,status',
    business_id: 'eq.' + id, status: 'eq.approved',
    order: 'created_at.desc,id.desc', limit: '12'
  }, env);
  if (!Array.isArray(rows)) return null;
  const selected = rows.find(row => row.photo_kind === 'card') ||
    rows.find(row => !row.photo_kind || row.photo_kind === 'legacy') ||
    rows.find(row => row.photo_kind === 'cover');
  return selected ? decodePhoto(selected.image_b64) : null;
}

export function pageHtml(store, url, imageUrl, imageType = 'image/png', imageWidth = 512, imageHeight = 512, siteOrigin = 'https://elnargis.pages.dev') {
  const name = String(store.name || 'متجر في النرجس').slice(0, 100);
  const description = String(store.description || 'اكتشف تفاصيل النشاط وطرق التواصل من دليل النرجس.').slice(0, 220);
  const title = name + ' | النرجس';
  const safeTitle = escapeHtml(title);
  const safeDescription = escapeHtml(description);
  const safeUrl = escapeHtml(url);
  const safeImage = escapeHtml(imageUrl);
  return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + safeTitle + '</title><meta name="description" content="' + safeDescription + '">' +
    '<link rel="canonical" href="' + safeUrl + '">' +
    '<meta property="og:type" content="website"><meta property="og:locale" content="ar_EG">' +
    '<meta property="og:site_name" content="النرجس"><meta property="og:title" content="' + safeTitle + '">' +
    '<meta property="og:description" content="' + safeDescription + '">' +
    '<meta property="og:url" content="' + safeUrl + '">' +
    '<meta property="og:image" content="' + safeImage + '">' +
    '<meta property="og:image:secure_url" content="' + safeImage + '">' +
    '<meta property="og:image:alt" content="' + safeTitle + '">' +
    '<meta property="og:image:type" content="' + escapeHtml(imageType) + '">' +
    '<meta property="og:image:width" content="' + Number(imageWidth) + '">' +
    '<meta property="og:image:height" content="' + Number(imageHeight) + '">' +
    '<meta name="twitter:card" content="summary_large_image">' +
    '<meta name="twitter:title" content="' + safeTitle + '">' +
    '<meta name="twitter:description" content="' + safeDescription + '">' +
    '<meta name="twitter:image" content="' + safeImage + '">' +
    '</head><body><main><h1>' + safeTitle + '</h1><p>' + safeDescription +
    '</p><a href="' + escapeHtml(siteOrigin + '/#store/' + store.id) + '">افتح المتجر في تطبيق النرجس</a></main></body></html>';
}

export async function onRequest({ request, params, env }) {
  if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  const id = String(params.id || '');
  if (!UUID.test(id)) return new Response('Not found', { status: 404 });

  const url = new URL(request.url);
  const siteOrigin = url.origin;
  const hostname = url.hostname.toLowerCase();
  if (hostname !== 'elnargis.pages.dev' && !hostname.endsWith('.elnargis.pages.dev')) return new Response('Not found', { status: 404 });
  const fallbackImage = siteOrigin + '/assets/brand/resident-install-v2-512.png';
  const appUrl = siteOrigin + '/#store/' + id;

  if (url.searchParams.get('image') === '1') {
    try {
      const store = await publishedStore(id, env);
      if (!store) return new Response('Not found', { status: 404 });
      const photo = await approvedStorePhoto(id, env);
      if (!photo) return Response.redirect(fallbackImage, 302);
      return new Response(request.method === 'HEAD' ? null : photo.bytes, {
        headers: {
          'Content-Type': photo.type,
          'Cache-Control': 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600',
          'X-Content-Type-Options': 'nosniff'
        }
      });
    } catch {
      return Response.redirect(fallbackImage, 302);
    }
  }

  const userAgent = request.headers.get('user-agent') || '';
  const browserNavigation = request.headers.get('sec-fetch-dest')?.toLowerCase() === 'document' ||
    request.headers.get('sec-fetch-mode')?.toLowerCase() === 'navigate';
  if (request.method !== 'HEAD' && (!isSocialCrawler(userAgent) || browserNavigation)) {
    return Response.redirect(appUrl, 302);
  }

  try {
    const store = await publishedStore(id, env);
    if (!store) return new Response('المتجر غير متاح حاليًا.', {
      status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
    });
    let photo = null;
    try { photo = await approvedStorePhoto(id, env); } catch {}
    const canonical = siteOrigin + '/share/store/' + id;
    const image = photo ? canonical + '?image=1' : fallbackImage;
    return new Response(request.method === 'HEAD' ? null : pageHtml(store, canonical, image, photo?.type || 'image/png', photo ? 1200 : 512, photo ? 900 : 512, siteOrigin), {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=120, s-maxage=300, stale-while-revalidate=900',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer'
      }
    });
  } catch {
    return new Response('تعذر تحميل معاينة المتجر.', {
      status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }
}
