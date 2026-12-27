'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { mkdirSync, writeFileSync } = require('node:fs');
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
        let businessId;
        const supabaseTraffic = { requests: [], blockedWrites: [], forbiddenHosts: [] };
        if (role === 'business') {
          const supabaseHost = 'tvjghotcgsdzafnkeudn.supabase.co';
          const userId = '00000000-0000-4000-8000-000000000191';
          businessId = '00000000-0000-4000-8000-000000000192';
          const profile = { display_name: 'حساب اختبار بصري معزول', contact_phone: '01000000000', area_id: 'n1', building_number: '1' };
          const business = { id: businessId, owner_id: userId, name: 'نشاط اختبار بصري معزول', status: 'approved', category_id: 'shops', area_id: 'n1', paused: false };
          
          await context.addInitScript(({ userId }) => {
            localStorage.setItem('nargis-demo', 'false');
            const visualSession = JSON.stringify({
              access_token: 'isolated-visual-test-access',
              refresh_token: 'isolated-visual-test-refresh',
              expires_at: Math.floor(Date.now() / 1000) + 3600,
              user: { id: userId }
            });
            // The same test compares main (legacy key) with the scoped-session branch.
            // Seed both: each build reads only its own namespace, and the new build
            // prefers the scoped value then removes the legacy copy.
            localStorage.setItem('nargis-session-v2', visualSession);
            localStorage.setItem('nargis-session-v2:tvjghotcgsdzafnkeudn', visualSession);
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
              '/rest/v1/rpc/merchant_terms_status_v1',
              '/rest/v1/rpc/business_rating_feedback',
              '/rest/v1/rpc/get_my_business_compliance_v1',
              '/rest/v1/rpc/notification_unread_count_v3',
              '/functions/v1/nargis-startup-diagnostics-v1'
            ]);
            if (request.method() === 'POST' && mockedReadOnlyPosts.has(url.pathname)) {
              if (url.pathname === '/rest/v1/rpc/merchant_terms_status_v1') return reply(200, { state: 'accepted', version: '2026-12-27-v1', terms: ['شرط اختبار 1','شرط اختبار 2','شرط اختبار 3','شرط اختبار 4','شرط اختبار 5','شرط اختبار 6','شرط اختبار 7','شرط اختبار 8'], effective_at: '2026-12-27T00:00:00.000Z', grace_deadline: '2027-01-10T00:00:00.000Z', accepted_at: '2026-12-27T00:00:00.000Z' });
              if (url.pathname === '/rest/v1/rpc/notification_unread_count_v3') return reply(200, 0);
              return reply(200, url.pathname.endsWith('nargis-startup-diagnostics-v1') ? { ok: true, isolated: true } : []);
            }
            if (request.method() !== 'GET') {
              supabaseTraffic.blockedWrites.push({ method: request.method(), path: url.pathname });
              return reply(405, { message: 'Writes are disabled in this isolated visual test.' });
            }
            if (url.pathname === '/auth/v1/user') return reply(200, { id: userId });
            if (url.pathname === '/rest/v1/profiles') return reply(200, [profile]);
            if (url.pathname === '/rest/v1/businesses') return reply(200, [business]);
            if (url.pathname === '/rest/v1/catalog_items') return reply(200, [{
              id: '00000000-0000-4000-8000-000000000193',
              business_id: businessId,
              kind: 'product',
              name: 'منتج اختبار بصري',
              description: 'عنصر تجريبي لقياس عرض بطاقة المنتج على الهاتف.',
              price: 125,
              available: true,
              status: 'approved'
            }]);
            if (url.pathname === '/rest/v1/offers') return reply(200, [{
              id: '00000000-0000-4000-8000-000000000194',
              business_id: businessId,
              title: 'عرض اختبار بصري',
              description: 'عرض تجريبي لقياس عرض بطاقة العرض على الهاتف.',
              price: 90,
              old_price: 120,
              starts_at: new Date(Date.now() - 86400000).toISOString(),
              ends_at: new Date(Date.now() + 7 * 86400000).toISOString(),
              status: 'approved'
            }]);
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
        if (role === 'business' && version === 'before') {
          await page.goto(origin + route + '#manage/' + businessId, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('.business-manage-heading h1', { timeout: 20000 });
          await page.screenshot({ path: path.join(screenshots, 'business-manage-before-390x844.png') });
        }
        if (version === 'after') {
          assert.ok(metrics.documentWidth <= metrics.viewportWidth + 1, role + ' mobile page must not overflow horizontally');
          assert.doesNotMatch(metrics.visibleText, /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i, role + ' must not show UUIDs');
          assert.doesNotMatch(metrics.visibleText, /معرّف العنصر|معرف العنصر|معرّف الحساب|المنفذ:|Web Push|PGRST\d+|HTTP\s+\d{3}/i, role + ' must not show internal terminology');
          if (role === 'business') {
            assert.match(metrics.visibleText, /لوحة النشاط/, 'business screenshot must show the authenticated dashboard, not the sign-in screen');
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
                statsColumns: (() => { const stats = document.querySelector('.merchant-stats'); return stats ? getComputedStyle(stats).gridTemplateColumns : null; })()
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

          // Exercise the real Business management and catalog routes with synthetic rows.
          await page.goto(origin + route + '#manage/' + businessId, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('.business-manage-heading h1', { timeout: 20000 });
          await page.screenshot({ path: path.join(screenshots, 'business-manage-overview-after-390x844.png') });
          await page.getByRole('button', { name: 'الإعدادات' }).click();
          await page.waitForSelector('.business-settings-panel', { timeout: 10000 });
          await page.screenshot({ path: path.join(screenshots, 'business-settings-after-390x844.png') });
          await page.getByRole('button', { name: 'نظرة عامة' }).click();
          await page.getByRole('button', { name: 'المنتجات' }).click();
          await page.screenshot({ path: path.join(screenshots, 'business-products-after-390x844.png') });
          await page.waitForSelector('.managed-item', { timeout: 20000 });
          const management = await page.evaluate(() => ({
            heading: document.querySelector('.business-manage-heading h1')?.textContent?.trim(),
            items: document.querySelectorAll('.managed-item').length,
            actions: Array.from(document.querySelectorAll('.business-manage-actions .btn')).map(node => {
              const rect = node.getBoundingClientRect();
              return { text: node.textContent.trim(), left: rect.left, right: rect.right, width: rect.width, height: rect.height };
            })
          }));
          assert.equal(management.heading, 'نشاط اختبار بصري معزول', 'management route must show the isolated business');
          assert.ok(management.items >= 1, 'products tab must render the isolated product fixture');
          assert.ok(management.actions.length >= 2, 'management route must expose add-product and create-offer actions');
          await page.getByRole('button', { name: 'العروض' }).click();
          await page.waitForFunction(() => document.body.innerText.includes('عرض اختبار بصري') || document.body.innerText.includes('لا توجد عروض بعد'), null, { timeout: 20000 });
          const offerCount = await page.locator('.managed-item').count();
          const offerRead = supabaseTraffic.requests.some(item => item.method === 'GET' && item.path === '/rest/v1/offers');
          assert.ok(offerRead, 'management feed must request the isolated offers fixture');
          assert.ok(offerCount >= 1, 'offers tab must render the isolated offer fixture');
          assert.match(await page.locator('body').innerText(), /عرض اختبار بصري/, 'offers tab must show the mocked offer title');
          await page.getByRole('button', { name: 'المنتجات' }).click();
          await page.waitForSelector('.managed-item', { timeout: 20000 });
          for (const width of [320, 360, 430]) {
            await page.setViewportSize({ width, height: 844 });
            const layout = await page.evaluate(() => ({
              viewportWidth: innerWidth,
              documentWidth: document.documentElement.scrollWidth,
              actionRects: Array.from(document.querySelectorAll('.business-manage-actions .btn')).map(node => {
                const rect = node.getBoundingClientRect();
                const style = getComputedStyle(node); return { text: node.textContent.trim(), left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height, display: style.display, cssWidth: style.width, maxWidth: style.maxWidth, flex: style.flex, gridColumn: style.gridColumn, parentDisplay: getComputedStyle(node.parentElement).display, parentColumns: getComputedStyle(node.parentElement).gridTemplateColumns };
              }),
              itemRects: Array.from(document.querySelectorAll('.managed-item')).map(node => {
                const rect = node.getBoundingClientRect();
                return { left: rect.left, right: rect.right, width: rect.width, height: rect.height };
              })
            }));
            assert.ok(layout.documentWidth <= width + 1, 'business management must not overflow at ' + width + 'px');
            assert.ok(layout.actionRects.every(rect => rect.width > 0 && rect.height > 0 && rect.left >= -1 && rect.right <= width + 1), 'management actions must fit at ' + width + 'px');
            assert.equal(layout.actionRects.length, 2, 'management page must show exactly two primary actions at ' + width + 'px');
            console.log('BUSINESS CTA GEOMETRY', JSON.stringify({ width, actions: layout.actionRects })); assert.ok(Math.abs(layout.actionRects[0].width - layout.actionRects[1].width) <= 1, 'primary actions must have equal widths at ' + width + 'px: ' + JSON.stringify(layout.actionRects));
            assert.ok(Math.abs(layout.actionRects[0].height - layout.actionRects[1].height) <= 1, 'primary actions must have equal heights at ' + width + 'px');
            if (width <= 420) {
              assert.ok(Math.abs(layout.actionRects[0].left - layout.actionRects[1].left) <= 1, 'stacked actions must share the same horizontal alignment at ' + width + 'px');
              assert.ok(layout.actionRects[1].top > layout.actionRects[0].bottom, 'stacked actions must have a visible vertical gap at ' + width + 'px');
            } else {
              assert.ok(Math.abs(layout.actionRects[0].top - layout.actionRects[1].top) <= 1, 'wide-screen actions must share the same row at ' + width + 'px');
            }
            assert.ok(layout.itemRects.every(rect => rect.width > 0 && rect.left >= -1 && rect.right <= width + 1), 'catalog cards must fit at ' + width + 'px');
            const file = path.join(screenshots, 'business-manage-after-' + width + 'x844.png');
            await page.screenshot({ path: file });
            results.push({ role, route: 'manage', viewportWidth: width, documentWidth: layout.documentWidth, actionCount: layout.actionRects.length, itemCount: layout.itemRects.length, screenshot: file });
          }

          for (const [kind, hash, heading] of [
            ['product', '#item/catalog_items/' + businessId, 'إضافة منتج أو خدمة'],
            ['offer', '#item/offers/' + businessId, 'إنشاء عرض']
          ]) {
            await page.goto(origin + route + hash, { waitUntil: 'domcontentloaded' });
            await page.waitForSelector('.business-form-heading h1', { timeout: 20000 });
            const title = await page.locator('.business-form-heading h1').textContent();
            assert.equal(title.trim(), heading, kind + ' form must load its intended route');
            for (const width of [320, 360, 430]) {
              await page.setViewportSize({ width, height: 844 });
              const layout = await page.evaluate(() => ({
                viewportWidth: innerWidth,
                documentWidth: document.documentElement.scrollWidth,
                heading: (() => {
                  const node = document.querySelector('.business-form-heading');
                  const style = getComputedStyle(node);
                  return { backgroundColor: style.backgroundColor, backgroundImage: style.backgroundImage, beforeContent: getComputedStyle(node, '::before').content, afterContent: getComputedStyle(node, '::after').content };
                })(),
                form: (() => {
                  const node = document.querySelector('.business-form-card');
                  const rect = node.getBoundingClientRect();
                  return { left: rect.left, right: rect.right, width: rect.width };
                })(),
                controls: Array.from(document.querySelectorAll('.business-form-card input,.business-form-card select,.business-form-card textarea,.business-form-card button')).map(node => {
                  const rect = node.getBoundingClientRect();
                  return { left: rect.left, right: rect.right, width: rect.width, height: rect.height };
                })
              }));
              assert.equal(layout.heading.backgroundColor, 'rgb(255, 255, 255)', kind + ' heading must use the approved white background at ' + width + 'px: ' + JSON.stringify(layout.heading));
              assert.equal(layout.heading.backgroundImage, 'none', kind + ' heading must not use a gradient or image at ' + width + 'px: ' + JSON.stringify(layout.heading));
              assert.ok(['none', 'normal'].includes(layout.heading.beforeContent) && ['none', 'normal'].includes(layout.heading.afterContent), kind + ' heading must not show decorative pseudo-elements at ' + width + 'px');
              assert.ok(layout.documentWidth <= width + 1, kind + ' form must not overflow at ' + width + 'px');
              assert.ok(layout.form.width > 0 && layout.form.left >= -1 && layout.form.right <= width + 1, kind + ' form card must fit at ' + width + 'px');
              assert.ok(layout.controls.every(rect => rect.width > 0 && rect.left >= -1 && rect.right <= width + 1), kind + ' controls must fit at ' + width + 'px');
              const file = path.join(screenshots, 'business-' + kind + '-after-' + width + 'x844.png');
              await page.screenshot({ path: file });
              results.push({ role, route: kind, viewportWidth: width, documentWidth: layout.documentWidth, controlCount: layout.controls.length, screenshot: file });

              // Scroll to the final form action and verify it is not obscured by fixed mobile navigation.
              const footerCheck = await page.evaluate(async () => {
                const buttons = Array.from(document.querySelectorAll('.business-form-card button')).filter(node => {
                  const style = getComputedStyle(node);
                  return style.display !== 'none' && style.visibility !== 'hidden' && !node.disabled;
                });
                const finalAction = buttons.at(-1);
                if (!finalAction) return { hasFinalAction: false };
                const nav = document.querySelector('.merchant-shell #nav');
                const navRect = nav ? nav.getBoundingClientRect() : null;
                const navVisible = Boolean(nav && getComputedStyle(nav).display !== 'none' && navRect.height > 0);
                const initialRect = finalAction.getBoundingClientRect();
                // Fixed navigation overlays the viewport; scrollIntoView alone does not
                // account for that overlay when the button is already technically visible.
                // Move the document until the action clears the navigation with a small gap.
                if (navVisible) {
                  window.scrollBy({ top: Math.max(0, initialRect.bottom - (navRect.top - 12)), left: 0, behavior: 'instant' });
                } else {
                  finalAction.scrollIntoView({ block: 'end', inline: 'nearest' });
                }
                await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                const rect = finalAction.getBoundingClientRect();
                return {
                  hasFinalAction: true,
                  actionText: finalAction.textContent.trim(),
                  actionTop: rect.top,
                  actionBottom: rect.bottom,
                  viewportHeight: innerHeight,
                  navVisible,
                  navTop: navVisible ? navRect.top : null,
                  navBottom: navVisible ? navRect.bottom : null,
                  intersectsNavigation: navVisible && rect.bottom > navRect.top + 1 && rect.top < navRect.bottom - 1,
                  scrollY,
                  scrollHeight: document.documentElement.scrollHeight
                };
              });
              assert.ok(footerCheck.hasFinalAction, kind + ' form must expose a final action at ' + width + 'px');
              assert.ok(footerCheck.actionTop >= -1 && footerCheck.actionBottom <= footerCheck.viewportHeight + 1, kind + ' final action must be reachable in the viewport at ' + width + 'px: ' + JSON.stringify(footerCheck));
              assert.ok(!footerCheck.intersectsNavigation, kind + ' final action must not be obscured by mobile navigation at ' + width + 'px: ' + JSON.stringify(footerCheck));
              const footerFile = path.join(screenshots, 'business-' + kind + '-footer-after-' + width + 'x844.png');
              await page.screenshot({ path: footerFile });
              results.push({ role, route: kind + '-footer', viewportWidth: width, ...footerCheck, screenshot: footerFile });
            }
          }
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
  const diagnostic = (error && error.stack) || String(error);
  try {
    mkdirSync(screenshots, { recursive: true });
    writeFileSync(path.join(screenshots, 'mobile-test-failure.txt'), diagnostic + String.fromCharCode(10), 'utf8');
  } catch (artifactError) {
    process.stderr.write('Unable to persist mobile failure diagnostics: ' + String(artifactError) + String.fromCharCode(10));
  }
  process.stderr.write(diagnostic + String.fromCharCode(10));
  process.exitCode = 1;
});
