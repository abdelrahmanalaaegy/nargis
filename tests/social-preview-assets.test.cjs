'use strict';
const { test, before } = require('node:test');
const assert = require('node:assert/strict');

let PREVIEW_IMAGES;
let onRequest;

before(async () => {
  const [assets, handler] = await Promise.all([
    import('../functions/share/preview/_assets.js'),
    import('../functions/share/preview/[key].js')
  ]);
  PREVIEW_IMAGES = assets.PREVIEW_IMAGES;
  onRequest = handler.onRequest;
});

const expectedKeys = ['product', 'activity', 'admin', 'business', 'resident'];

test('all named preview assets are valid square 1200x1200 WebP images', () => {
  assert.deepEqual(Object.keys(PREVIEW_IMAGES).sort(), [...expectedKeys].sort());

  for (const key of expectedKeys) {
    const bytes = Buffer.from(PREVIEW_IMAGES[key], 'base64');
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', key + ' RIFF signature');
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', key + ' WebP signature');
    assert.equal(bytes.toString('ascii', 12, 16), 'VP8X', key + ' extended WebP header');
    const width = 1 + bytes.readUIntLE(24, 3);
    const height = 1 + bytes.readUIntLE(27, 3);
    assert.equal(width, 1200, key + ' width');
    assert.equal(height, 1200, key + ' height');
  }
});

test('preview endpoint serves the selected image with immutable cache headers', async () => {
  const response = await onRequest({
    request: new Request('https://elnargis.pages.dev/share/preview/resident?image=1'),
    params: { key: 'resident' }
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/webp');
  assert.match(response.headers.get('cache-control'), /immutable/);
  const body = new Uint8Array(await response.arrayBuffer());
  assert.equal(body.byteLength, Buffer.from(PREVIEW_IMAGES.resident, 'base64').byteLength);
  assert.equal(Buffer.from(body).toString('ascii', 8, 12), 'WEBP');
});

test('preview endpoint supports HEAD without a response body', async () => {
  const response = await onRequest({
    request: new Request('https://nargis-business.pages.dev/share/preview/business', { method: 'HEAD' }),
    params: { key: 'business' }
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/webp');
  assert.equal(await response.text(), '');
});

test('preview endpoint rejects unknown keys and unsupported methods', async () => {
  const missing = await onRequest({
    request: new Request('https://elnargis.pages.dev/share/preview/unknown'),
    params: { key: 'unknown' }
  });
  assert.equal(missing.status, 404);

  const rejected = await onRequest({
    request: new Request('https://elnargis.pages.dev/share/preview/product', { method: 'POST' }),
    params: { key: 'product' }
  });
  assert.equal(rejected.status, 405);
});

test('all app entry points use their dedicated refreshed social preview URL', () => {
  const fs = require('node:fs');
  const expected = [
    ['index.html', 'resident'],
    ['business.html', 'business'],
    ['control.html', 'admin']
  ];
  for (const [path, key] of expected) {
    const html = fs.readFileSync(path, 'utf8');
    assert.equal((html.match(new RegExp('/share/preview/' + key + '\\?image=1&amp;v=20261226-1', 'g')) || []).length, 3, path);
    assert.match(html, /og:image:width" content="1200"/);
    assert.match(html, /og:image:height" content="1200"/);
  }
});


test('activity and product fallbacks use distinct approved demo listing photos', async () => {
  for (const key of ['activity', 'product']) {
    const response = await onRequest({
      request: new Request('https://elnargis.pages.dev/share/preview/' + key + '?image=1'),
      params: { key }
    });
    assert.equal(response.status, 200, key + ' fallback status');
    const body = Buffer.from(await response.arrayBuffer());
    assert.deepEqual(body, Buffer.from(PREVIEW_IMAGES[key], 'base64'), key + ' fallback bytes');
  }
  assert.notEqual(PREVIEW_IMAGES.activity, PREVIEW_IMAGES.product);
});

test('product and store fallbacks use the matching named preview assets', () => {
  const fs = require('node:fs');
  const product = fs.readFileSync('functions/share/product/[id].js', 'utf8');
  const store = fs.readFileSync('functions/share/store/[id].js', 'utf8');
  assert.match(product, /share\/preview\/product\?image=1/);
  assert.match(store, /share\/preview\/activity\?image=1/);
});
