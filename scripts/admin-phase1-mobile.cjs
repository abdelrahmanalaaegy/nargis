'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const production=process.env.NARGIS_ADMIN_PRODUCTION||'https://nargis-admin.pages.dev/';
const preview=process.env.NARGIS_ADMIN_PREVIEW||'http://127.0.0.1:4173/control.html';
const routes=[
  ['important-places-admin','.important-places-admin > header'],
  ['admin-sections','.admin-sections-page > header'],
  ['taxonomy','.taxonomy-review-heading'],
  ['business-quality','.business-compliance-heading'],
  ['ads-admin','.admin-merchant-ads-head'],
  ['ratings-admin','.rating-feedback-heading'],
  ['catalog-archive','.admin-catalog-archive-heading']
];

async function openRoute(page,base,hash,selector){
  await page.goto(base+hash,{waitUntil:'domcontentloaded'});
  await page.locator('body[data-app-role="control"]').waitFor({timeout:25000});
  await page.locator('#ref-header').waitFor({timeout:25000});
  await page.locator(selector).waitFor({timeout:25000});
  return page.evaluate(()=>{
    const app=document.querySelector('#ref-header');
    const inner=[...document.querySelectorAll('#main header')];
    return {
      appPosition:app?getComputedStyle(app).position:null,
      inner:inner.map(el=>({className:String(el.className||''),position:getComputedStyle(el).position,
        top:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom})),
      viewport:innerWidth,
      documentWidth:document.documentElement.scrollWidth
    };
  });
}

async function main(){
  fs.mkdirSync('admin-phase1-evidence',{recursive:true});
  const browser=await chromium.launch({headless:true});
  try{
    const context=await browser.newContext({viewport:{width:360,height:800},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',error=>errors.push(error.message));

    const before=await openRoute(page,production,'#important-places-admin',routes[0][1]);
    assert.equal(before.appPosition,'sticky','production application header should remain sticky');
    assert.ok(before.inner.some(row=>row.className.includes('business-form-heading')&&row.position==='sticky'),
      'baseline should reproduce the internal-header sticky collision');
    assert.equal(before.documentWidth,before.viewport,'baseline page should not overflow horizontally');
    await page.screenshot({path:'admin-phase1-evidence/before-important-places-360x800.png',fullPage:true,animations:'disabled'});

    const beforeSections=await openRoute(page,production,'#admin-sections',routes[1][1]);
    assert.ok(beforeSections.inner.some(row=>row.className.includes('business-form-heading')&&row.position==='sticky'),
      'baseline sections header should reproduce the global sticky rule');
    await page.screenshot({path:'admin-phase1-evidence/before-admin-sections-360x800.png',fullPage:true,animations:'disabled'});

    for(const [hash,selector] of routes){
      const result=await openRoute(page,preview,'#'+hash,selector);
      assert.equal(result.appPosition,'sticky','application header must stay sticky on '+hash);
      assert.ok(result.inner.length>0,'expected internal header on '+hash);
      for(const row of result.inner)assert.notEqual(row.position,'sticky','internal header must remain in document flow on '+hash+': '+JSON.stringify(row));
      assert.equal(result.documentWidth,result.viewport,'horizontal overflow on '+hash);
    }

    const after=await openRoute(page,preview,'#important-places-admin',routes[0][1]);
    assert.equal(after.appPosition,'sticky');
    assert.ok(after.inner.some(row=>row.className.includes('business-form-heading')&&row.position!=='sticky'));
    await page.screenshot({path:'admin-phase1-evidence/after-important-places-360x800.png',fullPage:true,animations:'disabled'});

    const afterSections=await openRoute(page,preview,'#admin-sections',routes[1][1]);
    assert.ok(afterSections.inner.some(row=>row.className.includes('business-form-heading')&&row.position!=='sticky'));
    await page.screenshot({path:'admin-phase1-evidence/after-admin-sections-360x800.png',fullPage:true,animations:'disabled'});

    assert.deepEqual(errors,[],'browser runtime errors');
    console.log('PASS admin mobile header visual: production baseline reproduced; all 7 inner-header screens remain non-sticky on 360x800');
    await context.close();
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
