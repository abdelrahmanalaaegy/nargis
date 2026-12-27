'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const { chromium } = require('playwright');

const BASE_URL = 'http://localhost:4173';
const USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const BUSINESS_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const CREATED_BUSINESS_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const CREATED_ITEM_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const user = {
  id: USER_ID,
  email: 'merchant.test@example.invalid',
  role: 'authenticated',
  aud: 'authenticated',
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: { display_name: 'تاجر اختبار' }
};
const profile = {
  id: USER_ID,
  display_name: 'تاجر اختبار',
  contact_phone: '01012345678',
  area_id: 'n1',
  building_number: '15'
};
let businessDeleted = false;
const business = {
  id: BUSINESS_ID,
  owner_id: USER_ID,
  name: 'متجر اختبار معزول',
  description: 'نشاط تجريبي لا يتصل بقاعدة البيانات',
  status: 'approved',
  category_id: 'shops',
  area_id: 'n1',
  paused: false,
  social_links: {}
};

function json(value) {
  return JSON.stringify(value);
}
function response(route, value, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json; charset=utf-8',
    headers: {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
      'access-control-allow-headers': 'apikey,authorization,content-type,prefer,x-client-info',
      'access-control-max-age': '86400'
    },
    body: json(value)
  });
}

async function main() {
  const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    stdio: 'ignore',
    env: process.env
  });
  let browser;
  try {
    let ready = false;
    for (let i = 0; i < 60; i++) {
      try {
        const result = await fetch(BASE_URL + '/business.html');
        if (result.ok) { ready = true; break; }
      } catch {}
      await delay(500);
    }
    assert.ok(ready, 'Vite preview server did not become ready');

    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 1366, height: 900 },
      reducedMotion: 'reduce'
    });
    await context.addInitScript(({ userId }) => {
      const claims = btoa(JSON.stringify({
        iss: 'https://tvjghotcgsdzafnkeudn.supabase.co/auth/v1',
        ref: 'tvjghotcgsdzafnkeudn',
        sub: userId,
        session_id: '92000000-0000-4000-8000-000000000001'
      }));
      localStorage.setItem('nargis-session-v2', JSON.stringify({
        access_token: 'e30.' + claims + '.synthetic-signature',
        refresh_token: 'synthetic-merchant-e2e-refresh',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: userId }
      }));
    }, { userId: USER_ID });
    const page = await context.newPage();
    const supabaseRequests = [];
    const interceptedWrites = [];
    const pageErrors = [];

    page.on('pageerror', error => pageErrors.push(error.message));

    // All outbound traffic is blocked except the local Preview server.
    // Every Supabase request is fulfilled here; none can reach a real project.
    await page.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === BASE_URL) return route.continue();
      if (!/^[a-z0-9-]+\.supabase\.co$/i.test(url.hostname)) return route.abort();

      const method = request.method().toUpperCase();
      const path = url.pathname;
      const bodyText = request.postData() || '';
      let body = {};
      try { body = bodyText ? JSON.parse(bodyText) : {}; } catch {}
      supabaseRequests.push({ method, path, body });

      if (method === 'OPTIONS') {
        return route.fulfill({
          status: 204,
          headers: {
            'access-control-allow-origin': '*',
            'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
            'access-control-allow-headers': 'apikey,authorization,content-type,prefer,x-client-info'
          },
          body: ''
        });
      }

      if (method !== 'GET' && method !== 'HEAD') interceptedWrites.push({ method, path, body });

      if (path === '/auth/v1/token' && method === 'POST') {
        return response(route, {
          access_token: 'synthetic-access-token-never-valid-outside-this-test',
          refresh_token: 'synthetic-refresh-token-never-valid-outside-this-test',
          token_type: 'bearer',
          expires_in: 3600,
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user
        });
      }
      if (path === '/auth/v1/user' && method === 'GET') return response(route, user);
      if (path === '/auth/v1/logout' && method === 'POST') return response(route, {});

      if (path === '/rest/v1/profiles' && method === 'GET') return response(route, [profile]);
      if (path === '/rest/v1/app_sections' && method === 'GET') {
        return response(route, [
          { id: 'shops', name: 'محلات', sort_order: 1 },
          { id: 'food', name: 'أطعمة', sort_order: 2 },
          { id: 'services', name: 'خدمات', sort_order: 3 }
        ]);
      }
      if (path === '/rest/v1/categories' && method === 'GET') {
        return response(route, [
          { id: 'shops', name: 'محلات', business_enabled: true },
          { id: 'food', name: 'أطعمة', business_enabled: true },
          { id: 'services', name: 'خدمات', business_enabled: true }
        ]);
      }
      if (path === '/rest/v1/business_subcategories' && method === 'GET') return response(route, [
        { id: 'shops-clothing', name: 'ملابس', category_id: 'shops', enabled: true }
      ]);

      if (path === '/rest/v1/businesses' && method === 'GET') {
        const row = { ...business, deleted_at: businessDeleted ? '2026-12-16T00:00:00.000Z' : null };
        if (url.searchParams.get('id') === 'eq.' + CREATED_BUSINESS_ID) return response(route, [{ ...row, id: CREATED_BUSINESS_ID, status: 'pending' }]);
        return response(route, [row]);
      }
      if (path === '/rest/v1/businesses' && method === 'POST') {
        return response(route, [{ ...body, id: CREATED_BUSINESS_ID, owner_id: USER_ID, status: 'pending' }]);
      }
      if (path === '/rest/v1/businesses' && method === 'PATCH') {
        return response(route, [{ ...business, ...body }]);
      }

      if (path === '/rest/v1/catalog_items' && method === 'GET') return response(route, []);
      if (path === '/rest/v1/catalog_items' && method === 'POST') {
        return response(route, [{ ...body, id: CREATED_ITEM_ID, status: 'pending' }]);
      }
      if (path === '/rest/v1/offers' && method === 'GET') return response(route, []);
      if (path === '/rest/v1/ad_packages_v1' && method === 'GET') return response(route, [
        { id: 'reach', title: 'انتشار', placements: ['A01'], duration_days: 7, price: 100, enabled: true }
      ]);
      if (path === '/rest/v1/ad_requests_v1' && method === 'GET') return response(route, []);
      if (path === '/rest/v1/ad_requests_v1' && method === 'POST') {
        return response(route, [{ ...body, id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee' }]);
      }
      if (path.startsWith('/rest/v1/rpc/')) {
        if (path.endsWith('/merchant_terms_status_v1')) return response(route, { state: 'accepted', version: '2026-12-27-v1', terms: ['شرط اختبار 1','شرط اختبار 2','شرط اختبار 3','شرط اختبار 4','شرط اختبار 5','شرط اختبار 6','شرط اختبار 7','شرط اختبار 8'], effective_at: '2026-12-27T00:00:00.000Z', grace_deadline: '2027-01-10T00:00:00.000Z', accepted_at: '2026-12-27T00:00:00.000Z' });
        if (path.endsWith('/check_business_name_available_v1')) return response(route, true);
        if (path.endsWith('/accept_business_terms_v1')) return response(route, { state: 'accepted', version: body.p_version, accepted_at: '2026-12-27T00:00:00.000Z' });
        if (path.endsWith('/admin_merchant_terms_feed_v1')) return response(route, { version: '2026-12-27-v1', items: [] });
        if (path.endsWith('/merchant_soft_delete_business')) { businessDeleted = true; return response(route, true); }
        if (path.endsWith('/merchant_restore_business')) { businessDeleted = false; return response(route, true); }
        if (path.endsWith('/merchant_metrics')) return response(route, []);
        if (path.endsWith('/merchant_ad_campaigns_v1')) return response(route, []);
        if (path.endsWith('/accept_ad_quote_v1')) return response(route, true);
        return response(route, []);
      }
      if (path.startsWith('/storage/v1/')) return response(route, {});
      if (path.startsWith('/rest/v1/')) return response(route, []);
      return response(route, {});
    });

    await page.goto(BASE_URL + '/business.html#mine', { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'أنشطتك' }).waitFor({ state: 'visible', timeout: 20000 });

    assert.ok(await page.locator('.merchant-sidebar').isVisible(), 'authenticated merchant sidebar should be visible');
    assert.equal(await page.locator('a[href^="http"],a[href^="tel:"],a[href^="mailto:"]').count(), 0, 'merchant workflow must not expose outbound links');

    // Dismiss the separate PWA-install prompt so it cannot intercept merchant workflow clicks.
    const installPrompt = page.locator('dialog.install-offer[open]');
    if (await installPrompt.count()) {
      const promptButtons = await installPrompt.locator('button').allTextContents();
      console.log('PWA install prompt buttons: ' + json(promptButtons));
      await installPrompt.evaluate(dialog => dialog.close());
    }

    // Open the authenticated create route directly; this test focuses on the form and save flow,
    // while route navigation itself is covered by the separate mobile route test.
    await page.evaluate(() => { location.hash = '#business/new'; });
    await page.locator('input[name="name"]').waitFor({ state: 'visible', timeout: 20000 });
    await page.locator('input[name="name"]').fill('مشروع اختبار جديد');
    await page.locator('.business-name-available').waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('.ux-specialty-trigger').click();
    await page.locator('.ux-specialty-options button').filter({ hasText: 'ملابس' }).click();
    await page.getByRole('button', { name: 'التالي: المنطقة والخدمة' }).click();
    await page.locator('[data-step="2"]:not([hidden])').waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('textarea[name="description"]').fill('وصف تجريبي صالح لاختبار نموذج النشاط.');
    await page.getByRole('button', { name: 'التالي: الصور والعنوان' }).click();
    await page.getByRole('button', { name: 'التالي: بيانات التواصل' }).click();
    await page.locator('input[name="public_phone"]').fill('01012345678');
    await page.locator('details.business-social-fields > summary').click();
    await page.locator('input[placeholder="https://facebook.com/..."]').fill('https://facebook.com/test-shop');
    await page.locator('input[placeholder="https://instagram.com/..."]').fill('https://instagram.com/test-shop');
    await page.locator('input[placeholder="https://tiktok.com/@..."]').fill('https://tiktok.com/@test-shop');
    await page.locator('input[placeholder="https://youtube.com/..."]').fill('https://youtube.com/@test-shop');
    await page.locator('input[placeholder="https://example.com"]').fill('https://example.com');
    await page.getByRole('button', { name: 'إرسال النشاط للمراجعة' }).click();
    await page.waitForFunction(() => location.hash === '#mine', null, { timeout: 20000 });

    const businessWrite = interceptedWrites.find(item => item.path === '/rest/v1/businesses' && item.method === 'POST');
    assert.ok(businessWrite, 'new business submission should reach the mocked API boundary');
    assert.equal(businessWrite.body.name, 'مشروع اختبار جديد');
    assert.equal(businessWrite.body.category_id, 'shops');
    assert.equal(businessWrite.body.public_phone, '01012345678');
    assert.equal(businessWrite.body.contact_consent, true);
    assert.deepEqual(businessWrite.body.social_links, {
      facebook: 'https://facebook.com/test-shop',
      instagram: 'https://instagram.com/test-shop',
      tiktok: 'https://tiktok.com/@test-shop',
      youtube: 'https://youtube.com/@test-shop',
      website: 'https://example.com/'
    });

    await page.goto(BASE_URL + '/business.html#manage/' + BUSINESS_ID, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'الإعدادات' }).click();
    await page.getByRole('button', { name: 'ظهور النشاط' }).click();
    await page.getByRole('button', { name: 'إخفاء النشاط' }).click();
    await page.getByRole('button', { name: 'تأكيد الإخفاء' }).click();
    await page.waitForFunction(() => location.hash === '#mine', null, { timeout: 20000 });
    assert.ok(businessDeleted, 'soft delete RPC should be called by the merchant');

    await page.goto(BASE_URL + '/business.html#manage/' + BUSINESS_ID, { waitUntil: 'domcontentloaded' });
    await page.getByText('النشاط مخفي عن السكان').waitFor({ state: 'visible', timeout: 20000 });
    await page.getByRole('button', { name: 'الإعدادات' }).click();
    await page.getByRole('button', { name: 'ظهور النشاط' }).click();
    await page.getByRole('button', { name: 'استعادة النشاط' }).click();
    await page.getByRole('button', { name: 'تأكيد الاستعادة' }).click();
    await page.waitForFunction(() => location.hash === '#mine', null, { timeout: 20000 });
    assert.equal(businessDeleted, false, 'restore RPC should clear the soft-delete state');
    assert.ok(interceptedWrites.some(item => item.path === '/rest/v1/rpc/merchant_soft_delete_business'));
    assert.ok(interceptedWrites.some(item => item.path === '/rest/v1/rpc/merchant_restore_business'));

    await page.goto(BASE_URL + '/business.html#item/catalog_items/' + BUSINESS_ID, { waitUntil: 'domcontentloaded' });
    await page.getByText('نوع المنتج أو الخدمة').waitFor({ state: 'visible', timeout: 20000 });
    const itemForm = page.locator('form.business-form-card');
    await itemForm.locator('input').first().fill('منتج اختبار');
    await itemForm.locator('textarea').first().fill('وصف المنتج التجريبي.');
    const numeric = itemForm.locator('input[type="number"]').first();
    await numeric.fill('125');
    await page.getByRole('button', { name: 'حفظ المنتج' }).click();
    await page.locator('.business-saved-product-next').waitFor({ state: 'visible', timeout: 20000 });

    const itemWrite = interceptedWrites.find(item => item.path === '/rest/v1/catalog_items' && item.method === 'POST');
    assert.ok(itemWrite, 'catalog item submission should reach the mocked API boundary');
    assert.equal(itemWrite.body.business_id, BUSINESS_ID);
    assert.equal(itemWrite.body.name, 'منتج اختبار');
    assert.equal(Number(itemWrite.body.price), 125);

    await page.goto(BASE_URL + '/business.html#growth', { waitUntil: 'domcontentloaded' });
    await page.getByText('روّج لنشاطك').first().waitFor({ state: 'visible', timeout: 20000 });

    await page.getByRole('button', { name: /اطلب إعلان/ }).click();
    await page.locator('select[aria-label="النشاط المعلن"]').waitFor({ state: 'visible', timeout: 20000 });
    await page.getByRole('button', { name: /التالي: اختار الباقة/ }).click();
    await page.locator('input[name="package"][value="reach"]').check();
    await page.getByRole('button', { name: /التالي: جهّز الإعلان/ }).click();
    await page.locator('input[accept="image/*,video/mp4"]').setInputFiles({
      name: 'synthetic-ad.png',
      mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/W3sAAAAASUVORK5CYII=', 'base64')
    });
    await page.locator('.merchant-ad-wizard input[maxlength="80"]').fill('إعلان اختبار WebP');
    await page.getByRole('button', { name: 'إرسال طلب الإعلان' }).click();
    await page.waitForFunction(() => document.querySelector('.growth-page')?.innerText.includes('تم إرسال طلبك للإدارة'), null, { timeout: 20000 });

    const adRequestWrite = interceptedWrites.find(item => item.path === '/rest/v1/ad_requests_v1' && item.method === 'POST');
    assert.ok(adRequestWrite, 'merchant ad request should reach the mocked API boundary');
    assert.equal(adRequestWrite.body.title, 'إعلان اختبار WebP');
    assert.equal(adRequestWrite.body.creative_type, 'image/webp');
    assert.ok(adRequestWrite.body.creative_b64.length < 128000, 'compressed ad creative should be below 128 KB');
    assert.ok(adRequestWrite.body.creative_b64.startsWith('UklGR'), 'stored creative should have a WebP RIFF signature');

    const responsiveWidths = [360, 390, 430, 768, 1366, 1920];
    for (const width of responsiveWidths) {
      await page.setViewportSize({ width, height: width < 700 ? 844 : 900 });
      await page.goto(BASE_URL + '/business.html#mine', { waitUntil: 'domcontentloaded' });
      await page.getByRole('heading', { name: 'أنشطتك' }).waitFor({ state: 'visible', timeout: 20000 });
      const dimensions = await page.evaluate(() => ({ viewport: window.innerWidth, document: document.documentElement.scrollWidth }));
      assert.ok(dimensions.document <= dimensions.viewport, 'merchant page overflow at ' + width + 'px: ' + JSON.stringify(dimensions));
    }

    assert.ok(supabaseRequests.length > 0, 'expected intercepted Supabase requests');
    assert.ok(supabaseRequests.every(item => item.path), 'all Supabase requests must be recorded');
    assert.equal(pageErrors.length, 0, 'browser page errors: ' + pageErrors.join(' | '));

    console.log(json({
      result: 'PASS',
      authenticatedShell: true,
      createBusiness: 'PASS (synthetic intercepted response)',
      saveSocialLinks: 'PASS (five validated HTTPS URLs)',
      softDeleteAndRestore: 'PASS (synthetic owner RPC responses)',
      createCatalogItem: 'PASS (synthetic intercepted response)',
      growthRoute: 'PASS',
      createAdRequest: 'PASS (synthetic intercepted request; WebP <=128KB)',
      mobile390NoOverflow: true,
      supabaseRequestsIntercepted: supabaseRequests.length,
      syntheticWritesIntercepted: interceptedWrites.length,
      noSupabaseNetworkPassThrough: true,
      pageErrors
    }));
    await context.close();
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
