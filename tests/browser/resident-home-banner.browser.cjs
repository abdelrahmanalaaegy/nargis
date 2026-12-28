'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { chromium } = require('playwright');

const origin = 'http://127.0.0.1:4180';
const previewPath = '/tests/visual/resident-home-banner-preview.html';
const server = spawn(process.execPath, [path.join(process.cwd(), 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', '4180', '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'], env: process.env });
let serverOutput = '';
server.stdout.on('data', chunk => { serverOutput += chunk.toString(); });
server.stderr.on('data', chunk => { serverOutput += chunk.toString(); });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      const response = await fetch(origin + previewPath);
      if (response.ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error('Resident home banner preview did not become ready. Vite output: ' + serverOutput.slice(-4000));
}

(async () => {
  let browser, context;
  try {
    await waitForServer();
    browser = await chromium.launch({ headless: true });
    context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'reduce'
    });
    await context.addInitScript(() => {
      const NativeDate = Date;
      window.__NARGIS_TEST_NOW = '2026-12-27T12:00:00';
      class FixedDate extends NativeDate {
        constructor(...args) {
          if (args.length) super(...args);
          else super(window.__NARGIS_TEST_NOW);
        }
        static now() { return new NativeDate(window.__NARGIS_TEST_NOW).getTime(); }
      }
      globalThis.Date = FixedDate;
      const nativeSetInterval = window.setInterval.bind(window);
      window.__residentHomeDateIntervals = [];
      window.setInterval = (callback, delay, ...args) => {
        if (delay === 60000) {
          window.__residentHomeDateIntervals.push(delay);
          return nativeSetInterval(callback, 25, ...args);
        }
        return nativeSetInterval(callback, delay, ...args);
      };
    });

    const page = await context.newPage();
    const pageErrors = [];
    const externalRequests = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    page.on('request', request => {
      if (!new URL(request.url()).hostname.match(/^(127\.0\.0\.1|localhost)$/)) externalRequests.push(request.url());
    });

    await page.goto(origin + previewPath, { waitUntil: 'networkidle' });
    const mainBanner = page.locator('.resident-offer-link');
    const newYearBanner = page.locator('.resident-new-year');

    // Before the campaign, the original home banner remains visible and unchanged.
    await mainBanner.waitFor({ state: 'visible' });
    assert.equal(await newYearBanner.count(), 0, 'New Year banner must be absent before the campaign');
    assert.equal(await mainBanner.getAttribute('href'), '#offers-ui', 'original banner destination must remain unchanged');
    assert.match(await mainBanner.locator('.resident-offer-copy b').innerText(), /كل احتياجاتك/, 'original banner headline must be visible before the campaign');
    assert.equal(await page.locator('.resident-offer-link img').getAttribute('src'), 'assets/hd/commerce-v4-market.svg', 'original banner artwork must remain unchanged');
    assert.equal(await page.locator('.resident-new-year, .resident-offer-link').count(), 1, 'exactly one home promotional banner must be rendered before the campaign');

    assert.ok((await page.evaluate(() => window.__residentHomeDateIntervals)).includes(60000), 'Resident home must register its one-minute campaign refresh');

    // Enter the campaign: the New Year banner takes the original slot and the old banner is removed.
    await page.evaluate(() => { window.__NARGIS_TEST_NOW = '2026-12-28T12:00:00'; });
    await newYearBanner.waitFor({ state: 'visible', timeout: 4000 });
    await mainBanner.waitFor({ state: 'detached', timeout: 4000 });
    assert.equal(await page.locator('.resident-new-year, .resident-offer-link').count(), 1, 'New Year banner must be the only home promotional banner during the campaign');
    assert.equal(await newYearBanner.getAttribute('aria-label'), 'احتفالية العام الجديد 2027');

    // Leave the campaign: the New Year banner is removed and the original link/content return.
    await page.evaluate(() => { window.__NARGIS_TEST_NOW = '2027-01-04T12:00:00'; });
    await newYearBanner.waitFor({ state: 'detached', timeout: 4000 });
    await mainBanner.waitFor({ state: 'visible', timeout: 4000 });
    assert.equal(await mainBanner.getAttribute('href'), '#offers-ui', 'original banner destination must be restored');
    assert.equal(await page.locator('.resident-offer-copy b').innerText(), 'كل احتياجاتك\nأقرب مما تتخيل', 'original banner headline must be restored exactly');
    assert.equal(await page.locator('.resident-offer-copy small').innerText(), 'محلات ومطاعم وخدمات وعروض في منطقتك', 'original banner description must be restored exactly');
    assert.equal(await page.locator('.resident-offer-action').innerText(), 'استكشف منطقتك ←', 'original banner CTA must be restored exactly');
    assert.equal(await page.locator('.resident-offer-link img').getAttribute('src'), 'assets/hd/commerce-v4-market.svg', 'original banner artwork must be restored');
    assert.equal(await page.locator('.resident-new-year, .resident-offer-link').count(), 1, 'exactly one home promotional banner must be rendered after the campaign');

    assert.deepEqual(pageErrors, [], 'Resident home banner transitions must not produce browser errors');
    assert.deepEqual(externalRequests, [], 'the behavioral fixture must not contact external services');
    process.stdout.write('PASS: real Resident home banner behavior before, during, and after the New Year campaign; original banner href, headline, description, CTA, and artwork are restored exactly. No browser errors or external requests.\n');
  } catch (error) {
    process.stderr.write((error && error.stack) || String(error));
    process.exitCode = 1;
  } finally {
    if (context) await context.close().catch(() => {});
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
})();
