'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

const origin = 'http://localhost:4176';
const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', '4176', '--strictPort'], {
  stdio: 'ignore',
  env: process.env
});
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      const response = await fetch(origin + '/business.html');
      if (response.ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error('Vite preview did not become ready');
}

(async () => {
  let browser;
  try {
    await waitForServer();
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      serviceWorkers: 'block',
      viewport: { width: 360, height: 800 },
      isMobile: true,
      hasTouch: true
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      window.__nargisHashTrail = [];
      window.addEventListener('hashchange', () => window.__nargisHashTrail.push(location.hash));
      const userId = '00000000-0000-4000-8000-000000000093';
      const claims = btoa(JSON.stringify({
        iss: 'https://tvjghotcgsdzafnkeudn.supabase.co/auth/v1',
        ref: 'tvjghotcgsdzafnkeudn',
        sub: userId,
        session_id: '92000000-0000-4000-8000-000000000001'
      }));
      localStorage.setItem('nargis-session-v2', JSON.stringify({
        access_token: 'e30.' + claims + '.synthetic-signature',
        refresh_token: 'synthetic-legacy-route-refresh',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: userId, email: 'merchant-test@example.invalid' }
      }));
    });
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.hostname.endsWith('.supabase.co')) {
        const path = url.pathname;
        if (path === '/auth/v1/user') {
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: '00000000-0000-4000-8000-000000000093', email: 'merchant-test@example.invalid' }) });
        }
        if (path === '/rest/v1/profiles') {
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ id: '00000000-0000-4000-8000-000000000093', display_name: 'تاجر تجريبي', area_id: 'n1', contact_phone: '01012345678', building_number: '12' }]) });
        }
        if (path === '/rest/v1/rpc/merchant_terms_status_v1') {
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ state: 'accepted', version: '2026-12-27-v1', terms: ['شرط اختبار 1','شرط اختبار 2','شرط اختبار 3','شرط اختبار 4','شرط اختبار 5','شرط اختبار 6','شرط اختبار 7','شرط اختبار 8'], effective_at: '2026-12-27T00:00:00.000Z', grace_deadline: '2027-01-10T00:00:00.000Z', accepted_at: '2026-12-27T00:00:00.000Z' }) });
        }
        if (path === '/rest/v1/rpc/v5_admin_access_status') {
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify('none') });
        }
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
      }
      if (url.hostname.includes('googleapis.com') || url.hostname.includes('gstatic.com')) return route.abort();
      return route.continue();
    });

    await page.goto(origin + '/business.html#mine', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.dataset.merchantAuth === 'authenticated', null, { timeout: 12000 });
    // The compact mobile nav is CSS-switched by role/layout and is not a stable
    // interaction surface in this legacy-route contract. Drive the browser hash
    // as the router does, then assert the actual legacy screen and viewport output.
    await page.locator('#boot-splash').waitFor({ state: 'hidden', timeout: 15000 });
    const installOffer = page.locator('dialog.install-offer:not(.push-offer)');
    await installOffer.waitFor({ state: 'visible', timeout: 7000 });
    await page.evaluate(() => {
      window.nargisPushOfferState = async () => ({ offer: true });
      window.dispatchEvent(new Event('nargis-auth-changed'));
      location.hash = '#account';
    });
    await installOffer.waitFor({ state: 'hidden', timeout: 5000 });
    await page.waitForFunction(() => location.hash === '#account');
    await page.waitForTimeout(700);
    assert.equal(await page.locator('dialog.push-offer[open]').count(), 0, 'push offer must not open after leaving home');

    for (const target of [
      { href: '#account', heading: 'متابعة النشاط' },
      { href: '#profile', heading: 'حسابي', clickProfile: true },
      { href: '#notices', heading: 'الإشعارات' }
    ]) {
      if (target.clickProfile) {
        const profileLink = page.locator('#main .account-menu16 a[href="#profile"]');
        assert.equal(await profileLink.count(), 1, 'حسابي must be a single row inside the account and help menu');
        const accountHelpRow = page.locator('#main .account-menu16:has(h2:text("الحساب والمساعدة")) a[href="#profile"]');
        assert.equal(await accountHelpRow.count(), 1, 'حسابي must be a single row inside الحساب والمساعدة');
        assert.equal(await accountHelpRow.isVisible(), true, 'حسابي must be visible as a rectangular account menu row');
        await accountHelpRow.click();
        await page.waitForFunction(() => location.hash === '#profile' && document.querySelector('#main')?.dataset.accountView === 'profile', null, { timeout: 15000 }).catch(async () => {
          const diagnostic = await page.evaluate(() => ({
            hash: location.hash,
            accountView: document.querySelector('#main')?.dataset.accountView,
            hashTrail: window.__nargisHashTrail,
            profileLinks: [...document.querySelectorAll('#main a[href="#profile"]')].map(a => ({ text: a.innerText, parent: a.parentElement?.parentElement?.innerText })),
            auth: document.body.dataset.merchantAuth,
            text: document.querySelector('#main')?.innerText.slice(0, 180)
          }));
          throw new Error('business profile link did not open the profile view: ' + JSON.stringify(diagnostic));
        });
      } else {
        await page.evaluate(hash => { location.hash = hash; }, target.href);
        await page.waitForFunction(expected => location.hash === expected && (expected !== '#account' || document.querySelector('#main')?.dataset.accountView === 'menu'), target.href, { timeout: 10000 });
      }
      await page.waitForFunction(expected => {
        const main = document.querySelector('#main');
        return main && !main.hidden && getComputedStyle(main).visibility !== 'hidden' && main.innerText.includes(expected);
      }, target.heading, { timeout: 15000 });
      const state = await page.evaluate(() => {
        const main = document.querySelector('#main');
        const rect = main.getBoundingClientRect();
        return {
          text: main.innerText.trim(),
          height: rect.height,
          top: rect.top,
          visibility: getComputedStyle(main).visibility,
          reactMainCount: document.querySelectorAll('.merchant-main').length,
          legacyMainHidden: main.hidden
        };
      });
      assert.equal(state.legacyMainHidden, false, target.href + ' must show the legacy main');
      assert.equal(state.visibility, 'visible', target.href + ' must not be hidden by the shell');
      assert.ok(state.height > 100, target.href + ' must reserve visible content height');
      assert.ok(state.top < 800, target.href + ' content must begin within the mobile viewport');
      assert.equal(state.reactMainCount, 0, target.href + ' must not mount an empty React merchant main');
      assert.ok(state.text.includes(target.heading), target.href + ' must render its expected heading: ' + state.text.slice(0, 240));
      if (target.href === '#profile') {
        for (const field of ['display_name', 'contact_phone', 'area_id', 'building_number']) {
          assert.ok(await page.locator('#profile-form [name="' + field + '"]').count(), 'profile route must expose ' + field);
        }
      }
      if (target.href === '#account') {
        assert.equal(await page.locator('#main .account-menu16 a[href="#profile"]').count(), 1, 'the account and help menu must contain the rectangular حسابي row');
        assert.equal(await page.locator('#main .account-menu16:has(h2:text("متابعة النشاط")) a[href="#profile"]').count(), 0, 'حسابي must not be placed in the activity-follow-up section');
      }
      process.stdout.write('BUSINESS LEGACY ROUTE ' + JSON.stringify({ route: target.href, height: state.height, top: state.top, heading: target.heading }) + '\n');
    }
    assert.deepEqual(errors, [], 'business legacy routes must not produce browser runtime errors: ' + errors.join('; '));
    await context.close();
    process.stdout.write('PASS: authenticated Business account and notices routes render visible legacy content at 360px.\n');
  } catch (error) {
    process.stderr.write((error && error.stack) || String(error));
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
})();
