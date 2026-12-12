'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

const origin = 'http://127.0.0.1:4174';
const stagingHost = 'tvjghotcgsdzafnkeudn.supabase.co';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', '4174', '--strictPort'], {
  stdio: 'ignore',
  env: process.env
});

async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      const response = await fetch(origin);
      if (response.ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error('Vite preview did not become ready');
}

function corsHeaders() {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
    'access-control-allow-headers': '*',
    'access-control-max-age': '86400'
  };
}

async function reply(route, status, data) {
  await route.fulfill({
    status,
    contentType: 'application/json',
    headers: corsHeaders(),
    body: data === null ? '' : JSON.stringify(data)
  });
}

async function makeBrowser() {
  return chromium.launch({ headless: true });
}

async function residentRecovery(browser) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.addInitScript(() => {
    localStorage.setItem('nargis-session-v2', JSON.stringify({
      access_token: 'expired-access-token',
      refresh_token: 'expired-refresh-token',
      expires_at: 1,
      user: { id: 'resident-test-user' }
    }));
  });
  const page = await context.newPage();
  const scenario = { failSections: 0, failBusinesses: 0 };
  const observed = {
    refreshCalls: 0,
    refreshFinishedAt: 0,
    publicReads: [],
    publicAttempts: [],
    homeRequests: [],
    forbiddenHosts: [],
    failedRefreshStatus: 0,
    sectionsFailures: 0,
    businessFailures: 0
  };

  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname.includes('googleapis.com') || url.hostname.includes('gstatic.com')) return route.abort();
    if (!url.hostname.endsWith('.supabase.co')) return route.continue();
    if (url.hostname !== stagingHost) {
      observed.forbiddenHosts.push(url.hostname);
      return route.abort();
    }
    if (request.method() === 'OPTIONS') return reply(route, 204, null);

    const path = url.pathname;
    const homeRead = (path === '/rest/v1/app_sections' && url.searchParams.get('select') === 'id' && url.searchParams.get('is_enabled') === 'eq.true') || (path === '/rest/v1/businesses' && url.searchParams.get('limit') === '6') || path === '/rest/v1/rpc/business_rating_summaries' || (path === '/rest/v1/entity_photos' && url.searchParams.get('business_id')?.startsWith('in.')) || (path === '/rest/v1/ad_campaigns_v1' && url.searchParams.get('placements')?.includes('A01')) || path === '/rest/v1/rpc/ad_delivery_load_v2' || (path === '/rest/v1/home_ad_slots' && url.searchParams.get('limit') === '3');
    if (homeRead) observed.homeRequests.push(path);
    if (path === '/auth/v1/token' && url.searchParams.get('grant_type') === 'refresh_token') {
      observed.refreshCalls++;
      await sleep(4000);
      observed.failedRefreshStatus = 400;
      observed.refreshFinishedAt = Date.now();
      return reply(route, 400, { error: 'invalid_grant', message: 'Invalid Refresh Token' });
    }

    if (path === '/rest/v1/app_sections') {
      observed.publicAttempts.push('app_sections');
      if (scenario.failSections > 0) {
        scenario.failSections--;
        observed.sectionsFailures++;
        return reply(route, 503, { message: 'temporary section outage' });
      }
      observed.publicReads.push({ table: 'app_sections', authorization: request.headers().authorization || null, at: Date.now() });
      return reply(route, 200, [
        { id: 'shops' }, { id: 'services' }, { id: 'education' },
        { id: 'games' }, { id: 'requests' }, { id: 'offers' }
      ]);
    }

    if (path === '/rest/v1/businesses' && url.searchParams.get('limit') === '6') {
      observed.publicAttempts.push('businesses');
      if (scenario.failBusinesses > 0) {
        scenario.failBusinesses--;
        observed.businessFailures++;
        return reply(route, 503, { message: 'temporary business directory outage' });
      }
      observed.publicReads.push({ table: 'businesses', authorization: request.headers().authorization || null, at: Date.now() });
      return reply(route, 200, [{
        id: '00000000-0000-4000-8000-000000000001',
        name: 'متجر اختبار التحميل',
        status: 'approved',
        category_id: 'shops',
        area_id: 'n1',
        public_phone: '01012345678'
      }]);
    }

    if (path.startsWith('/rest/v1/')) return reply(route, 200, []);
    if (path.startsWith('/auth/v1/')) return reply(route, 200, { id: 'resident-test-user' });
    return reply(route, 200, []);
  });

  try {
    await page.goto(origin + '/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof window.nargisUnreadV51 === 'function', null, { timeout: 15000 });

    // Force the same authenticated notification lookup used by the UI. It must fail
    // refreshing the expired session while public catalog reads continue independently.
    const refreshAttempt = page.evaluate(() => window.nargisUnreadV51().catch(() => false));
    await page.waitForSelector('.resident-business-card', { timeout: 15000 });
    await page.waitForFunction(() => document.querySelectorAll('.resident-category-grid button').length > 0, null, { timeout: 10000 });

    assert.ok(observed.publicReads.some(x => x.table === 'app_sections'), 'public sections GET should succeed with expired session');
    assert.ok(observed.publicReads.some(x => x.table === 'businesses'), 'public businesses GET should succeed with expired session');
    assert.ok(observed.publicReads.every(x => x.authorization === null), 'public GETs must not send a Bearer token');
    await sleep(700); // allow visible-card photo batching and the home ad catalogue to settle
    const coldHomeRequests = observed.homeRequests.slice();
    assert.ok(coldHomeRequests.length <= 6, 'cold home must stay within six home-data requests: '+coldHomeRequests.join(', '));
    assert.equal(new Set(coldHomeRequests).size, coldHomeRequests.length, 'each home-data endpoint should be requested at most once');
    const attemptsBeforeTabSwitch = observed.publicAttempts.length;
    const homeReadsBeforeTabSwitch = observed.homeRequests.length;
    await page.evaluate(() => { location.hash = '#directory-ui'; });
    await page.waitForSelector('.resident-directory', { timeout: 10000 });
    await page.evaluate(() => { location.hash = '#home'; });
    await page.waitForSelector('.resident-home', { timeout: 10000 });
    await page.waitForFunction(() => document.querySelectorAll('.resident-category-grid button').length > 0, null, { timeout: 5000 });
    assert.equal(await page.locator('.resident-category-skeleton').count(), 0, 'repeat visit must paint cached category tiles without skeletons');
    await sleep(250);
    assert.equal(observed.publicAttempts.length, attemptsBeforeTabSwitch, 'switching to the directory and back within 60 seconds must issue zero section/home-feed requests: '+observed.publicAttempts.join(','));
    assert.equal(observed.homeRequests.length, homeReadsBeforeTabSwitch, 'switching tabs within 60 seconds must issue zero home feed, section, photo, rating or ads requests');
    // Focus within 60 seconds must not trigger another public-data request.
    const attemptsBeforeResume = observed.publicAttempts.length;
    const homeReadsBeforeResume = observed.homeRequests.length;
    await page.evaluate(() => { window.dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')); });
    await sleep(200);
    assert.equal(observed.publicAttempts.length, attemptsBeforeResume, 'resume within 60 seconds must issue zero public requests');
    assert.equal(observed.homeRequests.length, homeReadsBeforeResume, 'resume within 60 seconds must issue zero home feed, section, photo, rating or ads requests: '+observed.homeRequests.slice(homeReadsBeforeResume).join(','));

    const publicSuccessAt = Math.max(...observed.publicReads.map(x => x.at));
    await refreshAttempt;
    await sleep(1000); // wait for the one-time auth-change listeners to reload the new identity
    assert.ok(observed.refreshCalls >= 1, 'test must exercise failed refresh');
    assert.equal(observed.failedRefreshStatus, 400, 'refresh endpoint must reject the expired refresh token');
    assert.ok(publicSuccessAt < observed.refreshFinishedAt, 'public catalog must load before the failed refresh finishes');
    assert.deepEqual(observed.forbiddenHosts, [], 'browser test must never contact Supabase Production or another host');
    scenario.failSections = 2;
    scenario.failBusinesses = 2;

    // Clear only the client cache and advance the clock beyond the resume throttle.
    // Two transient failures exercise the one-retry policy and preserve the last good UI.
    await page.evaluate(() => {
      window.dispatchEvent(new Event('nargis-auth-changed'));
      const realNow = Date.now;
      Date.now = () => realNow() + 61000;
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(() => document.querySelectorAll('.resident-load-error').length === 2, null, { timeout: 15000 });

    assert.equal(await page.locator('.resident-business-card').count(), 1, 'last successful business card must remain visible during a network failure');
    assert.ok(await page.locator('.resident-category-grid button').count() > 0, 'last successful sections must remain visible during a network failure');
    assert.equal(await page.locator('.resident-load-error button').count(), 2, 'both failed resources must expose a retry action');
    assert.equal(observed.sectionsFailures, 2, 'GET must retry one transient section failure');
    assert.equal(observed.businessFailures, 2, 'GET must retry one transient business failure');

    // Manual retry bypasses the fresh-cache fast path immediately.
    await page.locator('dialog.install-offer[open]').evaluateAll(dialogs => dialogs.forEach(dialog => dialog.close()));
    await page.locator('.resident-load-error button').first().click();
    await page.waitForFunction(() => document.querySelectorAll('.resident-load-error').length === 0, null, { timeout: 10000 });
    assert.equal(await page.locator('.resident-business-card').count(), 1, 'business cards must recover after retry');
    assert.ok(await page.locator('.resident-category-grid button').count() > 0, 'sections must recover after retry');
    assert.deepEqual(observed.forbiddenHosts, []);
    process.stdout.write('DATA BROWSER ' + JSON.stringify({
      scenario: 'resident-expired-session-public-read-network-retry',
      refreshCalls: observed.refreshCalls,
      publicReadsWithoutBearer: observed.publicReads.map(x => x.table),
      coldHomeRequests,
      coldHomeRequestCount: coldHomeRequests.length,
      publicAttempts: observed.publicAttempts,
      sectionsFailures: observed.sectionsFailures,
      businessFailures: observed.businessFailures,
      retainedPreviousData: true,
      retryRecovered: true
    }) + '\n');
  } finally {
    await context.close();
  }
}

async function residentColdHomeBudget(browser) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.addInitScript(() => {
    localStorage.setItem('nargis-session-v2', JSON.stringify({
      access_token: 'valid-resident-access-token',
      refresh_token: 'valid-resident-refresh-token',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id: 'resident-test-user' }
    }));
  });
  const page = await context.newPage();
  const requests = [];
  const forbiddenHosts = [];
  let authUserCalls = 0;
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname.includes('googleapis.com') || url.hostname.includes('gstatic.com')) return route.abort();
    if (!url.hostname.endsWith('.supabase.co')) return route.continue();
    if (url.hostname !== stagingHost) { forbiddenHosts.push(url.hostname); return route.abort(); }
    if (route.request().method() === 'OPTIONS') return reply(route, 204, null);
    const path = url.pathname;
    const homeRead = (path === '/rest/v1/app_sections' && url.searchParams.get('select') === 'id' && url.searchParams.get('is_enabled') === 'eq.true') ||
      (path === '/rest/v1/businesses' && url.searchParams.get('limit') === '6') ||
      path === '/rest/v1/rpc/business_rating_summaries' ||
      (path === '/rest/v1/entity_photos' && url.searchParams.get('business_id')?.startsWith('in.')) ||
      (path === '/rest/v1/ad_campaigns_v1' && url.searchParams.get('placements')?.includes('A01')) ||
      path === '/rest/v1/rpc/ad_delivery_load_v2' ||
      (path === '/rest/v1/home_ad_slots' && url.searchParams.get('limit') === '3');
    if (homeRead) requests.push(path);
    if (path === '/auth/v1/user') { authUserCalls++; return reply(route, 200, { id: 'resident-test-user', email: 'resident@example.invalid' }); }
    if (path === '/rest/v1/app_sections') return reply(route, 200, [
      { id: 'shops' }, { id: 'services' }, { id: 'education' }, { id: 'games' }, { id: 'requests' }, { id: 'offers' }
    ]);
    if (path === '/rest/v1/businesses' && url.searchParams.get('limit') === '6') return reply(route, 200, [{
      id: '00000000-0000-4000-8000-000000000001',
      name: 'متجر قياس الطلبات',
      status: 'approved',
      category_id: 'shops',
      area_id: 'n1',
      public_phone: '01012345678'
    }]);
    if (path === '/rest/v1/rpc/business_rating_summaries') return reply(route, 200, []);
    if (path === '/rest/v1/entity_photos') return reply(route, 200, []);
    if (path === '/rest/v1/ad_campaigns_v1') return reply(route, 200, [{ id: 'campaign-1' }]);
    if (path === '/rest/v1/rpc/ad_delivery_load_v2') return reply(route, 200, []);
    if (path.startsWith('/rest/v1/')) return reply(route, 200, []);
    if (path.startsWith('/auth/v1/')) return reply(route, 200, { id: 'resident-test-user' });
    return reply(route, 200, []);
  });
  try {
    await page.goto(origin + '/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.resident-business-card', { timeout: 15000 });
    await page.waitForFunction(() => document.querySelectorAll('.resident-category-grid button').length > 0, null, { timeout: 10000 });
    await sleep(900);
    const coldHomeRequests = requests.slice();
    assert.ok(coldHomeRequests.length <= 5, 'authenticated cold home must stay within five home-data requests: ' + coldHomeRequests.join(','));
    assert.equal(new Set(coldHomeRequests).size, coldHomeRequests.length, 'authenticated cold home must request each data endpoint once: ' + coldHomeRequests.join(','));
    assert.ok(coldHomeRequests.includes('/rest/v1/app_sections'), 'sections are part of the cold home request budget');
    assert.ok(coldHomeRequests.includes('/rest/v1/businesses'), 'home feed is part of the cold home request budget');
    assert.ok(coldHomeRequests.includes('/rest/v1/rpc/business_rating_summaries'), 'rating summaries should be loaded once');
    assert.ok(coldHomeRequests.includes('/rest/v1/ad_campaigns_v1'), 'home ads catalogue should be loaded once');
    assert.ok(coldHomeRequests.includes('/rest/v1/rpc/ad_delivery_load_v2'), 'one delivery-load read should cover the bounded campaign set');
    assert.ok(!coldHomeRequests.includes('/rest/v1/home_ad_slots'), 'legacy HomeAds fallback must not issue a second ads request');
    assert.ok(authUserCalls <= 1, 'the session user endpoint should be verified at most once per session');
    assert.ok(coldHomeRequests.length + authUserCalls <= 6, 'cold home total including auth verification must not exceed six requests');
    const photoCallsBefore = requests.filter(path => path === '/rest/v1/entity_photos').length;
    const photoIds = ['00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000004'];
    await page.evaluate(async ids => {
      await Promise.all(ids.map(id => window.nargisApprovedBusinessPhoto(id)));
      await Promise.all(ids.map(id => window.nargisApprovedBusinessPhoto(id)));
    }, photoIds);
    const photoBatchRequests = requests.filter(path => path === '/rest/v1/entity_photos').length - photoCallsBefore;
    assert.equal(photoBatchRequests, 1, 'three photo IDs in one micro-batch must issue one request and cached repeats must issue none');
    assert.deepEqual(forbiddenHosts, []);
    process.stdout.write('COLD HOME BUDGET ' + JSON.stringify({ requests: coldHomeRequests, homeDataRequestCount: coldHomeRequests.length, authUserCalls, totalRequests: coldHomeRequests.length + authUserCalls, photoBatchRequests }) + '\n');
  } finally {
    await context.close();
  }
}

async function businessStartup(browser) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.addInitScript(() => {
    localStorage.setItem('nargis-session-v2', JSON.stringify({
      access_token: 'valid-test-access-token',
      refresh_token: 'valid-test-refresh-token',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id: 'business-test-user' }
    }));
  });
  const page = await context.newPage();
  const timing = {
    userStartedAt: 0,
    userRespondedAt: 0,
    profileStartedAt: 0,
    businessesStartedAt: 0,
    profileRespondedAt: 0,
    businessesRespondedAt: 0,
    forbiddenHosts: []
  };

  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname.includes('googleapis.com') || url.hostname.includes('gstatic.com')) return route.abort();
    if (!url.hostname.endsWith('.supabase.co')) return route.continue();
    if (url.hostname !== stagingHost) {
      timing.forbiddenHosts.push(url.hostname);
      return route.abort();
    }
    if (request.method() === 'OPTIONS') return reply(route, 204, null);

    const path = url.pathname;
    if (path === '/auth/v1/user') {
      timing.userStartedAt ||= Date.now();
      await sleep(50);
      timing.userRespondedAt = Date.now();
      return reply(route, 200, { id: 'business-test-user', email: 'business@example.invalid' });
    }
    if (path === '/rest/v1/profiles') {
      timing.profileStartedAt ||= Date.now();
      await sleep(350);
      timing.profileRespondedAt = Date.now();
      return reply(route, 200, [{
        display_name: 'أحمد محمد',
        contact_phone: '01012345678',
        area_id: 'n1',
        building_number: null
      }]);
    }
    if (path === '/rest/v1/businesses' && url.searchParams.get('limit') === '25') {
      timing.businessesStartedAt ||= Date.now();
      await sleep(350);
      timing.businessesRespondedAt = Date.now();
      return reply(route, 200, [{
        id: '00000000-0000-4000-8000-000000000002',
        name: 'نشاط اختبار التوازي',
        status: 'approved',
        category_id: 'shops',
        area_id: 'n1',
        paused: false
      }]);
    }
    if (path.startsWith('/rest/v1/')) return reply(route, 200, []);
    if (path.startsWith('/auth/v1/')) return reply(route, 200, { id: 'business-test-user' });
    return reply(route, 200, []);
  });

  try {
    await page.goto(origin + '/business.html', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.owned-business', { timeout: 15000 });
    const visibleAt = Date.now();
    const elapsed = visibleAt - timing.userStartedAt;
    const startSkew = Math.abs(timing.profileStartedAt - timing.businessesStartedAt);
    assert.ok(timing.userStartedAt > 0 && timing.userRespondedAt > timing.userStartedAt, 'authenticated user lookup must complete first');
    assert.ok(timing.profileStartedAt >= timing.userRespondedAt, 'profile query must start after api.user resolves');
    assert.ok(timing.businessesStartedAt >= timing.userRespondedAt, 'business query must start after api.user resolves');
    assert.ok(startSkew < 150, 'profile and businesses requests must start concurrently; observed skew=' + startSkew + 'ms');
    assert.ok(timing.profileRespondedAt > 0 && timing.businessesRespondedAt > 0, 'both startup resources must complete');
    assert.ok(elapsed >= 300, 'business startup timing must include delayed data requests');
    assert.ok(elapsed < 5000, 'business data should become visible promptly; elapsed=' + elapsed + 'ms');
    assert.match(await page.locator('.owned-business').innerText(), /نشاط اختبار التوازي/);
    assert.deepEqual(timing.forbiddenHosts, [], 'browser test must never contact Supabase Production or another host');
    process.stdout.write('PERF BUSINESS ' + JSON.stringify({
      userToBusinessDataMs: elapsed,
      profileBusinessesStartSkewMs: startSkew,
      profileRequestMs: timing.profileRespondedAt - timing.profileStartedAt,
      businessesRequestMs: timing.businessesRespondedAt - timing.businessesStartedAt
    }) + '\n');
  } finally {
    await context.close();
  }
}

(async () => {
  let browser;
  try {
    await waitForServer();
    browser = await makeBrowser();
    await residentRecovery(browser);
    await residentColdHomeBudget(browser);
    await businessStartup(browser);
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
})().catch(error => {
  process.stderr.write((error && error.stack) || String(error));
  process.exitCode = 1;
});
