'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const origin = process.env.NARGIS_VISUAL_ORIGIN || 'http://127.0.0.1:4173';
const widths = [320, 360, 390, 430, 768, 1024];

async function inspect(page, width, state) {
  return page.evaluate(({width,state}) => {
    const rect = el => {
      const r = el.getBoundingClientRect();
      return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};
    };
    const roots = [...document.querySelectorAll('.account-card18,.moderation-row07')];
    const text = [...document.querySelectorAll(
      '.account-card18 h2,.account-email18,.account-state18,.account-reason18,'+
      '.account-card18__footer a,.account-card18__footer button,'+
      '.account-action-sheet18 h3,.account-action-group18 h4,'+
      '.moderation-row07 h2,.moderation-row07-status,.moderation-row07-type,'+
      '.moderation-details07 summary,.moderation-details07 p,'+
      '.moderation-reason-sheet07 textarea,.moderation-reason-sheet07 button'
    )].filter(el => {
      const dialog=el.closest('dialog');
      return !dialog || dialog.open;
    });
    const outside = text.filter(el => {
      const r=rect(el);
      return r.left < -1 || r.right > width+1 || el.scrollWidth > el.clientWidth+2;
    }).map(el=>({tag:el.tagName,text:(el.innerText||el.value||'').slice(0,80),
      clientWidth:el.clientWidth,scrollWidth:el.scrollWidth,bounds:rect(el)}));
    const overlaps=[];
    for(const root of roots){
      const r=rect(root);
      if(r.left < -1 || r.right > width+1) overlaps.push({kind:'card-outside',bounds:r});
    }
    const buttons=[...document.querySelectorAll('.account-card18 button,.account-action-sheet18 button,.moderation-row07 button,.moderation-reason-sheet07 button')]
      .filter(el=>{const d=el.closest('dialog');return !d||d.open;}).map(rect);
    const dialogs=[...document.querySelectorAll('dialog')].filter(d=>d.open).map(rect);\n    const textareas=[...document.querySelectorAll('dialog[open] textarea')].map(el=>rect(el));
    return {documentWidth:document.documentElement.scrollWidth,rootCount:roots.length,outside,overlaps,buttons,dialogs,textareas};
  },{width,state});
}

async function main(){
 fs.mkdirSync('admin-records-evidence',{recursive:true});
 const browser=await chromium.launch({headless:true});
 try{
  for(const width of widths){
   const context=await browser.newContext({viewport:{width,height:950},deviceScaleFactor:1,isMobile:width<=430,hasTouch:width<=430});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(origin+'/tests/visual/admin-records-preview.html',{waitUntil:'networkidle'});
   await page.locator('.account-card18').first().waitFor();
   await page.locator('.moderation-row07').first().waitFor();
   assert.equal(await page.locator('.account-card18').count(),2);
   assert.equal(await page.locator('.moderation-row07').count(),2);
   for(const d of await page.locator('.moderation-details07').all()) await d.evaluate(el=>el.open=true);
   let result=await inspect(page,width,'cards-and-details');
   assert.equal(result.documentWidth,width,'horizontal page overflow at '+width);
   assert.equal(result.rootCount,4);
   assert.deepEqual(result.outside,[],'record text/control overflow at '+width+': '+JSON.stringify(result.outside));
   assert.deepEqual(result.overlaps,[]);
   for(const b of result.buttons) assert.ok(b.left>=-1&&b.right<=width+1,'button outside viewport at '+width+': '+JSON.stringify(b));
   await page.screenshot({path:'admin-records-evidence/records-'+width+'px.png',fullPage:true,animations:'disabled'});
   await page.locator('.account-card18 [data-open-account-actions]').first().click();
   await page.locator('.account-action-sheet18[open]').waitFor();
   result=await inspect(page,width,'account-dialog-open');
   assert.equal(result.documentWidth,width,'account dialog horizontal page overflow at '+width);
   assert.deepEqual(result.outside,[],'account dialog text/control overflow at '+width+': '+JSON.stringify(result.outside));
   for(const d of result.dialogs) assert.ok(d.left>=-1&&d.right<=width+1,'account dialog outside viewport at '+width+': '+JSON.stringify(d));\n   for(const field of result.textareas) assert.ok(field.width>=Math.min(width-64,520),'account decision textarea is too narrow at '+width+': '+JSON.stringify(field));
   for(const b of result.buttons) assert.ok(b.left>=-1&&b.right<=width+1,'account dialog action outside viewport at '+width+': '+JSON.stringify(b));
   await page.locator('.account-action-sheet18 [data-close-account-actions]').first().click();
   await page.locator('.account-action-sheet18[open]').waitFor({state:'hidden'});
   await page.locator('.moderation-row07 [data-open-reason]').first().click();
   await page.locator('.moderation-reason-sheet07[open]').waitFor();
   result=await inspect(page,width,'moderation-dialog-open');
   assert.equal(result.documentWidth,width,'moderation dialog horizontal page overflow at '+width);
   assert.deepEqual(result.outside,[],'moderation dialog text/control overflow at '+width+': '+JSON.stringify(result.outside));
   for(const d of result.dialogs) assert.ok(d.left>=-1&&d.right<=width+1,'moderation dialog outside viewport at '+width+': '+JSON.stringify(d));\n   for(const field of result.textareas) assert.ok(field.width>=Math.min(width-64,520),'moderation reason textarea is too narrow at '+width+': '+JSON.stringify(field));
   for(const b of result.buttons) assert.ok(b.left>=-1&&b.right<=width+1,'moderation dialog action outside viewport at '+width+': '+JSON.stringify(b));
   assert.deepEqual(errors,[],'browser errors at '+width);
   await page.screenshot({path:'admin-records-evidence/dialogs-'+width+'px.png',fullPage:true,animations:'disabled'});
   console.log('PASS account/moderation visual at '+width+'px; dialogs='+result.dialogs.length);
   await context.close();
  }
 }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
