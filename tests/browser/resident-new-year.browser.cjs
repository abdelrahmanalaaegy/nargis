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
async function openAt(browser, date, reducedMotion = 'no-preference') {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion });
  await context.addInitScript(value => {
    const NativeDate = Date;
    window.__NARGIS_TEST_NOW = value;
    class FixedDate extends NativeDate {
      constructor(...args) { if (args.length) super(...args); else super(window.__NARGIS_TEST_NOW); }
      static now() { return new NativeDate(window.__NARGIS_TEST_NOW).getTime(); }
    }
    globalThis.Date = FixedDate;
  }, date);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(origin + '/tests/visual/resident-new-year-preview.html', { waitUntil: 'networkidle' });
  return { context, page, errors };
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
      assert.equal(await test.page.locator('.resident-new-year-fireworks').count(), expected ? 1 : 0, 'fireworks visibility must match Cairo campaign date ' + date);
      assert.equal(await test.page.getByRole('dialog').count(), 0, 'no modal or separate welcome screen may appear');
      assert.deepEqual(test.errors, [], 'no browser errors for ' + date);
      await test.context.close();
    }
    for (const width of [320, 360, 390, 430]) {
      const test = await openAt(browser, '2026-12-31T12:00:00'); opened.push(test);
      await test.page.setViewportSize({ width, height: 844 });
      const overlay = test.page.locator('.resident-new-year-fireworks');
      await overlay.waitFor({ state: 'visible' });
      const metrics = await overlay.evaluate(element => ({
        width: element.getBoundingClientRect().width, height: element.getBoundingClientRect().height,
        childCount: element.children.length, pointerEvents: getComputedStyle(element).pointerEvents,
        childPointerEvents: getComputedStyle(element.firstElementChild).pointerEvents,
        documentWidth: document.documentElement.scrollWidth, viewportWidth: innerWidth,
        parentHeight: element.parentElement.getBoundingClientRect().height,
        parentPosition: getComputedStyle(element.parentElement).position
      }));
      assert.equal(metrics.childCount, 9, 'all scattered firework bursts should render');
      assert.equal(metrics.pointerEvents, 'none', 'overlay must never intercept taps');
      assert.equal(metrics.childPointerEvents, 'none', 'firework elements must never intercept taps');
      assert.equal(metrics.parentPosition, 'relative', 'overlay must be positioned against the resident home');
      assert.ok(metrics.height >= metrics.parentHeight - 1, 'fireworks must span the full home page height');
      assert.ok(metrics.documentWidth <= metrics.viewportWidth + 1, 'fireworks must not create horizontal scrolling');
      const hit = await test.page.evaluate(() => {
        const card = document.querySelector('[data-activity-card]');
        const box = card.getBoundingClientRect();
        const x = box.left + box.width / 2, y = box.top + box.height / 2;
        return { href: document.elementFromPoint(x, y)?.closest('a')?.getAttribute('href') };
      });
      assert.equal(hit.href, '#activity-one', 'underlying activity link must remain the hit target through the fireworks overlay');
      assert.deepEqual(test.errors, [], 'mobile fireworks must not produce browser errors');
      await test.context.close();
    }
    const reduced = await openAt(browser, '2027-01-01T12:00:00', 'reduce'); opened.push(reduced);
    const reducedMotion = await reduced.page.locator('.resident-new-year-firework').first().evaluate(element => getComputedStyle(element).animationName);
    assert.equal(reducedMotion, 'none', 'reduced motion must disable the firework animation');
    const normal = await openAt(browser, '2027-01-01T12:00:00'); opened.push(normal);
    const normalMotion = await normal.page.locator('.resident-new-year-firework').first().evaluate(element => getComputedStyle(element).animationName);
    assert.equal(normalMotion, 'nargis-firework-burst', 'normal motion preference should animate fireworks');
    assert.deepEqual(normal.errors, [], 'normal motion should not produce browser errors');
    process.stdout.write('PASS: Cairo campaign boundaries, fireworks distributed across the home page, mobile layout, full-page overlay, non-blocking activity taps, no modal, and reduced-motion support.\\n');
  } catch (error) {
    process.stderr.write((error && error.stack) || String(error)); process.exitCode = 1;
  } finally {
    for (const test of opened) { try { await test.context.close(); } catch {} }
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
})();
