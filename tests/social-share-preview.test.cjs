'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const loadHandler = () => import('../functions/share/store/[id].js');

const id = '01a7a7d6-cc6b-44d6-b650-d4121f4fb627';


test('Pages Functions are invoked only for dynamic store share paths', () => {
  const source = fs.readFileSync('vite.config.js', 'utf8');
  assert.ok(source.includes("include: ['/share/store/*','/share/product/*','/share/preview/*'], exclude: []"));
  assert.ok(source.includes("['assets/brand','assets/visual-lock','assets/hd','assets/og']"), 'app artwork and Open Graph banners must be copied into Pages output');
});

test('all three app entry points expose absolute Open Graph and Twitter image metadata', () => {
  const entries = [
    ['index.html', 'resident'],
    ['business.html', 'business'],
    ['control.html', 'admin']
  ];
  for (const [file, image] of entries) {
    const html = fs.readFileSync(file, 'utf8');
    assert.match(html, /property="og:title"/, file);
    assert.match(html, /property="og:description"/, file);
    assert.match(html, /property="og:image" content="https:\/\//, file);
    assert.match(html, /name="twitter:card" content="summary_large_image"/, file);
    assert.ok(html.includes('/share/preview/' + image + '?image=1&amp;v=20261226-1'), file + ' must use its own app artwork');
    assert.match(html, /property="og:image:type" content="image\/webp"/, file);
    assert.match(html, /property="og:image:width" content="1200"/, file);
    assert.match(html, /property="og:image:height" content="1200"/, file);
  }
});


test('resident store share action uses the crawler-readable route and sends only the URL', () => {
  const source = fs.readFileSync('src/resident-store-workspace.jsx', 'utf8');
  assert.ok(source.includes("new URL('/share/store/'+encodeURIComponent(id),location.origin)"));
  assert.ok(source.includes('navigator.share({url})'));
  assert.doesNotMatch(source, /navigator\.share\(\{[^}]*description/);
  assert.ok(source.includes('aria-label="مشاركة النشاط" onClick={share}'));
});

test('store share HTML escapes merchant content and emits crawler metadata', async () => {
  const { pageHtml } = await loadHandler();
  const html = pageHtml(
    { id, name: '<img src=x onerror=alert(1)>', description: 'وصف & تفاصيل' },
    'https://elnargis.pages.dev/share/store/' + id,
    'https://elnargis.pages.dev/share/store/' + id + '?image=1',
    'image/webp', 1200, 900, 'https://preview.elnargis.pages.dev'
  );
  assert.match(html, /property="og:title"/);
  assert.match(html, /property="og:description" content="زور &lt;img src=x onerror=alert\(1\)&gt; واكتشف خدماته وتفاصيل التواصل معه من خلال النرجس\."/);
  assert.match(html, /property="og:image:type" content="image\/webp"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.doesNotMatch(html, /<img src=x onerror/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.ok(html.includes('href="https://preview.elnargis.pages.dev/#store/' + id + '"'));
});

test('normal browser opens the original in-app store route, not the metadata document', async () => {
  const { onRequest } = await loadHandler();
  const response = await onRequest({
    request: new Request('https://elnargis.pages.dev/share/store/' + id, {
      headers: { 'user-agent': 'Mozilla/5.0 Chrome/130 Safari/537.36' }
    }),
    params: { id }
  });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), 'https://elnargis.pages.dev/#store/' + id);
  const inAppBrowser = await onRequest({
    request: new Request('https://elnargis.pages.dev/share/store/' + id, {
      headers: { 'user-agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Version/4.0 Chrome/130.0 Mobile Safari/537.36 WhatsApp/2.24.1' }
    }),
    params: { id }
  });
  assert.equal(inAppBrowser.status, 302);
  assert.equal(inAppBrowser.headers.get('location'), 'https://elnargis.pages.dev/#store/' + id);
  const navigation = await onRequest({
    request: new Request('https://elnargis.pages.dev/share/store/' + id, {
      headers: { 'user-agent': 'WhatsApp/2.24.1', 'sec-fetch-dest': 'document', 'sec-fetch-mode': 'navigate' }
    }),
    params: { id }
  });
  assert.equal(navigation.status, 302);
});

test('WhatsApp crawler receives server-rendered metadata for a published store only', async t => {
  const { onRequest } = await loadHandler();
  const originalFetch = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async input => {
    const url = new URL(input);
    seen.push(url);
    if (url.pathname.endsWith('/businesses')) {
      return Response.json([{
        id, name: 'متجر تجريبي', description: 'زور متجر تجريبي واكتشف خدماته وتفاصيل التواصل معه من خلال النرجس.', status: 'approved',
        paused: false, deleted_at: null
      }]);
    }
    if (url.pathname.endsWith('/entity_photos')) return Response.json([]);
    throw new Error('Unexpected public query: ' + url.pathname);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const response = await onRequest({
    request: new Request('https://elnargis.pages.dev/share/store/' + id, {
      headers: { 'user-agent': 'WhatsApp/2.24.1' }
    }),
    params: { id },
    env: { NARGIS_PHONE_STAGING: '1', NARGIS_PHONE_STAGING_URL: 'https://tvjghotcgsdzafnkeudn.supabase.co', NARGIS_PHONE_STAGING_KEY: 'sb_publishable_test_key_1234567890' }
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  const html = await response.text();
  assert.match(html, /زور متجر تجريبي \| النرجس/);
  assert.match(html, /زور متجر تجريبي واكتشف خدماته وتفاصيل التواصل معه من خلال النرجس\./);
  assert.match(html, /share\/preview\/activity\?image=1&amp;v=20261226-1/);
  assert.match(html, /property="og:image:type" content="image\/webp"/);
  assert.match(html, /property="og:image:width" content="1200"/);
  assert.match(html, /property="og:image:height" content="1200"/);
  assert.ok(seen.some(url => url.pathname.endsWith('/businesses') &&
    url.searchParams.get('status') === 'eq.approved' &&
    url.searchParams.get('paused') === 'eq.false' &&
    url.searchParams.get('deleted_at') === 'is.null'));
});




test('store without an approved photo redirects preview image requests to the branded discovery banner', async t => {
  const { onRequest } = await loadHandler();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async input => {
    const url = new URL(input);
    if (url.pathname.endsWith('/businesses')) return Response.json([{
      id, name: 'متجر بلا صورة', status: 'approved', paused: false, deleted_at: null
    }]);
    if (url.pathname.endsWith('/entity_photos')) return Response.json([]);
    throw new Error('Unexpected public query: ' + url.pathname);
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  const response = await onRequest({
    request: new Request('https://elnargis.pages.dev/share/store/' + id + '?image=1'),
    params: { id },
    env: { NARGIS_PHONE_STAGING: '1', NARGIS_PHONE_STAGING_URL: 'https://tvjghotcgsdzafnkeudn.supabase.co', NARGIS_PHONE_STAGING_KEY: 'sb_publishable_test_key_1234567890' }
  });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), 'https://elnargis.pages.dev/share/preview/activity?image=1&v=20261226-1');
});

test('approved store image endpoint serves the actual public image bytes', async t => {
  const { onRequest } = await loadHandler();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async input => {
    const url = new URL(input);
    if (url.pathname.endsWith('/businesses')) return Response.json([{
      id, name: 'متجر تجريبي', status: 'approved', paused: false, deleted_at: null
    }]);
    if (url.pathname.endsWith('/entity_photos')) return Response.json([{
      image_b64: 'UklGRiIAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89WAAAAA==',
      photo_kind: 'card', status: 'approved'
    }]);
    throw new Error('Unexpected public query: ' + url.pathname);
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  const response = await onRequest({
    request: new Request('https://elnargis.pages.dev/share/store/' + id + '?image=1'),
    params: { id },
    env: { NARGIS_PHONE_STAGING: '1', NARGIS_PHONE_STAGING_URL: 'https://tvjghotcgsdzafnkeudn.supabase.co', NARGIS_PHONE_STAGING_KEY: 'sb_publishable_test_key_1234567890' }
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/webp');
  assert.ok((await response.arrayBuffer()).byteLength > 0);
});


test('share preview endpoint rejects non-read methods', async () => {
  const { onRequest } = await loadHandler();
  const response = await onRequest({
    request: new Request('https://elnargis.pages.dev/share/store/' + id, { method: 'POST' }),
    params: { id }
  });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'GET, HEAD');
});


test('business and admin Pages hosts cannot serve or redirect resident store previews', async () => {
  const { onRequest } = await loadHandler();
  for (const host of ['nargis-business.pages.dev', 'nargis-admin.pages.dev']) {
    const response = await onRequest({
      request: new Request('https://' + host + '/share/store/' + id, {
        headers: { 'user-agent': 'WhatsApp/2.24.1' }
      }),
      params: { id }
    });
    assert.equal(response.status, 404, host);
  }
});

test('invalid IDs are rejected before any public database request', async () => {
  const { onRequest } = await loadHandler();
  const response = await onRequest({
    request: new Request('https://elnargis.pages.dev/share/store/not-a-uuid', {
      headers: { 'user-agent': 'WhatsApp' }
    }),
    params: { id: 'not-a-uuid' }
  });
  assert.equal(response.status, 404);
});

test('product detail uses the same top-cover share icon pattern as activity details',()=>{
  const source=fs.readFileSync('src/smart-navigation.jsx','utf8');
  assert.ok(source.includes("'/share/product/'+encodeURIComponent(id)+'?version=1'"));
  assert.ok(source.includes("'?v='+encodeURIComponent(version)"));
  assert.ok(source.includes('navigator.share({url})'));
  assert.ok(source.includes('<div className="commerce-store-cover-actions"><button type="button" aria-label="مشاركة المنتج" onClick={share}>'));
  assert.ok(source.includes('kind===\'product\'&&<div className="commerce-store-cover-actions">'));
  assert.doesNotMatch(source, /<button[^>]*>مشاركة المنتج<\/button>/);
});
