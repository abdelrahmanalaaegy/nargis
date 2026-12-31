'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const roles = [
  ['resident', '/index.html'],
  ['business', '/business.html'],
  ['control', '/control.html']
];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function installDirectoryDiagnostics(page) {
  await page.addInitScript(() => {
    window.__NARGIS_TEST_DIAGNOSTICS__ = true;
    window.__nargisDirectoryPageCalls = [];
    let implementation;
    Object.defineProperty(window, 'nargisDirectoryPage', {
      configurable: true,
      get() {
        if (typeof implementation !== 'function') return implementation;
        return async (...args) => {
          const options = args[0] || {};
          const entry = { phase: 'called', options: { q: options.q || '', cat: options.cat || '', sort: options.sort || 'auto', page: options.page || 0, area: options.area || 'all' } };
          window.__nargisDirectoryPageCalls.push(entry);
          try {
            const result = await implementation.apply(window, args);
            entry.phase = 'resolved';
            entry.result = { demo: result?.demo ?? null, items: Array.isArray(result?.items) ? result.items.length : null, hasMore: result?.hasMore ?? null, extrasState: result?.extrasState ?? null };
            return result;
          } catch (error) {
            entry.phase = 'rejected';
            entry.error = String(error?.stack || error);
            throw error;
          }
        };
      },
      set(value) { implementation = value; }
    });
  });
}

async function collectDirectoryDiagnostics(page, stage, observed, consoleErrors, pageErrors, requestFailures) {
  const state = await page.evaluate(() => ({
    shell: window.__nargisResidentShellDiagnostics || null,
    role: document.body.dataset.appRole || null,
    bodyAttributes: { booting: document.body.hasAttribute('data-booting'), reactShellReady: document.body.hasAttribute('data-react-shell-ready') },
    hash: location.hash,
    demoMode: localStorage.getItem('nargis-demo'),
    region: document.querySelector('#region')?.value || null,
    directoryPageType: typeof window.nargisDirectoryPage,
    directoryCalls: window.__nargisDirectoryPageCalls || [],
    directoryMounted: !!document.querySelector('.resident-directory'),
    directoryText: (document.querySelector('.resident-directory')?.innerText || '').slice(0, 1200),
    routeStageText: (document.querySelector('.resident-route-stage')?.innerText || '').slice(0, 600),
    resultGridCount: document.querySelectorAll('.resident-directory .directory-result-grid').length,
    cardCount: document.querySelectorAll('.resident-directory .resident-business-card').length,
    discoveryResources: performance.getEntriesByType('resource').map(x => x.name).filter(x => /resident-discovery-v2|resident-directory-workspace/.test(x))
  }));
  return { stage, state, observedRequests: observed.slice(-50), consoleErrors: [...consoleErrors], pageErrors: [...pageErrors], requestFailures: [...requestFailures] };
}


function mime(file) {
  const ext = path.extname(file).toLowerCase();
  return ({
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json'
  })[ext] || 'application/octet-stream';
}

async function serve(root, port) {
  const base = path.resolve(root);
  assert.ok(fs.existsSync(path.join(base, 'index.html')), 'build directory must contain index.html: ' + base);
  const server = http.createServer((req, res) => {
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname); }
    catch { res.writeHead(400).end(); return; }
    const file = path.resolve(base, '.' + pathname);
    if (file !== base && !file.startsWith(base + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404).end('Not found');
      return;
    }
    res.writeHead(200, {
      'content-type': mime(file),
      'cache-control': 'no-store',
      'access-control-allow-origin': '*'
    });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return { server, origin: 'http://127.0.0.1:' + port };
}

async function measure(browser, origin, role, pagePath) {
  const context = await browser.newContext({
    serviceWorkers: 'block',
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 80,
    downloadThroughput: 200 * 1024,
    uploadThroughput: 94 * 1024,
    connectionType: 'cellular4g'
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  await page.route('https://fonts.gstatic.com/**', route => route.abort());
  await page.route(/https:\/\/[^/]+\.supabase\.co\/.*/, route => route.abort());

  const startedAt = Date.now();
  await page.goto(origin + pagePath, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => document.body.hasAttribute('data-react-shell-ready'), null, { timeout: 20000 });
  await page.waitForFunction(() => !document.body.hasAttribute('data-booting'), null, { timeout: 25000 });
  await sleep(300);

  const result = await page.evaluate(roleName => {
    const nav = performance.getEntriesByType('navigation')[0];
    const paints = performance.getEntriesByType('paint');
    const resources = performance.getEntriesByType('resource');
    const shell = performance.getEntriesByName('nargis-' + roleName + '-start-to-react-shell').at(-1);
    const legacy = performance.getEntriesByName('nargis-' + roleName + '-start-to-legacy-ready').at(-1);
    const lcp = performance.getEntriesByType('largest-contentful-paint').at(-1);
    const total = key => resources.reduce((sum, item) => sum + (Number(item[key]) || 0), 0);
    return {
      shellMs: shell ? shell.duration : null,
      legacyReadyMs: legacy ? legacy.duration : null,
      domContentLoadedMs: nav ? nav.domContentLoadedEventEnd : null,
      loadMs: nav ? nav.loadEventEnd : null,
      fcpMs: paints.find(item => item.name === 'first-contentful-paint')?.startTime ?? null,
      lcpMs: lcp?.startTime ?? null,
      transferBytes: total('transferSize'),
      encodedBytes: total('encodedBodySize'),
      jsBytes: resources.filter(item => /\.js(?:\?|$)/.test(item.name)).reduce((sum, item) => sum + (Number(item.encodedBodySize) || 0), 0),
      cssBytes: resources.filter(item => /\.css(?:\?|$)/.test(item.name)).reduce((sum, item) => sum + (Number(item.encodedBodySize) || 0), 0),
      resourceCount: resources.length
    };
  }, role);
  result.wallMs = Date.now() - startedAt;
  assert.equal(typeof result.shellMs, 'number', role + ' shell timing missing');
  assert.equal(typeof result.legacyReadyMs, 'number', role + ' legacy readiness timing missing');
  await context.close();
  return result;
}


async function measureResidentJourney(browser, origin) {
  const context = await browser.newContext({
    serviceWorkers: 'block',
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true
  });
  const page = await context.newPage();
  const consoleErrors = [], pageErrors = [], requestFailures = [];
  page.on('pageerror', error => pageErrors.push(String(error?.stack || error)));
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('requestfailed', request => requestFailures.push({ url: request.url(), failure: request.failure()?.errorText || 'unknown' }));
  await installDirectoryDiagnostics(page);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 80,
    downloadThroughput: 200 * 1024,
    uploadThroughput: 94 * 1024,
    connectionType: 'cellular4g'
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  await page.route('https://fonts.gstatic.com/**', route => route.abort());

  const businessId = '00000000-0000-4000-8000-000000000001';
  const productId = '00000000-0000-4000-8000-000000000002';
  const offerId = '00000000-0000-4000-8000-000000000003';
  const photoPayload = 'A'.repeat(94500);
  const photoRows = ['card','cover','legacy'].map((photo_kind,index)=>({image_b64:photoPayload,business_id:businessId,photo_kind,created_at:new Date(Date.now()-index*1000).toISOString()}));
  const business = {
    id: businessId, name: 'متجر اختبار السرعة',
    description: 'نشاط تجريبي لقياس زمن البحث وفتح النشاط على اتصال ضعيف.',
    category_id: 'shops', area_id: 'n1', public_phone: '01012345678',
    social_links: {}, public_location: 'النرجس 1', hours_text: 'يوميًا',
    mall_place_id: null, status: 'approved', paused: false, deleted_at: null,
    owner_id: '00000000-0000-4000-8000-000000000099', service_mode: 'contact',
    website: 'https://example.invalid', whatsapp_phone: null, weekly_hours: {},
    public_email: null, logo_url: null, cover_image: null,
    verification_status: 'approved', created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z'
  };
  const nestedBusiness = {
    id: businessId, name: business.name, area_id: 'n1', category_id: 'shops',
    status: 'approved', paused: false, deleted_at: null, mall_place_id: null
  };
  const product = {
    id: productId, business_id: businessId, name: 'منتج اختبار السرعة',
    description: 'منتج تجريبي لقياس تحميل النشاط.', price: 125,
    kind: 'product', status: 'approved', available: true, businesses: nestedBusiness
  };
  const offer = {
    id: offerId, business_id: businessId, title: 'عرض اختبار السرعة',
    description: 'عرض تجريبي.', price: 99, old_price: 125,
    starts_at: new Date(Date.now() - 60000).toISOString(),
    ends_at: new Date(Date.now() + 86400000).toISOString(),
    until_sold_out: false, merchant_enabled: true, merchant_deleted_at: null,
    status: 'approved', businesses: nestedBusiness
  };
  const observed = [];
  const responseHeaders = {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
    'access-control-allow-headers': '*',
    'access-control-max-age': '86400',
    'timing-allow-origin': '*'
  };
  const send = async (route, request, url, payload, status = 200) => {
    const body = payload === null ? '' : JSON.stringify(payload);
    observed.push({ method: request.method(), path: url.pathname, query: url.search, responseBodyBytes: Buffer.byteLength(body), status });
    await route.fulfill({ status, contentType: 'application/json', headers: responseHeaders, body });
  };

  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname.includes('googleapis.com') || url.hostname.includes('gstatic.com')) return route.abort();
    if (!url.hostname.endsWith('.supabase.co')) return route.continue();
    if (url.hostname !== 'tvjghotcgsdzafnkeudn.supabase.co') return route.abort();
    if (request.method() === 'OPTIONS') {
      await sleep(25);
      return send(route, request, url, null, 204);
    }
    const pathName = url.pathname;
    const requestDelay = pathName === '/rest/v1/businesses' ? 120
      : pathName === '/rest/v1/catalog_items' ? 205
      : pathName === '/rest/v1/offers' ? 180
      : pathName === '/rest/v1/entity_photos' ? 190
      : pathName === '/rest/v1/community_posts' ? 100
      : pathName === '/rest/v1/important_places' ? 90
      : pathName === '/rest/v1/business_availability' ? 100
      : pathName.includes('/rpc/') ? 130 : 80;
    await sleep(requestDelay);
    if (pathName === '/rest/v1/app_sections') {
      return send(route, request, url, [{ id: 'shops', is_enabled: true }, { id: 'services', is_enabled: true }, { id: 'offers', is_enabled: true }]);
    }
    if (pathName === '/rest/v1/businesses') {
      const select = String(url.searchParams.get('select') || '');
      const row = Object.fromEntries(select.split(',').map(field => field.trim()).filter(field => /^[a-z_]+$/.test(field)).map(field => [field, Object.hasOwn(business, field) ? business[field] : null]));
      if (!select || !Object.keys(row).length) Object.assign(row, business);
      return send(route, request, url, [row]);
    }
    if (pathName === '/rest/v1/catalog_items') {
      const isSearch = url.searchParams.get('limit') === '25';
      const isActivityDetail = url.searchParams.get('business_id') === 'eq.' + businessId;
      if (!isSearch && !isActivityDetail) return send(route, request, url, []);
      const select = String(url.searchParams.get('select') || '');
      const row = { ...product };
      if (!select.includes('businesses!inner(') && !select.includes('businesses(')) delete row.businesses;
      return send(route, request, url, [row]);
    }
    if (pathName === '/rest/v1/offers') {
      const isSearch = url.searchParams.get('limit') === '25';
      const isActivityDetail = url.searchParams.get('business_id') === 'eq.' + businessId;
      if (!isSearch && !isActivityDetail) return send(route, request, url, []);
      const select = String(url.searchParams.get('select') || '');
      const row = { ...offer };
      if (!select.includes('businesses!inner(') && !select.includes('businesses(')) delete row.businesses;
      return send(route, request, url, [row]);
    }
    if (pathName === '/rest/v1/entity_photos') {
      const select = String(url.searchParams.get('select') || 'image_b64,business_id,photo_kind,created_at').split(',').map(field => field.trim());
      const limit = Number(url.searchParams.get('limit') || 20);
      return send(route, request, url, photoRows.slice(0, limit).map(row => Object.fromEntries(select.map(field => [field, row[field] ?? null]))));
    }
    if (pathName === '/rest/v1/business_availability') return send(route, request, url, []);
    if (pathName === '/rest/v1/rpc/business_related_recommendations_v1' || pathName === '/rest/v1/rpc/business_rating_summaries' || pathName.includes('/rpc/')) return send(route, request, url, []);
    if (pathName === '/auth/v1/user') return send(route, request, url, { id: 'resident-performance-test-user' });
    if (pathName.startsWith('/rest/v1/')) return send(route, request, url, []);
    if (pathName.startsWith('/auth/v1/')) return send(route, request, url, { id: 'resident-performance-test-user' });
    return send(route, request, url, []);
  });

  const stats = rows => ({
    requestCount: rows.length,
    getCount: rows.filter(row => row.method === 'GET').length,
    optionsCount: rows.filter(row => row.method === 'OPTIONS').length,
    responseBodyBytes: rows.reduce((sum, row) => sum + row.responseBodyBytes, 0),
    endpoints: rows.map(row => row.method + ' ' + row.path)
  });

  try {
    await page.goto(origin + '/index.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    try {
      await page.waitForSelector('.resident-business-card', { timeout: 20000 });
    } catch (error) {
      const diagnostics = await collectDirectoryDiagnostics(page, 'performance-home-card', observed, consoleErrors, pageErrors, requestFailures);
      process.stderr.write('PERFORMANCE RESIDENT DIAGNOSTICS ' + JSON.stringify(diagnostics) + '\\n');
      throw error;
    }
    await page.evaluate(() => { location.hash = '#directory-ui'; });
    try {
      await page.waitForSelector('.resident-directory .directory-result-grid .resident-business-card', { timeout: 20000 });
    } catch (error) {
      const diagnostics = await collectDirectoryDiagnostics(page, 'performance-directory-card', observed, consoleErrors, pageErrors, requestFailures);
      process.stderr.write('PERFORMANCE RESIDENT DIAGNOSTICS ' + JSON.stringify(diagnostics) + '\\n');
      throw error;
    }
    await sleep(180);

    const searchStartIndex = observed.length;
    const searchStartedAt = Date.now();
    await page.locator('.directory-search input').fill('اختبار السرعة');
    await page.waitForFunction(() => {
      const heading = document.querySelector('.commerce-result-toolbar h2')?.textContent || '';
      const card = document.querySelector('.directory-result-grid .resident-business-card');
      return heading.includes('نتائج البحث عن') && card?.textContent?.includes('متجر اختبار السرعة');
    }, null, { timeout: 20000 });
    const searchMs = Date.now() - searchStartedAt;
    const searchPrimaryStats = stats(observed.slice(searchStartIndex));
    await page.waitForFunction(() =>
      ![...document.querySelectorAll('.directory-refresh-status')].some(node => (node.textContent || '').includes('جاري تحميل بقية النتائج')),
      null, { timeout: 20000 });
    const searchListingCount = await page.locator('.v51-search-results article').count();
    if (searchListingCount < 2) {
      const debug = await page.evaluate(() => ({
        status: [...document.querySelectorAll('.directory-refresh-status')].map(node => node.textContent),
        listings: [...document.querySelectorAll('.v51-search-results article')].map(node => node.textContent),
        businessCards: [...document.querySelectorAll('.directory-result-grid .resident-business-card')].map(node => node.textContent)
      }));
      throw new Error('Mock search did not render both product and offer results: ' + JSON.stringify({ debug, requests: observed.slice(searchStartIndex) }));
    }
    const searchCompleteMs = Date.now() - searchStartedAt;
    const searchStats = stats(observed.slice(searchStartIndex));
    await sleep(180);

    const activityStartIndex = observed.length;
    const activityStartedAt = Date.now();
    await page.evaluate(id => { location.hash = '#store/' + id; }, businessId);
    await page.waitForFunction(() => document.querySelector('.commerce-store-title h1')?.textContent?.includes('متجر اختبار السرعة'), null, { timeout: 20000 });
    const activityPrimaryMs = Date.now() - activityStartedAt;
    await page.waitForSelector('.resident-store-items .resident-store-item', { timeout: 20000 });
    await page.waitForSelector('.offers-grid .offer-card', { timeout: 20000 });
    const activityCompleteMs = Date.now() - activityStartedAt;
    await sleep(180);
    const activityStats = stats(observed.slice(activityStartIndex));

    return {
      searchMs, searchCompleteMs,
      searchPrimaryRequestCount: searchPrimaryStats.requestCount,
      searchPrimaryResponseBodyBytes: searchPrimaryStats.responseBodyBytes,
      searchRequestCount: searchStats.requestCount,
      searchGetCount: searchStats.getCount, searchOptionsCount: searchStats.optionsCount,
      searchResponseBodyBytes: searchStats.responseBodyBytes, searchEndpoints: searchStats.endpoints,
      activityPrimaryMs, activityCompleteMs, activityRequestCount: activityStats.requestCount,
      activityGetCount: activityStats.getCount, activityOptionsCount: activityStats.optionsCount,
      activityResponseBodyBytes: activityStats.responseBodyBytes, activityEndpoints: activityStats.endpoints
    };
  } finally {
    await context.close();
  }
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

(async () => {
  const baselineDir = process.argv[2];
  const candidateDir = process.argv[3];
  assert.ok(baselineDir && candidateDir, 'usage: node performance-comparison.browser.cjs <baseline-dist> <candidate-dist>');
  const baselineServer = await serve(baselineDir, 4180);
  const candidateServer = await serve(candidateDir, 4181);
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const rows = [];
    for (const [role, pagePath] of roles) {
      for (const [variant, origin] of [['main-baseline', baselineServer.origin], ['performance-branch', candidateServer.origin]]) {
        const samples = [];
        for (let iteration = 0; iteration < 1; iteration++) {
          samples.push(await measure(browser, origin, role, pagePath));
        }
        const keys = ['shellMs', 'legacyReadyMs', 'domContentLoadedMs', 'loadMs', 'fcpMs', 'lcpMs', 'transferBytes', 'encodedBytes', 'jsBytes', 'cssBytes', 'resourceCount'];
        const summary = { role, variant, iterations: samples.length };
        for (const key of keys) {
          const valid = samples.map(sample => sample[key]).filter(value => typeof value === 'number' && Number.isFinite(value));
          summary[key] = valid.length ? Number(median(valid).toFixed(2)) : null;
        }
        rows.push(summary);
      }
    }

    const comparisons = roles.map(([role]) => {
      const before = rows.find(row => row.role === role && row.variant === 'main-baseline');
      const after = rows.find(row => row.role === role && row.variant === 'performance-branch');
      const delta = key => {
        if (typeof before[key] !== 'number' || typeof after[key] !== 'number' || before[key] === 0) return null;
        return Number((((after[key] - before[key]) / before[key]) * 100).toFixed(1));
      };
      return {
        role,
        baseline: before,
        candidate: after,
        changePercent: {
          shellMs: delta('shellMs'),
          legacyReadyMs: delta('legacyReadyMs'),
          fcpMs: delta('fcpMs'),
          lcpMs: delta('lcpMs'),
          transferBytes: delta('transferBytes'),
          jsBytes: delta('jsBytes'),
          cssBytes: delta('cssBytes')
        }
      };
    });

    const journeyRows = [];
    for (const [variant, origin] of [['main-baseline', baselineServer.origin], ['performance-branch', candidateServer.origin]]) {
      const samples = [];
      for (let iteration = 0; iteration < 2; iteration++) samples.push(await measureResidentJourney(browser, origin));
      const keys = ['searchMs','searchCompleteMs','searchPrimaryRequestCount','searchPrimaryResponseBodyBytes','searchRequestCount','searchGetCount','searchOptionsCount','searchResponseBodyBytes','activityPrimaryMs','activityCompleteMs','activityRequestCount','activityGetCount','activityOptionsCount','activityResponseBodyBytes'];
      const summary = { role: 'resident', variant, iterations: samples.length };
      for (const key of keys) {
        const valid = samples.map(sample => sample[key]).filter(value => typeof value === 'number' && Number.isFinite(value));
        summary[key] = valid.length ? Number(median(valid).toFixed(2)) : null;
      }
      summary.searchEndpoints = samples[0].searchEndpoints;
      summary.activityEndpoints = samples[0].activityEndpoints;
      journeyRows.push(summary);
    }
    const journeyBefore = journeyRows.find(row => row.variant === 'main-baseline');
    const journeyAfter = journeyRows.find(row => row.variant === 'performance-branch');
    const journeyDelta = key => {
      if (typeof journeyBefore[key] !== 'number' || typeof journeyAfter[key] !== 'number' || journeyBefore[key] === 0) return null;
      return Number((((journeyAfter[key] - journeyBefore[key]) / journeyBefore[key]) * 100).toFixed(1));
    };
    const residentJourneyComparison = {
      baseline: journeyBefore,
      candidate: journeyAfter,
      changePercent: {
        searchMs: journeyDelta('searchMs'),
        searchCompleteMs: journeyDelta('searchCompleteMs'),
        activityPrimaryMs: journeyDelta('activityPrimaryMs'),
        activityCompleteMs: journeyDelta('activityCompleteMs'),
        searchResponseBodyBytes: journeyDelta('searchResponseBodyBytes'),
        activityResponseBodyBytes: journeyDelta('activityResponseBodyBytes')
      }
    };

    const report = {
      generatedAt: new Date().toISOString(),
      environment: {
        viewport: '360x800',
        network: 'simulated 4G: 80ms RTT, 200 KiB/s down, 94 KiB/s up',
        cpu: '4x slowdown',
        iterationsPerRoleAndVariant: 1,
        journeyIterationsPerVariant: 2,
        backend: 'Supabase fully mocked; frontend startup plus Resident search and activity journeys'
      },
      rows,
      comparisons,
      residentJourneyComparison
    };
    const output = path.join(process.env.GITHUB_WORKSPACE || process.cwd(), 'nargis-performance-comparison.json');
    fs.writeFileSync(output, JSON.stringify(report, null, 2));
    for (const item of comparisons) {
      process.stdout.write('PERF BEFORE AFTER ' + JSON.stringify({
        role: item.role,
        beforeShellMs: item.baseline.shellMs,
        afterShellMs: item.candidate.shellMs,
        shellChangePercent: item.changePercent.shellMs,
        beforeLegacyMs: item.baseline.legacyReadyMs,
        afterLegacyMs: item.candidate.legacyReadyMs,
        legacyChangePercent: item.changePercent.legacyReadyMs,
        beforeTransferBytes: item.baseline.transferBytes,
        afterTransferBytes: item.candidate.transferBytes,
        transferChangePercent: item.changePercent.transferBytes
      }) + '\n');
    }
    process.stdout.write('PERF RESIDENT JOURNEYS ' + JSON.stringify({
      beforeSearchMs: journeyBefore.searchMs,
      afterSearchMs: journeyAfter.searchMs,
      beforeSearchCompleteMs: journeyBefore.searchCompleteMs,
      afterSearchCompleteMs: journeyAfter.searchCompleteMs,
      searchCompleteChangePercent: residentJourneyComparison.changePercent.searchCompleteMs,
      searchChangePercent: residentJourneyComparison.changePercent.searchMs,
      beforeSearchRequests: journeyBefore.searchRequestCount,
      afterSearchRequests: journeyAfter.searchRequestCount,
      beforeSearchResponseBytes: journeyBefore.searchResponseBodyBytes,
      afterSearchResponseBytes: journeyAfter.searchResponseBodyBytes,
      beforeActivityPrimaryMs: journeyBefore.activityPrimaryMs,
      afterActivityPrimaryMs: journeyAfter.activityPrimaryMs,
      activityPrimaryChangePercent: residentJourneyComparison.changePercent.activityPrimaryMs,
      beforeActivityCompleteMs: journeyBefore.activityCompleteMs,
      afterActivityCompleteMs: journeyAfter.activityCompleteMs,
      beforeActivityRequests: journeyBefore.activityRequestCount,
      afterActivityRequests: journeyAfter.activityRequestCount,
      beforeActivityResponseBytes: journeyBefore.activityResponseBodyBytes,
      afterActivityResponseBytes: journeyAfter.activityResponseBodyBytes
    }) + '\n');
    process.stdout.write('PERF COMPARISON REPORT ' + output + '\n');
  } finally {
    if (browser) await browser.close();
    await Promise.all([baselineServer, candidateServer].map(({ server }) => new Promise(resolve => server.close(resolve))));
  }
})().catch(error => {
  process.stderr.write((error && error.stack) || String(error));
  process.exitCode = 1;
});
