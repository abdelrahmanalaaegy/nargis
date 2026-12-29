'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const { brotliCompressSync, gzipSync } = require('node:zlib');

const roles = [
  ['resident', '/index.html'],
  ['business', '/business.html'],
  ['control', '/control.html']
];
const selectedRoles = process.env.NARGIS_PERF_ROLE ? roles.filter(([role]) => role === process.env.NARGIS_PERF_ROLE) : roles;
assert.ok(selectedRoles.length > 0, 'NARGIS_PERF_ROLE must match a configured role');
const ITERATIONS = 20;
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
    const extension = path.extname(pathname).toLowerCase();
    const hashedAsset = /-[A-Za-z0-9_-]{8,}$/.test(path.basename(pathname, extension)) && ['.js', '.css', '.woff', '.woff2'].includes(extension);
    const versionedLegacyAsset = /[?&]v=[0-9a-f]{16}/i.test(req.url) && ['.js', '.css', '.woff', '.woff2'].includes(extension);
    const immutableAsset = pathname.startsWith('/build/') || hashedAsset || versionedLegacyAsset;
    const contentType = mime(file);
    const compressible = contentType.startsWith('text/') || contentType.startsWith('application/javascript') || contentType.startsWith('application/json') || contentType.startsWith('application/manifest+json') || contentType === 'image/svg+xml';
    const accepted = String(req.headers['accept-encoding'] || '');
    let body = fs.readFileSync(file);
    let contentEncoding = '';
    // Match Cloudflare Pages text compression in the throttled local benchmark.
    if (compressible && accepted.split(',').some(value => value.trim().split(';')[0] === 'br')) {
      body = brotliCompressSync(body);
      contentEncoding = 'br';
    } else if (compressible && accepted.split(',').some(value => value.trim().split(';')[0] === 'gzip')) {
      body = gzipSync(body);
      contentEncoding = 'gzip';
    }
    const headers = {
      'content-type': contentType,
      'content-length': body.length,
      'cache-control': immutableAsset ? 'public, max-age=31536000, immutable' : 'no-store',
      'access-control-allow-origin': '*',
      'vary': 'Accept-Encoding'
    };
    if (contentEncoding) headers['content-encoding'] = contentEncoding;
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return { server, origin: 'http://127.0.0.1:' + port };
}

async function configurePage(browser, origin) {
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
  await page.addInitScript(() => {
    window.__nargisLongTasks = [];
    window.__businessStartupEvents = [];
    try {
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) window.__nargisLongTasks.push(entry.duration);
      }).observe({ type: 'longtask', buffered: true });
    } catch {}
    if (location.pathname === '/business.html') {
      localStorage.setItem('nargis-session-v2:tvjghotcgsdzafnkeudn', JSON.stringify({
        access_token: 'synthetic-performance-comparison-access',
        refresh_token: 'synthetic-performance-comparison-refresh',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: '00000000-0000-4000-8000-000000000093' }
      }));
      for (const [globalName, stage] of [
        ['nargisMerchantSessionCheck', 'sessionCheck'],
        ['nargisMerchantTermsStatus', 'termsStatus'],
        ['nargisRoleHomeFeed', 'feed']
      ]) {
        let original;
        Object.defineProperty(window, globalName, {
          configurable: true,
          get() { return original; },
          set(value) {
            if (typeof value !== 'function') { original = value; return; }
            original = async function (...args) {
              const startedAt = performance.now();
              window.__businessStartupEvents.push({ stage, event: 'start', at: startedAt });
              try { return await value.apply(this, args); }
              finally { window.__businessStartupEvents.push({ stage, event: 'end', at: performance.now() }); }
            };
          }
        });
      }
    }
  });
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  await page.route('https://fonts.gstatic.com/**', route => route.abort());
  await page.route(/https:\/\/[^/]+\.supabase\.co\/.*/, async route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/rest/v1/rpc/merchant_terms_status_v1' && route.request().method() === 'POST') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' },
        body: JSON.stringify({ state: 'accepted', version: '2026-12-27-v1', terms: ['synthetic terms'], effective_at: '2026-12-27T00:00:00.000Z', grace_deadline: '2027-01-10T00:00:00.000Z', accepted_at: '2026-12-27T00:00:00.000Z' })
      });
    }
    return route.abort();
  });
  return { context, page };
}

async function measureNavigation(page, origin, role, pagePath, cacheMode) {
  const startedAt = Date.now();
  if (cacheMode === 'cold') {
    await page.goto(origin + pagePath, { waitUntil: 'domcontentloaded', timeout: 30000 });
  } else {
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
  }
  await page.waitForFunction(() => document.body.hasAttribute('data-react-shell-ready'), null, { timeout: 20000 });
  await page.waitForFunction(() => !document.body.hasAttribute('data-booting'), null, { timeout: 25000 });
  if (role === 'business') {
    await page.waitForFunction(
      () => (window.__businessStartupEvents || []).some(event => event.stage === 'feed' && event.event === 'start'),
      null,
      { timeout: 15000 }
    );
  }
  await sleep(150);

  const result = await page.evaluate(roleName => {
    const nav = performance.getEntriesByType('navigation')[0];
    const paints = performance.getEntriesByType('paint');
    const resources = performance.getEntriesByType('resource');
    const shell = performance.getEntriesByName('nargis-' + roleName + '-start-to-react-shell').at(-1);
    const legacy = performance.getEntriesByName('nargis-' + roleName + '-start-to-legacy-ready').at(-1);
    const lcp = performance.getEntriesByType('largest-contentful-paint').at(-1);
    const total = key => resources.reduce((sum, item) => sum + (Number(item[key]) || 0), 0);
    const isJs = item => /\.js(?:\?|$)/.test(item.name);
    const isCss = item => /\.css(?:\?|$)/.test(item.name);
    const slowestResources = [...resources]
      .sort((a, b) => b.duration - a.duration)
      .slice(0, 8)
      .map(item => ({
        asset: item.name.split('/').pop().slice(0, 110),
        type: item.initiatorType,
        startMs: Number(item.startTime.toFixed(1)),
        durationMs: Number(item.duration.toFixed(1)),
        responseStartMs: Number(item.responseStart.toFixed(1)),
        responseEndMs: Number(item.responseEnd.toFixed(1)),
        transferBytes: Number(item.transferSize) || 0,
        encodedBytes: Number(item.encodedBodySize) || 0,
        renderBlockingStatus: item.renderBlockingStatus || null
      }));
    const cssResources = resources.filter(isCss);
    const jsResources = resources.filter(isJs);
    const tasks = window.__nargisLongTasks || [];
    const startupEvents = roleName === 'business' ? (window.__businessStartupEvents || []) : [];
    const eventAt = (stage, event) => startupEvents.find(item => item.stage === stage && item.event === event)?.at ?? null;
    const legacyReadyMark = performance.getEntriesByName('nargis-legacy-ready').at(-1);
    const legacyReadyAtMs = legacyReadyMark ? legacyReadyMark.startTime : null;
    const feedStartedAtMs = eventAt('feed', 'start');
    const termsEndedAtMs = eventAt('termsStatus', 'end');
    return {
      shellMs: shell ? shell.duration : null,
      legacyReadyMs: legacy ? legacy.duration : null,
      responseStartMs: nav ? nav.responseStart : null,
      domInteractiveMs: nav ? nav.domInteractive : null,
      domContentLoadedMs: nav ? nav.domContentLoadedEventEnd : null,
      loadMs: nav ? nav.loadEventEnd : null,
      fcpMs: paints.find(item => item.name === 'first-contentful-paint')?.startTime ?? null,
      lcpMs: lcp?.startTime ?? null,
      cssReadyMs: cssResources.length ? Math.max(...cssResources.map(item => item.responseEnd)) : null,
      jsReadyMs: jsResources.length ? Math.max(...jsResources.map(item => item.responseEnd)) : null,
      transferBytes: total('transferSize'),
      encodedBytes: total('encodedBodySize'),
      jsBytes: jsResources.reduce((sum, item) => sum + (Number(item.encodedBodySize) || 0), 0),
      cssBytes: cssResources.reduce((sum, item) => sum + (Number(item.encodedBodySize) || 0), 0),
      resourceCount: resources.length,
      longTaskCount: tasks.length,
      longTaskTotalMs: tasks.reduce((sum, value) => sum + value, 0),
      longTaskMaxMs: tasks.length ? Math.max(...tasks) : 0,
      businessStartupEvents: startupEvents,
      legacyReadyAtMs,
      feedStartedAtMs,
      legacyReadyToFeedStartMs: legacyReadyAtMs !== null && feedStartedAtMs !== null ? feedStartedAtMs - legacyReadyAtMs : null,
      termsEndedAtMs,
      termsEndToFeedStartMs: termsEndedAtMs !== null && feedStartedAtMs !== null ? feedStartedAtMs - termsEndedAtMs : null,
      slowestResources
    };
  }, role);
  result.wallMs = Date.now() - startedAt;
  result.cacheMode = cacheMode;
  assert.equal(typeof result.shellMs, 'number', role + ' shell timing missing (' + cacheMode + ')');
  assert.equal(typeof result.legacyReadyMs, 'number', role + ' legacy readiness timing missing (' + cacheMode + ')');
  return result;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function percentile(values, fraction) {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return null;
  const rank = Math.max(0, Math.ceil(fraction * sorted.length) - 1);
  return sorted[rank];
}

function summarize(samples, role, variant, cacheMode) {
  const keys = [
    'shellMs', 'legacyReadyMs', 'responseStartMs', 'domInteractiveMs',
    'domContentLoadedMs', 'loadMs', 'fcpMs', 'lcpMs', 'cssReadyMs',
    'jsReadyMs', 'transferBytes', 'encodedBytes', 'jsBytes', 'cssBytes',
    'resourceCount', 'longTaskCount', 'longTaskTotalMs', 'longTaskMaxMs',
    'legacyReadyAtMs', 'feedStartedAtMs', 'legacyReadyToFeedStartMs', 'termsEndedAtMs', 'termsEndToFeedStartMs', 'wallMs'
  ];
  const summary = { role, variant, cacheMode, iterations: samples.length };
  for (const key of keys) {
    const values = samples.map(sample => sample[key]).filter(value => typeof value === 'number' && Number.isFinite(value));
    summary[key] = values.length ? Number(median(values).toFixed(2)) : null;
    summary[key + 'P75'] = values.length ? Number(percentile(values, 0.75).toFixed(2)) : null;
    summary[key + 'P95'] = values.length ? Number(percentile(values, 0.95).toFixed(2)) : null;
    summary[key + 'Min'] = values.length ? Number(Math.min(...values).toFixed(2)) : null;
    summary[key + 'Max'] = values.length ? Number(Math.max(...values).toFixed(2)) : null;
  }
  summary.slowestResources = samples[0]?.slowestResources || [];
  return summary;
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
    const rawSamples = [];
    const variantServers = [
      ['main-baseline', baselineServer.origin],
      ['performance-branch', candidateServer.origin]
    ];
    for (const [role, pagePath] of selectedRoles) {
      const samplesByVariant = new Map(variantServers.map(([variant]) => [variant, { coldSamples: [], warmSamples: [] }]));
      // Use a seeded shuffle of a balanced schedule: exactly half the pairs
      // start with Main and half with the candidate, without a fixed periodic pattern.
      const executionOrder = [];
      const firstVariantSchedule = Array.from({ length: ITERATIONS }, (_, index) => index < ITERATIONS / 2 ? 0 : 1);
      let scheduleSeed = 2782026;
      for (let index = firstVariantSchedule.length - 1; index > 0; index--) {
        scheduleSeed = (scheduleSeed * 48271) % 2147483647;
        const swapIndex = scheduleSeed % (index + 1);
        [firstVariantSchedule[index], firstVariantSchedule[swapIndex]] = [firstVariantSchedule[swapIndex], firstVariantSchedule[index]];
      }
      for (let iteration = 0; iteration < ITERATIONS; iteration++) {
        const orderedVariants = firstVariantSchedule[iteration] === 0 ? variantServers : [...variantServers].reverse();
        for (const [position, [variant, origin]] of orderedVariants.entries()) {
          executionOrder.push({ iteration: iteration + 1, position: position + 1, variant });
          const { context, page } = await configurePage(browser, origin);
          try {
            samplesByVariant.get(variant).coldSamples.push(
              await measureNavigation(page, origin, role, pagePath, 'cold')
            );
            samplesByVariant.get(variant).warmSamples.push(
              await measureNavigation(page, origin, role, pagePath, 'warm')
            );
          } finally {
            await context.close();
          }
        }
      }
      for (const [variant] of variantServers) {
        const { coldSamples, warmSamples } = samplesByVariant.get(variant);
        rows.push(summarize(coldSamples, role, variant, 'cold'));
        rows.push(summarize(warmSamples, role, variant, 'warm'));
        rawSamples.push({ role, variant, coldSamples, warmSamples });
      }
      rawSamples.push({ role, pairedExecutionOrder: executionOrder });
    }

    const comparisons = selectedRoles.flatMap(([role]) => ['cold', 'warm'].map(cacheMode => {
      const before = rows.find(row => row.role === role && row.variant === 'main-baseline' && row.cacheMode === cacheMode);
      const after = rows.find(row => row.role === role && row.variant === 'performance-branch' && row.cacheMode === cacheMode);
      const delta = key => {
        if (typeof before[key] !== 'number' || typeof after[key] !== 'number' || before[key] === 0) return null;
        return Number((((after[key] - before[key]) / before[key]) * 100).toFixed(1));
      };
      return {
        role,
        cacheMode,
        baseline: before,
        candidate: after,
        changePercent: {
          shellMs: delta('shellMs'),
          legacyReadyMs: delta('legacyReadyMs'),
          fcpMs: delta('fcpMs'),
          lcpMs: delta('lcpMs'),
          transferBytes: delta('transferBytes'),
          jsBytes: delta('jsBytes'),
          cssBytes: delta('cssBytes'),
          cssReadyMs: delta('cssReadyMs'),
          jsReadyMs: delta('jsReadyMs'),
          longTaskTotalMs: delta('longTaskTotalMs')
        }
      };
    }));

    const report = {
      generatedAt: new Date().toISOString(),
      environment: {
        viewport: '360x800',
        network: 'simulated 4G: 80ms RTT, 200 KiB/s down, 94 KiB/s up',
        cpu: '4x slowdown',
        iterationsPerRoleVariantCacheMode: ITERATIONS,
        coldSamplesPerRoleVariant: ITERATIONS,
        warmSamplesPerRoleVariant: ITERATIONS,
        firstPositionCounts: { mainBaseline: ITERATIONS / 2, performanceBranch: ITERATIONS / 2 },
        comparisonOrder: 'paired and interleaved; seeded shuffled schedule with equal first-position counts for Main and candidate',
        cacheModes: ['cold', 'warm'],
        backend: 'Supabase and external font requests blocked; frontend startup only',
        serverCache: 'HTML no-store; /build assets, content-hashed JS/CSS/fonts, and version-query JS/CSS/fonts immutable; other assets no-store',
        statistics: 'median, p75, p95, min, max',
        roleFilter: process.env.NARGIS_PERF_ROLE || 'all'
      },
      rows,
      comparisons,
      rawSamples
    };
    const output = path.join(process.env.GITHUB_WORKSPACE || process.cwd(), 'nargis-performance-comparison.json');
    fs.writeFileSync(output, JSON.stringify(report, null, 2));
    for (const item of comparisons) {
      process.stdout.write('PERF BEFORE AFTER ' + JSON.stringify({
        role: item.role,
        cacheMode: item.cacheMode,
        beforeShellMs: item.baseline.shellMs,
        afterShellMs: item.candidate.shellMs,
        shellChangePercent: item.changePercent.shellMs,
        beforeLegacyMs: item.baseline.legacyReadyMs,
        afterLegacyMs: item.candidate.legacyReadyMs,
        legacyChangePercent: item.changePercent.legacyReadyMs,
        beforeTransferBytes: item.baseline.transferBytes,
        afterTransferBytes: item.candidate.transferBytes,
        transferChangePercent: item.changePercent.transferBytes,
        beforeCssBytes: item.baseline.cssBytes,
        afterCssBytes: item.candidate.cssBytes,
        cssChangePercent: item.changePercent.cssBytes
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
