'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');
const origin = 'http://127.0.0.1:4178';
const server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '4178', '--strictPort'], { stdio: 'ignore', env: process.env });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt++) {
    try { const response = await fetch(origin + '/tests/visual/resident-new-year-preview.html'); if (response.ok) return; } catch {}
    await sleep(250);
  }
  throw new Error('Resident New Year Vite preview did not become ready');
}
async function openAt(browser, date, viewport = { width: 390, height: 844 }, account = null, blockStorage = false, focusRestore = false) {
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await context.addInitScript(({ value, account, blockStorage }) => {
    const NativeDate = Date;
    window.__NARGIS_TEST_NOW = value;
    class FixedDate extends NativeDate {
      constructor(...args) { if (args.length) super(...args); else super(window.__NARGIS_TEST_NOW); }
      static now() { return new NativeDate(window.__NARGIS_TEST_NOW).getTime(); }
    }
    globalThis.Date = FixedDate;
    const nativeSetInterval = window.setInterval.bind(window);
    window.__residentBannerIntervals = [];
    window.setInterval = (callback, delay, ...args) => {
      if (delay === 60000) { window.__residentBannerIntervals.push(delay); return nativeSetInterval(callback, 20, ...args); }
      return nativeSetInterval(callback, delay, ...args);
    };
    if (account) {
      window.__WELCOME_ACCOUNT = account;
      window.nargisResidentWelcomeAccount = async () => window.__WELCOME_ACCOUNT;
    }
    if (blockStorage) {
      Storage.prototype.getItem = () => { throw new Error('storage blocked'); };
      Storage.prototype.setItem = () => { throw new Error('storage blocked'); };
    }
  }, { value: date, account, blockStorage });
  const page = await context.newPage();
  if (focusRestore) {
    await page.route('**/tests/visual/resident-new-year-preview.html', route => route.fulfill({
      status: 200, contentType: 'text/html',
      body: '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Focus restore test</title></head><body data-app-role="resident"><button id="focus-origin" autofocus>Previous focus</button><main class="resident-new-year-preview"><div id="root"></div></main><section id="offers-ui"><h2>العروض</h2></section><script type="module" src="./resident-new-year-preview.jsx"></script></body></html>'
    }));
  }
  const errors = [], externalRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (!new URL(request.url()).hostname.match(/^(127\.0\.0\.1|localhost)$/)) externalRequests.push(request.url()); });
  await page.goto(origin + '/tests/visual/resident-new-year-preview.html', { waitUntil: 'networkidle' });
  return { context, page, errors, externalRequests };
}
(async () => {
  let browser;
  const opened = [];
  try {
    await waitForServer();
    browser = await chromium.launch({ headless: true });
    for (const [date, expected] of [
      ['2026-12-27T12:00:00', false], ['2026-12-28T12:00:00', true],
      ['2027-01-03T12:00:00', true], ['2027-01-04T12:00:00', false]
    ]) {
      const test = await openAt(browser, date); opened.push(test);
      assert.equal(await test.page.locator('.resident-new-year').count(), expected ? 1 : 0, 'banner visibility must match local date ' + date);
      assert.deepEqual(test.errors, [], 'no browser errors for ' + date);
      assert.deepEqual(test.externalRequests, [], 'isolated preview must not make external requests');
      await test.context.close();
    }
    const live = await openAt(browser, '2026-12-27T12:00:00'); opened.push(live);
    assert.equal(await live.page.locator('.resident-new-year').count(), 0, 'banner starts hidden before the window');
    assert.ok((await live.page.evaluate(() => window.__residentBannerIntervals)).includes(60000), 'component must register its one-minute date refresh');
    await live.page.evaluate(() => { window.__NARGIS_TEST_NOW = '2026-12-28T12:00:00'; });
    await live.page.locator('.resident-new-year').waitFor({ state: 'visible', timeout: 3000 });
    await live.page.evaluate(() => { window.__NARGIS_TEST_NOW = '2027-01-04T12:00:00'; });
    await live.page.locator('.resident-new-year').waitFor({ state: 'detached', timeout: 3000 });
    assert.deepEqual(live.errors, [], 'live date transitions must not throw browser errors');
    await live.context.close();
    for (const width of [320, 360, 390, 430]) {
      const test = await openAt(browser, '2026-12-31T12:00:00', { width, height: 844 }); opened.push(test);
      const banner = test.page.locator('.resident-new-year');
      await banner.waitFor({ state: 'visible' });
      const geometry = await banner.evaluate(element => {
        const box = element.getBoundingClientRect();
        const copy = element.querySelector('.resident-new-year__copy').getBoundingClientRect();
        const cta = element.querySelector('a').getBoundingClientRect();
        return {
          viewport: innerWidth, documentWidth: document.documentElement.scrollWidth,
          bannerLeft: box.left, bannerRight: box.right, copyLeft: copy.left, copyRight: copy.right,
          ctaLeft: cta.left, ctaRight: cta.right,
          ctaVisible: cta.width > 0 && cta.height > 0 && getComputedStyle(element.querySelector('a')).visibility === 'visible',
          confettiDisplay: getComputedStyle(element.querySelector('.resident-new-year__confetti')).display
        };
      });
      assert.ok(geometry.documentWidth <= geometry.viewport + 1, 'no horizontal page overflow at ' + width + 'px: ' + JSON.stringify(geometry));
      assert.ok(geometry.ctaVisible, 'offers CTA must remain visible at ' + width + 'px');
      assert.ok(geometry.copyLeft >= geometry.bannerLeft - 1 && geometry.copyRight <= geometry.bannerRight + 1, 'copy must remain inside the banner at ' + width + 'px: ' + JSON.stringify(geometry));
      assert.ok(geometry.ctaLeft >= geometry.copyLeft - 1 && geometry.ctaRight <= geometry.copyRight + 1, 'CTA must remain inside the copy column at ' + width + 'px: ' + JSON.stringify(geometry));
      assert.equal(geometry.confettiDisplay, 'none', 'reduced-motion preference must suppress confetti');
      await test.page.getByRole('link', { name: /اكتشف عروض المنطقة/ }).click();
      await test.page.waitForFunction(() => location.hash === '#offers-ui');
      await test.page.getByRole('heading', { name: 'العروض' }).waitFor({ state: 'visible' });
      assert.deepEqual(test.errors, [], 'mobile preview must not produce browser errors');
      assert.deepEqual(test.externalRequests, [], 'mobile preview must remain isolated from external services');
      await test.context.close();
    }

    const firstTime = await openAt(browser, '2027-01-01T12:00:00', { width: 390, height: 844 }, {
      id: 'resident-new-year-user-1', createdAt: '2026-12-31T20:00:00.000Z'
    }); opened.push(firstTime);
    const welcome = firstTime.page.getByRole('dialog');
    await welcome.waitFor({ state: 'visible', timeout: 3000 });
    await firstTime.page.getByRole('heading', { name: /سنة جديدة.*وبداية أجمل/ }).waitFor({ state: 'visible' });
    await firstTime.page.getByRole('button', { name: 'إغلاق نافذة الترحيب' }).click();
    assert.equal(await firstTime.page.getByRole('dialog').count(), 0, 'close button must dismiss the welcome');
    await firstTime.page.reload({ waitUntil: 'networkidle' });
    await sleep(50);
    assert.equal(await firstTime.page.getByRole('dialog').count(), 0, 'the same account must not see the welcome again on this device');

    const existing = await openAt(browser, '2027-01-01T12:00:00', { width: 390, height: 844 }, {
      id: 'resident-existing-user', createdAt: '2026-12-27T20:00:00.000Z'
    }); opened.push(existing);
    assert.equal(await existing.page.getByRole('dialog').count(), 0, 'accounts created before the campaign must not receive the welcome');

    const cta = await openAt(browser, '2027-01-02T12:00:00', { width: 390, height: 844 }, {
      id: 'resident-new-year-user-2', createdAt: '2027-01-01T20:00:00.000Z'
    }); opened.push(cta);
    await cta.page.getByRole('dialog').waitFor({ state: 'visible', timeout: 3000 });
    await cta.page.getByRole('button', { name: 'ابدأ الاستكشاف' }).click();
    assert.equal(await cta.page.getByRole('dialog').count(), 0, 'start exploring button must dismiss the welcome');

    const expiry = await openAt(browser, '2027-01-03T21:59:00', { width: 390, height: 844 }, {
      id: 'resident-new-year-user-3', createdAt: '2027-01-02T20:00:00.000Z'
    }); opened.push(expiry);
    await expiry.page.getByRole('dialog').waitFor({ state: 'visible', timeout: 3000 });
    await expiry.page.evaluate(() => { window.__NARGIS_TEST_NOW = '2027-01-03T22:01:00'; });
    await expiry.page.locator('.resident-new-year').waitFor({ state: 'detached', timeout: 3000 });
    assert.equal(await expiry.page.getByRole('dialog').count(), 0, 'welcome must disappear when the shared New Year banner window ends');


    const keyboard = await openAt(browser, '2027-01-01T12:00:00', { width: 390, height: 844 }, {
      id: 'resident-keyboard-user', createdAt: '2026-12-31T20:00:00.000Z'
    }); opened.push(keyboard);
    const keyboardDialog = keyboard.page.getByRole('dialog');
    await keyboardDialog.waitFor({ state: 'visible', timeout: 3000 });
    await keyboard.page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'إغلاق نافذة الترحيب');
    await keyboard.page.keyboard.press('Shift+Tab');
    await keyboard.page.waitForFunction(() => document.activeElement?.textContent?.includes('ابدأ الاستكشاف'));
    await keyboard.page.keyboard.press('Tab');
    await keyboard.page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'إغلاق نافذة الترحيب');
    await keyboard.page.keyboard.press('Escape');
    await keyboardDialog.waitFor({ state: 'detached' });

    const switched = await openAt(browser, '2027-01-01T12:00:00', { width: 390, height: 844 }, {
      id: 'resident-switch-user-a', createdAt: '2026-12-31T20:00:00.000Z'
    }); opened.push(switched);
    await switched.page.getByRole('dialog').waitFor({ state: 'visible', timeout: 3000 });
    await switched.page.evaluate(() => {
      localStorage.setItem('nargis-resident-new-year-welcome-v1:resident-switch-user-b', 'shown');
      window.__WELCOME_ACCOUNT = { id: 'resident-switch-user-b', createdAt: '2026-12-31T20:00:00.000Z' };
      window.dispatchEvent(new Event('nargis-auth-changed'));
    });
    await switched.page.getByRole('dialog').waitFor({ state: 'detached', timeout: 3000 });

    const noStorage = await openAt(browser, '2027-01-01T12:00:00', { width: 390, height: 844 }, {
      id: 'resident-no-storage', createdAt: '2026-12-31T20:00:00.000Z'
    }, true); opened.push(noStorage);
    await noStorage.page.getByRole('dialog').waitFor({ state: 'visible', timeout: 3000 });
    await noStorage.page.getByRole('button', { name: 'إغلاق نافذة الترحيب' }).click();
    await noStorage.page.evaluate(() => window.dispatchEvent(new Event('nargis-auth-session-updated')));
    await sleep(80);
    assert.equal(await noStorage.page.getByRole('dialog').count(), 0, 'in-memory guard must prevent repeated welcome when storage is unavailable');

    // Runtime UTC instants must map to the intended Cairo campaign boundaries.
    for (const [instant, expected, label] of [
      ['2026-12-27T21:59:59.999Z', false, 'one millisecond before Cairo campaign start'],
      ['2026-12-27T22:00:00.000Z', true, 'exact Cairo campaign start'],
      ['2027-01-03T21:59:59.999Z', true, 'one millisecond before Cairo campaign end'],
      ['2027-01-03T22:00:00.000Z', false, 'exact Cairo campaign end']
    ]) {
      const boundary = await openAt(browser, instant, { width: 390, height: 844 }); opened.push(boundary);
      assert.equal(await boundary.page.locator('.resident-new-year').count(), expected ? 1 : 0, label + ' (' + instant + ')');
      assert.deepEqual(boundary.errors, [], label + ' must not throw');
      await boundary.context.close();
    }

    // The dialog must restore focus to the element focused immediately before it opened.
    const restore = await openAt(browser, '2027-01-01T12:00:00', { width: 390, height: 844 }, {
      id: 'resident-focus-restore-user', createdAt: '2026-12-31T20:00:00.000Z'
    }, false, true); opened.push(restore);
    try {
      await restore.page.getByRole('dialog').waitFor({ state: 'visible', timeout: 3000 });
    } catch (error) {
      const diagnostic = await restore.page.evaluate(async () => {
        let account = null, accountError = null;
        try { account = await window.nargisResidentWelcomeAccount?.(); }
        catch (cause) { accountError = String(cause); }
        return {
          url: location.href,
          now: new Date().toISOString(),
          cairoDate: new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()),
          account,
          accountError,
          rootPresent: Boolean(document.getElementById('root')),
          rootHtml: document.getElementById('root')?.innerHTML?.slice(0, 2000) || null,
          scriptModules: Array.from(document.querySelectorAll('script[type="module"]')).map(script => script.src),
          dialogCount: document.querySelectorAll('[role="dialog"]').length,
          bodyText: document.body.innerText.slice(0, 1200),
          activeElement: document.activeElement?.outerHTML?.slice(0, 500) || null
        };
      });
      throw new Error('Focus-restore fixture failed to render welcome dialog: ' + JSON.stringify({
        diagnostic, pageErrors: restore.errors, originalError: error.message
      }));
    }
    await restore.page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'إغلاق نافذة الترحيب');
    await restore.page.keyboard.press('Escape');
    await restore.page.getByRole('dialog').waitFor({ state: 'detached' });
    await restore.page.waitForFunction(() => document.activeElement?.id === 'focus-origin');
    assert.equal(await restore.page.evaluate(() => document.activeElement?.id), 'focus-origin', 'closing the dialog must restore focus to the previously focused element');
    assert.deepEqual(restore.errors, [], 'focus restoration must not produce browser errors');

    process.stdout.write('PASS: banner date boundaries, automatic show/hide, mobile layout, reduced motion, offers CTA, new-account welcome eligibility, one-time dismissal, account switching, keyboard focus trap and Escape, blocked-storage fallback, Cairo timezone boundaries, and shared expiry. No external requests.\n');
  } catch (error) {
    process.stderr.write((error && error.stack) || String(error)); process.exitCode = 1;
  } finally {
    for (const test of opened) { try { await test.context.close(); } catch {} }
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
})();
