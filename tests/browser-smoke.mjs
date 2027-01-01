import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

const modulePath=process.env.PLAYWRIGHT_MODULE;
assert.ok(modulePath,'Playwright module path is required');
const {chromium}=await import(pathToFileURL(modulePath).href);
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const origin='http://127.0.0.1:4173';
const targets=[
  {role:'resident',path:'/'},
  {role:'business',path:'/business.html'},
  {role:'control',path:'/control.html'}
];
try{
  for(const target of targets){
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
    const pageErrors=[];
    page.on('pageerror',error=>pageErrors.push(error.message));
    // The smoke test must never authenticate against or mutate a real Supabase project.
    await page.route(/supabase\\.co/,route=>route.abort());
    const response=await page.goto(origin+target.path,{waitUntil:'domcontentloaded',timeout:15000});
    assert.ok(response?.ok(),target.role+' shell did not return HTTP success');
    const metrics=await page.evaluate(()=>{
      const nav=performance.getEntriesByType('navigation')[0];
      return {
        role:document.documentElement.dataset.bootRole,
        readyState:document.readyState,
        domContentLoadedMs:nav?.domContentLoadedEventEnd??null,
        scriptCount:document.scripts.length,
        bodyChildren:document.body.children.length
      };
    });
    assert.equal(metrics.role,target.role,target.role+' shell role mismatch');
    assert.ok(metrics.bodyChildren>0,target.role+' shell rendered an empty body');
    assert.ok(Number.isFinite(metrics.domContentLoadedMs)&&metrics.domContentLoadedMs<8000,
      target.role+' DOMContentLoaded exceeded the 8s smoke budget');
    assert.deepEqual(pageErrors,[],target.role+' raised uncaught browser errors');
    console.log(JSON.stringify({target:target.role,...metrics}));
    await page.close();
  }
}finally{
  await browser.close();
}
