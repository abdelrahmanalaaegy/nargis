'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

const origin = 'http://127.0.0.1:4178';
const host = 'tvjghotcgsdzafnkeudn.supabase.co';
const version = '2026-12-27-v1';
const terms = ['شروط التاجر الاختبارية الأولى', 'شروط التاجر الاختبارية الثانية'];
const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', '4178', '--strictPort'], { stdio: 'ignore', env: process.env });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt++) {
    try { const response = await fetch(origin + '/business.html'); if (response.ok) return; } catch {}
    await sleep(250);
  }
  throw new Error('Vite preview did not become ready');
}

async function openMerchant(browser, { complete = false, accepted = true, profileError = false } = {}) {
  const userId = '00000000-0000-4000-8000-000000000093';
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
  await context.addInitScript(({ userId }) => {
    window.__nargisBackgroundTaskErrors=[];
    window.addEventListener('nargis-background-task-error',event=>{
      const error=event.detail?.error;
      window.__nargisBackgroundTaskErrors.push({
        task:event.detail?.task||'unknown',
        status:Number(error?.status||0),
        message:String(error?.message||error||'')
      });
    });
    localStorage.setItem('nargis-demo', 'false');
    const claims = btoa(JSON.stringify({ iss: 'https://tvjghotcgsdzafnkeudn.supabase.co/auth/v1', ref: 'tvjghotcgsdzafnkeudn', sub: userId, session_id: '92000000-0000-4000-8000-000000000001' }));
    localStorage.setItem('nargis-session-v2', JSON.stringify({ access_token: 'e30.' + claims + '.synthetic-signature', refresh_token: 'synthetic-onboarding-refresh', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: userId, email: 'merchant-onboarding@example.invalid' } }));
  }, { userId });
  const page = await context.newPage();
  const state = {
    accepted, profileError,
    profile: { id: userId, display_name: complete ? 'تاجر مكتمل' : '', contact_phone: complete ? '01012345678' : '', area_id: 'n1', building_number: '' },
    acceptCalls: 0, profileReads: 0, profileWrites: 0, errors: []
  };
  page.on('pageerror', error => state.errors.push(error.message));
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (!url.hostname.endsWith('.supabase.co')) return route.continue();
    if (url.hostname !== host) return route.abort();
    const path = url.pathname, method = request.method();
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS', 'access-control-allow-headers': '*' };
    const reply = (status, data) => route.fulfill({ status, contentType: 'application/json', headers, body: data === null ? '' : JSON.stringify(data) });
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers, body: '' });
    let body = {};
    try { body = request.postData() ? JSON.parse(request.postData()) : {}; } catch {}
    if (path === '/auth/v1/user' && method === 'GET') return reply(200, { id: userId, email: 'merchant-onboarding@example.invalid' });
    if (path === '/rest/v1/profiles' && method === 'GET') {
      state.profileReads++;
      if (state.profileError) return reply(503, { message: 'synthetic profile status unavailable' });
      return reply(200, [state.profile]);
    }
    if (path === '/rest/v1/profiles' && (method === 'PATCH' || method === 'POST')) {
      state.profileWrites++;
      state.profile = { ...state.profile, ...body };
      return reply(200, [state.profile]);
    }
    if (path === '/rest/v1/rpc/merchant_terms_status_v1' && method === 'POST') {
      return reply(200, { state: state.accepted ? 'accepted' : 'required', version, terms, effective_at: '2026-12-27T00:00:00.000Z', grace_deadline: '2027-01-10T00:00:00.000Z', accepted_at: state.accepted ? '2026-12-27T10:00:00.000Z' : null });
    }
    if (path === '/rest/v1/rpc/accept_business_terms_v1' && method === 'POST') {
      assert.equal(body.p_version, version, 'acceptance must send the exact displayed version');
      state.acceptCalls++;
      state.accepted = true;
      return reply(200, { state: 'accepted', version, accepted_at: '2026-12-27T10:00:00.000Z' });
    }
    if (path === '/rest/v1/rpc/v5_admin_access_status' && method === 'POST') return reply(200, 'none');
    if (path.startsWith('/rest/v1/rpc/') && method === 'POST') return reply(200, []);
    if (path.startsWith('/rest/v1/') && method === 'GET') return reply(200, []);
    if (path.startsWith('/auth/v1/')) return reply(200, {});
    return reply(200, []);
  });
  await page.goto(origin + '/business.html#mine', { waitUntil: 'domcontentloaded' });
  return { context, page, state };
}

async function waitForProfile(page) {
  await page.waitForFunction(() => location.hash === '#profile' && document.querySelector('#main')?.dataset.accountView === 'profile', null, { timeout: 15000 });
  await page.locator('#profile-form [name="display_name"]').waitFor({ state: 'visible', timeout: 10000 });
}

(async () => {
  let browser;
  try {
    await waitForServer();
    browser = await chromium.launch({ headless: true });

    // New merchant: consent is mandatory, and the accepted incomplete account opens the form directly.
    const fresh = await openMerchant(browser, { accepted: false });
    try {
      await fresh.page.getByRole('heading', { name: 'شروط وأحكام التجار' }).waitFor({ timeout: 15000 });
      assert.equal(await fresh.page.locator('#main').evaluate(el => getComputedStyle(el).display), 'none', 'hidden legacy account content must not add blank page height under terms');
      await fresh.page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const termsBottom = await fresh.page.evaluate(() => ({ y: window.scrollY, max: Math.max(0, document.documentElement.scrollHeight - innerHeight) }));
      assert.ok(Math.abs(termsBottom.y - termsBottom.max) <= 1, 'terms page must stop at its last content without hidden legacy-page overflow');
      const accept = fresh.page.getByRole('button', { name: 'موافق ومتابعة' });
      assert.equal(await accept.isDisabled(), true, 'consent must be explicit');
      await fresh.page.locator('.merchant-terms-consent input').check();
      await accept.click();
      await waitForProfile(fresh.page);
      assert.equal(await fresh.page.evaluate(() => window.scrollY), 0, 'new profile page must open at the top');
      assert.equal(fresh.state.acceptCalls, 1);
      assert.equal(await fresh.page.locator('#main .merchant-profile-quick-links a[href="#merchant-terms"]').count(), 1);
      assert.equal(await fresh.page.locator('#main .merchant-profile-quick-links a[href="#account-requests/0"]').count(), 1);
      assert.equal(await fresh.page.locator('#main .merchant-profile-quick-links #logout-profile').count(), 1);
      assert.equal(await fresh.page.locator('#main .account-menu16:visible').count(), 0, 'account menu must stay hidden on the completion form');

      // Simulate a mobile keyboard shrinking the usable viewport while a field is focused.
      const phone = fresh.page.locator('#profile-form [name="contact_phone"]');
      await phone.focus();
      await fresh.page.setViewportSize({ width: 360, height: 480 });
      await phone.scrollIntoViewIfNeeded();
      const keyboardViewport = await fresh.page.evaluate(() => ({ active: document.activeElement?.name, height: innerHeight, scrollWidth: document.documentElement.scrollWidth, fieldBottom: document.activeElement?.getBoundingClientRect().bottom }));
      assert.equal(keyboardViewport.active, 'contact_phone');
      assert.ok(keyboardViewport.fieldBottom <= keyboardViewport.height + 1, 'focused field must remain visible in the reduced keyboard viewport');
      assert.ok(keyboardViewport.scrollWidth <= 362, 'profile form must not overflow horizontally on mobile');

      await fresh.page.locator('#profile-form [name="display_name"]').fill('تاجر جديد');
      await phone.fill('01012345678');
      await fresh.page.locator('#profile-form [name="area_id"]').selectOption('n1');
      await fresh.page.getByRole('button', { name: 'حفظ ومتابعة' }).click();
      await fresh.page.waitForFunction(() => location.hash.startsWith('#business/new'), null, { timeout: 15000 });
      assert.equal(fresh.state.profileWrites, 1, 'profile changes must be saved before activity creation');
      assert.ok(fresh.state.profileReads >= 2, 'profile state must be rechecked after save');
      assert.equal(fresh.state.errors.length, 0, fresh.state.errors.join(' | '));
    } finally { await fresh.context.close(); }

    // Returning merchant with incomplete data: route to the form and block browser-back bypass.
    const incomplete = await openMerchant(browser, { accepted: true });
    try {
      await waitForProfile(incomplete.page);
      await incomplete.page.evaluate(() => { location.hash = '#account'; });
      await waitForProfile(incomplete.page);
      assert.equal(await incomplete.page.locator('#main .account-menu16:visible').count(), 0);
      await incomplete.page.locator('#main .merchant-profile-quick-links a[href="#merchant-terms"]').click();
      await incomplete.page.getByRole('heading', { name: 'شروط وأحكام التجار' }).waitFor({ timeout: 10000 });
      await incomplete.page.locator('.merchant-terms-back').click();
      await waitForProfile(incomplete.page);
      await incomplete.page.locator('#main .merchant-profile-quick-links a[href="#account-requests/0"]').click();
      await incomplete.page.waitForFunction(() => location.hash === '#account-requests/0', null, { timeout: 10000 });
      await incomplete.page.evaluate(() => { location.hash = '#account'; });
      await waitForProfile(incomplete.page);
      assert.equal(incomplete.state.errors.length, 0, incomplete.state.errors.join(' | '));
    } finally { await incomplete.context.close(); }

    // Complete merchant: open the dashboard and retain account navigation after verification.
    const complete = await openMerchant(browser, { accepted: true, complete: true });
    try {
      await complete.page.waitForFunction(() => location.hash === '#mine', null, { timeout: 15000 });
      await complete.page.waitForFunction(() => document.querySelector('#main')?.style.display !== 'none', null, { timeout: 10000 });
      assert.equal(await complete.page.locator('#profile-form').count(), 0, 'complete merchant must not be forced through profile completion');
      await complete.page.evaluate(() => { location.hash = '#account'; });
      await complete.page.waitForFunction(() => location.hash === '#account' && document.querySelector('#main')?.dataset.accountView === 'menu', null, { timeout: 15000 });
      assert.equal(complete.state.errors.length, 0, complete.state.errors.join(' | '));
      // The activity form is a single screen; profile phone is reused and public consent is explicit.
      await complete.page.evaluate(() => {
        window.nargisBusinessFormData = async () => ({
          state: 'ready',
          categories: [['shops', 'محلات']],
          specialties: [{ id: 'specialty-test', category_id: 'shops', name: 'بقالة', group: 'تجارة' }],
          directorySections: [{ id: 'shops' }],
          directoryMap: [],
          modes: { contact: 'بالتواصل والاتفاق' },
          mallOptions: [],
          business: { name: '', category_id: 'shops', subcategory_id: '', area_id: 'n1', description: '', public_location: '', hours_text: '', service_mode: 'contact', public_phone: '', social_links: { facebook: '', instagram: '', tiktok: '', youtube: '', website: '', whatsapp_group: '', whatsapp_phone: '' }, contact_consent: false, directory_section_ids: ['shops'], mall_place_id: null }
        });
        window.nargisBusinessNameAvailable = async () => true;
        window.nargisSaveBusiness = async (_id, payload) => { window.__businessSaved = payload; return { status: 'pending' }; };
        window.nargisSuccessV51 = () => {};
        location.hash = '#business/new';
      });
      await complete.page.getByRole('heading', { name: 'أضف نشاطك' }).waitFor({ timeout: 15000 });
      assert.equal(await complete.page.locator('.business-step-indicator').count(), 0, 'the four-step navigation must be removed');
      await complete.page.locator('.business-form-card [name="name"]').fill('نشاط تجريبي');
      await complete.page.waitForFunction(() => document.querySelector('.business-name-check')?.textContent.includes('الاسم متاح مبدئيًا'), null, { timeout: 10000 });
      await complete.page.getByRole('button', { name: 'اختيار تخصص النشاط' }).click();
      await complete.page.getByRole('button', { name: /بقالة/ }).click();
      await complete.page.locator('.business-form-card [name="description"]').fill('وصف تجريبي واضح للنشاط');
      const publicPhone = complete.page.locator('.business-form-card [name="public_phone"]');
      await publicPhone.waitFor({ state: 'visible' });
      assert.equal(await publicPhone.inputValue(), '01012345678', 'public phone must be prefilled from the merchant profile');
      const send = complete.page.getByRole('button', { name: 'إرسال النشاط للمراجعة' });
      await send.click();
      await complete.page.getByText('الموافقة على ظهور رقم التواصل', { exact: false }).waitFor({ timeout: 5000 });
      assert.equal(await complete.page.evaluate(() => Boolean(window.__businessSaved)), false, 'save must be blocked until explicit public-contact consent');
      await complete.page.locator('.business-form-card [name="contact_consent"]').check();
      await send.click();
      await complete.page.waitForFunction(() => location.hash === '#mine' && window.__businessSaved?.contact_consent === true, null, { timeout: 15000 });
      assert.equal(await complete.page.evaluate(() => window.__businessSaved.public_phone), '01012345678');
      assert.equal(complete.state.errors.length, 0, complete.state.errors.join(' | '));
    } finally { await complete.context.close(); }

    // Failed profile status read: no account menu or dashboard until a successful retry.
    const failed = await openMerchant(browser, { accepted: true, profileError: true });
    try {
      await failed.page.getByRole('heading', { name: 'تعذر التحقق من بيانات حسابك' }).waitFor({ timeout: 15000 });
      assert.equal(await failed.page.locator('#main').evaluate(el => getComputedStyle(el).display), 'none');
      assert.equal(await failed.page.locator('#main .account-menu16:visible').count(), 0);
      assert.equal(await failed.page.locator('.merchant-terms-page button').count(), 1, 'retry must be available after profile status failure');
      const preloadErrors=await failed.page.evaluate(()=>window.__nargisBackgroundTaskErrors||[]);
      assert.ok(preloadErrors.some(item=>item.task==='business-home-prefetch'&&(item.status===503||item.message)), 'failed optional preload must be reported as a structured background error');
      assert.equal(failed.state.errors.length, 0, failed.state.errors.join(' | '));
    } finally { await failed.context.close(); }

    console.log(JSON.stringify({ result: 'PASS', cases: ['new merchant and explicit terms consent', 'incomplete merchant after resume and back guard', 'complete merchant dashboard and account access', 'profile status failure blocks routes and offers retry', 'mobile 360px and keyboard-like viewport resize', 'profile save continues to activity creation'] }));
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
