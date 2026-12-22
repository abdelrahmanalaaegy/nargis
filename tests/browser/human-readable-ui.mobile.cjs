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
        if (role === 'business') {
          const supabaseHost = 'tvjghotcgsdzafnkeudn.supabase.co';
          const userId = '00000000-0000-4000-8000-000000000191';
          const businessId = '00000000-0000-4000-8000-000000000192';
          const profile = { display_name: 'حساب اختبار بصري معزول', contact_phone: '01000000000', area_id: 'n1', building_number: '1' };
          const business = { id: businessId, owner_id: userId, name: 'نشاط اختبار بصري معزول', status: 'approved', category_id: 'shops', area_id: 'n1', paused: false };
          const supabaseTraffic = { requests: [], blockedWrites: [], forbiddenHosts: [] };
          await context.addInitScript(({ userId }) => {
            localStorage.setItem('nargis-demo', 'false');
            localStorage.setItem('nargis-session-v2', JSON.stringify({
              access_token: 'isolated-visual-test-access',
              refresh_token: 'isolated-visual-test-refresh',
              expires_at: Math.floor(Date.now() / 1000) + 3600,
              user: { id: userId }
            }));
          }, { userId });
          await page.route('**/*', async routeRequest => {
            const request = routeRequest.request();
            const url = new URL(request.url());
            if (!url.hostname.endsWith('.supabase.co')) return routeRequest.continue();
            if (url.hostname !== supabaseHost) {
              supabaseTraffic.forbiddenHosts.push(url.hostname);
              return routeRequest.abort();
            }
            supabaseTraffic.requests.push({ method: request.method(), path: url.pathname });
            const reply = (status, data) => routeRequest.fulfill({
              status,
              contentType: 'application/json',
              headers: {
                'access-control-allow-origin': '*',
                'access-control-allow-methods': 'GET,POST,OPTIONS',
                'access-control-allow-headers': '*'
              },
              body: data === null ? '' : JSON.stringify(data)
            });
            if (request.method() === 'OPTIONS') return reply(204, null);
            const mockedReadOnlyPosts = new Set([
              '/rest/v1/rpc/business_rating_feedback',
              '/rest/v1/rpc/get_my_business_compliance_v1',
              '/functions/v1/nargis-startup-diagnostics-v1'
            ]);
            if (request.method() === 'POST' && mockedReadOnlyPosts.has(url.pathname)) {
              return reply(200, url.pathname.endsWith('nargis-startup-diagnostics-v1') ? { ok: true, isolated: true } : []);
            }
            if (request.method() !== 'GET') {
              supabaseTraffic.blockedWrites.push({ method: request.method(), path: url.pathname });
              return reply(405, { message: 'Writes are disabled in this isolated visual test.' });
            }
            if (url.pathname === '/auth/v1/user') return reply(200, { id: userId });
            if (url.pathname === '/rest/v1/profiles') return reply(200, [profile]);
            if (url.pathname === '/rest/v1/businesses') return reply(200, [business]);
            if (url.pathname === '/rest/v1/entity_photos') return reply(200, []);
            return reply(200, []);
          });
          await page.goto(origin + route + '#mine', { waitUntil: 'domcontentloaded' });
          await page.waitForFunction(() => document.body.hasAttribute('data-react-shell-ready'), null, { timeout: 10000 });
          await page.waitForFunction(() => !document.body.hasAttribute('data-booting'), null, { timeout: 15000 });
          await page.waitForSelector('.business-home .owned-business', { timeout: 20000 });
          assert.deepEqual(supabaseTraffic.forbiddenHosts, [], 'business visual test must not contact another Supabase project');
          assert.deepEqual(supabaseTraffic.blockedWrites, [], 'business visual test must not attempt backend writes');
          assert.ok(supabaseTraffic.requests.some(item => item.path === '/rest/v1/businesses'), 'business dashboard must load its isolated fixture');
        } else {
          await page.route('https://tvjghotcgsdzafnkeudn.supabase.co/**', routeRequest => routeRequest.abort());
          await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
          await page.waitForFunction(() => document.body.hasAttribute('data-react-shell-ready'), null, { timeout: 10000 });
          await page.waitForFunction(() => !document.body.hasAttribute('data-booting'), null, { timeout: 15000 });
        }
        const metrics = await page.evaluate(() => ({
          viewportWidth: window.innerWidth,
          documentWidth: document.documentElement.scrollWidth,
          visibleText: document.body.innerText
        }));
        if (version === 'after') {
          assert.ok(metrics.documentWidth <= metrics.viewportWidth + 1, role + ' mobile page must not overflow horizontally');
          assert.doesNotMatch(metrics.visibleText, /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i, role + ' must not show UUIDs');
          assert.doesNotMatch(metrics.visibleText, /معرّف العنصر|معرف العنصر|معرّف الحساب|المنفذ:|Web Push|PGRST\d+|HTTP\s+\d{3}/i, role + ' must not show internal terminology');
          if (role === 'business') {
            assert.match(metrics.visibleText, /لوحة نشاطك/, 'business screenshot must show the authenticated dashboard, not the sign-in screen');
            assert.match(metrics.visibleText, /نشاط اختبار بصري معزول/, 'business screenshot must show the isolated activity fixture');
          }
        }
        const file = path.join(screenshots, role + '-' + version + '-390x844.png');
        await page.screenshot({ path: file });
        results.push({ role, version, viewportWidth: metrics.viewportWidth, documentWidth: metrics.documentWidth, screenshot: file });
        if (role === 'business' && version === 'after') {
          for (const width of [320, 360, 430]) {
            await page.setViewportSize({ width, height: 844 });
            const responsive = await page.evaluate(() => {
              const nav = document.querySelector('.merchant-shell #nav');
              const navLinks = Array.from(nav?.querySelectorAll('a') || []);
              const navRects = navLinks.map(link => {
                const rect = link.getBoundingClientRect();
                return { left: rect.left, right: rect.right, width: rect.width, height: rect.height };
              });
              return {
                viewportWidth: window.innerWidth,
                documentWidth: document.documentElement.scrollWidth,
                navVisible: Boolean(nav && getComputedStyle(nav).display !== 'none'),
                navRects,
                statsColumns: getComputedStyle(document.querySelector('.merchant-stats')).gridTemplateColumns
              };
            });
            assert.ok(responsive.documentWidth <= width + 1, 'business layout must not overflow at ' + width + 'px');
            assert.ok(responsive.navVisible, 'business mobile navigation must remain visible at ' + width + 'px');
            assert.ok(responsive.navRects.every(rect => rect.width > 0 && rect.height > 0 && rect.left >= -1 && rect.right <= width + 1), 'business navigation destinations must fit the viewport at ' + width + 'px');
            const responsiveFile = path.join(screenshots, 'business-after-' + width + 'x844.png');
            await page.screenshot({ path: responsiveFile });
            results.push({ role, version, viewportWidth: responsive.viewportWidth, documentWidth: responsive.documentWidth, navVisible: responsive.navVisible, statsColumns: responsive.statsColumns, screenshot: responsiveFile });
          }
          await page.setViewportSize({ width: 390, height: 844 });
        }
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
