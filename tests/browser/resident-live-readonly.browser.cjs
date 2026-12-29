'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const origin = process.env.NARGIS_READ_ONLY_LIVE_URL || 'https://elnargis.pages.dev';
const appHost = new URL(origin).hostname;
const supabaseHost = 'tvjghotcgsdzafnkeudn.supabase.co';
const supabaseReadPaths = new Set([
  '/rest/v1/businesses',
  '/rest/v1/business_directory_sections',
  '/rest/v1/business_subcategories',
  '/rest/v1/entity_photos',
  '/rest/v1/listing_photos_v5',
  '/rest/v1/offers',
  '/rest/v1/catalog_items',
  '/rest/v1/business_availability',
  '/rest/v1/categories',
  '/rest/v1/important_places',
  '/rest/v1/rpc/business_related_recommendations_v1',
  '/rest/v1/rpc/business_rating_summaries',
  '/rest/v1/rpc/get_business_directory_sections'
]);
const appStaticPathAllowed = pathname =>
  pathname === '/' ||
  pathname === '/index.html' ||
  pathname === '/favicon.ico' ||
  pathname === '/manifest.webmanifest' ||
  pathname.startsWith('/build/') ||
  pathname.startsWith('/assets/') ||
  /^\/(?:boot-mode|startup|legacy-runtime|legacy-resident)\.js$/.test(pathname);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let failureStage = 'launch';
let liveAudit = null;

(async () => {
  let browser;
  let context;
  const audit = {
    allowedRequests: [],
    blockedMethods: [],
    blockedPaths: [],
    blockedReadPaths: [],
    blockedHosts: [],
    blockedWebSockets: 0,
    searchInterestCalls: 0,
    storeInteractionEvents: [],
    contactClicks: [],
    interceptedAssignments: []
  };
  liveAudit = audit;

  try {
    browser = await chromium.launch({ headless: true });
    context = await browser.newContext({
      serviceWorkers: 'block',
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true
    });

    if (typeof context.routeWebSocket !== 'function') {
      throw new Error('Playwright WebSocket routing is unavailable; refusing to run without an explicit WebSocket deny rule.');
    }
    await context.routeWebSocket('**/*', webSocket => {
      audit.blockedWebSockets++;
      webSocket.close();
    });

    await context.addInitScript(() => {
      const state = window.__nargisReadOnlyAudit = {
        searchInterestCalls: 0,
        storeInteractionEvents: [],
        contactClicks: [],
        interceptedAssignments: []
      };
      const noSearchWrite = () => {
        state.searchInterestCalls++;
        return Promise.resolve(false);
      };
      const noInteractionWrite = (_id, eventName) => {
        state.storeInteractionEvents.push(String(eventName || 'unknown'));
        return Promise.resolve(false);
      };
      Object.defineProperty(window, 'nargisRecordSearchInterest', {
        configurable: true,
        get: () => noSearchWrite,
        set: value => { state.interceptedAssignments.push({ name: 'nargisRecordSearchInterest', assigned: typeof value }); }
      });
      Object.defineProperty(window, 'nargisRecordStoreInteraction', {
        configurable: true,
        get: () => noInteractionWrite,
        set: value => { state.interceptedAssignments.push({ name: 'nargisRecordStoreInteraction', assigned: typeof value }); }
      });
      window.addEventListener('click', event => {
        const anchor = event.target && event.target.closest ? event.target.closest('a[href]') : null;
        if (!anchor) return;
        const href = anchor.getAttribute('href') || '';
        if (/^tel:/i.test(href)) {
          event.preventDefault();
          state.contactClicks.push('phone');
        } else if (/^https:\/\/wa\.me\//i.test(href)) {
          event.preventDefault();
          state.contactClicks.push('whatsapp');
        }
      }, true);
    });

    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      const method = request.method().toUpperCase();
      const allowedHost = url.hostname === appHost || url.hostname === supabaseHost;

      if (!allowedHost) {
        audit.blockedHosts.push(url.hostname);
        return route.abort('blockedbyclient');
      }

      if (method === 'OPTIONS') {
        const requestedMethod = String(request.headers()['access-control-request-method'] || '').toUpperCase();
        if (url.hostname === supabaseHost &&
            supabaseReadPaths.has(url.pathname) &&
            (requestedMethod === 'GET' || requestedMethod === 'HEAD')) {
          return route.continue();
        }
        audit.blockedMethods.push('OPTIONS:' + (requestedMethod || 'unspecified'));
        audit.blockedPaths.push(url.pathname);
        return route.abort('blockedbyclient');
      }

      if (method !== 'GET' && method !== 'HEAD') {
        audit.blockedMethods.push(method);
        audit.blockedPaths.push(url.pathname);
        return route.abort('blockedbyclient');
      }

      if (url.hostname === supabaseHost && !supabaseReadPaths.has(url.pathname)) {
        audit.blockedReadPaths.push(url.pathname);
        return route.abort('blockedbyclient');
      }
      if (url.hostname === appHost && !appStaticPathAllowed(url.pathname)) {
        audit.blockedReadPaths.push(url.pathname);
        return route.abort('blockedbyclient');
      }

      audit.allowedRequests.push({ method, host: url.hostname, path: url.pathname });
      return route.continue();
    });

    const page = await context.newPage();
    failureStage = 'open-live-directory';
    await page.goto(origin + '/index.html#directory-ui', {
      waitUntil: 'domcontentloaded',
      timeout: 45000
    });
    await page.locator('.resident-directory .directory-search input[type="search"]').waitFor({
      state: 'visible',
      timeout: 30000
    });

    const cards = page.locator('.resident-directory .directory-result-grid .resident-business-card');
    await cards.first().waitFor({ state: 'visible', timeout: 30000 });
    const cardCount = await cards.count();
    assert.ok(cardCount > 0, 'Live directory returned no public business cards to test.');

    failureStage = 'select-public-activity';
    let chosen = null;
    for (let index = 0; index < Math.min(cardCount, 24); index++) {
      const card = cards.nth(index);
      const storeLink = card.locator('a[href^="#store/"]').first();
      const href = await storeLink.getAttribute('href');
      if (!href) continue;
      const phoneCount = await card.locator('a[href^="tel:"]').count();
      const whatsappCount = await card.locator('a[href^="https://wa.me/"]').count();
      if (!chosen || phoneCount + whatsappCount > chosen.contactCount) {
        chosen = {
          card,
          href,
          name: await card.locator('.resident-business-copy b').first().innerText(),
          contactCount: phoneCount + whatsappCount
        };
      }
      if (phoneCount + whatsappCount > 0) break;
    }
    assert.ok(chosen && chosen.href, 'Could not identify a public activity in the live directory.');
    const storeId = decodeURIComponent(chosen.href.split('/').slice(1).join('/'));
    assert.ok(storeId && /^[0-9a-f-]{20,}$/i.test(storeId), 'Directory card did not expose a valid activity route.');

    const searchInput = page.locator('.resident-directory .directory-search input[type="search"]');
    failureStage = 'search-public-activity';
    const beforeSearch = await cards.evaluateAll(nodes => nodes.map(node => ({
      href: node.querySelector('a[href^="#store/"]')?.getAttribute('href') || '',
      name: node.querySelector('.resident-business-copy b')?.textContent?.trim() || ''
    })));
    assert.ok(beforeSearch.length > 1, 'Cannot prove search filtering because the directory did not start with multiple activities.');
    assert.ok(beforeSearch.some(item => item.href === chosen.href), 'Chosen activity was not present before search.');
    const searchRequestStart = audit.allowedRequests.length;
    const businessesSearchResponse = page.waitForResponse(response => {
      const request = response.request();
      const url = new URL(response.url());
      return request.method() === 'GET' &&
        url.hostname === supabaseHost &&
        url.pathname === '/rest/v1/businesses' &&
        (url.searchParams.has('or') || url.searchParams.has('and'));
    }, { timeout: 30000 });
    await searchInput.fill(chosen.name);
    const searchResponse = await businessesSearchResponse;
    assert.ok(searchResponse.ok(), 'Filtered businesses search request did not return a successful response.');
    await page.waitForFunction(({ targetHref, targetName }) => {
      const cards = [...document.querySelectorAll('.resident-directory .directory-result-grid .resident-business-card')];
      const normalized = value => String(value || '').replace(/\s+/g, ' ').trim().toLocaleLowerCase();
      return cards.some(card => {
        const link = card.querySelector('a[href^="#store/"]');
        const name = card.querySelector('.resident-business-copy b');
        return link?.getAttribute('href') === targetHref &&
          normalized(name?.textContent) === normalized(targetName);
      });
    }, { targetHref: chosen.href, targetName: chosen.name }, { timeout: 30000 });
    const filteredResults = await cards.evaluateAll(nodes => nodes.map(node => ({
      href: node.querySelector('a[href^="#store/"]')?.getAttribute('href') || '',
      name: node.querySelector('.resident-business-copy b')?.textContent?.trim() || ''
    })));
    const normalizedQuery = chosen.name.replace(/\s+/g, ' ').trim().toLocaleLowerCase();
    assert.ok(filteredResults.some(item =>
      item.href === chosen.href &&
      item.name.replace(/\s+/g, ' ').trim().toLocaleLowerCase() === normalizedQuery
    ), 'Search response did not produce the exact matching activity card.');
    await page.waitForFunction(() => {
      const state = window.__nargisReadOnlyAudit;
      return state && state.searchInterestCalls > 0;
    }, null, { timeout: 5000 }).catch(() => {});
    await sleep(900);

    const searchGets = audit.allowedRequests.slice(searchRequestStart).filter(item =>
      item.method === 'GET' && item.host === supabaseHost && item.path.startsWith('/rest/v1/')
    );
    assert.ok(searchGets.some(item => item.path === '/rest/v1/businesses'),
      'Search did not complete a live read from the businesses endpoint.');

    failureStage = 'click-directory-contact';
    const cardPhone = page.locator('.resident-directory .directory-result-grid .resident-business-card a[href^="tel:"]').first();
    const cardWhatsapp = page.locator('.resident-directory .directory-result-grid .resident-business-card a[href^="https://wa.me/"]').first();
    if (await cardPhone.count()) await cardPhone.click();
    if (await cardWhatsapp.count()) await cardWhatsapp.click();
    failureStage = 'open-activity-details';
    const detailRequestStart = audit.allowedRequests.length;
    await page.locator('.resident-directory a[href="' + chosen.href + '"]').first().click();
    await page.locator('.resident-store h1').waitFor({ state: 'visible', timeout: 30000 });
    await page.waitForFunction(expectedName => {
      const heading = document.querySelector('.resident-store h1');
      return heading && heading.textContent.trim() === expectedName;
    }, chosen.name, { timeout: 30000 });

    const detailGets = audit.allowedRequests.slice(detailRequestStart).filter(item =>
      item.method === 'GET' && item.host === supabaseHost && item.path.startsWith('/rest/v1/')
    );
    for (const endpoint of [
      '/rest/v1/businesses',
      '/rest/v1/catalog_items',
      '/rest/v1/offers',
      '/rest/v1/entity_photos',
      '/rest/v1/business_availability'
    ]) {
      assert.ok(detailGets.some(item => item.path === endpoint),
        'Activity detail did not issue the expected read-only request: ' + endpoint);
    }

    failureStage = 'click-store-contact';
    const storePhone = page.locator('.resident-store-actions a[href^="tel:"]').first();
    const storeWhatsapp = page.locator('.resident-store-actions a[href^="https://wa.me/"]').first();
    if (await storePhone.count()) await storePhone.click();
    if (await storeWhatsapp.count()) await storeWhatsapp.click();

    failureStage = 'verify-read-only-audit';
    const browserAudit = await page.evaluate(() => window.__nargisReadOnlyAudit);
    audit.searchInterestCalls = browserAudit.searchInterestCalls;
    audit.storeInteractionEvents = browserAudit.storeInteractionEvents;
    audit.contactClicks = browserAudit.contactClicks;
    audit.interceptedAssignments = browserAudit.interceptedAssignments;

    assert.ok(audit.contactClicks.length > 0,
      'No public phone or WhatsApp contact control was available to exercise.');
    assert.ok(audit.storeInteractionEvents.includes('contact'),
      'The contact interaction hook was not exercised by the click test.');
    const searchTrackingHookAssigned = audit.interceptedAssignments.some(item =>
      item.name === 'nargisRecordSearchInterest'
    );
    assert.ok(searchTrackingHookAssigned,
      'Search tracking hook assignment was not intercepted.');
    // This free-text directory search does not submit topic/area/session preferences.
    // Keep the hook stubbed, but report zero calls honestly rather than invoking it synthetically.
    assert.ok(audit.interceptedAssignments.some(item => item.name === 'nargisRecordStoreInteraction'),
      'Store interaction hook assignment was not intercepted.');

    const unexpectedWriteMethods = audit.blockedMethods.filter(value => !/^(POST|PUT|PATCH|DELETE|OPTIONS:(POST|PUT|PATCH|DELETE))$/.test(value));
    assert.deepEqual(unexpectedWriteMethods, [], 'Unexpected non-read-only request method observed.');
    assert.deepEqual(audit.blockedReadPaths, [], 'A GET/HEAD request escaped the explicit read-path allowlist.');
    const completedMethods = audit.allowedRequests.map(item => item.method);
    assert.ok(completedMethods.every(method => method === 'GET' || method === 'HEAD'),
      'A non-read-only method passed the browser network guard.');

    process.stdout.write('READ-ONLY LIVE RESIDENT FLOW ' + JSON.stringify({
      result: 'passed',
      directoryCardsAvailable: cardCount,
      searchSupabaseGetCount: searchGets.length,
      detailSupabaseGetCount: detailGets.length,
      contactClicksExercised: audit.contactClicks,
      searchTrackingCallsSuppressed: audit.searchInterestCalls,
      searchTrackingHookAssigned: searchTrackingHookAssigned,
      searchTrackingHookInvokedByThisFlow: audit.searchInterestCalls > 0,
      searchResultCount: filteredResults.length,
      searchResultsMatchEnteredName: true,
      storeInteractionCallsSuppressed: audit.storeInteractionEvents.length,
      blockedWriteAttempts: audit.blockedMethods.length,
      blockedWebSocketAttempts: audit.blockedWebSockets,
      allowedSupabaseReadPaths: [...new Set(audit.allowedRequests.filter(item => item.host === supabaseHost).map(item => item.path))],
      blockedWriteMethods: [...new Set(audit.blockedMethods.map(value => value.split(':')[0]))],
      blockedUploadAttempts: audit.blockedPaths.filter(path => path.includes('/storage/v1/object')).length,
      externalHostsBlocked: audit.blockedHosts.length,
      readOnlyMethodsAllowed: [...new Set(completedMethods)]
    }) + '\n');
  } finally {
    if (context) await context.close();
    if (browser) await browser.close();
  }
})().catch(error => {
  process.stderr.write('READ-ONLY FLOW DIAGNOSTICS ' + JSON.stringify({
    stage: failureStage,
    allowedReadRequests: liveAudit?.allowedRequests.length || 0,
    blockedWriteAttempts: liveAudit?.blockedMethods.length || 0,
    blockedWebSocketAttempts: liveAudit?.blockedWebSockets || 0,
    blockedUploadAttempts: liveAudit?.blockedPaths.filter(path => path.includes('/storage/v1/object')).length || 0,
    blockedExternalHosts: liveAudit?.blockedHosts.length || 0
  }) + '\\n');
  process.stderr.write((error && error.stack) || String(error));
  process.exitCode = 1;
});
