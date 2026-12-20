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

async function measureBusinessForm(browser, origin) {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const userId = '00000000-0000-4000-8000-000000000093';
  const businessId = '11111111-1111-4111-8111-111111111111';
  const requests = [];
  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-headers': '*',
    'access-control-max-age': '86400'
  };
  const profile = [{ display_name: 'اختبار النشاط', contact_phone: '01012345678', area_id: 'n1', building_number: '1' }];
  const sections = [{ id: 'shops', name: 'مطاعم', sort_order: 1 }];
  const categories = [{ id: 'shops', name: 'مطاعم', business_enabled: true }];
  const business = [{
    id: businessId, name: 'نشاط اختبار', category_id: 'shops',
    subcategory_id: '11111111-1111-4111-8111-111111111112', area_id: 'n1',
    description: 'وصف اختبار', public_location: 'الحصري', hours_text: 'يوميًا',
    service_mode: 'contact', public_phone: '01012345678', social_links: {},
    status: 'approved', deleted_at: null
  }];
  const specialties = [{ id: '11111111-1111-4111-8111-111111111112', name: 'مخبوزات', category_id: 'shops', enabled: true }];
  await context.addInitScript(id => {
    localStorage.setItem('nargis-demo', 'false');
    localStorage.setItem('nargis-session-v2', JSON.stringify({
      access_token: 'synthetic-business-form-access',
      refresh_token: 'synthetic-business-form-refresh',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id }
    }));
  }, userId);
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname.includes('googleapis.com') || url.hostname.includes('gstatic.com')) return route.abort();
    if (!url.hostname.endsWith('.supabase.co')) return route.continue();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors, body: '' });
    const path = url.pathname;
    const record = { path, url: request.url(), postData: request.postData(), method: request.method(), startedAt: Date.now() };
    requests.push(record);
    await sleep(200);
    let data = [];
    if (path === '/auth/v1/user') data = { id: userId, aud: 'authenticated', role: 'authenticated', email: 'business-test@nargis.invalid', app_metadata: { provider: 'google' }, user_metadata: { full_name: 'اختبار النشاط' } };
    else if (path === '/rest/v1/profiles') data = profile;
    else if (path === '/rest/v1/app_sections') data = sections;
    else if (path === '/rest/v1/categories') data = categories;
    else if (path === '/rest/v1/businesses') data = business;
    else if (path === '/rest/v1/rpc/get_business_directory_sections') data = [{ section_id: 'shops' }];
    else if (path === '/rest/v1/business_subcategories') data = specialties;
    record.finishedAt = Date.now();
    return route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(data) });
  });
  try {
    await page.goto(origin + '/business.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => typeof window.nargisBusinessFormData === 'function', null, { timeout: 15000 });
    await page.waitForSelector('.role-home', { timeout: 10000 });
    await sleep(450);
    requests.length = 0;
    const result = await page.evaluate(async id => {
      const started = performance.now();
      const value = await window.nargisBusinessFormData(id);
      return { durationMs: Number((performance.now() - started).toFixed(1)), value };
    }, businessId);
    const reads = requests.filter(item => {
      const url = new URL(item.url);
      const params = url.searchParams;
      if (url.pathname === '/rest/v1/profiles') return params.get('id') === 'eq.' + userId && params.get('select') === 'display_name,contact_phone,area_id,building_number';
      if (url.pathname === '/rest/v1/app_sections') return params.get('select') === 'id,name,sort_order' && params.get('is_enabled') === 'eq.true';
      if (url.pathname === '/rest/v1/categories') return params.get('select') === 'id,name,business_enabled' && params.get('business_enabled') === 'eq.true';
      if (url.pathname === '/rest/v1/businesses') return params.get('id') === 'eq.' + businessId && params.get('owner_id') === 'eq.' + userId;
      if (url.pathname === '/rest/v1/rpc/get_business_directory_sections') {
        try { return JSON.parse(item.postData || '{}').p_business_id === businessId; } catch { return false; }
      }
      if (url.pathname === '/rest/v1/business_subcategories') return params.get('select') === 'id,name,category_id,enabled' && params.get('order') === 'name.asc,id.asc';
      return false;
    });
    const expected = ['/rest/v1/profiles', '/rest/v1/app_sections', '/rest/v1/categories', '/rest/v1/businesses', '/rest/v1/rpc/get_business_directory_sections', '/rest/v1/business_subcategories'];
    assert.deepEqual(reads.map(item => item.path).sort(), [...expected].sort(), 'edit form must preserve the same six Supabase data requests');
    assert.equal(result.value.state, 'ready', 'edit form must resolve to ready');
    assert.equal(result.value.business.id, businessId, 'business identity must be unchanged');
    assert.equal(result.value.business.name, 'نشاط اختبار', 'business fields must be unchanged');
    assert.deepEqual(result.value.business.directory_section_ids, ['shops'], 'directory memberships must be unchanged');
    const startSpanMs = Math.max(...reads.map(item => item.startedAt)) - Math.min(...reads.map(item => item.startedAt));
    return {
      durationMs: result.durationMs,
      requestCount: reads.length,
      startSpanMs,
      order: reads.map(item => item.path),
      snapshot: result.value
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
        for (let iteration = 0; iteration < 3; iteration++) {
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

    const businessFormRows = [];
    for (const [variant, origin] of [['main-baseline', baselineServer.origin], ['performance-branch', candidateServer.origin]]) {
      const samples = [];
      for (let iteration = 0; iteration < 3; iteration++) samples.push(await measureBusinessForm(browser, origin));
      businessFormRows.push({
        variant,
        iterations: samples.length,
        durationMs: Number(median(samples.map(sample => sample.durationMs)).toFixed(1)),
        requestCount: samples[0].requestCount,
        startSpanMs: Number(median(samples.map(sample => sample.startSpanMs)).toFixed(1)),
        snapshot: samples[0].snapshot
      });
    }
    const businessFormBefore = businessFormRows.find(row => row.variant === 'main-baseline');
    const businessFormAfter = businessFormRows.find(row => row.variant === 'performance-branch');
    assert.deepEqual(businessFormAfter.snapshot, businessFormBefore.snapshot, 'business form data returned by Supabase must remain identical');
    assert.equal(businessFormAfter.requestCount, businessFormBefore.requestCount, 'parallelization must not remove or add data requests');
    assert.ok(businessFormAfter.durationMs < businessFormBefore.durationMs * 0.75, 'business edit form must materially reduce headless waterfall time: ' + businessFormBefore.durationMs + ' -> ' + businessFormAfter.durationMs);
    assert.ok(businessFormAfter.startSpanMs < businessFormBefore.startSpanMs * 0.5, 'independent Supabase requests must start closer together: ' + businessFormBefore.startSpanMs + ' -> ' + businessFormAfter.startSpanMs);
    const businessFormComparison = {
      baseline: businessFormBefore,
      candidate: businessFormAfter,
      changePercent: Number((((businessFormAfter.durationMs - businessFormBefore.durationMs) / businessFormBefore.durationMs) * 100).toFixed(1)),
      backend: 'Supabase endpoints mocked with a fixed 200ms response delay; this proves request ordering, not live backend latency'
    };
    process.stdout.write('PERF BUSINESS FORM BEFORE AFTER ' + JSON.stringify({
      beforeMs: businessFormBefore.durationMs,
      afterMs: businessFormAfter.durationMs,
      changePercent: businessFormComparison.changePercent,
      beforeRequestStartSpanMs: businessFormBefore.startSpanMs,
      afterRequestStartSpanMs: businessFormAfter.startSpanMs,
      requests: businessFormAfter.requestCount
    }) + '\n');

    const report = {
      generatedAt: new Date().toISOString(),
      environment: {
        viewport: '360x800',
        network: 'simulated 4G: 80ms RTT, 200 KiB/s down, 94 KiB/s up',
        cpu: '4x slowdown',
        iterationsPerRoleAndVariant: 3,
        backend: 'frontend startup uses blocked Supabase; business-form waterfall comparison uses mocked Supabase with fixed 200ms latency'
      },
      rows,
      comparisons,
      businessFormComparison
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
    process.stdout.write('PERF COMPARISON REPORT ' + output + '\n');
  } finally {
    if (browser) await browser.close();
    await Promise.all([baselineServer, candidateServer].map(({ server }) => new Promise(resolve => server.close(resolve))));
  }
})().catch(error => {
  process.stderr.write((error && error.stack) || String(error));
  process.exitCode = 1;
});
