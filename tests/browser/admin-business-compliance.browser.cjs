'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

const origin = 'http://127.0.0.1:4177';
const baselineOrigin = 'http://127.0.0.1:4178';
const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', '4177', '--strictPort'], {
  stdio: 'ignore',
  env: process.env
});
const baselineServer = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', '4178', '--strictPort', '--outDir', '/tmp/nargis-main-dist'], {
  stdio: 'ignore',
  env: process.env
});
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitForServer(target) {
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      const response = await fetch(target + '/control.html');
      if (response.ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error('Vite preview did not become ready');
}

(async () => {
  let browser;
  try {
    await Promise.all([waitForServer(origin), waitForServer(baselineOrigin)]);
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      serviceWorkers: 'block',
      viewport: { width: 360, height: 800 },
      isMobile: true,
      hasTouch: true
    });
    const page = await context.newPage();
    const errors = [];
    let feedCalls = 0;
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem('nargis-session-v2:tvjghotcgsdzafnkeudn', JSON.stringify({
        access_token: 'synthetic-admin-compliance-access',
        refresh_token: 'synthetic-admin-compliance-refresh',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: '00000000-0000-4000-8000-000000000001', email: 'admin-test@example.invalid' }
      }));
    });
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.hostname.endsWith('.supabase.co')) {
        if (url.pathname === '/auth/v1/user') {
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: '00000000-0000-4000-8000-000000000001', email: 'admin-test@example.invalid' }) });
        }
        if (url.pathname === '/rest/v1/rpc/admin_businesses_control_v1') {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify([{
              business_id: '00000000-0000-4000-8000-000000000021',
              name: 'نشاط تجريبي للمراجعة',
              owner_email: 'merchant-test@example.invalid',
              status: 'approved',
              deleted_at: null,
              merchant_deleted_at: null,
              admin_paused: false,
              admin_paused_until: null,
              paused: false,
              review_revision: 4,
              admin_pause_reason: null,
              deleted_reason: null
            }])
          });
        }
        if (url.pathname === '/rest/v1/rpc/admin_business_compliance_feed_v1') {
          feedCalls++;
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              state: 'ready',
              checked_at: '2026-12-25T21:18:30.000Z',
              checked_activities: 96,
              total: 1,
              counts: { duplicate_name: 1 },
              items: [{
                business_id: '00000000-0000-4000-8000-000000000011',
                business_name: 'مخبز تجريبي',
                status: 'approved',
                paused: false,
                created_at: '2026-12-20T10:00:00.000Z',
                area_id: 'n1',
                area_name: 'النرجس 1',
                category_id: 'shops',
                category_name: 'محلات',
                issue_codes: ['duplicate_name']
              }]
            })
          });
        }
        if (url.pathname === '/rest/v1/rpc/v5_admin_access_status') {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify('super_admin')
          });
        }
        if (url.pathname === '/rest/v1/admin_members') {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify([{ user_id: '00000000-0000-4000-8000-000000000001' }])
          });
        }
        if (url.pathname === '/rest/v1/profiles') {
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ id: '00000000-0000-4000-8000-000000000001', display_name: 'مسؤول تجريبي' }]) });
        }
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
      }
      if (url.hostname.includes('googleapis.com') || url.hostname.includes('gstatic.com')) return route.abort();
      return route.continue();
    });

    await page.goto(origin + '/control.html#business-quality', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.dataset.appRole === 'control', null, { timeout: 10000 });
    await page.waitForFunction(() => typeof window.nargisAdminBusinessComplianceFeed === 'function', null, { timeout: 10000 });
    await page.getByRole('heading', { name: 'فحص سلامة بيانات الأنشطة' }).waitFor({ state: 'visible', timeout: 15000 });
    await page.getByText('مخبز تجريبي', { exact: true }).waitFor({ state: 'visible', timeout: 15000 });
    assert.equal(await page.getByText('اسم نشاط مكرر', { exact: true }).count(), 1);
    assert.match(await page.locator('.business-compliance-meta').innerText(), /٩٦|96/, 'admin screen must show the background scan scope');
    const activityLink = page.locator('.business-compliance-row a');
    assert.equal(await activityLink.count(), 1);
    assert.ok((await activityLink.getAttribute('href')).startsWith('#moderate/businesses/all/0/'));
    const refreshed = page.waitForResponse(response => response.url().includes('/rest/v1/rpc/admin_business_compliance_feed_v1') && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'تحديث النتائج' }).click();
    await refreshed;
    await page.waitForFunction(() => document.querySelector('.business-compliance-row')?.innerText.includes('مخبز تجريبي'), null, { timeout: 10000 });
    assert.equal(feedCalls, 2, 'refresh must request a new background scan result');
    assert.deepEqual(errors, [], 'admin compliance route must not produce browser runtime errors: ' + errors.join('; '));
    const headerScreens = [
      ['#important-places-admin', '.important-places-admin > header'],
      ['#admin-sections', '.business-form-heading'],
      ['#taxonomy', '.taxonomy-review-heading'],
      ['#business-quality', '.business-compliance-heading'],
      ['#catalog-archive', '.admin-catalog-archive-heading'],
      ['#ads-admin', '.admin-merchant-ads-head'],
      ['#ratings-admin', '.rating-feedback-heading'],
      ['#notices/0', '.notice-center-head13']
    ];
    for (const [hash, selector] of headerScreens) {
      await page.goto(origin + '/control.html' + hash, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('body[data-app-role="control"]', { timeout: 10000 });
      await page.locator('#ref-header').waitFor({ state: 'visible', timeout: 10000 });
      await page.locator(selector).waitFor({ state: 'visible', timeout: 15000 });
      await page.evaluate(() => window.scrollTo(0, 0));
      const layout = await page.evaluate(selector => {
        const app = document.querySelector('#ref-header');
        const inner = document.querySelector(selector);
        const appRect = app.getBoundingClientRect();
        const innerRect = inner.getBoundingClientRect();
        return {
          appPosition: getComputedStyle(app).position,
          innerPosition: getComputedStyle(inner).position,
          appBottom: appRect.bottom,
          innerTop: innerRect.top,
          innerHeaders: [...document.querySelectorAll('#main header')].map(header => ({
            className: String(header.className || ''),
            position: getComputedStyle(header).position
          }))
        };
      }, selector);
      assert.equal(layout.appPosition, 'sticky', 'application header must remain sticky on ' + hash);
      assert.notEqual(layout.innerPosition, 'sticky', 'page header must stay in document flow on ' + hash);
      assert.ok(layout.innerTop >= layout.appBottom - 1,
        'page header must not overlap the application header on ' + hash + ': ' + JSON.stringify(layout));
      assert.ok(layout.innerHeaders.every(header => header.position !== 'sticky'),
        'no inner header may be sticky on ' + hash + ': ' + JSON.stringify(layout.innerHeaders));
    }
    process.stdout.write('PASS: all 8 admin screens with internal headers stay below the sticky app header on mobile.\\n');

    fs.mkdirSync('admin-header-evidence', { recursive: true });
    const capture = async (target, name, selector = '.account-card18', scrollY = 0) => {
      await page.goto(target, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('body[data-app-role="control"]', { timeout: 10000 });
      await page.locator('#ref-header').waitFor({ state: 'visible', timeout: 10000 });
      await page.locator(selector).waitFor({ state: 'visible', timeout: 15000 });
      await page.locator('#main > p[role="status"]').waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
      await page.evaluate(y => window.scrollTo(0, y), scrollY);
      await page.waitForTimeout(300);
      await page.screenshot({ path: 'admin-header-evidence/' + name });
    };
    await capture(baselineOrigin + '/control.html#admin-businesses-control/0', 'before-business-card-360px.png', '.account-card18', 300);
    await page.locator('button[data-open-business-hard-delete]').scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'admin-header-evidence/before-business-card-delete-action-360px.png' });
    await capture(origin + '/control.html#admin-businesses-control/0', 'after-business-card-360px.png', '.account-card18', 300);
    await page.locator('.business-hard-delete-details18').scrollIntoViewIfNeeded();
    await page.locator('.business-hard-delete-details18 > summary').click();
    await page.locator('[data-open-business-hard-delete]').scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'admin-header-evidence/after-business-card-delete-details-360px.png' });
    await capture(baselineOrigin + '/control.html#important-places-admin', 'before-important-places-360px.png', '.important-places-admin > header', 420);
    await capture(origin + '/control.html#important-places-admin', 'after-important-places-360px.png', '.important-places-admin > header', 420);
    await context.close();
  } catch (error) {
    fs.mkdirSync('admin-header-evidence', { recursive: true });
    fs.writeFileSync('admin-header-evidence/failure.txt', (error && error.stack) || String(error));
    process.stderr.write((error && error.stack) || String(error));
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
    baselineServer.kill('SIGTERM');
  }
})();
