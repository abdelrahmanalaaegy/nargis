'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {blake3}=require('@noble/hashes/blake3');
const payload=JSON.parse(fs.readFileSync('payload/index.json','utf8'));
assert.equal(payload.commit,'42d384b529c7d925e985205d07875b91cffaad19');
const domains={resident:'elnargis.pages.dev',business:'nargis-business.pages.dev',control:'nargis-admin.pages.dev'};
const bundle=Object.keys(payload.manifest).find(p=>/^\/build\/main-.*\.js$/.test(p));
assert.ok(bundle);
const sha=(body,ext)=>Buffer.from(blake3(body.toString('base64')+ext)).toString('hex').slice(0,32);
async function check(host,role){
 const base='https://'+host;
 const manifest=payload.named[role].manifest;
 async function get(path,ext,expected){
  let r;for(let attempt=0;attempt<3;attempt++){r=await fetch(base+path,{cache:'no-store',signal:AbortSignal.timeout(15000),redirect:'follow'});if(r.status<500||attempt===2)break;console.warn(host+path+' HTTP '+r.status+' retry '+(attempt+1));await r.arrayBuffer();await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));}
  assert.equal(r.status,200,host+path);assert.equal(new URL(r.url).host,host,'unexpected origin');
  const body=Buffer.from(await r.arrayBuffer());
  assert.equal(sha(body,ext),expected,host+path+' content hash');
  return {r,body};
 }
 const home=await get('/','html',manifest['/index.html']);
 const csp=home.r.headers.get('content-security-policy')||'';
 assert.ok(csp.includes('tvjghotcgsdzafnkeudn.supabase.co')&&!csp.includes('bgvexegmjzzwjnovikqx.supabase.co'),host+' backend CSP');
 assert.equal(home.r.headers.get('x-content-type-options'),'nosniff');
 assert.equal(home.r.headers.get('x-frame-options'),'DENY');
 const sw=await get('/sw.js','js',manifest['/sw.js']);
 assert.match(sw.r.headers.get('cache-control')||'',/no-store/);
 const js=await get(bundle,'js',manifest[bundle]);assert.ok(js.body.length>0);
 const backend=await get('/legacy-runtime.js','js',manifest['/legacy-runtime.js']);
 assert.ok(backend.body.includes('tvjghotcgsdzafnkeudn.supabase.co'));assert.ok(!backend.body.includes('bgvexegmjzzwjnovikqx.supabase.co'));
 assert.equal(Object.keys(manifest).length,59);
 const retired=['backend.js','app.js','n02.js','n03.js','n04.js','n05.js','n06.js','n07.js','demo.js','n09.js','n12.js','n13.js','n14.js','n15.js','n16.js','reference-ui.js','notices-v52.js','video-ui05.js','n29-roles.js'];
 const stale=[];const immutable={resident:'3d7b8c41.elnargis.pages.dev',business:'3287c7ad.nargis-business.pages.dev',control:'8e828fd6.nargis-admin.pages.dev'}[role];
 for(const file of retired){
  assert.ok(!Object.hasOwn(manifest,'/'+file));
  for(const [kind,url] of [['canonical',base+'/'+file],['cache-bust',base+'/'+file+'?v4='+payload.commit],['immutable','https://'+immutable+'/'+file+'?v4='+payload.commit]]){
   const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(15000),redirect:'follow'});const b=Buffer.from(await r.arrayBuffer());const type=r.headers.get('content-type')||'';
   const ok=r.status===404||r.status===410||(r.ok&&type.includes('text/html'));
   if(!ok){stale.push({file,kind,status:r.status,type,bytes:b.length,hash:sha(b,'js'),cache:r.headers.get('cf-cache-status'),age:r.headers.get('age')});}
  }
 }
 console.log('V4 '+role+' retired URL diagnostics '+JSON.stringify(stale));
 assert.equal(stale.length,0,host+' retired source URLs still served');

 for(const alias of ['/business.html','/control.html'])await get(alias,'html',manifest[alias]);
 console.log('PASS deployed '+role+' exact accepted HTML, JS, service worker, combined runtime, 19 retired source paths, headers and role aliases');
}
(async()=>{const results=await Promise.allSettled(Object.entries(domains).map(([role,host])=>check(host,role)));for(const r of results)if(r.status==='rejected')console.error(r.reason);assert.ok(results.every(r=>r.status==='fulfilled'),'one or more published origins failed')})().catch(e=>{console.error(e);process.exitCode=1});
