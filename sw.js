const CACHE='nargis-shell-react-vite-v2';
const SHELL=['./','./index.html','./business.html','./control.html','./business.webmanifest','./control.webmanifest','./assets/brand/resident-icon.svg','./assets/brand/business-icon.svg','./assets/brand/control-icon.svg','./assets/brand/resident-full.svg','./assets/brand/business-full.svg','./assets/brand/control-full.svg','./assets/brand/resident-maskable.svg','./assets/brand/business-maskable.svg','./assets/brand/control-maskable.svg','./assets/editorial-hero-640.webp','./assets/editorial-merchant-640.webp','./backend.js','./app.js','./n02.js','./n03.js','./n04.js','./n05.js','./n06.js','./n07.js','./demo.js','./n09.js','./n12.js','./n13.js','./n14.js','./n15.js','./n16.js','./reference-ui.js','./n29-roles.js','./video-ui05.js','./icon.svg','./manifest.webmanifest'];
const ROOT=new URL('./',self.location.href),INDEX=new URL('./index.html',ROOT).href;
const ASSETS=new Set(SHELL.map(p=>new URL(p,ROOT).href));
// Higher-density editorial photos are fetched only when selected by srcset.
const HD_IMAGES=new Map(['hero','merchant'].map(n=>[new URL('./assets/editorial-'+n+'-960.webp',ROOT).href,new URL('./assets/editorial-'+n+'-640.webp',ROOT).href]));
// Install a complete, fresh version; let existing tabs finish before activation.
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(p=>new Request(new URL(p,ROOT).href,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('nargis-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
// Read only this version's static shell. Never cache API responses or private data.
async function shellResponse(key,request){try{const c=await caches.open(CACHE);const hit=await c.match(key);if(hit)return hit;}catch{}return fetch(request);}
async function navigationResponse(key,request){try{const response=await fetch(request);if(response.ok)return response;}catch{}try{const c=await caches.open(CACHE);const hit=await c.match(key);if(hit)return hit;}catch{}return new Response('<!doctype html><html lang=ar dir=rtl><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>النرجس</title><h1>أنت غير متصل</h1><p>افتح التطبيق مرة أخرى عند توفر الإنترنت.</p></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}});}
async function hdImageResponse(request,fallback){const c=await caches.open(CACHE);const cached=await c.match(request);if(cached)return cached;try{const response=await fetch(request);if(response.ok){try{await c.put(request,response.clone());}catch{}return response;}return await c.match(fallback)||response;}catch(error){const offline=await c.match(fallback);if(offline)return offline;throw error;}}
self.addEventListener('fetch',e=>{const req=e.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==ROOT.origin)return;
 if(req.mode==='navigate'){const pages=['index.html','business.html','control.html'].map(p=>new URL(p,ROOT));const target=u.pathname===ROOT.pathname?new URL(INDEX):pages.find(p=>p.pathname===u.pathname);if(target)e.respondWith(navigationResponse(target.href,req));return;}
 if(HD_IMAGES.has(u.href)){e.respondWith(hdImageResponse(req,HD_IMAGES.get(u.href)));return;}
 if(ASSETS.has(u.href))e.respondWith(shellResponse(req,req));
});
