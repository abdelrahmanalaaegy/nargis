'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');

const offers=fs.readFileSync('src/resident-offers.jsx','utf8');
const navigation=fs.readFileSync('src/navigation-core.jsx','utf8');
const shell=fs.readFileSync('src/main.jsx','utf8');

test('resident offers restore the matching list from a bounded in-memory cache',()=>{
 assert.match(offers,/const residentOffersResultCache=new Map\(\)/);
 assert.match(offers,/RESIDENT_OFFERS_CACHE_TTL_MS=60000,RESIDENT_OFFERS_CACHE_MAX=12/);
 assert.match(offers,/residentOffersCacheKey\(query,cat,page,area\)/);
 assert.match(offers,/readResidentOffersResult\(initialCacheKey\)\|\|\{state:'loading',offers:\[\],demo:false,requestKey:initialCacheKey\}/);
 assert.match(offers,/readResidentOffersResult\(requestKey\)/);
});

test('returning to offers paints cached rows before starting a background refresh',()=>{
 const effect=offers.slice(offers.indexOf('const requestKey=residentOffersCacheKey'),offers.indexOf('},[active,ready,refresh,areaVersion,query,cat,page]);'));
 assert.ok(effect.indexOf('const cached=readResidentOffersResult(requestKey)')<effect.indexOf('setFeed(old=>{if(cached)'));
 assert.ok(effect.indexOf('setFeed(old=>{if(cached)')<effect.indexOf('setTimeout('));
 assert.match(effect,/setFeed\(old=>\{if\(cached\)\{/);
 assert.match(effect,/rememberResidentOffersResult\(requestKey,pageFeed\)/);
 assert.match(offers,/feed\.state==='loading'\?/);
});

test('offers cache is invalidated when source data or demo mode changes',()=>{
 assert.match(offers,/residentOffersResultCache\.clear\(\);residentOffersSessionCache\.clear\(\);setRefresh/);
 assert.match(offers,/nargis-data-cache-invalidated/);
 assert.match(offers,/nargis-demo-change/);
});

test('cache keys isolate search, category, page, and area; only successful enabled feeds are stored',()=>{
 assert.match(offers,/JSON\.stringify\(\[String\(query\|\|''\)\.trim\(\),String\(category\|\|''\),Number\(page\)\|\|0,String\(area\|\|'all'\)\]\)/);
 assert.match(offers,/feed\.state!=='ready'\|\|feed\.disabled/);
 assert.match(offers,/while\(residentOffersResultCache\.size>RESIDENT_OFFERS_CACHE_MAX\)/);
});

const listing=fs.readFileSync('src/smart-navigation.jsx','utf8');
const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
const listingPhotos=fs.readFileSync('src/listing-photo-v5.jsx','utf8');
const catalog=fs.readFileSync('src/resident-catalog-shared.jsx','utf8');

test('listing detail paints a cached record immediately and refreshes it in the background',()=>{
 assert.match(listing,/const listingDetailCache=new Map\(\),LISTING_DETAIL_CACHE_TTL_MS=120000/);
 assert.match(listing,/useState\(\(\)=>readListingDetail\(detailCacheKey\)\|\|readPrefetchedListingDetail\(kind,id\)\|\|undefined\)/);
 assert.match(listing,/if\(cached\)\{setRow\(cached\);setError\(false\);\}/);
 assert.match(listing,/rememberListingDetail\(detailCacheKey,r\)/);
 assert.match(listing,/listingDetailCacheEndpoints/);
});

test('listing photo cache is read before the first render and visible photos load eagerly',()=>{
 assert.match(listingPhotos,/function readListingPhotoCache\(key\)/);
 assert.match(listingPhotos,/useState\(\(\)=>\{const cached=readListingPhotoCache/);
 assert.match(listingPhotos,/if\(cached\)\{setPhoto\(\{key,src:cached.value\}\);setResolved\(true\);return;\}/);
 assert.match(listingPhotos,/loading=\'lazy\'/);
 assert.match(listing,/loading="eager"/);
});

test('activity cards and complete activity details remain available for quick return',()=>{
 assert.match(catalog,/RESIDENT_STORE_CARD_CACHE_TTL_MS=120000/);
 assert.match(store,/RESIDENT_STORE_DATA_CACHE_TTL_MS=120000/);
 assert.match(store,/residentStoreCardSnapshot\(currentCard\)/);
 assert.match(store,/ReferenceCategoryArt name="store"/);
});

test('resident discovery chunks stay off startup and warm only from navigation intent',()=>{
 const startupStart=shell.indexOf("useEffect(()=>{if(role!=='resident')return");
 const intentWarmStart=shell.indexOf("useEffect(()=>{if(role!=='resident')return;let cancelled=false,directoryPromise=null",startupStart);
 const startup=shell.slice(startupStart,intentWarmStart);
 assert.ok(startupStart>=0&&intentWarmStart>startupStart);
 assert.doesNotMatch(startup,/import\('\.\/resident-directory-workspace\.jsx'\)/);
 assert.doesNotMatch(startup,/import\('\.\/resident-discovery-v2\.css'\)/);
 assert.doesNotMatch(startup,/import\('\.\/resident-store-workspace\.jsx'\)/);
 assert.match(shell,/document\.addEventListener\('pointerover',warmFromIntent/);
 assert.match(shell,/document\.addEventListener\('focusin',warmFromIntent/);
 assert.match(shell,/document\.addEventListener\('touchstart',warmFromIntent/);
 assert.match(shell,/if\(href==='#directory-ui'\)void warmDirectory\(\)/);
 assert.match(shell,/href\.startsWith\('#store\/'\)/);
 assert.match(shell,/routeHash!=='#directory-ui'/);
 assert.doesNotMatch(startup,/import\('\.\/resident-offers\.jsx'\)/);
 assert.match(shell,/const warmOffers=\(\)=>offersPromise\|\|\(offersPromise=import\('\.\/resident-offers\.jsx'\)/);
 assert.match(shell,/href==='#offers-ui'\|\|href==='#category\/offers'\)void warmOffers\(\)/);
 assert.doesNotMatch(shell,/import\('\.\/smart-navigation\.jsx'\)/);
 assert.match(store,/import \{origins\} from '\.\/navigation-core\.jsx'/);
 assert.doesNotMatch(store,/from '\.\/smart-navigation\.jsx'/);
 assert.match(shell,/window\.nargisCachedApprovedBusinessPhoto=id=>readApprovedBusinessPhoto\(id\)/);
});

test('route scroll is restored synchronously in the layout phase before the first paint',()=>{
 assert.match(navigation,/pendingRestore=\{hash:next,top,token\}/);
 assert.match(navigation,/export function restoreNavigationPosition\(hash\)/);
 assert.match(shell,/useLayoutEffect\(\(\)=>\{restoreNavigationPosition\(routeHash\);\},\[routeHash\]\)/);
});


test('loading another discovery page preserves prior cards and appends unique rows',()=>{
 const directory=fs.readFileSync('src/resident-directory-workspace.jsx','utf8');
 const request=fs.readFileSync('src/resident-directory-request.js','utf8');
 assert.match(directory,/import \{createResidentDirectoryRequestGate,mergeResidentDirectoryPage,runResidentDirectoryRequest,scheduleResidentDirectoryRequest\}/);
 assert.match(directory,/mergeResidentDirectoryPage\(result,/);
 assert.match(request,/export function mergeResidentDirectoryPage\(previous,next\)/);
 assert.match(directory,/old\.state==='ready'&&old\.scopeKey===scopeKey&&page>old\.page/);
 assert.match(directory,/disabled=\{result\.refreshing\|\|result\.extrasState==='loading'\}/);
});

test('resident routes show page-shaped fallbacks instead of a flower loader before content skeletons',()=>{
 const routes=fs.readFileSync('src/resident-routes.jsx','utf8');
 const main=fs.readFileSync('src/main.jsx','utf8');
 assert.match(main,/function LazyRoute\(\{children,fallback\}\)/);
 assert.match(routes,/fallback=\{<main className="smart-page resident-directory"/);
 assert.match(routes,/fallback=\{<main className="smart-page resident-offers"/);
 assert.match(routes,/fallback=\{<main className="smart-page listing-detail"/);
});

test('business photos are cached immediately and category art remains until image load',()=>{
 const main=fs.readFileSync('src/main.jsx','utf8');
 const photos=fs.readFileSync('src/listing-photo-v5.jsx','utf8');
 assert.match(main,/rootMargin:'700px'/);
 assert.doesNotMatch(main,/await image\.decode\(\)/);
 assert.match(main,/if\(value\?\.src\)rememberApprovedBusinessPhoto\(businessId,value\);/);
 assert.match(main,/function ReferenceCategoryArt\(\{name,loading='lazy',fetchPriority\}\)/);
 assert.match(main,/resident-business-photo-frame/);
 assert.match(main,/onLoad=\{\(\)=>setPhotoLoaded\(true\)\}/);
 assert.match(photos,/rootMargin:'600px'/);
 assert.match(photos,/loading=\{loading===\'lazy\'\?'eager':loading\}/);
});

test('offers and offer detail intentionally keep Explore selected in the bottom navigation',()=>{
 const main=fs.readFileSync('src/main.jsx','utf8');
 assert.match(main,/Offers and listing details are discovery destinations; Explore is their parent tab/);
 assert.match(main,/page==='offers-ui'\|\|page==='category'\|\|page==='listing'/);
});


const directoryWorkspace=fs.readFileSync('src/resident-directory-workspace.jsx','utf8');

test('progressive directory search keeps cache and secondary result groups intact before pagination',()=>{
 const request=fs.readFileSync('src/resident-directory-request.js','utf8');
 assert.match(directoryWorkspace,/const cached=readResidentDirectoryResult\(requestKey\)/);
 assert.match(directoryWorkspace,/rememberResidentDirectoryResult\(requestKey,stagedResult\)/);
 assert.match(directoryWorkspace,/rememberResidentDirectoryResult\(requestKey,merged\)/);
 assert.match(directoryWorkspace,/runResidentDirectoryRequest\(/);
 assert.match(request,/export async function runResidentDirectoryRequest/);
 assert.match(request,/onBase\?\.\(initial,typeof loadExtras==='function'\)/);
 assert.match(directoryWorkspace,/disabled=\{result\.refreshing\|\|result\.extrasState==='loading'\}/);
});

test('resident activity cache waits for progressive extras and shares in-flight reads',()=>{
 assert.match(store,/const residentStoreDataCache=new Map\(\),residentStoreInflight=new Map\(\)/);
 assert.match(store,/value\.state!=='ready'\|\|value\.extrasState!=='ready'/);
 assert.match(store,/if\(existing\)return existing/);
 assert.match(store,/task\.basePromise=.*?task\.completePromise=/);
 assert.match(store,/const \{loadExtras,\.\.\.base\}=data/);
 assert.match(store,/const extras=typeof loadExtras==='function'\?await loadExtras\(\):\{\}/);
 assert.match(store,/rememberResidentStoreData\(key,complete\)/);
 assert.match(store,/for\(const task of residentStoreInflight\.values\(\)\)task\.controller\.abort\(\)/);
});

test('progressive activity details retain approval, deletion, and pause filters while loading extras in parallel',()=>{
 const start=referenceUi.indexOf('window.nargisResidentStoreData=async function');
 const end=referenceUi.indexOf('// Restore the approved loyalty workflow',start);
 assert.ok(start>=0&&end>start);
 const loader=referenceUi.slice(start,end);
 assert.match(loader,/itemParams\.status='eq\.approved'/);
 assert.match(loader,/itemParams\.merchant_deleted_at='is\.null'/);
 assert.match(loader,/itemParams\.admin_deleted_at='is\.null'/);
 assert.match(loader,/offerParams\.status='eq\.approved'/);
 assert.match(loader,/offerParams\.merchant_enabled='eq\.true'/);
 assert.match(loader,/offerParams\.merchant_deleted_at='is\.null'/);
 assert.match(loader,/\['businesses\.paused'\]='eq\.false'/);
 assert.match(loader,/\['businesses\.deleted_at'\]='is\.null'/);
 assert.match(loader,/const \[items,offers,photo,availability\]=await Promise\.all\(/);
 assert.match(loader,/extrasState:'loading',loadExtras/);
});


const vm=require('node:vm');
function deferred(){
 let resolve,reject;
 const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});
 return {promise,resolve,reject};
}
function residentStoreHarness({failItems=false}={}){
 const calls=[],business=deferred(),photoCalls=[];
 const context={
  validId:value=>/^activity-[0-9]+$/.test(String(value)),
  region:{value:'n1'},
  queryParams:()=>({}),
  availabilityText12:()=> 'متاح',
  api:{rest:(table,params,options)=>{calls.push({table,params,options});if(table==='businesses')return business.promise;if(table==='catalog_items'&&failItems)return Promise.reject(new Error('catalog read failed'));return Promise.resolve(table==='catalog_items'?[{id:'item-1'}]:[]);}},
  window:{
   nargisGetResidentStoreCard:()=>null,
   nargisApprovedBusinessPhoto:(id,options)=>{photoCalls.push({id,options});return Promise.resolve({src:'/photo.webp'});}
  },
  Date,Promise,Set,Array,String,Number,Math,Error,Object
 };
 const source=referenceUi.slice(referenceUi.indexOf('window.nargisResidentStoreData=async function'),referenceUi.indexOf('// Restore the approved loyalty workflow',referenceUi.indexOf('window.nargisResidentStoreData=async function')));
 vm.runInNewContext(source,context);
 return {load:context.window.nargisResidentStoreData,calls,photoCalls,business};
}
const referenceUi=fs.readFileSync('reference-ui.js','utf8');

test('resident store starts only the verified base read before the screen requests extras',async()=>{
 const h=residentStoreHarness();
 const pending=h.load('activity-1');
 await Promise.resolve();
 assert.deepEqual(h.calls.map(x=>x.table),['businesses']);
 assert.equal(h.photoCalls.length,0);
 h.business.resolve([{id:'activity-1',name:'Verified activity'}]);
 const base=await pending;
 assert.equal(base.state,'ready');
 assert.deepEqual(h.calls.map(x=>x.table),['businesses']);
 assert.equal(h.photoCalls.length,0);
 const extras=await base.loadExtras();
 assert.deepEqual(h.calls.map(x=>x.table).sort(),['businesses','business_availability','catalog_items','offers'].sort());
 assert.equal(h.photoCalls.length,1);
 assert.equal(extras.photoCard,'/photo.webp');
 assert.equal(extras.items.length,1);
});

test('unavailable activities never start product, offer, availability, or photo reads',async()=>{
 const h=residentStoreHarness();
 const pending=h.load('activity-1');
 h.business.resolve([]);
 const base=await pending;
 assert.equal(base.state,'unavailable');
 assert.deepEqual(h.calls.map(x=>x.table),['businesses']);
 assert.equal(h.photoCalls.length,0);
});

test('resident extras run concurrently after verification and propagate a failed extras read without invalidating the base record',async()=>{
 const h=residentStoreHarness({failItems:true});
 const pending=h.load('activity-1');
 h.business.resolve([{id:'activity-1',name:'Verified activity'}]);
 const base=await pending;
 assert.equal(base.state,'ready');
 await assert.rejects(base.loadExtras(),/catalog read failed/);
 assert.deepEqual(h.calls.map(x=>x.table).sort(),['businesses','business_availability','catalog_items','offers'].sort());
 assert.equal(h.photoCalls.length,1);
});

test('directory page results append unique records while a later page resolves and isolate a changed search scope',async()=>{
 const {mergeResidentDirectoryPage}=await import('../src/resident-directory-request.js');
 const first={state:'ready',scopeKey:'["coffee","","auto","n1"]',page:0,items:[{id:'a'}],listings:[{type:'offer',id:'x'}],posts:[{id:'p'}],places:[{id:'z'}]};
 const later={state:'ready',scopeKey:'["coffee","","auto","n1"]',page:1,items:[{id:'b'},{id:'a'}],listings:[{type:'offer',id:'y'},{type:'offer',id:'x'}],posts:[{id:'q'}],places:[{id:'w'}]};
 const merged=mergeResidentDirectoryPage(first,later);
 assert.deepEqual(merged.items.map(x=>x.id),['a','b']);
 assert.deepEqual(merged.listings.map(x=>x.id),['x','y']);
 assert.deepEqual(merged.posts.map(x=>x.id),['p','q']);
 assert.deepEqual(merged.places.map(x=>x.id),['z','w']);
 const changed={...later,scopeKey:'["tea","","auto","n1"]',page:0,items:[{id:'tea-only'}],listings:[],posts:[],places:[]};
 assert.deepEqual(mergeResidentDirectoryPage(merged,changed).items.map(x=>x.id),['tea-only']);
});

const directoryRequestPromise=import('../src/resident-directory-request.js');

test('late directory search response cannot replace the newer search even when the transport ignores abort',async()=>{
 const {createResidentDirectoryRequestGate,runResidentDirectoryRequest}=await directoryRequestPromise;
 const gate=createResidentDirectoryRequestGate(),oldFetch=deferred(),applied=[];
 const oldRequest=gate.begin();
 const oldRun=runResidentDirectoryRequest({fetchPage:()=>oldFetch.promise,isCurrent:oldRequest.isCurrent,signal:oldRequest.signal,onBase:data=>applied.push(data.items[0].id)});
 const newRequest=gate.begin();
 assert.equal(oldRequest.signal.aborted,true);
 await runResidentDirectoryRequest({fetchPage:async()=>({items:[{id:'new-search'}]}),isCurrent:newRequest.isCurrent,signal:newRequest.signal,onBase:data=>applied.push(data.items[0].id)});
 oldFetch.resolve({items:[{id:'old-search'}]});
 await oldRun;
 assert.deepEqual(applied,['new-search']);
});

test('out-of-order page responses cannot roll the directory back to an older page',async()=>{
 const {createResidentDirectoryRequestGate,runResidentDirectoryRequest}=await directoryRequestPromise;
 const gate=createResidentDirectoryRequestGate(),latePage=deferred(),applied=[];
 const pageOne=gate.begin();
 const pageOneRun=runResidentDirectoryRequest({fetchPage:()=>latePage.promise,isCurrent:pageOne.isCurrent,signal:pageOne.signal,onBase:data=>applied.push(data.page)});
 const pageTwo=gate.begin();
 await runResidentDirectoryRequest({fetchPage:async()=>({page:2,items:[{id:'page-two'}]}),isCurrent:pageTwo.isCurrent,signal:pageTwo.signal,onBase:data=>applied.push(data.page)});
 latePage.resolve({page:1,items:[{id:'page-one'}]});
 await pageOneRun;
 assert.deepEqual(applied,[2]);
 assert.equal(pageOne.signal.aborted,true);
});

test('sequential directory pages merge in order without duplicate businesses, listings, posts, or places',async()=>{
 const {mergeResidentDirectoryPage}=await directoryRequestPromise;
 const first={state:'ready',scopeKey:'coffee-n1',page:0,items:[{id:'a'}],listings:[{type:'offer',id:'x'}],posts:[{id:'p'}],places:[{id:'z'}]};
 const second={state:'ready',scopeKey:'coffee-n1',page:1,items:[{id:'b'},{id:'a'}],listings:[{type:'offer',id:'y'},{type:'offer',id:'x'}],posts:[{id:'q'}],places:[{id:'w'}]};
 const third={state:'ready',scopeKey:'coffee-n1',page:2,items:[{id:'c'},{id:'b'}],listings:[{type:'product',id:'m'}],posts:[{id:'r'}],places:[{id:'v'}]};
 const merged=mergeResidentDirectoryPage(mergeResidentDirectoryPage(first,second),third);
 assert.deepEqual(merged.items.map(x=>x.id),['a','b','c']);
 assert.deepEqual(merged.listings.map(x=>x.id),['x','y','m']);
 assert.deepEqual(merged.posts.map(x=>x.id),['p','q','r']);
 assert.deepEqual(merged.places.map(x=>x.id),['z','w','v']);
});

test('canceling a debounced directory search prevents the pending network callback',async()=>{
 const {scheduleResidentDirectoryRequest}=await directoryRequestPromise;
 let scheduled=null,canceled=null,called=0;
 const cancel=scheduleResidentDirectoryRequest(()=>called++,400,{schedule:(fn,ms)=>{scheduled={fn,ms};return 17;},cancel:id=>{canceled=id;}});
 assert.equal(scheduled.ms,400);
 cancel();
 if(canceled!==17)scheduled.fn();
 assert.equal(canceled,17);
 assert.equal(called,0);
});

test('canceling an in-flight directory request suppresses abort errors and late callbacks',async()=>{
 const {createResidentDirectoryRequestGate,runResidentDirectoryRequest}=await directoryRequestPromise;
 const gate=createResidentDirectoryRequestGate(),request=gate.begin();
 let errors=0,base=0;
 const run=runResidentDirectoryRequest({
  fetchPage:()=>new Promise((resolve,reject)=>request.signal.addEventListener('abort',()=>{const error=new Error('aborted');error.name='AbortError';reject(error);})),
  isCurrent:request.isCurrent,signal:request.signal,
  onBase:()=>base++,onError:()=>errors++
 });
 request.cancel();
 await run;
 assert.equal(base,0);
 assert.equal(errors,0);
 assert.equal(request.signal.aborted,true);
});

test('failing directory extras preserves ready businesses and marks only secondary content as failed',async()=>{
 const {createResidentDirectoryRequestGate,runResidentDirectoryRequest}=await directoryRequestPromise;
 const gate=createResidentDirectoryRequestGate(),request=gate.begin();
 let visible={state:'loading',items:[]},errors=0;
 await runResidentDirectoryRequest({
  fetchPage:async()=>({items:[{id:'verified-business'}],loadExtras:async()=>{throw new Error('offers unavailable');}}),
  isCurrent:request.isCurrent,signal:request.signal,
  onBase:(data,hasExtras)=>{visible={state:'ready',items:data.items,extrasState:hasExtras?'loading':'ready'};},
  onComplete:complete=>{visible={...visible,...complete,extrasState:'ready'};},
  onError:error=>{errors++;if(visible.state==='ready')visible={...visible,extrasState:'error',error:error.message};}
 });
 assert.equal(visible.state,'ready');
 assert.deepEqual(visible.items.map(x=>x.id),['verified-business']);
 assert.equal(visible.extrasState,'error');
 assert.equal(visible.error,'offers unavailable');
 assert.equal(errors,1);
});

test('extras completing after a search change cannot append data from the previous query',async()=>{
 const {createResidentDirectoryRequestGate,runResidentDirectoryRequest}=await directoryRequestPromise;
 const gate=createResidentDirectoryRequestGate(),oldExtras=deferred(),visible=[];
 const oldRequest=gate.begin();
 const oldRun=runResidentDirectoryRequest({
  fetchPage:async()=>({items:[{id:'old-business'}],loadExtras:()=>oldExtras.promise}),
  isCurrent:oldRequest.isCurrent,signal:oldRequest.signal,
  onBase:data=>visible.push('base:'+data.items[0].id),
  onComplete:()=>visible.push('extras:old')
 });
 await Promise.resolve();
 await Promise.resolve();
 const newRequest=gate.begin();
 await runResidentDirectoryRequest({
  fetchPage:async()=>({items:[{id:'new-business'}],loadExtras:async()=>({listings:[{id:'new-offer'}]})}),
  isCurrent:newRequest.isCurrent,signal:newRequest.signal,
  onBase:data=>visible.push('base:'+data.items[0].id),
  onComplete:()=>visible.push('extras:new')
 });
 oldExtras.resolve({listings:[{id:'old-offer'}]});
 await oldRun;
 assert.deepEqual(visible,['base:old-business','base:new-business','extras:new']);
});

test('offer detail cards prefill the detail cache before route navigation',()=>{
 const detail=fs.readFileSync('src/smart-navigation.jsx','utf8');
 const prefetch=fs.readFileSync('src/listing-detail-prefetch.js','utf8');
 assert.match(offers,/primeListingDetail\('offer',offer\.id/);
 assert.match(detail,/readPrefetchedListingDetail\(kind,id\)/);
 assert.match(prefetch,/LISTING_DETAIL_PREFETCH_TTL_MS=60000/);
});

test('product detail cards prefill the detail cache before route navigation',()=>{
 const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 assert.match(store,/primeListingDetail\('product',item\.id/);
});

test('listing photo failures are not cached as confirmed missing photos and pending cards show a fallback',()=>{
 assert.match(listingPhotos,/setPhoto\(\{key,src:''\}\);setResolved\(true\);/);
 assert.doesNotMatch(listingPhotos,/rememberListingPhoto\(key,''\)/);
 assert.match(listingPhotos,/listing-photo-placeholder/);
 const runtime=fs.readFileSync('reference-ui.js','utf8');
 assert.match(runtime,/if\(!src\)throw Error\('Invalid listing photo data'\)/);
});

test('new listing uploads crop edge-to-edge and resident product/offer media uses square frames',()=>{
 assert.match(listingPhotos,/const scale=Math\.max\(size\/width,size\/height\)/);
 assert.doesNotMatch(listingPhotos,/size\*\.045/);
 const commerce=fs.readFileSync('src/commerce-v4.css','utf8');
 assert.match(commerce,/offer-card-photo\.listing-photo-v5\{display:block;width:100%;height:auto;min-height:0;aspect-ratio:1\/1\}/);
 assert.match(commerce,/ux-listing-cover>\.listing-photo-v5\{display:block;width:100%;height:auto;aspect-ratio:1\/1\}/);
});

test('activity photo art stays visible until the approved image loads without eager-loading offscreen fallbacks',()=>{
 const main=fs.readFileSync('src/main.jsx','utf8');
 assert.match(main,/resident-business-photo-frame/);
 assert.match(main,/<ReferenceCategoryArt name=\{art\} loading=\{index<4\?'eager':'lazy'\}/);
 assert.match(main,/decoding="async"/);
 assert.match(main,/onLoad=\{\(\)=>setPhotoLoaded\(true\)\}/);
 assert.match(main,/resident-business-photo-image.*photoLoaded\?' is-loaded'/);
 assert.doesNotMatch(main,/if\(!resolved\)return <span/);
});


test('related activity cards prime the resident activity snapshot before navigation',()=>{
 const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 assert.match(store,/rememberResidentStoreCard\(row\)/);
});


test('offers load more appends unique pages in place and removes backward pagination',()=>{
 assert.match(offers,/residentOffersScopeKey\(query,cat,area\)/);
 assert.match(offers,/appendUniqueOffers\(old\.offers,pageFeed\.offers\)/);
 assert.match(offers,/loadingMore\?\'جاري تحميل نتائج أكثر…\':\'نتائج أكثر\'/);
 assert.doesNotMatch(offers,/السابق/);
});

test('resident directory keeps inline load-more and has no previous-page control',()=>{
 assert.match(directoryWorkspace,/result\.hasMore&&page<100/);
 assert.match(directoryWorkspace,/نتائج أكثر/);
 assert.doesNotMatch(directoryWorkspace,/السابق/);
});

test('resident listing photo surfaces and new image canvases retain their original white treatment',()=>{
 const commerce=fs.readFileSync('src/commerce-v4.css','utf8');
 assert.doesNotMatch(commerce,/background-color:#f7eaf8/);
 const photo=fs.readFileSync('src/listing-photo-v5.jsx','utf8');
 assert.match(photo,/ctx\.fillStyle='#fff'/);
});

test('activity hero image and category fallback are prioritized on first open',()=>{
 const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 assert.match(store,/loading="eager" fetchPriority="high" decoding="async"/);
 assert.match(store,/ReferenceCategoryArt name="store" loading="eager" fetchPriority="high"/);
});

test('activity hero keeps category artwork visible until the real cover image loads',()=>{
 const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 assert.match(store,/resident-store-photo-stack/);
 assert.match(store,/ReferenceCategoryArt name="store" loading="eager" fetchPriority="high"/);
 assert.match(store,/onLoad=\{\(\)=>\{setLoadedCoverSrc\(result\.photoCover\);setFailedCoverSrc\(''\);\}\}/);
 assert.match(store,/className=\{'resident-store-photo'.*coverLoaded\?' is-loaded'/);
 assert.match(store,/resident-store-photo-stack/);
 assert.match(store,/coverLoaded\?' is-loaded'/);
 assert.match(store,/residentStoreCardSnapshot\(cardSummary\)\|\|\{state:'loading'\}/);
});
test('resident store product pages append in place and remove the previous-page control',()=>{
 const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 assert.match(store,/mergeResidentStorePages\(/);
 assert.match(store,/readResidentStoreAggregate\(aggregateKey\)/);
 assert.match(store,/result\.hasMoreItems\?<div className="directory-pagination"><a className="btn" href=\{pageLink\(true,result\.itemPage\+1\)\}>نتائج أكثر<\/a>/);
 assert.doesNotMatch(store.match(/\{result\.hasMoreItems\?[\s\S]*?\n        <\/section>/)?.[0]||'',/السابق/);
});


test('store cover placeholder fills the cover and distinguishes missing photos from failed image loads',()=>{
 const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 const css=fs.readFileSync('src/commerce-v4.css','utf8');
 assert.match(store,/failedCoverSrc/);
 assert.match(store,/تعذر تحميل صورة الغلاف/);
 assert.match(store,/لا توجد صورة منشورة/);
 assert.match(css,/resident-store-photo-stack>\.resident-store-photo\{height:100%!important;aspect-ratio:auto!important;object-fit:cover!important/);
});

test('store product pages restore the accumulated catalog after opening an item and returning',()=>{
 const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 assert.match(store,/residentStoreAggregateCache/);
 assert.match(store,/readResidentStoreAggregate\(aggregateKey\)/);
 assert.match(store,/mergeResidentStorePages\(/);
 assert.match(store,/rememberResidentStoreAggregate\(aggregateKey,merged\)/);
});

test('offers restore query, page and all appended results after opening an offer and returning',()=>{
 assert.match(offers,/residentOffersSessionCache/);
 assert.match(offers,/restoredSession\?\.feed/);
 assert.match(offers,/rememberResidentOffersSession\(/);
 assert.match(offers,/appendUniqueOffers\(old\.offers,pageFeed\.offers\)/);
});

test('activity offer photo has one square image box with no extra trailing area',()=>{
 const css=fs.readFileSync('src/commerce-v4.css','utf8');
 assert.match(css,/resident-store \.offers-grid>\.offer-card>\.offer-card-photo\.listing-photo-v5\{position:relative;display:block;width:100%;height:auto;min-height:0;aspect-ratio:1\/1;overflow:hidden\}/);
 assert.match(css,/resident-store \.offers-grid>\.offer-card>\.offer-card-photo\.listing-photo-v5>img/);
});

test('aggregate store and offer sessions are invalidated when source data changes',()=>{
 const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 const offers=fs.readFileSync('src/resident-offers.jsx','utf8');
 assert.match(store,/residentStoreDataCache\.clear\(\);residentStoreAggregateCache\.clear\(\)/);
 assert.match(offers,/residentOffersResultCache\.clear\(\);residentOffersSessionCache\.clear\(\)/);
 assert.match(offers,/feed\.scopeKey===residentOffersScopeKey\(query,cat,area\)/);
});
