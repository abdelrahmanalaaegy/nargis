'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const load=()=>import('../functions/share/product/[id].js');
const id='45cf69f6-218e-4c98-8fa6-d7e7c9cce9a3';
const env={NARGIS_PHONE_STAGING:'1',NARGIS_PHONE_STAGING_URL:'https://tvjghotcgsdzafnkeudn.supabase.co',NARGIS_PHONE_STAGING_KEY:'sb_publishable_test_key_1234567890'};
test('product preview metadata is escaped and includes crawler image metadata',async()=>{
 const {pageHtml}=await load(); const html=pageHtml({id,name:'<منتج & مميز>',business:{name:'متجر تجريبي'}},'https://elnargis.pages.dev/share/product/'+id,'https://elnargis.pages.dev/assets/og/product-fallback.webp');
 assert.match(html,/property="og:type" content="product"/); assert.match(html,/شوف &lt;منتج &amp; مميز&gt; \| النرجس/);
 assert.match(html,/property="og:image:width" content="1200"/); assert.match(html,/name="twitter:card" content="summary_large_image"/);
 assert.doesNotMatch(html,/<منتج/);
});
test('product share redirects browser users to the real in-app detail route',async()=>{
 const {onRequest}=await load(); const response=await onRequest({request:new Request('https://elnargis.pages.dev/share/product/'+id,{headers:{'user-agent':'Mozilla/5.0 Chrome/130 Safari/537.36'}}),params:{id}});
 assert.equal(response.status,302); assert.equal(response.headers.get('location'),'https://elnargis.pages.dev/#listing/product/'+id); assert.match(response.headers.get('cache-control'),/no-store/);
});
test('share version endpoint returns the latest approved photo revision without caching',async t=>{
 const {onRequest}=await load(),original=globalThis.fetch,requests=[];
 globalThis.fetch=async (input,init)=>{const u=new URL(input);requests.push({url:u,init});
  if(u.pathname.endsWith('/catalog_items'))return Response.json([{id,name:'منتج تجريبي',kind:'product',available:true,status:'approved',business_id:'4b38c98e-4858-4d74-8dff-057f70c7469f'}]);
  if(u.pathname.endsWith('/businesses'))return Response.json([{id:'4b38c98e-4858-4d74-8dff-057f70c7469f',name:'متجر تجريبي',status:'approved',paused:false,deleted_at:null}]);
  if(u.pathname.endsWith('/listing_photos_v5'))return Response.json([{status:'approved',review_revision:1,image_b64:'UklGRiIAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89WAAAAA=='},{status:'approved',review_revision:2,image_b64:'UklGRiIAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89WAAAAA=='}]);
  throw Error('Unexpected query '+u.pathname);
 };
 t.after(()=>globalThis.fetch=original);
 const response=await onRequest({request:new Request('https://elnargis.pages.dev/share/product/'+id+'?version=1'),params:{id},env});
 assert.equal(response.status,200); assert.deepEqual(await response.json(),{revision:2});
 assert.match(response.headers.get('cache-control'),/no-store/);
 assert.ok(requests.some(item=>item.url.pathname.endsWith('/listing_photos_v5')&&item.init.cf.cacheTtl===0&&item.init.cf.cacheEverything===false));
});

test('WhatsApp receives a stable canonical URL without the incoming cache-buster',async t=>{
 const {onRequest}=await load(),original=globalThis.fetch;
 globalThis.fetch=async input=>{const u=new URL(input);
  if(u.pathname.endsWith('/catalog_items'))return Response.json([{id,name:'منتج ثابت',kind:'product',available:true,status:'approved',business_id:'4b38c98e-4858-4d74-8dff-057f70c7469f'}]);
  if(u.pathname.endsWith('/businesses'))return Response.json([{id:'4b38c98e-4858-4d74-8dff-057f70c7469f',name:'متجر تجريبي',status:'approved',paused:false,deleted_at:null}]);
  if(u.pathname.endsWith('/listing_photos_v5'))return Response.json([{status:'approved',review_revision:7,image_b64:'UklGRiIAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89WAAAAA=='}]);
  throw Error('Unexpected query '+u.pathname);
 };
 t.after(()=>globalThis.fetch=original);
 const response=await onRequest({request:new Request('https://elnargis.pages.dev/share/product/'+id+'?v=1798377983142',{headers:{'user-agent':'WhatsApp/2.22.20.72 A'}}),params:{id},env});
 assert.equal(response.status,200);
 const html=await response.text();
 assert.ok(html.includes('<meta property="og:url" content="https://elnargis.pages.dev/share/product/'+id+'">'));
 assert.ok(html.includes('<link rel="canonical" href="https://elnargis.pages.dev/share/product/'+id+'">'));
 assert.ok(html.includes('/share/product/'+id+'?image=1&amp;v=7-1798377983142'));
 assert.equal(html.includes('og:url" content="https://elnargis.pages.dev/share/product/'+id+'?v='),false);
});

test('WhatsApp crawler is never redirected to the app when it sends browser fetch metadata',async t=>{
 const {onRequest}=await load(),original=globalThis.fetch;
 globalThis.fetch=async input=>{const u=new URL(input);
  if(u.pathname.endsWith('/catalog_items'))return Response.json([{id,name:'منتج واتساب',kind:'product',available:true,status:'approved',business_id:'4b38c98e-4858-4d74-8dff-057f70c7469f'}]);
  if(u.pathname.endsWith('/businesses'))return Response.json([{id:'4b38c98e-4858-4d74-8dff-057f70c7469f',name:'متجر تجريبي',status:'approved',paused:false,deleted_at:null}]);
  if(u.pathname.endsWith('/listing_photos_v5'))return Response.json([]);
  throw Error('Unexpected query '+u.pathname);
 };
 t.after(()=>globalThis.fetch=original);
 const response=await onRequest({request:new Request('https://elnargis.pages.dev/share/product/'+id,{headers:{
  'user-agent':'WhatsApp/2.22.19.78 I','sec-fetch-dest':'document','sec-fetch-mode':'navigate'
 }}),params:{id},env});
 assert.equal(response.status,200);
 assert.ok(response.headers.get('content-type').includes('text/html'));
 assert.ok((await response.text()).includes('og:title'));
});

test('WhatsApp receives approved product metadata and the approved product photo',async t=>{
 const {onRequest}=await load(),original=globalThis.fetch,seen=[];
 globalThis.fetch=async input=>{const u=new URL(input);seen.push(u);
  if(u.pathname.endsWith('/catalog_items'))return Response.json([{id,name:'منتج تجريبي',description:'وصف',kind:'product',available:true,status:'approved',business_id:'4b38c98e-4858-4d74-8dff-057f70c7469f',merchant_deleted_at:null,admin_deleted_at:null}]);
  if(u.pathname.endsWith('/businesses'))return Response.json([{id:'4b38c98e-4858-4d74-8dff-057f70c7469f',name:'متجر تجريبي',status:'approved',paused:false,deleted_at:null}]);
  if(u.pathname.endsWith('/listing_photos_v5')){assert.equal(u.searchParams.get('order'),'review_revision.desc,id.desc');return Response.json([{status:'approved',review_revision:1,image_b64:'UklGRiIAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89WAAAAA=='},{status:'approved',review_revision:2,image_b64:'UklGRiIAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89WAAAAA=='}]);}
  throw Error('Unexpected query '+u.pathname);
 };
 t.after(()=>globalThis.fetch=original);
 const response=await onRequest({request:new Request('https://elnargis.pages.dev/share/product/'+id,{headers:{'user-agent':'WhatsApp/2.24.1'}}),params:{id},env});
 assert.equal(response.status,200); const html=await response.text(); assert.match(html,/شوف منتج تجريبي \| النرجس/);
 assert.match(html,/share\/product\/.+\?image=1&amp;v=2-[0-9]+/); assert.match(response.headers.get('cache-control'),/no-store/); assert.match(response.headers.get('vary'),/User-Agent/);
 seen.length=0;
 const image=await onRequest({request:new Request('https://elnargis.pages.dev/share/product/'+id+'?image=1&v=2'),params:{id},env});
 assert.equal(image.status,200); assert.ok(seen.some(u=>u.pathname.endsWith('/catalog_items'))); assert.ok(seen.some(u=>u.pathname.endsWith('/businesses'))); assert.ok(seen.some(u=>u.pathname.endsWith('/listing_photos_v5'))); assert.equal(image.headers.get('content-type'),'image/webp');
 assert.match(image.headers.get('cache-control'),/public/);
 assert.ok((await image.arrayBuffer()).byteLength>0);
 assert.ok(seen.some(u=>u.pathname.endsWith('/listing_photos_v5')&&u.searchParams.get('catalog_id')==='eq.'+id&&u.searchParams.get('order')==='review_revision.desc,id.desc'));
});
test('product without approved photo uses the shared branded preview fallback',async t=>{
 const {onRequest}=await load(),original=globalThis.fetch;
 globalThis.fetch=async input=>{const u=new URL(input);
  if(u.pathname.endsWith('/catalog_items'))return Response.json([{id,name:'منتج بلا صورة',kind:'product',available:true,status:'approved',business_id:'4b38c98e-4858-4d74-8dff-057f70c7469f'}]);
  if(u.pathname.endsWith('/businesses'))return Response.json([{id:'4b38c98e-4858-4d74-8dff-057f70c7469f',name:'متجر تجريبي',status:'approved',paused:false,deleted_at:null}]);
  if(u.pathname.endsWith('/listing_photos_v5'))return Response.json([]);
  throw Error('Unexpected query '+u.pathname);
 };
 t.after(()=>globalThis.fetch=original);
 const page=await onRequest({request:new Request('https://elnargis.pages.dev/share/product/'+id,{headers:{'user-agent':'WhatsApp/2.24.1'}}),params:{id},env});
 assert.equal(page.status,200); assert.match(await page.text(),/share\/preview\/product\?image=1&amp;v=20261226-1/);
 const image=await onRequest({request:new Request('https://elnargis.pages.dev/share/product/'+id+'?image=1&v=0',{headers:{'user-agent':'WhatsApp/2.24.1'}}),params:{id},env});
 assert.equal(image.status,302); assert.equal(image.headers.get('location'),'https://elnargis.pages.dev/share/preview/product?image=1&v=20261226-1');
});

test('approved product photos larger than 128 KB are not silently discarded',async t=>{
 const {onRequest}=await load(),original=globalThis.fetch;
 const largePhoto='UklGR'+'A'.repeat(130003);
 globalThis.fetch=async input=>{const u=new URL(input);
  if(u.pathname.endsWith('/catalog_items'))return Response.json([{id,name:'منتج بصور كبيرة',kind:'product',available:true,status:'approved',business_id:'4b38c98e-4858-4d74-8dff-057f70c7469f'}]);
  if(u.pathname.endsWith('/businesses'))return Response.json([{id:'4b38c98e-4858-4d74-8dff-057f70c7469f',name:'متجر تجريبي',status:'approved',paused:false,deleted_at:null}]);
  if(u.pathname.endsWith('/listing_photos_v5'))return Response.json([{status:'approved',image_b64:largePhoto}]);
  throw Error('Unexpected query '+u.pathname);
 };
 t.after(()=>globalThis.fetch=original);
 const response=await onRequest({request:new Request('https://elnargis.pages.dev/share/product/'+id+'?image=1&v=0'),params:{id},env});
 assert.equal(response.status,200); assert.equal(response.headers.get('content-type'),'image/webp');
 assert.ok((await response.arrayBuffer()).byteLength>96000);
});

test('product share rejects invalid ids, unsafe hosts and non-read methods',async()=>{
 const {onRequest}=await load();
 assert.equal((await onRequest({request:new Request('https://elnargis.pages.dev/share/product/nope'),params:{id:'nope'}})).status,404);
 assert.equal((await onRequest({request:new Request('https://nargis-business.pages.dev/share/product/'+id),params:{id}})).status,404);
 assert.equal((await onRequest({request:new Request('https://elnargis.pages.dev/share/product/'+id,{method:'POST'}),params:{id}})).status,405);
});


test('WhatsApp product HTML survives an unavailable photo lookup and uses the branded fallback',async t=>{
 const {onRequest}=await load(),original=globalThis.fetch;
 globalThis.fetch=async input=>{const u=new URL(input);
  if(u.pathname.endsWith('/catalog_items'))return Response.json([{id,name:'منتج بدون تحميل الصورة',description:'وصف',kind:'product',available:true,status:'approved',business_id:'4b38c98e-4858-4d74-8dff-057f70c7469f',merchant_deleted_at:null,admin_deleted_at:null}]);
  if(u.pathname.endsWith('/businesses'))return Response.json([{id:'4b38c98e-4858-4d74-8dff-057f70c7469f',name:'متجر تجريبي',status:'approved',paused:false,deleted_at:null,admin_deleted_at:null}]);
  if(u.pathname.endsWith('/listing_photos_v5'))throw new Error('Photo service temporarily unavailable');
  throw Error('Unexpected query '+u.pathname);
 };
 t.after(()=>globalThis.fetch=original);
 const response=await onRequest({request:new Request('https://elnargis.pages.dev/share/product/'+id+'?v=stable-1',{headers:{'user-agent':'WhatsApp/2.24.1'}}),params:{id},env});
 assert.equal(response.status,200); assert.match(response.headers.get('content-type'),/text\/html/);
 const html=await response.text();
 assert.match(html,/شوف منتج بدون تحميل الصورة \| النرجس/);
 assert.match(html,/share\/preview\/product\?image=1&amp;v=20261226-1/);
 assert.match(response.headers.get('cache-control'),/no-store/);
 const image=await onRequest({request:new Request('https://elnargis.pages.dev/share/product/'+id+'?image=1&v=stable-1',{headers:{'user-agent':'WhatsApp/2.24.1'}}),params:{id},env});
 assert.equal(image.status,302); assert.equal(image.headers.get('location'),'https://elnargis.pages.dev/share/preview/product?image=1&v=20261226-1');
});

test('product version endpoint falls back to revision zero when photo lookup is unavailable',async t=>{
 const {onRequest}=await load(),original=globalThis.fetch;
 globalThis.fetch=async input=>{const u=new URL(input);
  if(u.pathname.endsWith('/catalog_items'))return Response.json([{id,name:'منتج تجريبي',kind:'product',available:true,status:'approved',business_id:'4b38c98e-4858-4d74-8dff-057f70c7469f'}]);
  if(u.pathname.endsWith('/businesses'))return Response.json([{id:'4b38c98e-4858-4d74-8dff-057f70c7469f',name:'متجر تجريبي',status:'approved',paused:false,deleted_at:null}]);
  if(u.pathname.endsWith('/listing_photos_v5'))throw new Error('Photo service temporarily unavailable');
  throw Error('Unexpected query '+u.pathname);
 };
 t.after(()=>globalThis.fetch=original);
 const response=await onRequest({request:new Request('https://elnargis.pages.dev/share/product/'+id+'?version=1'),params:{id},env});
 assert.equal(response.status,200); assert.deepEqual(await response.json(),{revision:0});
});


test('product image endpoint does not expose a photo after its parent product is no longer public',async t=>{
 const {onRequest}=await load(),original=globalThis.fetch;
 globalThis.fetch=async input=>{const u=new URL(input);
  if(u.pathname.endsWith('/catalog_items'))return Response.json([]);
  if(u.pathname.endsWith('/businesses'))return Response.json([]);
  if(u.pathname.endsWith('/listing_photos_v5'))return Response.json([{status:'approved',review_revision:2,image_b64:'UklGRiIAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89WAAAAA=='}]);
  throw Error('Unexpected query '+u.pathname);
 };
 t.after(()=>globalThis.fetch=original);
 const response=await onRequest({request:new Request('https://elnargis.pages.dev/share/product/'+id+'?image=1&v=2'),params:{id},env});
 assert.equal(response.status,404);
});
