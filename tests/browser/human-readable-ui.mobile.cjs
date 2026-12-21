'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { mkdirSync } = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const currentOrigin = 'http://127.0.0.1:4173';
const baselineOrigin = 'http://127.0.0.1:4174';
const currentServer = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { stdio: 'ignore', env: process.env });
const baselineServer = spawn('npm', ['run', 'preview', '--', '--outDir', '/tmp/nargis-main-dist', '--host', '127.0.0.1', '--port', '4174', '--strictPort'], { stdio: 'ignore', env: process.env });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const screenshots = path.join(process.cwd(), 'artifacts', 'mobile');
mkdirSync(screenshots, { recursive: true });

async function waitForServer(origin) {
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      const response = await fetch(origin);
      if (response.ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error('تعذر تشغيل نسخة المعاينة المحلية.');
}

(async () => {
  let browser;
  try {
    await Promise.all([waitForServer(currentOrigin), waitForServer(baselineOrigin)]);
    browser = await chromium.launch({ headless: true });
    const results = [];
    for (const [role, route] of [
      ['resident', '/index.html'],
      ['business', '/business.html'],
      ['admin', '/control.html']
    ]) {
      for (const [version, origin] of [['before', baselineOrigin], ['after', currentOrigin]]) {
        const context = await browser.newContext({
          serviceWorkers: 'block',
          viewport: { width: 390, height: 844 },
          deviceScaleFactor: 1,
          isMobile: true,
          hasTouch: true
        });
        const page = await context.newPage();
        await page.route('https://fonts.googleapis.com/**', routeRequest => routeRequest.abort());
        await page.route('https://fonts.gstatic.com/**', routeRequest => routeRequest.abort());
        await page.route('https://tvjghotcgsdzafnkeudn.supabase.co/**', routeRequest => routeRequest.abort());
        await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => document.body.hasAttribute('data-react-shell-ready'), null, { timeout: 10000 });
        await page.waitForFunction(() => !document.body.hasAttribute('data-booting'), null, { timeout: 15000 });
        const metrics = await page.evaluate(() => ({
          viewportWidth: window.innerWidth,
          documentWidth: document.documentElement.scrollWidth,
          visibleText: document.body.innerText
        }));
        if (version === 'after') {
          assert.ok(metrics.documentWidth <= metrics.viewportWidth + 1, role + ' mobile page must not overflow horizontally');
          assert.doesNotMatch(metrics.visibleText, /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i, role + ' must not show UUIDs');
          assert.doesNotMatch(metrics.visibleText, /معرّف العنصر|معرف العنصر|معرّف الحساب|المنفذ:|Web Push|PGRST\d+|HTTP\s+\d{3}/i, role + ' must not show internal terminology');
        }
        const file = path.join(screenshots, role + '-' + version + '-390x844.png');
        await page.screenshot({ path: file });
        results.push({ role, version, viewportWidth: metrics.viewportWidth, documentWidth: metrics.documentWidth, screenshot: file });
        await context.close();
      }
    }
    for (const result of results) process.stdout.write('MOBILE UI ' + JSON.stringify(result) + String.fromCharCode(10));
  } finally {
    if (browser) await browser.close();
    currentServer.kill('SIGTERM');
    baselineServer.kill('SIGTERM');
  }
})().catch(error => {
  process.stderr.write((error && error.stack) || String(error));
  process.exitCode = 1;
});
