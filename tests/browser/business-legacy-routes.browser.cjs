'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

const origin = 'http://127.0.0.1:4176';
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
      window.__hiddenTrace = [];
      const profileAnchor = element => element instanceof Element && element.matches('a[href="#profile"]');
      const originalSetAttribute = Element.prototype.setAttribute;
      Element.prototype.setAttribute = function(name, value) {
        if (String(name).toLowerCase() === 'hidden' && profileAnchor(this)) window.__hiddenTrace.push({ method: 'setAttribute', stack: new Error().stack });
        return originalSetAttribute.call(this, name, value);
      };
      const originalToggleAttribute = Element.prototype.toggleAttribute;
      Element.prototype.toggleAttribute = function(name, force) {
        const result = originalToggleAttribute.call(this, name, force);
        if (String(name).toLowerCase() === 'hidden' && profileAnchor(this) && this.hasAttribute('hidden')) window.__hiddenTrace.push({ method: 'toggleAttribute', stack: new Error().stack });
        return result;
      };
      const hiddenDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'hidden');
      if (hiddenDescriptor?.set && hiddenDescriptor?.get) Object.defineProperty(HTMLElement.prototype, 'hidden', {
        configurable: hiddenDescriptor.configurable,
        enumerable: hiddenDescriptor.enumerable,
        get: hiddenDescriptor.get,
        set(value) {
          if (value && profileAnchor(this)) window.__hiddenTrace.push({ method: 'hidden-property', stack: new Error().stack });
          return hiddenDescriptor.set.call(this, value);
        }
      });
      const innerDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
      if (innerDescriptor?.set && innerDescriptor?.get) Object.defineProperty(Element.prototype, 'innerHTML', {
        configurable: innerDescriptor.configurable,
        enumerable: innerDescriptor.enumerable,
        get: innerDescriptor.get,
        set(value) {
          if (typeof value === 'string' && value.includes('href="#profile"')) window.__hiddenTrace.push({ method: 'innerHTML', includesHidden: /<a[^>]*href="#profile"[^>]*hidden/i.test(value), stack: new Error().stack });
          return innerDescriptor.set.call(this, value);
        }
      });
      window.addEventListener('hashchange', () => window.__nargisHashTrail.push(location.hash));
      localStorage.setItem('nargis-session-v2:tvjghotcgsdzafnkeudn', JSON.stringify({
        access_token: 'synthetic-legacy-route-access',
        refresh_token: 'synthetic-legacy-route-refresh',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: '00000000-0000-4000-8000-000000000093', email: 'merchant-test@example.invalid' }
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
        if (path === '/rest/v1/rpc/v5_admin_access_status') {
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify('none') });
        }
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
      }
      if (url.hostname.includes('googleapis.com') || url.hostname.includes('gstatic.com')) return route.abort();
      return route.continue();
    });

    const runtimeSource = await (await fetch(origin + '/legacy-runtime.js')).text();
    const runtimeLine2 = runtimeSource.split('\\n')[1] || runtimeSource;
    process.stdout.write('LEGACY HIDDEN SETTER SOURCE ' + runtimeLine2.slice(107350, 108050) + '\\n');
    process.stdout.write('LEGACY HIDDEN CALLER SOURCE ' + runtimeLine2.slice(115650, 116250) + '\\n');
    await page.goto(origin + '/business.html#mine', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.dataset.merchantAuth === 'authenticated', null, { timeout: 12000 });
    // The compact mobile nav is CSS-switched by role/layout and is not a stable
    // interaction surface in this legacy-route contract. Drive the browser hash
    // as the router does, then assert the actual legacy screen and viewport output.
    await page.locator('#boot-splash').waitFor({ state: 'hidden', timeout: 15000 });

    for (const target of [
      { href: '#account', heading: 'متابعة النشاط' },
      { href: '#profile', heading: 'حسابي', clickProfile: true },
      { href: '#notices', heading: 'الإشعارات' }
    ]) {
      if (target.clickProfile) {
        const profileLink = page.locator('#main .account-menu16 a[href="#profile"]');
        assert.equal(await profileLink.count(), 1, 'حسابي must be a single row inside the account and help menu');
        const profileInfo = await profileLink.evaluate(link => ({
          hidden: link.hidden,
          outerHTML: link.outerHTML,
          sectionHeading: link.closest('section')?.querySelector('h2')?.innerText || null,
          sectionText: link.closest('section')?.innerText.slice(0, 220) || null,
          accountView: document.querySelector('#main')?.dataset.accountView,
          hiddenTrace: window.__hiddenTrace
        }));
        process.stdout.write('BUSINESS PROFILE MENU ' + JSON.stringify(profileInfo) + '\\n');
        assert.equal(profileInfo.hidden, false, 'حسابي must not carry the hidden attribute: ' + JSON.stringify(profileInfo));
        assert.equal(await profileLink.isVisible(), true, 'حسابي must be visible as a rectangular account menu row');
        await profileLink.click();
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
