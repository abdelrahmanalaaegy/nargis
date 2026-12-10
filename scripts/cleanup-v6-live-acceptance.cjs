'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const {blake3}=require('@noble/hashes/blake3');
const payload=JSON.parse(fs.readFileSync('payload/index.json','utf8'));
assert.equal(payload.commit,'c672cdbc93a54b415da1f35dbedee9ae6389bd8a');
const hosts={resident:['elnargis.pages.dev','3a47ddd4.elnargis.pages.dev'],business:['nargis-business.pages.dev','9a9b33e2.nargis-business.pages.dev'],control:['nargis-admin.pages.dev','0a125173.nargis-admin.pages.dev']};
const sha=(body,ext)=>Buffer.from(blake3(body.toString('base64')+ext)).toString('hex').slice(0,32);
async function check(host,role){
 const manifest=payload.named[role].manifest;
 async function get(path,ext,hash){
  let r;for(let attempt=0;attempt<3;attempt++){r=await fetch('https://'+host+path,{cache:'no-store',signal:AbortSignal.timeout(15000),redirect:'follow'});if(r.status<500||attempt===2)break;await r.arrayBuffer();await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));}
  assert.equal(r.status,200,host+path);assert.equal(new URL(r.url).host,host);
  const body=Buffer.from(await r.arrayBuffer());assert.equal(sha(body,ext),hash,host+path+' hash');return {r,body};
 }
 const home=await get('/','html',manifest['/index.html']);assert.match(home.r.headers.get('content-security-policy')||'',/tvjghotcgsdzafnkeudn\.supabase\.co/);assert.doesNotMatch(home.r.headers.get('content-security-policy')||'',/bgvexegmjzzwjnovikqx/);assert.equal(home.r.headers.get('x-frame-options'),'DENY');
 const version=home.body.toString('utf8').match(/href="\.\/legacy-runtime\.js\?v=([0-9a-f]{16})"/)?.[1];assert.ok(version);
 const runtime=await get('/legacy-runtime.js?v='+version,'js',manifest['/legacy-runtime.js']);assert.equal(crypto.createHash('sha256').update(runtime.body).digest('hex').slice(0,16),version);assert.match(runtime.r.headers.get('cache-control')||'',/no-store/);
 assert.ok(runtime.body.includes('tvjghotcgsdzafnkeudn.supabase.co'));assert.ok(!runtime.body.includes('bgvexegmjzzwjnovikqx.supabase.co'));
 const sw=await get('/sw.js','js',manifest['/sw.js']);const source=sw.body.toString('utf8');const lazy=JSON.parse(source.match(/const LAZY_CHUNKS=(\[[^;]*\]);/)[1]);assert.equal(lazy.length,7);assert.ok(source.includes('./legacy-runtime.js?v='+version));
 const shell=source.match(/const SHELL=\[([^;]*)\];/)[1];for(const file of lazy){assert.ok(!shell.includes("'"+file+"'"));assert.ok(manifest[file.slice(1)]);}
 const js=Object.keys(manifest).filter(p=>p.startsWith('/build/')&&p.endsWith('.js'));
 await Promise.all(js.map(p=>get(p,'js',manifest[p])));
 for(const alias of ['/business.html','/control.html'])await get(alias,'html',manifest[alias]);
 console.log('PASS V6 '+role+' '+host+' exact accepted runtime and '+js.length+' JS chunks; '+lazy.length+' lazy chunks excluded from precache; isolated backend');
}
(async()=>{const results=await Promise.allSettled(Object.entries(hosts).flatMap(([role,domains])=>domains.map(host=>check(host,role))));for(const x of results)if(x.status==='rejected')console.error(x.reason);assert.ok(results.every(x=>x.status==='fulfilled'),'live acceptance failed');})().catch(e=>{console.error(e);process.exitCode=1});
