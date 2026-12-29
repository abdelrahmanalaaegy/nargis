'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');

const offers=fs.readFileSync('src/resident-offers.jsx','utf8');
const navigation=fs.readFileSync('src/navigation-core.jsx','utf8');
const shell=fs.readFileSync('src/main.jsx','utf8');

test('resident offers restore the matching list from a bounded in-memory cache',()=>{
 assert.match(offers,/const residentOffersResultCache=new Map\(\)/);
 assert.match(offers,/RESIDENT_OFFERS_CACHE_TTL_MS=60000,RESIDENT_OFFERS_CACHE_MAX=12/);
 assert.match(offers,/residentOffersCacheKey\(query,cat,page,area\)/);
 assert.match(offers,/readResidentOffersResult\(initialCacheKey\)\|\|\{state:'loading',offers:\[\],demo:false\}/);
 assert.match(offers,/readResidentOffersResult\(requestKey\)/);
});

test('returning to offers paints cached rows before starting a background refresh',()=>{
 const effect=offers.slice(offers.indexOf('const requestKey=residentOffersCacheKey'),offers.indexOf('},[active,ready,refresh,areaVersion,query,cat,page]);'));
 assert.ok(effect.indexOf('const cached=readResidentOffersResult(requestKey)')<effect.indexOf('setFeed(cached||'));
 assert.ok(effect.indexOf('setFeed(cached||')<effect.indexOf('setTimeout('));
 assert.match(effect,/rememberResidentOffersResult\(requestKey,nextFeed\)/);
 assert.match(offers,/feed\.state==='loading'\?/);
});

test('offers cache is invalidated when source data or demo mode changes',()=>{
 assert.match(offers,/residentOffersResultCache\.clear\(\);setRefresh/);
 assert.match(offers,/nargis-data-cache-invalidated/);
 assert.match(offers,/nargis-demo-change/);
});

test('cache keys isolate search, category, page, and area; only successful enabled feeds are stored',()=>{
 assert.match(offers,/JSON\.stringify\(\[String\(query\|\|''\)\.trim\(\),String\(category\|\|''\),Number\(page\)\|\|0,String\(area\|\|'all'\)\]\)/);
 assert.match(offers,/feed\.state!=='ready'\|\|feed\.disabled/);
 assert.match(offers,/while\(residentOffersResultCache\.size>RESIDENT_OFFERS_CACHE_MAX\)/);
});

const listing=fs.readFileSync('src/smart-navigation.jsx','utf8');
const listingPhotos=fs.readFileSync('src/listing-photo-v5.jsx','utf8');
const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
const catalog=fs.readFileSync('src/resident-catalog-shared.jsx','utf8');

test('listing detail paints a cached record immediately and refreshes it in the background',()=>{
 assert.match(listing,/const listingDetailCache=new Map\(\),LISTING_DETAIL_CACHE_TTL_MS=120000/);
 assert.match(listing,/useState\(\(\)=>readListingDetail\(detailCacheKey\)\|\|undefined\)/);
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

test('resident route chunks and discovery styles are warmed before navigation',()=>{
 assert.match(shell,/import\('\.\/resident-directory-workspace\.jsx'\)/);
 assert.match(shell,/import\('\.\/resident-discovery-v2\.css'\)/);
 assert.match(shell,/import\('\.\/resident-store-workspace\.jsx'\)/);
 assert.match(shell,/import\('\.\/smart-navigation\.jsx'\)/);
 assert.match(shell,/window\.nargisCachedApprovedBusinessPhoto=id=>readApprovedBusinessPhoto\(id\)/);
});

test('route scroll is restored synchronously in the layout phase before the first paint',()=>{
 assert.match(navigation,/pendingRestore=\{hash:next,top,token\}/);
 assert.match(navigation,/export function restoreNavigationPosition\(hash\)/);
 assert.match(shell,/useLayoutEffect\(\(\)=>\{restoreNavigationPosition\(routeHash\);\},\[routeHash\]\)/);
});


test('loading another discovery page preserves prior cards and appends unique rows',()=>{
 const directory=fs.readFileSync('src/resident-directory-workspace.jsx','utf8');
 assert.match(directory,/function mergeResidentDirectoryPage\(previous,next\)/);
 assert.match(directory,/old\.state==='ready'&&old\.scopeKey===scopeKey&&page>old\.page/);
 assert.match(directory,/merge\(previous\.items,next\.items,row=>String\(row\.id\)\)/);
 assert.match(directory,/merge\(previous\.listings,next\.listings,row=>String\(row\.type\)\+':'\+String\(row\.id\)\)/);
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

test('business photos are prefetched earlier and decoded before replacing their stable placeholders',()=>{
 const main=fs.readFileSync('src/main.jsx','utf8');
 const photos=fs.readFileSync('src/listing-photo-v5.jsx','utf8');
 assert.match(main,/rootMargin:'700px'/);
 assert.match(main,/await image\.decode\(\)/);
 assert.match(main,/resident-business-photo-pending[^<]*<ReferenceCategoryArt name=\{art\}/);
 assert.match(photos,/rootMargin:'600px'/);
 assert.match(photos,/loading=\{loading===\'lazy\'\?'eager':loading\}/);
});

test('offers and offer detail intentionally keep Explore selected in the bottom navigation',()=>{
 const main=fs.readFileSync('src/main.jsx','utf8');
 assert.match(main,/Offers and listing details are discovery destinations; Explore is their parent tab/);
 assert.match(main,/page==='offers-ui'\|\|page==='category'\|\|page==='listing'/);
});


const directoryWorkspace=fs.readFileSync('src/resident-directory-workspace.jsx','utf8');
const referenceUi=fs.readFileSync('reference-ui.js','utf8');

test('progressive directory search keeps cache and secondary result groups intact before pagination',()=>{
 assert.match(directoryWorkspace,/const cached=readResidentDirectoryResult\(requestKey\)/);
 assert.match(directoryWorkspace,/rememberResidentDirectoryResult\(requestKey,stagedResult\)/);
 assert.match(directoryWorkspace,/rememberResidentDirectoryResult\(requestKey,complete\)/);
 assert.match(directoryWorkspace,/function mergeResidentDirectoryPage\(previous,next\)/);
 assert.match(directoryWorkspace,/merge\(previous\.listings,next\.listings,row=>String\(row\.type\)\+':'\+String\(row\.id\)\)/);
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
