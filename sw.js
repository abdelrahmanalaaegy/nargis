const CACHE='nargis-shell-video-lock-ui10-hd';
const SHELL=['./','./index.html','./style.css','./reference-ui.css','./video-ui02.css','./video-ui03.css','./video-ui05.css','./video-ui05.js','./assets/editorial-hero-640.webp','./assets/editorial-merchant-640.webp','./reference-ui.js','./app.js','./backend.js','./n02.js','./n03.js','./n04.js','./n05.js','./n06.js','./n07.js','./demo.js','./n09.js','./n12.js','./n13.js','./n14.js','./n15.js','./n16.js','./icon.svg','./manifest.webmanifest'];
const ROOT=new URL('./',self.location.href),INDEX=new URL('./index.html',ROOT).href;
const ASSETS=new Set(SHELL.map(p=>new URL(p,ROOT).href));
// Higher-density editorial photos are fetched only when selected by srcset.
const HD_IMAGES=new Map(['hero','merchant'].map(n=>[new URL('./assets/editorial-'+n+'-960.webp',ROOT).href,new URL('./assets/editorial-'+n+'-640.webp',ROOT).href]));
// Install a complete, fresh version; let existing tabs finish before activation.
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(p=>new Request(new URL(p,ROOT).href,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('nargis-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
// Read only this version's static shell. Never cache API responses or private data.
async function shellResponse(key,request){const c=await caches.open(CACHE);return await c.match(key)||fetch(request);}
async function hdImageResponse(request,fallback){const c=await caches.open(CACHE);const cached=await c.match(request);if(cached)return cached;try{const response=await fetch(request);if(response.ok){try{await c.put(request,response.clone());}catch{}return response;}return await c.match(fallback)||response;}catch(error){const offline=await c.match(fallback);if(offline)return offline;throw error;}}
self.addEventListener('fetch',e=>{const req=e.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==ROOT.origin)return;
 if(req.mode==='navigate'){if(u.pathname===ROOT.pathname||u.pathname===new URL(INDEX).pathname)e.respondWith(shellResponse(INDEX,req));return;}
 if(HD_IMAGES.has(u.href)){e.respondWith(hdImageResponse(req,HD_IMAGES.get(u.href)));return;}
 if(ASSETS.has(u.href))e.respondWith(shellResponse(req,req));
});
