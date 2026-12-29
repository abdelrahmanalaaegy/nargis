'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { brotliCompressSync, gzipSync } = require('node:zlib');
const { chromium } = require('playwright');

let origin = '';
const dist = path.resolve(process.cwd(), 'dist');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function mime(file) {
  const ext = path.extname(file).toLowerCase();
  return ({
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.json': 'application/json', '.webmanifest': 'application/manifest+json'
  })[ext] || 'application/octet-stream';
}
const server = http.createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, origin).pathname); }
  catch { res.writeHead(400).end(); return; }
  if (pathname === '/') pathname = '/index.html';
  const file = path.resolve(dist, '.' + pathname);
  if (file !== dist && !file.startsWith(dist + path.sep)) { res.writeHead(403).end(); return; }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end('Not found'); return; }
  const contentType = mime(file);
    const compressible = contentType.startsWith('text/') || contentType.startsWith('application/javascript') || contentType.startsWith('application/json') || contentType.startsWith('application/manifest+json') || contentType === 'image/svg+xml';
  const accepted = String(req.headers['accept-encoding'] || '');
  let body = fs.readFileSync(file), contentEncoding = '';
  // Match Cloudflare Pages text compression instead of timing raw assets over simulated 4G.
    if (compressible && accepted.split(',').some(value => value.trim().split(';')[0] === 'br')) {
    body = brotliCompressSync(body); contentEncoding = 'br';
    } else if (compressible && accepted.split(',').some(value => value.trim().split(';')[0] === 'gzip')) {
    body = gzipSync(body); contentEncoding = 'gzip';
  }
    const extension = path.extname(pathname).toLowerCase();
    const hashedAsset = /-[A-Za-z0-9_-]{8,}$/.test(path.basename(pathname, extension)) && ['.js', '.css', '.woff', '.woff2'].includes(extension);
    const versionedLegacyAsset = /[?&]v=[0-9a-f]{16}/i.test(req.url) && ['.js', '.css', '.woff', '.woff2'].includes(extension);
  const immutableAsset = pathname.startsWith('/build/') || hashedAsset || versionedLegacyAsset;
  const headers = {
    'content-type': contentType, 'content-length': body.length,
    'cache-control': immutableAsset ? 'public, max-age=31536000, immutable' : 'no-store',
    'access-control-allow-origin': '*', 'vary': 'Accept-Encoding'
  };
  if (contentEncoding) headers['content-encoding'] = contentEncoding;
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
});
async function waitForServer() {
  assert.ok(fs.existsSync(path.join(dist, 'index.html')), 'built dist directory must exist');
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      origin = 'http://127.0.0.1:' + server.address().port;
      resolve();
    });
  });
}

async function inspectRole(browser, role, path) {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 80, downloadThroughput: 200 * 1024, uploadThroughput: 94 * 1024, connectionType: 'cellular4g' });
  const requested = [];
  let residentData = null;
  page.on('request', request => requested.push(new URL(request.url()).pathname));
  await page.addInitScript(() => {
    window.__nargisLongTasks = [];
    window.__nargisRolePerfMarks = {};
    try {
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) window.__nargisLongTasks.push(entry.duration);
      }).observe({ type: 'longtask', buffered: true });
    } catch {}
    const role = location.pathname === '/business.html' ? 'business' : location.pathname === '/control.html' ? 'control' : 'resident';
    const selectors = { resident: '.resident-category-grid .resident-category:not(.resident-category-skeleton)', business: '.owned-business', control: '.control-live-total' };
    const markVisible = () => {
      if (!window.__nargisRolePerfMarks[role] && document.querySelector(selectors[role])) window.__nargisRolePerfMarks[role] = performance.now();
    };
    new MutationObserver(markVisible).observe(document, { childList: true, subtree: true });
    markVisible();
    if (role === 'resident') {
      let homeFeed, visibleSections;
      Object.defineProperty(window, 'nargisHomeFeed', { configurable: true, get() { return homeFeed; }, set() {
        homeFeed = async () => {
          window.__residentFeedStartedAt = performance.now();
          await new Promise(resolve => setTimeout(resolve, 350));
          window.__residentFeedResolvedAt = performance.now();
          return { rows: [], demo: false };
        };
      }});
      Object.defineProperty(window, 'nargisVisibleSectionIds', { configurable: true, get() { return visibleSections; }, set(value) {
        if (window.__residentSectionsMockInstalled) { visibleSections = value; return; }
        window.__residentSectionsMockInstalled = true;
        visibleSections = async () => {
          window.__residentSectionsStartedAt = performance.now();
          await new Promise(resolve => setTimeout(resolve, 350));
          window.__residentSectionsResolvedAt = performance.now();
          return ['services'];
        };
      }});
    }
    // Merchant route profiling is an authenticated-user scenario. Supply a local-only
    // synthetic session so the shell does not correctly redirect this test to #account.
    if (location.pathname === '/business.html') {
      localStorage.setItem('nargis-session-v2:tvjghotcgsdzafnkeudn', JSON.stringify({
        access_token: 'synthetic-role-performance-access',
        refresh_token: 'synthetic-role-performance-refresh',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: '00000000-0000-4000-8000-000000000093' }
      }));
    }
    // Record the real Business startup gates without changing application code.
    // The wrappers preserve each original function and record its async duration.
    const businessStartupEvents = window.__businessStartupEvents = [];
    for (const [globalName, stage] of [
      ['nargisMerchantSessionCheck', 'sessionCheck'],
      ['nargisMerchantTermsStatus', 'termsStatus']
    ]) {
      let original;
      Object.defineProperty(window, globalName, {
        configurable: true,
        get() { return original; },
        set(value) {
          if (typeof value !== 'function') { original = value; return; }
          original = async function (...args) {
            const startedAt = performance.now();
            businessStartupEvents.push({ stage, event: 'start', at: startedAt });
            try { return await value.apply(this, args); }
            finally { businessStartupEvents.push({ stage, event: 'end', at: performance.now() }); }
          };
        }
      });
    }
    // Intercept the real role-feed function at assignment time. This keeps the
    // React rendering measurement deterministic without contacting any backend.
    let feed;
    let businessFeedCalls = Number(sessionStorage.getItem('__nargisBusinessFeedCalls') || '0');
    Object.defineProperty(window, 'nargisRoleHomeFeed', {
      configurable: true,
      get() { return feed; },
      set(value) {
        feed = async roleName => {
          if (roleName === 'business') {
            businessFeedCalls += 1;
            sessionStorage.setItem('__nargisBusinessFeedCalls', String(businessFeedCalls));
            window.__businessFeedStartedAt = performance.now();
            await new Promise(resolve => setTimeout(resolve, businessFeedCalls > 1 ? 3000 : 350));
            const result = { state: 'ready', businesses: [{ id: '11111111-1111-4111-8111-111111111111', name: 'نشاط تجريبي للاختبار', status: 'approved', paused: false, area: 'الحي الأول', category: 'مطاعم' }] };
            window.__businessFeedResolvedAt = performance.now();
            return result;
          }
          if (roleName !== 'control') return value(roleName);
          window.__adminFeedCalls = (window.__adminFeedCalls || 0) + 1;
          window.__adminFeedStartedAt = performance.now();
          await new Promise(resolve => setTimeout(resolve, 350));
          const result = {
            state: 'ready',
            total: 4,
            queue: { businesses: 2, catalog_items: 0, offers: 1, community_posts: 0, request_replies: 0, business_verifications: 0, reports: 1, moderation_appeals: 0, account_requests: 0, entity_photos: 0 }
          };
          window.__adminFeedResolvedAt = performance.now();
          return result;
        };
      }
    });
    let broadcastRead,smartAdsRead,merchantAdsRead;
    Object.defineProperty(window,'nargisBroadcastRead',{configurable:true,get(){return broadcastRead;},set(){broadcastRead=async()=>{
      window.__broadcastFeedCalls=(window.__broadcastFeedCalls||0)+1;window.__broadcastFeedStartedAt=performance.now();
      await new Promise(resolve=>setTimeout(resolve,350));window.__broadcastFeedResolvedAt=performance.now();
      return {state:'ready',categories:[],history:[],permissions:{can_manage:true,can_send:true,members:[]},stats:[]};
    }}});
    Object.defineProperty(window,'nargisMerchantAdsV2Read',{configurable:true,get(){return merchantAdsRead;},set(){merchantAdsRead=async()=>{
      window.__merchantAdsReadCalls=(window.__merchantAdsReadCalls||0)+1;window.__merchantAdsReadStartedAt=performance.now();
      await new Promise(resolve=>setTimeout(resolve,350));window.__merchantAdsReadResolvedAt=performance.now();
      return {state:'ready',requests:[],form:{wallet:'',placements:[]},legacyRequests:[]};
    }}});
    Object.defineProperty(window,'nargisSmartAdAdminRead',{configurable:true,get(){return smartAdsRead;},set(){smartAdsRead=async()=>{
      window.__smartAdsFeedCalls=(window.__smartAdsFeedCalls||0)+1;window.__smartAdsFeedStartedAt=performance.now();
      await new Promise(resolve=>setTimeout(resolve,350));window.__smartAdsFeedResolvedAt=performance.now();
      return {state:'ready',rows:[],stats:[]};
    }}});
  });
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname.includes('googleapis.com') || url.hostname.includes('gstatic.com')) return route.abort();
    if (url.hostname.endsWith('.supabase.co')) {
      if (url.pathname === '/rest/v1/rpc/merchant_terms_status_v1' && route.request().method() === 'POST') {
        return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' }, body: JSON.stringify({ state: 'accepted', version: '2026-12-27-v1', terms: ['شروط اختبارية'], effective_at: '2026-12-27T00:00:00.000Z', grace_deadline: '2027-01-10T00:00:00.000Z', accepted_at: '2026-12-27T00:00:00.000Z' }) });
      }
      return route.abort();
    }
    return route.continue();
  });

  await page.coverage.startCSSCoverage({ resetOnNavigation: false });
  try {
    await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
    const roleEntryLoaded = requested.some(url => url.includes('/build/'+role+'-') && url.endsWith('.js'));
    assert.equal(roleEntryLoaded, true, role+' HTML must load its dedicated React entry chunk');
    await page.waitForFunction(() => document.body.hasAttribute('data-react-shell-ready'), null, { timeout: 10000 });
    await page.waitForFunction(() => document.body.dataset.appRole && !document.body.hasAttribute('data-booting'), null, { timeout: 15000 });
    const activeRoleRoutesLoaded = requested.some(url => url.includes('/build/'+role+'-routes-') && url.endsWith('.js'));
    assert.equal(activeRoleRoutesLoaded, true, role+' route module must load for its own application');
    for (const otherRole of ['resident','business','control'].filter(value => value !== role)) {
      assert.equal(requested.some(url => url.includes('/build/'+otherRole+'-routes-') && url.endsWith('.js')), false, otherRole+' route module must not load in '+role);
    }

    let residentHomeChunkLoaded = null;
    let smartNavigationUiLoaded = null;
    let businessHomeChunkLoaded = null;
    let controlHomeChunkLoaded = null;
    let residentDirectoryLoadedBeforeRoute = null;
    let residentDirectoryLoadedOnRoute = null;
    let residentStoreLoadedBeforeRoute = null;
    let residentStoreLoadedOnRoute = null;
    if (role === 'resident') {
      await page.waitForSelector('.resident-home', { timeout: 10000 });
      await page.waitForFunction(() => typeof window.__nargisRolePerfMarks.resident === 'number', null, { timeout: 10000 });
      residentData = await page.evaluate(() => ({
        sectionsStartedAt: window.__residentSectionsStartedAt,
        sectionsResolvedAt: window.__residentSectionsResolvedAt,
        feedStartedAt: window.__residentFeedStartedAt,
        feedResolvedAt: window.__residentFeedResolvedAt,
        dataVisibleAt: window.__nargisRolePerfMarks.resident,
        pageLoadToDataVisibleMs: Number(window.__nargisRolePerfMarks.resident.toFixed(1)),
        sectionsToVisibleMs: Number((window.__nargisRolePerfMarks.resident - window.__residentSectionsStartedAt).toFixed(1)),
        feedToVisibleMs: Number((window.__nargisRolePerfMarks.resident - window.__residentFeedStartedAt).toFixed(1)),
        longTaskCount: (window.__nargisLongTasks || []).length,
        longTaskTotalMs: Number((window.__nargisLongTasks || []).reduce((sum, value) => sum + value, 0).toFixed(1)),
        longTaskMaxMs: Number(Math.max(0, ...(window.__nargisLongTasks || [])).toFixed(1))
      }));
      residentData.primaryDataThresholdMs = 3000;
      residentData.primaryDataThresholdPassed = residentData.pageLoadToDataVisibleMs < residentData.primaryDataThresholdMs;
      process.stdout.write('PERF RESIDENT DATA ' + JSON.stringify(residentData) + '\\n');
      const legacyHomeAdsChunkLoaded = requested.some(url => url.includes('smart-navigation') && url.endsWith('.js'));
      assert.equal(legacyHomeAdsChunkLoaded, false, 'legacy HomeAds code must not load on the resident home after SmartPlacement migration');
      const smartAdsUiLoaded = requested.some(url => url.includes('smart-ads-ui') && url.endsWith('.js'));
      assert.equal(smartAdsUiLoaded, true, 'resident SmartPlacement UI must load for the resident home');
      residentHomeChunkLoaded = requested.some(url => url.includes('resident-home-workspace') && url.endsWith('.js'));
      assert.equal(residentHomeChunkLoaded, true, 'resident home workspace must load for the resident application');
      residentStoreLoadedBeforeRoute = requested.some(url => url.includes('resident-store-workspace') && url.endsWith('.js'));
      assert.equal(residentStoreLoadedBeforeRoute, false, 'resident store workspace must wait until a store route opens');
      residentDirectoryLoadedBeforeRoute = requested.some(url => url.includes('resident-directory-workspace') && url.endsWith('.js'));
      assert.equal(residentDirectoryLoadedBeforeRoute, false, 'resident directory workspace must wait until its route opens');
    } else {
      await page.waitForSelector('.role-home', { timeout: 10000 });
      smartNavigationUiLoaded = requested.some(url => url.includes('smart-navigation') && url.endsWith('.js'));
      assert.equal(smartNavigationUiLoaded, false, 'resident navigation UI must not load in business or control');
      residentHomeChunkLoaded = requested.some(url => url.includes('resident-home-workspace') && url.endsWith('.js'));
      assert.equal(residentHomeChunkLoaded, false, 'resident home workspace must not load in business or control applications');
    }

    if (role === 'business') await page.waitForSelector('.owned-business', { timeout: 10000 });
    if (role === 'control') await page.waitForSelector('.control-live-total', { timeout: 10000 });
    await sleep(150);
    const initialCoverage = await page.coverage.stopCSSCoverage();
    await page.coverage.startCSSCoverage({ resetOnNavigation: false });
    const initialCss = initialCoverage.map(entry => {
      const used = entry.ranges.reduce((sum, range) => sum + range.end - range.start, 0);
      return { url: entry.url, bytes: Buffer.byteLength(entry.text), usedBytes: Math.round(used), unusedBytes: Math.max(0, Buffer.byteLength(entry.text) - Math.round(used)) };
    }).filter(entry => entry.bytes > 0);
    const initialCssBytes = initialCss.reduce((sum, entry) => sum + entry.bytes, 0);
    const initialCssUsedBytes = initialCss.reduce((sum, entry) => sum + entry.usedBytes, 0);

    let adminData = null;
    let businessData = null;
    let residentMaintenanceLoadedBeforeRoute = null;
    let residentMaintenanceLoadedOnRoute = null;
    let residentOffersLoadedBeforeRoute = null;
    let residentOffersLoadedOnRoute = null;
    let businessWorkspaceLoadedBeforeRoute = null;
    let businessWorkspaceLoadedOnRoute = null;
    if (role === 'resident') {
      residentMaintenanceLoadedBeforeRoute = requested.some(url => /resident-maintenance.*\.js$/.test(url));
      assert.equal(residentMaintenanceLoadedBeforeRoute, false, 'resident maintenance chunk must not load on the resident home route');
      await page.evaluate(() => {
        window.nargisVisibleSectionIds = async () => ['services'];
        location.hash = '#maintenance-ui';
      });
      await page.waitForSelector('[data-react-maintenance="true"]', { timeout: 10000 });
      residentMaintenanceLoadedOnRoute = requested.some(url => /resident-maintenance.*\.js$/.test(url));
      assert.equal(residentMaintenanceLoadedOnRoute, true, 'resident maintenance chunk must load only when the maintenance route opens');
      residentOffersLoadedBeforeRoute = requested.some(url => /resident-offers.*\.js$/.test(url));
      assert.equal(residentOffersLoadedBeforeRoute, false, 'resident offers chunk must not load before the offers route opens');
      await page.evaluate(() => { location.hash = '#offers-ui'; });
      await page.waitForSelector('.resident-offers', { timeout: 10000 });
      residentOffersLoadedOnRoute = requested.some(url => /resident-offers.*\.js$/.test(url));
      assert.equal(residentOffersLoadedOnRoute, true, 'resident offers chunk must load when the offers route opens');
    }

    if (role === 'business') {
      await page.waitForSelector('.owned-business', { timeout: 10000 });
      businessData = await page.evaluate(() => { const nav=document.querySelector('#nav'); return { feedStartedAt: window.__businessFeedStartedAt, feedResolvedAt: window.__businessFeedResolvedAt, dataVisibleAt: window.__nargisRolePerfMarks.business ?? performance.now(), longTasks: window.__nargisLongTasks || [], cardDisplay: getComputedStyle(document.querySelector('.owned-business')).display, bottomNavDisplay: nav?getComputedStyle(nav).display:'missing', navTargets: nav?[...nav.querySelectorAll('a')].map(a=>a.getAttribute('href')):[], addAction: document.querySelector('.merchant-page-heading>a')?.textContent?.trim() ?? null, scrollWidth: document.documentElement.scrollWidth, viewportWidth: innerWidth }; });
      businessData.feedToDataVisibleMs = Number((businessData.dataVisibleAt - businessData.feedStartedAt).toFixed(1));
      businessData.pageLoadToDataVisibleMs = Number(businessData.dataVisibleAt.toFixed(1));
      businessData.startupEvents = await page.evaluate(() => window.__businessStartupEvents || []);
      businessData.startupStageDurationsMs = Object.fromEntries(['sessionCheck', 'termsStatus'].map(stage => {
        const start = businessData.startupEvents.find(event => event.stage === stage && event.event === 'start');
        const end = businessData.startupEvents.find(event => event.stage === stage && event.event === 'end');
        return [stage, start && end ? Number((end.at - start.at).toFixed(1)) : null];
      }));
      businessData.longTaskCount = businessData.longTasks.length;
      businessData.longTaskTotalMs = Number(businessData.longTasks.reduce((sum,value)=>sum+value,0).toFixed(1));
      businessData.longTaskMaxMs = Number(Math.max(0,...businessData.longTasks).toFixed(1));
      delete businessData.longTasks;
      assert.equal(businessData.cardDisplay, 'grid', 'business activity must be a grid card at 360px');
      assert.equal(businessData.bottomNavDisplay, 'flex', 'merchant navigation must remain in the mobile bottom bar');
      for (const href of ['#growth','#notices','#account']) assert.ok(businessData.navTargets.includes(href), 'merchant action must be available in bottom navigation: ' + href);
      assert.equal(businessData.addAction, null, 'existing-activity home must not show a persistent add-activity action; additional activities are available from the account menu');
      assert.ok(businessData.scrollWidth <= businessData.viewportWidth + 2, 'business page must not overflow horizontally at 360px');
      businessData.primaryDataThresholdMs = 3000;
      businessData.primaryDataThresholdPassed = businessData.pageLoadToDataVisibleMs < businessData.primaryDataThresholdMs;
      process.stdout.write('PERF BUSINESS DATA ' + JSON.stringify(businessData) + '\\n');
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.owned-business', { timeout: 10000 });
      await page.waitForFunction(() => typeof window.__businessFeedStartedAt === 'number', null, { timeout: 10000 });
      const cachedFeedState = await page.evaluate(() => ({
        visible: Boolean(document.querySelector('.owned-business')),
        cardText: document.querySelector('.owned-business')?.textContent?.trim() || '',
        refreshResolvedAt: window.__businessFeedResolvedAt ?? null
      }));
      assert.equal(cachedFeedState.visible, true, 'last business activity feed must render from local cache after reload');
      assert.equal(cachedFeedState.refreshResolvedAt, null, 'cached activity must render before the background refresh completes');
      assert.ok(cachedFeedState.cardText.includes('نشاط تجريبي للاختبار'), 'cached activity content must remain unchanged');
      await page.waitForFunction(() => typeof window.__businessFeedResolvedAt === 'number', null, { timeout: 10000 });
      process.stdout.write('PERF BUSINESS STALE CACHE ' + JSON.stringify({ visibleBeforeRefresh: true, ttlMs: 300000, backgroundRefreshDelayMs: 3000 }) + '\\n');
      businessHomeChunkLoaded = requested.some(url => url.includes('business-home-workspace') && url.endsWith('.js'));
      controlHomeChunkLoaded = requested.some(url => url.includes('control-home-workspace') && url.endsWith('.js'));
      assert.equal(businessHomeChunkLoaded, true, 'business home workspace must load for the business application');
      assert.equal(controlHomeChunkLoaded, false, 'control home workspace must not load in the business application');
      businessWorkspaceLoadedBeforeRoute = requested.some(url => /business-workspace/.test(url));
      assert.equal(businessWorkspaceLoadedBeforeRoute, false, 'business workspace chunk must not load on the business home route');
      await page.evaluate(() => { location.hash = '#business/new'; });
      await page.waitForSelector('.business-form-page', { timeout: 10000 });
      businessWorkspaceLoadedOnRoute = requested.some(url => /business-workspace/.test(url));
      assert.equal(businessWorkspaceLoadedOnRoute, true, 'business workspace chunk must load when a business form route opens');
      await page.evaluate(() => { location.hash = '#manage/profile-check'; });
      await page.waitForSelector('.business-manage-page', { timeout: 10000 });
    }

    if (role === 'control') {
      controlHomeChunkLoaded = requested.some(url => url.includes('control-home-workspace') && url.endsWith('.js'));
      businessHomeChunkLoaded = requested.some(url => url.includes('business-home-workspace') && url.endsWith('.js'));
      assert.equal(controlHomeChunkLoaded, true, 'control home workspace must load for the control application');
      assert.equal(businessHomeChunkLoaded, false, 'business home workspace must not load in the control application');
      await page.waitForSelector('.control-live-total', { timeout: 10000 });
      const queueLayout = await page.evaluate(() => ({ display: getComputedStyle(document.querySelector('.control-queue-grid')).display, cardDisplay: getComputedStyle(document.querySelector('.control-queue')).display, scrollWidth: document.documentElement.scrollWidth, viewportWidth: innerWidth }));
      assert.equal(queueLayout.display, 'grid', 'admin moderation queue must be a grid at 360px');
      assert.equal(queueLayout.cardDisplay, 'grid', 'admin moderation items must be separate cards at 360px');
      assert.ok(queueLayout.scrollWidth <= queueLayout.viewportWidth + 2, 'admin page must not overflow horizontally at 360px');
      adminData = await page.evaluate(() => ({
        feedStartedAt: window.__adminFeedStartedAt,
        feedResolvedAt: window.__adminFeedResolvedAt,
        dataVisibleAt: window.__nargisRolePerfMarks.control ?? performance.now(),
        longTasks: window.__nargisLongTasks || [],
        visibleTotal: document.querySelector('.control-live-total b')?.textContent || null,
        visibleQueueCards: document.querySelectorAll('.control-queue-grid .control-queue').length,
        openAction: document.querySelector('.control-queue-open')?.textContent?.trim(),
        openActionWhiteSpace: getComputedStyle(document.querySelector('.control-queue-open')).whiteSpace
      }));
      assert.equal(adminData.visibleTotal, '٤', 'admin summary should render the returned queue total');
      assert.equal(adminData.visibleQueueCards, 3, 'only the three admin moderation queues with positive pending counts should render; zero-count queues must stay hidden');
       assert.equal(adminData.openAction, 'فتح القائمة', 'each queue card must expose its open action');
       assert.equal(adminData.openActionWhiteSpace, 'nowrap', 'the open action must not wrap on mobile');
      assert.ok(adminData.feedStartedAt > 0 && adminData.feedResolvedAt >= adminData.feedStartedAt, 'admin feed timing should be captured');
      adminData.feedToDataVisibleMs = Number((adminData.dataVisibleAt - adminData.feedStartedAt).toFixed(1));
      adminData.pageLoadToDataVisibleMs = Number(adminData.dataVisibleAt.toFixed(1));
      adminData.longTaskCount = adminData.longTasks.length;
      adminData.longTaskTotalMs = Number(adminData.longTasks.reduce((sum,value)=>sum+value,0).toFixed(1));
      adminData.longTaskMaxMs = Number(Math.max(0,...adminData.longTasks).toFixed(1));
      delete adminData.longTasks;
      adminData.feedExecutionMs = Number((adminData.feedResolvedAt - adminData.feedStartedAt).toFixed(1));
      assert.ok(adminData.feedToDataVisibleMs >= 300, 'admin data timing must include the controlled 350ms feed delay');
      assert.ok(adminData.feedToDataVisibleMs < 5000, 'admin data should render promptly');
      adminData.primaryDataThresholdMs = 3000;
      adminData.primaryDataThresholdPassed = adminData.pageLoadToDataVisibleMs < adminData.primaryDataThresholdMs;
       const repeatedOpenTimes=[];
       for(let visit=0;visit<20;visit++){
         const started=Date.now();
         await page.evaluate(()=>{location.hash='#account'});
         await page.waitForSelector('.control-live-total',{state:'detached',timeout:1000});
         await sleep(60);
         await page.evaluate(()=>{location.hash='#admin-center'});
         await page.waitForSelector('.control-live-total',{timeout:1500});
         repeatedOpenTimes.push(Date.now()-started);
       }
       const repeatedOpen=await page.evaluate(()=>({feedCalls:window.__adminFeedCalls||0,total:document.querySelector('.control-live-total b')?.textContent||null,queueCards:document.querySelectorAll('.control-queue-grid .control-queue').length}));
       assert.equal(repeatedOpen.feedCalls,21,'initial admin load plus 20 returns must each trigger a background refresh');
       assert.equal(repeatedOpen.total,'٤','cached admin summary remains available after every return');
       assert.equal(repeatedOpen.queueCards,3,'cached moderation queue keeps only the three queues with positive pending counts after every return');
       assert.ok(Math.max(...repeatedOpenTimes)<1500,'each cached return must avoid a second data wait: '+JSON.stringify(repeatedOpenTimes));
       adminData.repeatedOpenMaxMs=Math.max(...repeatedOpenTimes);
       adminData.repeatedOpenFeedCalls=repeatedOpen.feedCalls;
       await page.evaluate(()=>{window.__broadcastRouteStartedAt=performance.now();location.hash='#broadcast-admin'});
       await page.waitForSelector('.smart-campaign-editor',{timeout:10000});
       const broadcastTiming=await page.evaluate(()=>({routeStarted:window.__broadcastRouteStartedAt,started:window.__broadcastFeedStartedAt,resolved:window.__broadcastFeedResolvedAt,visible:performance.now(),calls:window.__broadcastFeedCalls||0}));
       broadcastTiming.pageLoadToDataVisibleMs=Number((broadcastTiming.visible-broadcastTiming.routeStarted).toFixed(1));
       broadcastTiming.feedToDataVisibleMs=Number((broadcastTiming.visible-broadcastTiming.started).toFixed(1));
       assert.equal(broadcastTiming.calls,1,'notification center performs one bounded read load');
       assert.ok(broadcastTiming.pageLoadToDataVisibleMs<3000,'notification center data must render within 3 seconds: '+broadcastTiming.pageLoadToDataVisibleMs);
       await page.evaluate(()=>{location.hash='#admin-center'});
       await page.waitForSelector('.control-live-total',{timeout:5000});
       await page.evaluate(()=>{window.__smartAdsRouteStartedAt=performance.now();location.hash='#ads-admin'});
       await page.waitForSelector('.admin-merchant-ads-v2 .admin-merchant-ads-tabs',{timeout:10000});
       // The install prompt is a real modal and correctly blocks background clicks.
       // Dismiss it in this isolated route-profiling fixture before testing the ads tabs.
       await page.locator('dialog.install-offer[open]').evaluateAll(dialogs=>dialogs.forEach(dialog=>dialog.close()));
       await page.locator('.admin-merchant-ads-tabs button').nth(2).click();
       await page.waitForSelector('.studio-summary',{timeout:10000});
       const smartAdsTiming=await page.evaluate(()=>({routeStarted:window.__smartAdsRouteStartedAt,started:window.__smartAdsFeedStartedAt,resolved:window.__smartAdsFeedResolvedAt,visible:performance.now(),calls:window.__smartAdsFeedCalls||0}));
       smartAdsTiming.pageLoadToDataVisibleMs=Number((smartAdsTiming.visible-smartAdsTiming.routeStarted).toFixed(1));
       smartAdsTiming.feedToDataVisibleMs=Number((smartAdsTiming.visible-smartAdsTiming.started).toFixed(1));
       assert.equal(smartAdsTiming.calls,1,'smart ads center performs one bounded read load');
       assert.ok(smartAdsTiming.pageLoadToDataVisibleMs<3000,'smart ads data must render within 3 seconds: '+smartAdsTiming.pageLoadToDataVisibleMs);
       adminData.broadcastPageLoadMs=broadcastTiming.pageLoadToDataVisibleMs;
       adminData.smartAdsPageLoadMs=smartAdsTiming.pageLoadToDataVisibleMs;
    }

    await sleep(150);
    const coverage = await page.coverage.stopCSSCoverage();
    const css = coverage.map(entry => {
      const used = entry.ranges.reduce((sum, range) => sum + range.end - range.start, 0);
      return { url: entry.url, bytes: Buffer.byteLength(entry.text), usedBytes: Math.round(used), unusedBytes: Math.max(0, Buffer.byteLength(entry.text) - Math.round(used)) };
    }).filter(entry => entry.bytes > 0);
    const totalBytes = css.reduce((sum, entry) => sum + entry.bytes, 0);
    const usedBytes = css.reduce((sum, entry) => sum + entry.usedBytes, 0);
    let residentDiscoveryCssLoadedOnRoute = null;
    if (role === 'resident') {
      await page.evaluate(() => { location.hash = '#directory-ui'; });
      await page.waitForSelector('.resident-directory', { timeout: 10000 });
      await page.waitForSelector('.resident-directory', { timeout: 10000 });
      residentDirectoryLoadedOnRoute = requested.some(url => url.includes('resident-directory-workspace') && url.endsWith('.js'));
      assert.equal(residentDirectoryLoadedOnRoute, true, 'resident directory workspace must load when its route opens');
      const storeChunkRequest = page.waitForRequest(request => request.url().includes('resident-store-workspace') && request.url().endsWith('.js'));
      await page.evaluate(() => { location.hash = '#store/11111111-1111-4111-8111-111111111111'; });
      await storeChunkRequest;
      residentStoreLoadedOnRoute = requested.some(url => url.includes('resident-store-workspace') && url.endsWith('.js'));
      assert.equal(residentStoreLoadedOnRoute, true, 'resident store workspace must load when a store route opens');
      residentDiscoveryCssLoadedOnRoute = requested.some(url => /resident-discovery-v2/.test(url));
      assert.equal(residentDiscoveryCssLoadedOnRoute, true, 'directory CSS must load when the directory route opens');
    }
    const jsResources = await page.evaluate(() => performance.getEntriesByType('resource')
      .filter(entry => entry.initiatorType === 'script' || /\.js(?:\?|$)/.test(entry.name))
      .map(entry => ({ name: new URL(entry.name).pathname, transferSize: entry.transferSize || 0, durationMs: Number(entry.duration.toFixed(1)) })));
    assert.equal(requested.some(url => /supabase\.co/.test(url)), false, 'browser profiling must not contact any Supabase host');
    const result = {
      role,
      initialCssFiles: initialCss.length,
      initialCssBytes,
      initialCssUsedBytes,
      initialCssUnusedBytes: Math.max(0, initialCssBytes - initialCssUsedBytes),
      initialCssByFile: initialCss.map(({ url, bytes, usedBytes, unusedBytes }) => ({ file: new URL(url).pathname.split('/').pop(), bytes, usedBytes, unusedBytes })),
      cssFiles: css.length,
      cssBytes: totalBytes,
      cssUsedBytes: usedBytes,
      cssUnusedBytes: Math.max(0, totalBytes - usedBytes),
      cssByFile: css.map(({ url, bytes, usedBytes, unusedBytes }) => ({ file: new URL(url).pathname.split('/').pop(), bytes, usedBytes, unusedBytes })),
      jsResources,
      residentDiscoveryCssLoadedOnRoute,
      residentDirectoryLoadedBeforeRoute,
      residentDirectoryLoadedOnRoute,
      residentStoreLoadedBeforeRoute,
      residentStoreLoadedOnRoute,
      residentMaintenanceLoadedBeforeRoute,
      residentMaintenanceLoadedOnRoute,
      residentOffersLoadedBeforeRoute,
      residentOffersLoadedOnRoute,
      residentHomeChunkLoaded,
      roleEntryLoaded,
      smartNavigationUiLoaded,
      businessHomeChunkLoaded,
      controlHomeChunkLoaded,
      businessWorkspaceLoadedBeforeRoute,
      businessWorkspaceLoadedOnRoute,
      residentData,
      businessData,
      adminData
    };
    process.stdout.write('PERF ROLE ' + JSON.stringify(result) + '\n');
    return result;
  } finally {
    await context.close();
  }
}

(async () => {
  let browser;
  try {
    await waitForServer();
    browser = await chromium.launch({ headless: true });
    const results = [];
    for (const [role, path] of [
      ['resident', '/index.html'],
      ['business', '/business.html'],
      ['control', '/control.html']
    ]) results.push(await inspectRole(browser, role, path));
    const control = results.find(result => result.role === 'control');
    assert.ok(control.adminData.feedToDataVisibleMs >= 300, 'admin startup measurement must reach visible data, not only the React shell');
    const thresholdBreaches = results.flatMap(result => {
      const metrics = result.residentData || result.businessData || result.adminData;
      return metrics && metrics.primaryDataThresholdPassed === false
        ? [{ role: result.role, observedMs: metrics.pageLoadToDataVisibleMs, thresholdMs: metrics.primaryDataThresholdMs }]
        : [];
    });
    process.stdout.write('PERF PRIMARY DATA THRESHOLDS ' + JSON.stringify({ passed: thresholdBreaches.length === 0, breaches: thresholdBreaches }) + '\n');
    process.stdout.write('PERF ROLE SUMMARY ' + JSON.stringify(results.map(({ role, initialCssBytes, initialCssUsedBytes, initialCssUnusedBytes, cssBytes, cssUsedBytes, cssUnusedBytes }) => ({ role, initialCssBytes, initialCssUsedBytes, initialCssUnusedBytes, cssBytes, cssUsedBytes, cssUnusedBytes }))) + '\n');
    if (thresholdBreaches.length) process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => {
  process.stderr.write((error && error.stack) || String(error));
  process.exitCode = 1;
});
