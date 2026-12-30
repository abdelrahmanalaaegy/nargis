'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const previewUrl = process.env.NARGIS_BUSINESS_PREVIEW_URL;
if (!previewUrl) throw new Error('NARGIS_BUSINESS_PREVIEW_URL is required');
const parsedPreview = new URL(previewUrl);
assert.equal(parsedPreview.protocol, 'https:');
assert.equal(parsedPreview.hostname, 'fix-nargis-business-onboardi.nargis-business.pages.dev', 'test must target the exact PR branch alias');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    serviceWorkers: 'block',
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true
  });
  const page = await context.newPage();
  const supabaseNetworkRequests = [];
  const pageErrors = [];
  page.on('request', request => {
    try {
      const url = new URL(request.url());
      if (url.hostname.endsWith('.supabase.co')) {
        supabaseNetworkRequests.push({ method: request.method(), url: url.href });
      }
    } catch {}
  });
  page.on('pageerror', error => pageErrors.push(String(error)));

  try {
    let response = await page.goto(previewUrl, { waitUntil: 'domcontentloaded', timeout: 45000 });
    let entryDebug;
    for (let attempt = 0; attempt < 24; attempt += 1) {
      await page.waitForTimeout(5000);
      entryDebug = await page.evaluate(() => ({
        href: location.href,
        hostname: location.hostname,
        title: document.title,
        demo: window.nargisBusinessPreviewDemo === true,
        bodyText: document.body?.innerText?.slice(0, 350) || '',
        scripts: [...document.scripts].map(script => script.src).filter(Boolean).slice(0, 8)
      }));
      if (entryDebug.demo) break;
      if (attempt < 23) response = await page.reload({ waitUntil: 'domcontentloaded', timeout: 45000 });
    }
    console.log('BUSINESS PREVIEW ENTRY', JSON.stringify({ status: response?.status(), ...entryDebug }));
    assert.equal(entryDebug.demo, true, 'preview host must enable demo mode: ' + JSON.stringify(entryDebug));
    await page.waitForFunction(() => document.querySelectorAll('.merchant-home-business').length === 3, null, { timeout: 20000 });

    const screen = await page.evaluate(() => ({
      role: document.body.dataset.appRole,
      demo: window.nargisBusinessPreviewDemo === true,
      banner: getComputedStyle(document.body, '::after').content,
      heading: document.querySelector('.merchant-page-heading')?.innerText || '',
      activities: [...document.querySelectorAll('.merchant-home-business')].map(node => node.innerText),
      loginPrompt: document.body.innerText.includes('سجّل الدخول للمتابعة')
    }));
    assert.equal(screen.role, 'business');
    assert.equal(screen.demo, true);
    assert.match(screen.banner, /معاينة تجريبية للقراءة فقط/);
    assert.match(screen.heading, /أهلاً بيك/);
    assert.equal(screen.activities.length, 3);
    assert.ok(screen.activities.some(value => value.includes('مخبز النرجس التجريبي')));
    assert.ok(screen.activities.some(value => value.includes('زهرة النرجس للخدمات')));
    assert.ok(screen.activities.some(value => value.includes('متجر البيت الجميل')));
    assert.equal(screen.loginPrompt, false, 'preview must open after the sign-in screen');

    const dismissInstallOffer = page.getByRole('button', { name: 'مش دلوقتي' });
    if (await dismissInstallOffer.isVisible().catch(() => false)) await dismissInstallOffer.click();

    await page.getByRole('button', { name: 'قيد المراجعة' }).click();
    assert.equal(await page.locator('.merchant-home-business').count(), 1, 'local demo filters should work');
    await page.getByRole('button', { name: 'الكل' }).click();
    assert.equal(await page.locator('.merchant-home-business').count(), 3);

    const probes = await page.evaluate(async () => {
      const read = await fetch('https://tvjghotcgsdzafnkeudn.supabase.co/rest/v1/businesses?select=id');
      const readBody = await read.json();
      const write = await fetch('https://tvjghotcgsdzafnkeudn.supabase.co/rest/v1/businesses', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'must-not-be-written' })
      });
      const writeBody = await write.json();
      return {
        readStatus: read.status,
        readBody,
        writeStatus: write.status,
        writeBody,
        resourceHosts: performance.getEntriesByType('resource').map(entry => entry.name).filter(url => url.includes('supabase.co'))
      };
    });
    assert.equal(probes.readStatus, 200);
    assert.deepEqual(probes.readBody, []);
    assert.equal(probes.writeStatus, 403);
    assert.equal(probes.writeBody.code, 'NARGIS_PREVIEW_READ_ONLY');
    assert.deepEqual(probes.resourceHosts, [], 'Supabase calls must be intercepted before reaching the network');
    assert.deepEqual(supabaseNetworkRequests, [], 'the preview must not contact any Supabase host');
    assert.deepEqual(pageErrors, [], 'preview must render without browser runtime errors');

    console.log('PASS: exact Business Preview alias opens the post-login mock dashboard; three synthetic activities and local filters work; Supabase reads are mocked and writes return 403 without network traffic.');
  } finally {
    await context.close();
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
