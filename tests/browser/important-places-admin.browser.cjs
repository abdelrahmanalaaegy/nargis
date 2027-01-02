'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

const origin = 'http://127.0.0.1:4177';
const adminId = '00000000-0000-4000-8000-000000000001';
const placeId = '00000000-0000-4000-8000-000000000011';
const mallId = '00000000-0000-4000-8000-000000000021';
const suggestionId = '00000000-0000-4000-8000-000000000031';
const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', '4177', '--strictPort'], {
  stdio: 'ignore',
  env: process.env
});
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const places = [{
  id: placeId,
  category: 'pharmacy',
  name: 'صيدلية اختبار التفاعل',
  description: 'وصف تجريبي للتأكد من ظهور التفاصيل.',
  address: 'شارع تجريبي، النرجس 1',
  phone: '01012345678',
  google_maps_url: 'https://maps.google.com/?q=29.99,31.11',
  hours_text: 'يوميًا من 9 ص إلى 10 م',
  schedule: [{ day: 'sat', start: '09:00', end: '17:00', location: 'النرجس 1' }],
  is_active: true,
  sort_order: 100
}];
let venues = [{
  id: mallId,
  name: 'مول اختبار التفاعل',
  address: 'النرجس 2',
  operational_status: 'operating',
  is_active: true,
  sort_order: 100
}];
let suggestions = [{
  id: suggestionId,
  name: 'مول مقترح للاختبار',
  address: 'النرجس 1',
  details: 'اقتراح تاجر تجريبي'
}];
const rpcCalls = [];

async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      const response = await fetch(origin + '/control.html');
      if (response.ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error('Vite preview did not become ready');
}

function rpcResult(name, args) {
  rpcCalls.push({ name, args });
  if (name === 'important_places_admin_feed_v1') return places.map(row => ({ ...row }));
  if (name === 'mall_admin_feed_v1') return { venues: venues.map(row => ({ ...row })), suggestions: suggestions.map(row => ({ ...row })) };
  if (name === 'important_place_save_v2') {
    const row = {
      id: args.p_id || placeId,
      category: args.p_category,
      name: args.p_name,
      description: args.p_description,
      address: args.p_address,
      phone: args.p_phone,
      google_maps_url: args.p_google_maps_url,
      hours_text: args.p_hours_text,
      schedule: args.p_schedule,
      is_active: args.p_is_active,
      sort_order: args.p_sort_order
    };
    const index = places.findIndex(item => item.id === row.id);
    if (index >= 0) places[index] = row;
    else places.unshift(row);
    return row;
  }
  if (name === 'mall_admin_save_v1') {
    const row = {
      id: args.p_id || mallId,
      name: args.p_name,
      address: args.p_address,
      operational_status: args.p_operational_status,
      is_active: args.p_is_active,
      sort_order: args.p_sort_order
    };
    const index = venues.findIndex(item => item.id === row.id);
    if (index >= 0) venues[index] = row;
    else venues.unshift(row);
    return row;
  }
  if (name === 'mall_suggestion_decide_v1') {
    suggestions = suggestions.filter(item => item.id !== args.p_id);
    if (args.p_decision === 'approve') {
      venues.unshift({
        id: '00000000-0000-4000-8000-000000000041',
        name: 'مول مقترح للاختبار',
        address: 'النرجس 1',
        operational_status: args.p_operational_status,
        is_active: true
      });
    }
    return { state: 'saved', venue_id: '00000000-0000-4000-8000-000000000041' };
  }
  return [];
}

(async () => {
  let browser;
  try {
    await waitForServer();
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      serviceWorkers: 'block',
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(({ adminId }) => {
      localStorage.setItem('nargis-session-v2:tvjghotcgsdzafnkeudn', JSON.stringify({
        access_token: 'synthetic-admin-interaction-access',
        refresh_token: 'synthetic-admin-interaction-refresh',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: adminId, email: 'admin-interaction@example.invalid' }
      }));
    }, { adminId });

    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.hostname.endsWith('.supabase.co')) {
        if (url.pathname === '/auth/v1/user') {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ id: adminId, email: 'admin-interaction@example.invalid' })
          });
        }
        if (url.pathname.startsWith('/rest/v1/rpc/')) {
          const name = url.pathname.split('/').pop();
          if (name === 'v5_admin_access_status') {
            return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify('super_admin') });
          }
          const args = route.request().postDataJSON() || {};
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(rpcResult(name, args))
          });
        }
        if (url.pathname === '/rest/v1/admin_members') {
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ user_id: adminId }]) });
        }
        if (url.pathname === '/rest/v1/profiles') {
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ id: adminId, display_name: 'مسؤول الاختبار' }]) });
        }
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
      }
      if (url.hostname.includes('googleapis.com') || url.hostname.includes('gstatic.com')) return route.abort();
      return route.continue();
    });

    await page.goto(origin + '/control.html#important-places-admin', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.dataset.appRole === 'control', null, { timeout: 10000 });
    await page.waitForFunction(() => typeof window.nargisImportantPlacesAdminFeed === 'function', null, { timeout: 10000 });
    await page.getByRole('heading', { name: 'إدارة أماكن تهمك' }).waitFor({ state: 'visible', timeout: 15000 });
    await page.getByRole('button', { name: /الصيدليات/ }).click();
    await page.getByRole('heading', { name: 'الصيدليات' }).waitFor({ state: 'visible' });
    await page.getByRole('button', { name: /صيدلية اختبار التفاعل/ }).click();
    await page.getByRole('heading', { name: 'صيدلية اختبار التفاعل' }).waitFor({ state: 'visible' });
    await page.getByText('شارع تجريبي، النرجس 1', { exact: true }).waitFor();
    await page.getByText('جدول المرور أو المواعيد', { exact: true }).waitFor();
    await page.getByRole('link', { name: 'فتح الموقع على Google Maps' }).waitFor({ state: 'visible' });
    assert.equal(await page.getByLabel('خط العرض').count(), 0, 'latitude input must be removed');
    assert.equal(await page.getByLabel('خط الطول').count(), 0, 'longitude input must be removed');
    await page.getByRole('button', { name: 'تعديل البيانات' }).click();
    await page.getByLabel('اسم المكان').fill('صيدلية تم تعديلها');
    await page.getByLabel('رابط الموقع على Google Maps').fill('https://maps.google.com/?q=29.98,31.10');
    await page.getByRole('button', { name: 'حفظ المكان' }).click();
    await page.getByRole('heading', { name: 'صيدلية تم تعديلها' }).waitFor({ state: 'visible' });
    assert.ok(rpcCalls.some(call => call.name === 'important_place_save_v2' && call.args.p_name === 'صيدلية تم تعديلها' && call.args.p_google_maps_url === 'https://maps.google.com/?q=29.98,31.10'),
      'place edit must submit through the existing protected save RPC');

    await page.getByRole('button', { name: 'إيقاف المكان' }).click();
    await page.getByText('موقوف عن الظهور', { exact: true }).waitFor();
    assert.ok(rpcCalls.some(call => call.name === 'important_place_save_v2' && call.args.p_is_active === false),
      'visibility action must submit the existing save RPC with inactive state');

    await page.getByRole('button', { name: /العودة إلى الصيدليات/ }).click();
    await page.getByRole('button', { name: 'كل التصنيفات' }).click();
    await page.getByRole('button', { name: /المولات/ }).click();
    await page.getByRole('heading', { name: 'دليل المولات والمجمعات التجارية' }).waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'إضافة مول' }).click();
    await page.getByLabel('اسم المول').fill('مول جديد للاختبار');
    await page.getByLabel('حالة المول').selectOption('under_construction');
    await page.getByRole('button', { name: 'حفظ المول' }).click();
    await page.getByRole('heading', { name: 'مول جديد للاختبار' }).waitFor({ state: 'visible' });
    await page.getByText('تحت الإنشاء', { exact: true }).waitFor();
    assert.ok(rpcCalls.some(call => call.name === 'mall_admin_save_v1' && call.args.p_name === 'مول جديد للاختبار'),
      'mall creation must submit through the existing mall save RPC');

    await page.getByRole('button', { name: 'تعديل بيانات المول' }).click();
    await page.getByLabel('العنوان أو الموقع').fill('عنوان مول محدث');
    await page.getByRole('button', { name: 'حفظ المول' }).click();
    await page.getByRole('heading', { name: 'مول جديد للاختبار' }).waitFor({ state: 'visible' });
    await page.getByText('عنوان مول محدث', { exact: true }).waitFor();
    assert.ok(rpcCalls.some(call => call.name === 'mall_admin_save_v1' && call.args.p_address === 'عنوان مول محدث'),
      'mall edit must preserve and call the existing mall save workflow');

    await page.getByRole('button', { name: /العودة إلى المولات/ }).click();
    await page.getByRole('button', { name: 'اعتماد' }).click();
    await page.getByText('تم اعتماد المول وإضافته لقائمة التجار.', { exact: true }).waitFor();
    assert.ok(rpcCalls.some(call => call.name === 'mall_suggestion_decide_v1' && call.args.p_decision === 'approve'),
      'mall suggestion approval must use the existing decision RPC');

    assert.deepEqual(errors, [], 'admin important places interactions must not produce browser errors: ' + errors.join('; '));
    assert.ok(rpcCalls.some(call => call.name === 'important_places_admin_feed_v1'), 'category screen must load through the admin feed RPC');
    assert.ok(rpcCalls.some(call => call.name === 'mall_admin_feed_v1'), 'mall screen must load through the mall admin feed RPC');
    await context.close();
    process.stdout.write('PASS: mobile browser interactions cover category navigation, place details/edit/visibility, mall add/edit/details, and suggestion approval. All backend calls were mocked; no database or production writes were possible.\n');
  } catch (error) {
    process.stderr.write((error && error.stack) || String(error));
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
})();
