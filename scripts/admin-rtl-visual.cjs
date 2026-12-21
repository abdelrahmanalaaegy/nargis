'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const origin = process.env.NARGIS_VISUAL_ORIGIN || 'http://127.0.0.1:4173';
const widths = [320, 360, 390, 430, 768];

async function main() {
  fs.mkdirSync('admin-rtl-evidence', { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
    for (const width of widths) {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        deviceScaleFactor: 1,
        isMobile: width <= 430,
        hasTouch: width <= 430
      });
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));
      await page.goto(origin + '/tests/visual/admin-sections-preview.html', { waitUntil: 'networkidle' });
      await page.locator('.admin-section-card').first().waitFor();
      await page.locator('.admin-section-audit').waitFor();
      await page.waitForFunction(() => document.querySelectorAll('.admin-section-card').length === 18);

      const result = await page.evaluate(() => {
        const rect = element => {
          const r = element.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
        };
        const cards = [...document.querySelectorAll('.admin-section-card')];
        const textNodes = [...document.querySelectorAll(
          '.admin-sections-page h1,.admin-sections-page h2,.admin-sections-page p,' +
          '.admin-sections-page .tag,.admin-sections-page button,' +
          '.admin-section-audit-row strong,.admin-section-audit-row span'
        )];
        const overflowing = textNodes.filter(el =>
          el.scrollWidth > el.clientWidth + 1 ||
          rect(el).left < -1 ||
          rect(el).right > window.innerWidth + 1
        ).map(el => ({ tag: el.tagName, text: (el.innerText || '').slice(0, 90),
          clientWidth: el.clientWidth, scrollWidth: el.scrollWidth, bounds: rect(el) }));
        const overlappingCards = cards.slice(1).filter((card, i) => {
          const previous = rect(cards[i]);
          const current = rect(card);
          return current.top < previous.bottom - 1;
        }).length;
        return {
          viewport: window.innerWidth,
          documentWidth: document.documentElement.scrollWidth,
          cardCount: cards.length,
          overflowing,
          overlappingCards,
          cardLayout: cards.slice(0, 2).map(card => ({card: rect(card), copy: rect(card.querySelector('.admin-section-copy')), actions: rect(card.querySelector('.admin-section-actions'))})),
          buttons: [...document.querySelectorAll('.admin-section-card button')].map(rect)
        };
      });

      await page.screenshot({ path: 'admin-rtl-evidence/admin-sections-' + width + 'px.png', fullPage: true, animations: 'disabled' });
      console.log('LAYOUT ' + width + 'px ' + JSON.stringify(result.cardLayout));
      assert.equal(result.documentWidth, width, 'page must not overflow horizontally at ' + width + 'px');
      assert.equal(result.cardCount, 18);
      assert.equal(result.overflowing.length, 0,
        'Arabic text or controls overflow their visible bounds at ' + width + 'px: ' + JSON.stringify(result.overflowing));
      assert.equal(result.overlappingCards, 0, 'section cards overlap at ' + width + 'px');
      for (const button of result.buttons) {
        assert.ok(button.left >= -1 && button.right <= width + 1,
          'action button exceeds viewport at ' + width + 'px: ' + JSON.stringify(button));
      }
      assert.deepEqual(pageErrors, [], 'browser runtime errors at ' + width + 'px');
      await page.screenshot({
        path: 'admin-rtl-evidence/admin-sections-' + width + 'px.png',
        fullPage: true,
        animations: 'disabled'
      });
      console.log('PASS admin RTL visual fixture at ' + width + 'px; cards=' + result.cardCount);
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
