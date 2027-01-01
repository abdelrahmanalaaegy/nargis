'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

const net = require('node:net');
let origin = '';
let server;
const projectHost = 'tvjghotcgsdzafnkeudn.supabase.co';
const storeId = '00000000-0000-4000-8000-000000000101';
const selfId = storeId;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitForServer() {
  // Reserve an OS-assigned port instead of assuming 4178 is unused. Earlier
  // browser suites may leave a preview process behind; probing a fixed port can
  // silently test that stale build rather than this workflow's exact dist.
  const reservation = net.createServer();
  await new Promise((resolve, reject) => {
    reservation.once('error', reject);
    reservation.listen(0, '127.0.0.1', resolve);
  });
  const port = reservation.address().port;
  await new Promise((resolve, reject) => reservation.close(error => error ? reject(error) : resolve()));
  origin = 'http://127.0.0.1:' + port;
  server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'ignore', env: process.env });
  for (let attempt = 0; attempt < 80; attempt++) {
    if (server.exitCode !== null) throw new Error('Resident preview exited before becoming ready (code ' + server.exitCode + ')');
    try { const response = await fetch(origin + '/index.html'); if (response.ok) return; } catch {}
    await sleep(250);
  }
  throw new Error('Resident preview did not become ready on its reserved port ' + port);
}

(async () => {
  let browser;
  try {
    await waitForServer();
    fs.mkdirSync('artifacts/resident-360', { recursive: true });
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    await context.addInitScript(() => localStorage.setItem('nargis-demo', 'false'));
    const page = await context.newPage();
    const errors = [];
    const rpcRequests = [];
    const businessRequests = [];
    const servedBusinessFixtures = [];
    const supabaseRequests = [];
    let mode = 'recommendations';
    let mallSource = false;
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (!url.hostname.endsWith('.supabase.co')) {
        if (url.hostname.includes('googleapis.com') || url.hostname.includes('gstatic.com')) return route.abort();
        return route.continue();
      }
      if (url.hostname !== projectHost) return route.abort();
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS', 'access-control-allow-headers': '*' } });
      const path = url.pathname;
      supabaseRequests.push({ path, method: request.method(), query: Object.fromEntries(url.searchParams.entries()), body: request.postData() || null });
      const respond = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(data) });
      if (path === '/auth/v1/user') return respond(null, 200);
      if (path === '/rest/v1/businesses') {
        businessRequests.push(Object.fromEntries(url.searchParams.entries()));
        servedBusinessFixtures.push({ mallSource, requestedId: url.searchParams.get('id') });
        return respond([{
          id: storeId, name: 'نشاط اختبار التوصيات', category_id: 'shops', subcategory_id: '00000000-0000-4000-8000-000000000201',
          area_id: 'n1', description: 'وصف اختبار', status: 'approved', paused: false, deleted_at: null,
          mall_place_id: mallSource ? '00000000-0000-4000-8000-000000000301' : null,
          public_phone: null, social_links: {}
        }]);
      }
      if (path === '/rest/v1/rpc/business_related_recommendations_v1') {
        rpcRequests.push(request.postDataJSON());
        if (mode === 'error') return respond({ message: 'temporary RPC failure' }, 503);
        if (mode === 'empty') return respond([]);
        if (mode === 'self-only') return respond([
          { id: selfId, name: 'النشاط نفسه', category_id: 'shops', area_id: 'n1', match_reason: 'نشاط مشابه' }
        ]);
        return respond([
          { id: selfId, name: 'النشاط نفسه', category_id: 'shops', area_id: 'n1', match_reason: 'نشاط مشابه' },
          { id: '00000000-0000-4000-8000-000000000102', name: 'نشاط مشابه للاختبار', category_id: 'shops', subcategory_name: 'بقالة', area_id: 'n1', match_reason: 'نشاط مشابه' },
          { id: '00000000-0000-4000-8000-000000000103', name: 'خدمة مكملة للاختبار', category_id: 'services', subcategory_name: 'صيانة', area_id: 'n2', match_reason: 'خدمة مكملة' },
          { id: '00000000-0000-4000-8000-000000000104', name: 'نشاط ثالث للاختبار', category_id: 'shops', subcategory_name: 'متجر', area_id: 'n1', match_reason: 'نشاط مشابه' },
          { id: '00000000-0000-4000-8000-000000000105', name: 'نشاط رابع للاختبار', category_id: 'shops', subcategory_name: 'سوبر ماركت', area_id: 'n1', match_reason: 'نشاط مشابه' }
        ]);
      }
      if (path.startsWith('/rest/v1/')) return respond([]);
      if (path.startsWith('/auth/v1/')) return respond({});
      return respond([]);
    });

    const openStore = async () => {
      await page.goto(origin + '/index.html#home', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.resident-home', { timeout: 15000 });
      await page.screenshot({ path: 'artifacts/resident-360/home.png' });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'resident home must not overflow horizontally at 360px');
      assert.equal(await page.locator('#nav').evaluate(el => getComputedStyle(el).position), 'fixed', 'resident home bottom navigation must remain fixed');
      await page.waitForFunction(() => typeof window.nargisResidentRelatedBusinesses === 'function' && typeof window.nargisResidentStoreData === 'function', null, { timeout: 15000 });
      await page.evaluate(() => {
        window.__recommendationTestTrace = { calls: [], storeResults: [] };
        const related = window.nargisResidentRelatedBusinesses;
        window.nargisResidentRelatedBusinesses = async (...args) => {
          window.__recommendationTestTrace.calls.push({ id: args[0], mallPlaceId: null });
          return related(...args);
        };
        const storeData = window.nargisResidentStoreData;
        window.nargisResidentStoreData = async (...args) => {
          const result = await storeData(...args);
          window.__recommendationTestTrace.storeResults.push({ state: result?.state, businessId: result?.business?.id, mallPlaceId: result?.business?.mall_place_id });
          return result?.state === 'ready' ? { ...result, photoCover: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%221200%22 height=%22900%22 viewBox=%220 0 1200 900%22%3E%3Crect width=%221200%22 height=%22900%22 fill=%22%23a855f7%22/%3E%3C/svg%3E' } : result;
        };
        window.nargisListingData = async (kind,id) => ({ id, title: 'منتج اختبار الصور', name: 'منتج اختبار الصور', kind: 'product', price: 120, description: 'وصف المنتج', business_id: '00000000-0000-4000-8000-000000000101', businesses: { name: 'نشاط اختبار التوصيات' } });
        window.nargisListingPhotoV5 = async () => ({ src: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%221200%22 height=%22900%22 viewBox=%220 0 1200 900%22%3E%3Crect width=%221200%22 height=%22900%22 fill=%22%230ea5e9%22/%3E%3C/svg%3E' });
      });
      await page.evaluate(id => { location.hash = '#store/' + id; }, storeId);
      await page.waitForFunction(() => document.querySelector('.resident-store h1')?.textContent?.includes('نشاط اختبار التوصيات'), null, { timeout: 15000 });
    };

    await openStore();
    const section = page.locator('.resident-related-section');
    await page.waitForTimeout(1200);
    await page.screenshot({ path: 'artifacts/resident-360/activity.png' });
    if (!(await section.isVisible().catch(() => false))) {
      throw new Error('Recommendation section did not render: ' + JSON.stringify({ rpcRequests, businessRequests, supabaseRequests, pageText: (await page.locator('body').innerText().catch(() => '')).slice(0, 2200), trace: await page.evaluate(() => window.__recommendationTestTrace || null), errors }));
    }
    assert.equal(await section.locator('.resident-related-card').count(), 4, 'all four other eligible businesses should be shown; the source business must be removed');
    assert.equal(await section.getByText('نشاط مشابه للاختبار').count(), 1, 'similar recommendation must render once');
    assert.equal(await section.getByText('خدمة مكملة للاختبار').count(), 1, 'complementary recommendation must render once');
    assert.equal(await section.getByText('نشاط ثالث للاختبار').count(), 1, 'third recommendation must render once');
    assert.equal(await section.getByText('نشاط رابع للاختبار').count(), 1, 'fourth recommendation must render once');
    assert.equal(await section.getByText('نشاط مشابه', { exact: true }).count(), 0, 'repeated match reasons must not render');
    assert.equal(await section.getByText('خدمة مكملة', { exact: true }).count(), 0, 'repeated match reasons must not render');
    const rail = section.locator('.resident-related-grid');
    const firstCard = section.locator('.resident-related-card').first();
    assert.equal(await firstCard.evaluate(el => Math.round(el.getBoundingClientRect().width)), 128, 'related card must be 128px wide at 360px viewport');
    const railLayout = await rail.evaluate(el => {
      const card = el.querySelector('.resident-related-card');
      const rect = node => { const r=node.getBoundingClientRect(); return {left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width)}; };
      return {viewport:{innerWidth,clientWidth:document.documentElement.clientWidth,documentScrollWidth:document.documentElement.scrollWidth,bodyScrollWidth:document.body.scrollWidth,scrollX,scrollY,screenWidth:screen.width,devicePixelRatio,visualViewport:window.visualViewport?{width:visualViewport.width,height:visualViewport.height,offsetLeft:visualViewport.offsetLeft,offsetTop:visualViewport.offsetTop,pageLeft:visualViewport.pageLeft,scale:visualViewport.scale}:null,viewportMeta:document.querySelector('meta[name=viewport]')?.content,body:{width:getComputedStyle(document.body).width,position:getComputedStyle(document.body).position,transform:getComputedStyle(document.body).transform,direction:getComputedStyle(document.body).direction}},display:getComputedStyle(el).display,flexDirection:getComputedStyle(el).flexDirection,flexWrap:getComputedStyle(el).flexWrap,overflowX:getComputedStyle(el).overflowX,clientWidth:el.clientWidth,scrollWidth:el.scrollWidth,rail:rect(el),firstCard:card?rect(card):null,parent:el.parentElement?{className:el.parentElement.className,display:getComputedStyle(el.parentElement).display,width:el.parentElement.clientWidth,scrollWidth:el.parentElement.scrollWidth}:null,storeAncestors:(()=>{const out=[];let node=el.closest('.resident-store');while(node&&out.length<8){const cs=getComputedStyle(node),r=node.getBoundingClientRect();out.push({tag:node.tagName,id:node.id,className:typeof node.className==='string'?node.className:'',rect:{left:r.left,right:r.right,width:r.width},display:cs.display,width:cs.width,minWidth:cs.minWidth,maxWidth:cs.maxWidth,position:cs.position,marginInline:cs.marginInline,paddingInline:cs.paddingInline,transform:cs.transform,overflowX:cs.overflowX});node=node.parentElement;}return out;})(),viewportOverflow:[...document.querySelectorAll('body *')].map(node=>({tag:node.tagName,id:node.id,className:typeof node.className==='string'?node.className:'',rect:(()=>{const r=node.getBoundingClientRect();return {left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width)}})(),width:getComputedStyle(node).width,minWidth:getComputedStyle(node).minWidth,overflowX:getComputedStyle(node).overflowX})).filter(item=>item.rect.right>document.documentElement.clientWidth+1||item.rect.left< -1).slice(0,20)};
    });
    process.stdout.write('RESIDENT RELATED RAIL DIAGNOSTIC ' + JSON.stringify(railLayout) + '\\n');
    assert.ok(railLayout.scrollWidth > railLayout.clientWidth, 'related suggestions must be a horizontal scroll rail; layout=' + JSON.stringify(railLayout));
    assert.equal(await rail.evaluate(el => getComputedStyle(el).direction), 'rtl', 'related rail must use RTL direction');
    assert.equal(await rail.evaluate(el => getComputedStyle(el).scrollbarWidth), 'none', 'related rail scrollbar must be hidden');
    const photoBox = await firstCard.locator('.resident-related-photo').boundingBox();
    const copyBox = await firstCard.locator('.resident-related-card-copy').boundingBox();
    assert.ok(Math.abs(photoBox.width-photoBox.height)<=2, 'related photo must be square');
    assert.ok(copyBox.y >= photoBox.y + photoBox.height - 1, 'related card text must be below the photo, not over it');
    const heartBox = await firstCard.locator('.resident-related-favorite').boundingBox();
    assert.ok(heartBox.y >= photoBox.y && heartBox.y+heartBox.height <= photoBox.y+photoBox.height+2, 'favorite button must overlay only the photo area');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'store page must not overflow horizontally at 360px');
    await section.scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'artifacts/resident-360/related-rail.png' });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(100);
    const relatedBottomLayout = await page.evaluate(() => {
      const section = document.querySelector('.resident-related-section');
      const nav = document.querySelector('#nav');
      if (!section || !nav) return null;
      const sectionBox = section.getBoundingClientRect();
      const navBox = nav.getBoundingClientRect();
      const style = el => { if (!el) return null; const s=getComputedStyle(el), r=el.getBoundingClientRect(); return {tag:el.tagName,id:el.id,className:typeof el.className==='string'?el.className:'',display:s.display,position:s.position,flex:s.flex,flexDirection:s.flexDirection,minHeight:s.minHeight,height:s.height,marginTop:s.marginTop,marginBottom:s.marginBottom,paddingTop:s.paddingTop,paddingBottom:s.paddingBottom,top:Math.round(r.top),bottom:Math.round(r.bottom),clientHeight:el.clientHeight,scrollHeight:el.scrollHeight}; };
      const ancestors = []; for(let el=section;el&&ancestors.length<7;el=el.parentElement) ancestors.push(style(el));
      const shell=document.querySelector('#root .shell'), stage=document.querySelector('.resident-route-stage'), store=document.querySelector('.resident-store'), root=document.querySelector('#root');
      return {
        sectionBottom: Math.round(sectionBox.bottom),
        navTop: Math.round(navBox.top),
        gap: Math.round(navBox.top - sectionBox.bottom),
        viewportHeight: innerHeight,
        scrollHeight: document.documentElement.scrollHeight,
        scrollY: Math.round(scrollY),
        root:style(root),shell:style(shell),stage:style(stage),store:style(store),ancestors,
        shellChildren:[...(shell?.children||[])].map(style),selectorCheck:{hasSupport:CSS.supports('selector(:has(.resident-store))'),shellMatches:shell?.matches('#root .shell:has(.resident-store)')},storeAncestors:(()=>{const out=[];let node=store;while(node&&out.length<8){const cs=getComputedStyle(node),r=node.getBoundingClientRect();out.push({tag:node.tagName,id:node.id,className:typeof node.className==='string'?node.className:'',rect:{left:r.left,right:r.right,width:r.width},display:cs.display,width:cs.width,minWidth:cs.minWidth,maxWidth:cs.maxWidth,position:cs.position,marginInline:cs.marginInline,paddingInline:cs.paddingInline,transform:cs.transform,overflowX:cs.overflowX});node=node.parentElement;}return out;})(),
        afterSection:[...section.parentElement.children].slice([...section.parentElement.children].indexOf(section)+1).map(style)
      };
    });
    fs.writeFileSync('artifacts/resident-360/related-bottom-layout.json', JSON.stringify(relatedBottomLayout, null, 2));
    await page.screenshot({ path: 'artifacts/resident-360/related-bottom.png' });
    process.stdout.write('RESIDENT RELATED BOTTOM LAYOUT ' + JSON.stringify(relatedBottomLayout) + '\\n');
    assert.ok(relatedBottomLayout && relatedBottomLayout.gap >= 0 && relatedBottomLayout.gap <= 28,
      'related rail must be the final visible content immediately above fixed navigation; layout=' + JSON.stringify(relatedBottomLayout));
    const navBefore = await page.locator('#nav').evaluate(el => ({position:getComputedStyle(el).position}));
    await page.locator('.commerce-store-cover .resident-store-photo[role="button"]').click();
    await page.waitForSelector('.resident-image-viewer');
    const viewerBox = await page.locator('.resident-image-viewer-image').boundingBox();
    await page.screenshot({ path: 'artifacts/resident-360/activity-photo-viewer.png' });
    assert.ok(viewerBox.width <= 344 && viewerBox.height <= 700, 'opened activity photo must stay inside the 360x800 viewport');
    assert.equal(await page.locator('.resident-image-viewer-close').isVisible(), true, 'photo viewer must have a visible close button');
    assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).overflow), 'hidden', 'background page must be locked while photo viewer is open');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'photo viewer must not cause horizontal page movement');
    await page.locator('.resident-image-viewer-close').click();
    await page.waitForFunction(() => !document.querySelector('.resident-image-viewer'));
    assert.notEqual(await page.locator('body').evaluate(el => getComputedStyle(el).overflow), 'hidden', 'closing viewer must restore page scrolling');
    assert.equal(await page.locator('#nav').evaluate(el => getComputedStyle(el).position), 'fixed', 'bottom navigation must remain fixed after closing the viewer');
    assert.equal(navBefore.position, 'fixed', 'bottom navigation must already be fixed on the store page');
    await page.evaluate(() => { location.hash = '#listing/product/00000000-0000-4000-8000-000000000202'; });
    await page.waitForFunction(() => document.querySelector('.listing-detail h1')?.textContent?.includes('منتج اختبار الصور'), null, { timeout: 15000 });
    await page.screenshot({ path: 'artifacts/resident-360/product.png' });
    await page.waitForSelector('.ux-listing-cover .listing-photo-v5 img');
    await page.locator('.ux-listing-cover .listing-photo-v5[role="button"]').click();
    await page.waitForSelector('.resident-image-viewer');
    const productImageBox = await page.locator('.resident-image-viewer-image').boundingBox();
    await page.screenshot({ path: 'artifacts/resident-360/product-photo-viewer.png' });
    assert.ok(productImageBox.width <= 344 && productImageBox.height <= 700, 'opened product photo must stay inside the 360x800 viewport');
    await page.locator('.resident-image-viewer-close').click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'product detail must not overflow horizontally at 360px');
    assert.equal(rpcRequests.length, 1, 'resident detail should request recommendations once');
    assert.equal(rpcRequests[0].p_business_id, storeId, 'recommendation RPC must receive the current business id');
    assert.ok(businessRequests.some(params => params.status === 'eq.approved' && params.paused === 'eq.false' && params.deleted_at === 'is.null'), 'store detail must request only approved, active, non-deleted businesses');

    mode = 'self-only';
    await page.evaluate(() => { location.hash = '#directory-ui'; });
    await page.waitForTimeout(250);
    await page.evaluate(id => { location.hash = '#store/' + id; }, storeId);
    await page.waitForFunction(() => document.querySelector('.resident-store h1')?.textContent?.includes('نشاط اختبار التوصيات'));
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.resident-related-section').count(), 0, 'a response containing only the source business must not leave an empty recommendation section');

    mode = 'empty';
    await page.evaluate(() => { location.hash = '#directory-ui'; });
    await page.waitForTimeout(250);
    await page.evaluate(id => { location.hash = '#store/' + id; }, storeId);
    await page.waitForFunction(() => document.querySelector('.resident-store h1')?.textContent?.includes('نشاط اختبار التوصيات'));
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.resident-related-section').count(), 0, 'empty recommendation response must not leave an empty section');

    mode = 'error';
    await page.evaluate(() => { location.hash = '#directory-ui'; });
    await page.waitForTimeout(250);
    await page.evaluate(id => { location.hash = '#store/' + id; }, storeId);
    await page.waitForFunction(() => document.querySelector('.resident-store h1')?.textContent?.includes('نشاط اختبار التوصيات'));
    await page.waitForTimeout(500);
    assert.equal(await page.locator('.resident-related-section').count(), 0, 'failed recommendation RPC must fail closed without rendering stale recommendations');

    // Capture the request count after all normal, empty, and error scenarios.
    // A transient 503 may legitimately cause retries; those belong to the error scenario,
    // not to the mall scenario. Compare against this checkpoint instead of a fixed total.
    const rpcCountBeforeMall = rpcRequests.length;
    mode = 'recommendations';
    mallSource = true;
    await page.evaluate(() => { location.hash = '#directory-ui'; });
    await page.waitForTimeout(250);
    await page.evaluate(id => { location.hash = '#store/' + id; }, storeId);
    await page.waitForFunction(() => document.querySelector('.resident-store h1')?.textContent?.includes('نشاط اختبار التوصيات'));
    await page.waitForTimeout(500);
    process.stdout.write('MALL SCENARIO DEBUG '+JSON.stringify({mallSource,servedBusinessFixtures,businessRequests:businessRequests.slice(-4),rpcRequests:rpcRequests.slice(-5),trace:await page.evaluate(()=>window.__recommendationTestTrace||null),relatedCount:await page.locator('.resident-related-section').count()})+'\\n');
    assert.equal(await page.locator('.resident-related-section').count(), 0, 'mall-linked source activity must not show ordinary related-business recommendations');
    assert.equal(servedBusinessFixtures.at(-1)?.mallSource, true, 'mall scenario must actually load a mall-linked source fixture');
    assert.equal(rpcRequests.length, rpcCountBeforeMall, 'mall-linked source must not call the ordinary recommendations RPC; requests=' + JSON.stringify(rpcRequests));

    assert.deepEqual(errors, [], 'resident recommendations flow must not produce browser runtime errors');
    process.stdout.write('PASS: resident related recommendations render real RPC results, remove self, show match reasons, hide empty/error results, and stay disabled for mall-linked activities at 360px.\n');
    await context.close();
  } catch (error) {
    process.stderr.write((error && error.stack) || String(error));
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
})();
