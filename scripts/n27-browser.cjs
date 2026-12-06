'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {performance}=require('node:perf_hooks');
const root=path.resolve(process.argv[2]);
const origin='https://preview-n26-live.nargis-dev-preview.pages.dev';
const api='https://bgvexegmjzzwjnovikqx.supabase.co';
const source=fs.readFileSync(path.join(root,'backend.js'),'utf8');
const key=source.match(/key='(sb_publishable_[A-Za-z0-9_-]+)'/)?.[1];
assert.ok(key,'Expected publishable key only');
assert.ok(source.includes(origin));
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const csp=fs.readFileSync(path.join(root,'_headers'),'utf8').match(/Content-Security-Policy: (.+)/)?.[1];
assert.ok(csp);
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const page=await ctx.newPage();
  const errors=[], responses=[];
  page.on('pageerror',e=>errors.push(e.name));
  page.on('response',r=>{const u=new URL(r.url());if(u.origin===api)responses.push({path:u.pathname,status:r.status()})});
  // Serve exact generated static files via a browser test fixture. All Supabase traffic is real;
  // no API response is intercepted, substituted, or written.
  await ctx.route(origin+'/**',async route=>{
   const u=new URL(route.request().url());
   const rel=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1));
   const file=path.resolve(root,rel);
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:'Not found'});
   return route.fulfill({status:200,path:file,headers:{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Security-Policy':csp,'X-Robots-Tag':'noindex, nofollow'}});
  });
  const t=performance.now();
  const homeRead=page.waitForResponse(r=>r.url().startsWith(api+'/rest/v1/businesses?')&&r.request().method()==='GET',{timeout:25000});
  await page.goto(origin+'/#home',{waitUntil:'domcontentloaded'});
  const read=await homeRead;assert.equal(read.status(),200,'Actual UI business query failed');
  assert.ok(Array.isArray(await read.json()));
  console.log('PASS UI home read; browser fixture elapsed ms:',Math.round(performance.now()-t));
  assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
  const results=await page.evaluate(async({api,key})=>{
   const result=[];
   for(const [endpoint,expected] of [['/rest/v1/areas?select=id',200],['/rest/v1/categories?select=id',200],['/rest/v1/business_subcategories?select=id',200],['/auth/v1/settings',200],['/auth/v1/user',401]]){
    const start=performance.now();
    const r=await fetch(api+endpoint,{headers:{apikey:key},cache:'no-store'});
    const j=await r.json().catch(()=>null);
    result.push({endpoint,status:r.status,expected,count:Array.isArray(j)?j.length:null,ms:Math.round(performance.now()-start)});
   }
   return result;
  },{api,key});
  for(const r of results){assert.ok(r.status===r.expected||(r.endpoint==='/auth/v1/user'&&r.status===403),'Unexpected HTTP status for '+r.endpoint+': '+r.status);console.log('PASS',r.endpoint,r.status,r.count===null?'':r.count,'ms',r.ms)}
  assert.equal(results[0].count,2);assert.equal(results[1].count,15);assert.equal(results[2].count,33);
  await page.evaluate(()=>location.hash='account');
  await page.locator('#auth-form').waitFor({state:'attached',timeout:15000});
  assert.ok(await page.locator('#auth-form input[name=email]').isEnabled());
  assert.ok(await page.locator('#auth-form input[name=password]').isEnabled());
  assert.deepEqual(errors,[],'Uncaught page errors');
  console.log('PASS real auth endpoints (settings and unauthenticated denial), login form enabled; no signup or authenticated session tested.');
  console.log('PASS browser fixture: Arabic RTL and real development reads; not hosted deployment, device, or production latency.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
