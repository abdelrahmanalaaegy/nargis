'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

const origin = 'http://127.0.0.1:4178';
const projectHost = 'tvjghotcgsdzafnkeudn.supabase.co';
const storeId = '00000000-0000-4000-8000-000000000101';
const selfId = storeId;
const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', '4178', '--strictPort'], { stdio: 'ignore', env: process.env });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt++) {
    try { const response = await fetch(origin + '/index.html'); if (response.ok) return; } catch {}
    await sleep(250);
  }
  throw new Error('Resident preview did not become ready');
}

(async () => {
  let browser;
  try {
    await waitForServer();
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
    await context.addInitScript(() => localStorage.setItem('nargis-demo', 'false'));
    const page = await context.newPage();
    const errors = [];
    const rpcRequests = [];
    const businessRequests = [];
    const servedBusinessFixtures = [];
    const supabaseRequests = [];
    let mode = 'recommendations';
    let mallSource = false;
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (!url.hostname.endsWith('.supabase.co')) {
        if (url.hostname.includes('googleapis.com') || url.hostname.includes('gstatic.com')) return route.abort();
        return route.continue();
      }
      if (url.hostname !== projectHost) return route.abort();
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS', 'access-control-allow-headers': '*' } });
      const path = url.pathname;
      supabaseRequests.push({ path, method: request.method(), query: Object.fromEntries(url.searchParams.entries()), body: request.postData() || null });
      const respond = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(data) });
      if (path === '/auth/v1/user') return respond(null, 200);
      if (path === '/rest/v1/businesses') {
        businessRequests.push(Object.fromEntries(url.searchParams.entries()));
        servedBusinessFixtures.push({ mallSource, requestedId: url.searchParams.get('id') });
        return respond([{
          id: storeId, name: 'نشاط اختبار التوصيات', category_id: 'shops', subcategory_id: '00000000-0000-4000-8000-000000000201',
          area_id: 'n1', description: 'وصف اختبار', status: 'approved', paused: false, deleted_at: null,
          mall_place_id: mallSource ? '00000000-0000-4000-8000-000000000301' : null,
          public_phone: null, social_links: {}
        }]);
      }
      if (path === '/rest/v1/rpc/business_related_recommendations_v1') {
        rpcRequests.push(request.postDataJSON());
        if (mode === 'error') return respond({ message: 'temporary RPC failure' }, 503);
        if (mode === 'empty') return respond([]);
        if (mode === 'self-only') return respond([
          { id: selfId, name: 'النشاط نفسه', category_id: 'shops', area_id: 'n1', match_reason: 'نشاط مشابه' }
        ]);
        return respond([
          { id: selfId, name: 'النشاط نفسه', category_id: 'shops', area_id: 'n1', match_reason: 'نشاط مشابه' },
          { id: '00000000-0000-4000-8000-000000000102', name: 'نشاط مشابه للاختبار', category_id: 'shops', subcategory_name: 'بقالة', area_id: 'n1', match_reason: 'نشاط مشابه' },
          { id: '00000000-0000-4000-8000-000000000103', name: 'خدمة مكملة للاختبار', category_id: 'services', subcategory_name: 'صيانة', area_id: 'n2', match_reason: 'خدمة مكملة' },
          ...Array.from({ length: 9 }, (_, index) => ({ id: '00000000-0000-4000-8000-'+String(104 + index).padStart(12,'0'), name: 'نشاط إضافي '+(index+1), category_id: 'shops', subcategory_name: 'محلات', area_id: 'n1' }))
        ]);
      }
      if (path.startsWith('/rest/v1/')) return respond([]);
      if (path.startsWith('/auth/v1/')) return respond({});
      return respond([]);
    });

    const openStore = async () => {
      await page.goto(origin + '/index.html#store/' + storeId, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => typeof window.nargisResidentRelatedBusinesses === 'function' && typeof window.nargisResidentStoreData === 'function', null, { timeout: 15000 });
      await page.evaluate(() => {
        window.__recommendationTestTrace = { calls: [], storeResults: [] };
        const related = window.nargisResidentRelatedBusinesses;
        window.nargisResidentRelatedBusinesses = async (...args) => {
          window.__recommendationTestTrace.calls.push({ id: args[0], mallPlaceId: null });
          return related(...args);
        };
        const storeData = window.nargisResidentStoreData;
        window.nargisResidentStoreData = async (...args) => {
          const result = await storeData(...args);
          window.__recommendationTestTrace.storeResults.push({ state: result?.state, businessId: result?.business?.id, mallPlaceId: result?.business?.mall_place_id });
          return result;
        };
      });
      // The application may begin loading the store as soon as its globals are registered.
      // Re-enter the route after wrapping them so this test observes the complete request chain.
      await page.evaluate(() => { location.hash = '#directory-ui'; });
      await page.waitForTimeout(150);
      await page.evaluate(id => { location.hash = '#store/' + id; }, storeId);
      await page.waitForFunction(() => document.querySelector('.resident-store h1')?.textContent?.includes('نشاط اختبار التوصيات'), null, { timeout: 15000 });
    };

    await openStore();
    const section = page.locator('.resident-related-section');
    await page.waitForTimeout(1200);
    if (!(await section.isVisible().catch(() => false))) {
      throw new Error('Recommendation section did not render: ' + JSON.stringify({ rpcRequests, businessRequests, supabaseRequests, pageText: (await page.locator('body').innerText().catch(() => '')).slice(0, 2200), trace: await page.evaluate(() => window.__recommendationTestTrace || null), errors }));
    }
    assert.equal(await section.locator('.resident-related-card').count(), 10, 'show at most ten recommendations and remove the source activity');
    assert.equal(await section.getByText('نشاط مشابه للاختبار').count(), 1, 'similar recommendation must render once');
    assert.equal(await section.getByText('خدمة مكملة للاختبار').count(), 1, 'complementary recommendation must render once');
    assert.equal(await section.getByText('نشاط مشابه', { exact: true }).count(), 0, 'repeated match reasons must not appear under cards');
    assert.equal(await section.getByText('خدمة مكملة', { exact: true }).count(), 0, 'repeated match reasons must not appear under cards');
    const rail = section.locator('.resident-related-grid');
    const firstCard = section.locator('.resident-related-card').first();
    const cardWidth = await firstCard.evaluate(el => el.getBoundingClientRect().width);
    assert.ok(cardWidth >= 120 && cardWidth <= 140, 'related cards must be 120-140px wide, got '+cardWidth);
    assert.ok(await rail.evaluate(el => el.scrollWidth > el.clientWidth), 'the related rail must overflow horizontally');
    assert.equal(await rail.evaluate(el => getComputedStyle(el).scrollSnapType.includes('mandatory')), true, 'the rail must use mandatory scroll snap');
    assert.equal(await firstCard.locator('.resident-related-photo').count(), 1, 'each card must have one square photo or logo');
    const photoBounds = await firstCard.locator('.resident-related-photo').evaluate(el => { const rect = el.getBoundingClientRect(); return { width: rect.width, height: rect.height }; });
    assert.ok(Math.abs(photoBounds.width - photoBounds.height) <= 2, 'recommendation photo must be square, got '+JSON.stringify(photoBounds));
    assert.equal(await firstCard.locator('.resident-related-favorite').count(), 1, 'each card must have a small favorite control on the photo');
    assert.equal(await firstCard.locator('.resident-related-card-copy>b').evaluate(el => getComputedStyle(el).whiteSpace), 'nowrap', 'activity name must stay on one line');
    assert.equal(await firstCard.getByText('جاري التحميل', { exact: true }).count(), 0, 'rating placeholder must be a rating or جديد, never a loading message');
    assert.equal(await firstCard.locator('.lock-card-actions').count(), 0, 'recommendation cards must not show call or WhatsApp actions');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'the page itself must not overflow horizontally at 360px');
    await page.evaluate(() => window.scrollTo(0, 300));
    await firstCard.locator('.resident-related-card-link').click();
    await page.waitForFunction(() => location.hash.includes('00000000-0000-4000-8000-000000000102'));
    await page.waitForFunction(() => window.scrollY === 0, null, { timeout: 3000 });
    assert.equal(await page.evaluate(() => window.scrollY), 0, 'opening a recommendation must start the activity page at the top');
    await page.evaluate(id => { location.hash = '#store/' + id; }, storeId);
    await page.waitForFunction(() => document.querySelector('.resident-store h1')?.textContent?.includes('نشاط اختبار التوصيات'));
    assert.equal(rpcRequests.length, 1, 'resident detail should request recommendations once');
    assert.equal(rpcRequests[0].p_business_id, storeId, 'recommendation RPC must receive the current business id');
    assert.ok(businessRequests.some(params => params.status === 'eq.approved' && params.paused === 'eq.false' && params.deleted_at === 'is.null'), 'store detail must request only approved, active, non-deleted businesses');

    mode = 'self-only';
    await page.evaluate(() => { location.hash = '#directory-ui'; });
    await page.waitForTimeout(250);
    await page.evaluate(id => { location.hash = '#store/' + id; }, storeId);
    await page.waitForFunction(() => document.querySelector('.resident-store h1')?.textContent?.includes('نشاط اختبار التوصيات'));
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.resident-related-section').count(), 0, 'a response containing only the source business must not leave an empty recommendation section');

    mode = 'empty';
    await page.evaluate(() => { location.hash = '#directory-ui'; });
    await page.waitForTimeout(250);
    await page.evaluate(id => { location.hash = '#store/' + id; }, storeId);
    await page.waitForFunction(() => document.querySelector('.resident-store h1')?.textContent?.includes('نشاط اختبار التوصيات'));
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.resident-related-section').count(), 0, 'empty recommendation response must not leave an empty section');

    mode = 'error';
    await page.evaluate(() => { location.hash = '#directory-ui'; });
    await page.waitForTimeout(250);
    await page.evaluate(id => { location.hash = '#store/' + id; }, storeId);
    await page.waitForFunction(() => document.querySelector('.resident-store h1')?.textContent?.includes('نشاط اختبار التوصيات'));
    await page.waitForTimeout(500);
    assert.equal(await page.locator('.resident-related-section').count(), 0, 'failed recommendation RPC must fail closed without rendering stale recommendations');

    // Capture the request count after all normal, empty, and error scenarios.
    // A transient 503 may legitimately cause retries; those belong to the error scenario,
    // not to the mall scenario. Compare against this checkpoint instead of a fixed total.
    const rpcCountBeforeMall = rpcRequests.length;
    mode = 'recommendations';
    mallSource = true;
    await page.evaluate(() => { location.hash = '#directory-ui'; });
    await page.waitForTimeout(250);
    await page.evaluate(id => { location.hash = '#store/' + id; }, storeId);
    await page.waitForFunction(() => document.querySelector('.resident-store h1')?.textContent?.includes('نشاط اختبار التوصيات'));
    await page.waitForTimeout(500);
    assert.equal(await page.locator('.resident-related-section').count(), 0, 'mall-linked source activity must not show ordinary related-business recommendations');
    assert.equal(servedBusinessFixtures.at(-1)?.mallSource, true, 'mall scenario must actually load a mall-linked source fixture');
    assert.equal(rpcRequests.length, rpcCountBeforeMall, 'mall-linked source must not call the ordinary recommendations RPC; requests=' + JSON.stringify(rpcRequests));

    assert.deepEqual(errors, [], 'resident recommendations flow must not produce browser runtime errors');
    process.stdout.write('PASS: resident related recommendations render real RPC results, remove self, show match reasons, hide empty/error results, and stay disabled for mall-linked activities at 360px.\n');
    await context.close();
  } catch (error) {
    process.stderr.write((error && error.stack) || String(error));
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
})();
