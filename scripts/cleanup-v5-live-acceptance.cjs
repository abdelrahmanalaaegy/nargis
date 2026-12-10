'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const {blake3}=require('@noble/hashes/blake3');
const payload=JSON.parse(fs.readFileSync('payload/index.json','utf8'));
assert.equal(payload.commit,'291930ef03c701299a50aa16f4f42d2e12e3fbb7');
const domains={resident:['elnargis.pages.dev','fda14b35.elnargis.pages.dev'],business:['nargis-business.pages.dev','3a5515f5.nargis-business.pages.dev'],control:['nargis-admin.pages.dev','65fae18c.nargis-admin.pages.dev']};
const bundle=Object.keys(payload.manifest).find(p=>/^\/build\/main-.*\.js$/.test(p));assert.ok(bundle);
const sha=(body,ext)=>Buffer.from(blake3(body.toString('base64')+ext)).toString('hex').slice(0,32);
async function fetchBytes(url){
 let r;
 for(let attempt=0;attempt<3;attempt++){
  r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(15000),redirect:'follow'});
  if(r.status<500||attempt===2)break;
  await r.arrayBuffer();await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));
 }
 const body=Buffer.from(await r.arrayBuffer());
 assert.equal(new URL(r.url).host,new URL(url).host,'unexpected redirect origin');
 return {r,body};
}
async function current(host,role){
 const base='https://'+host,manifest=payload.named[role].manifest;
 async function get(path,ext,hash){const out=await fetchBytes(base+path);assert.equal(out.r.status,200,host+path);assert.equal(sha(out.body,ext),hash,host+path+' content hash');return out;}
 const home=await get('/','html',manifest['/index.html']);
 const csp=home.r.headers.get('content-security-policy')||'';
 assert.ok(csp.includes('tvjghotcgsdzafnkeudn.supabase.co')&&!csp.includes('bgvexegmjzzwjnovikqx.supabase.co'));
 assert.equal(home.r.headers.get('x-content-type-options'),'nosniff');
 assert.equal(home.r.headers.get('x-frame-options'),'DENY');
 const version=home.body.toString('utf8').match(/href="\.\/legacy-runtime\.js\?v=([0-9a-f]{16})"/)?.[1];
 assert.ok(version,'fingerprinted preload absent');
 const runtime=await get('/legacy-runtime.js?v='+version,'js',manifest['/legacy-runtime.js']);
 assert.equal(crypto.createHash('sha256').update(runtime.body).digest('hex').slice(0,16),version);
 assert.match(runtime.r.headers.get('cache-control')||'',/no-store/);
 assert.ok(runtime.body.includes('tvjghotcgsdzafnkeudn.supabase.co'));assert.ok(!runtime.body.includes('bgvexegmjzzwjnovikqx.supabase.co'));
 const sw=await get('/sw.js','js',manifest['/sw.js']);assert.ok(sw.body.includes('./legacy-runtime.js?v='+version));assert.match(sw.r.headers.get('cache-control')||'',/no-store/);
 await get(bundle,'js',manifest[bundle]);
 for(const alias of ['/business.html','/control.html'])await get(alias,'html',manifest[alias]);
 console.log('PASS V5 '+role+' '+host+' exact accepted fingerprinted runtime, preload, SW, headers and role aliases; bytes='+runtime.body.length+' version='+version);
}
async function retired(host,immutable,role){
 const manifest=payload.named[role].manifest;
 const names=['backend.js','app.js','n02.js','n03.js','n04.js','n05.js','n06.js','n07.js','demo.js','n09.js','n12.js','n13.js','n14.js','n15.js','n16.js','reference-ui.js','notices-v52.js','video-ui05.js','n29-roles.js'];
 const stale=[],freshErrors=[];
 for(const name of names){
  assert.ok(!Object.hasOwn(manifest,'/'+name),'retired path in manifest');
  for(const [kind,url] of [['canonical','https://'+host+'/'+name],['fresh','https://'+host+'/'+name+'?v5='+payload.commit],['immutable','https://'+immutable+'/'+name+'?v5='+payload.commit]]){
   const {r,body}=await fetchBytes(url);
   const type=r.headers.get('content-type')||'';
   if(r.status===404||r.status===410||(r.ok&&type.includes('text/html')))continue;
   const result={name,kind,status:r.status,type,cache:r.headers.get('cf-cache-status'),age:r.headers.get('age'),bytes:body.length};
   if(kind==='canonical'&&r.status===200&&type.includes('javascript')&&result.cache==='HIT')stale.push(result);else freshErrors.push(result);
  }
 }
 console.log('V5 '+role+' retired URL cache diagnostics '+JSON.stringify({stale,freshErrors}));
 assert.equal(freshErrors.length,0,role+' retired files available outside old cache');
 assert.equal(stale.length,0,role+' old canonical cache still contains retired files');
}
(async()=>{
 const mode=process.argv[2];
 assert.ok(['runtime','retired'].includes(mode));
 const results=await Promise.allSettled(Object.entries(domains).map(async([role,[host,immutable]])=>{
  if(mode==='runtime'){await current(host,role);await current(immutable,role);}else await retired(host,immutable,role);
 }));
 for(const r of results)if(r.status==='rejected')console.error(r.reason);
 assert.ok(results.every(r=>r.status==='fulfilled'),mode+' acceptance failed');
})().catch(e=>{console.error(e);process.exitCode=1});
