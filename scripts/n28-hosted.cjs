'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const root=path.resolve(process.argv[2]), origin='https://preview-n26-live.nargis-dev-preview.pages.dev', api='https://bgvexegmjzzwjnovikqx.supabase.co';
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(d=>d.isDirectory()?files(path.join(dir,d.name)):[path.join(dir,d.name)])}
(async()=>{
 const home=await fetch(origin+'/',{redirect:'error'});assert.equal(home.status,200);assert.match(home.headers.get('x-robots-tag')||'',/noindex/);assert.ok((home.headers.get('content-security-policy')||'').includes(api));await home.arrayBuffer();
 const list=files(root).filter(p=>path.basename(p)!=='_headers');assert.equal(list.length,30);
 for(const file of list){const rel=path.relative(root,file).split(path.sep).join('/');const r=await fetch(origin+'/'+rel,{redirect:'error'});assert.equal(r.status,200,rel);assert.deepEqual(Buffer.from(await r.arrayBuffer()),fs.readFileSync(file),'Deployed content differs: '+rel);}
 console.log('PASS 30 exact hosted static assets and CSP/noindex headers');
 const browser=await chromium.launch();
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.name));
  const t=performance.now();
  const read=page.waitForResponse(r=>r.url().startsWith(api+'/rest/v1/businesses?')&&r.request().method()==='GET',{timeout:25000});
  await page.goto(origin+'/#home',{waitUntil:'domcontentloaded'});
  const r=await read;assert.equal(r.status(),200);assert.ok(Array.isArray(await r.json()));console.log('PASS hosted business read, elapsed ms',Math.round(performance.now()-t));
  assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
  await page.evaluate(()=>location.hash='account');
  await page.locator('#auth-form').waitFor({state:'attached',timeout:15000});
  assert.ok(await page.locator('#auth-form input[name=email]').isEnabled());
  assert.ok(await page.locator('#auth-form input[name=password]').isEnabled());
  assert.deepEqual(errors,[]);console.log('PASS hosted mobile viewport, live read and enabled login; no authenticated session or signup tested');
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
