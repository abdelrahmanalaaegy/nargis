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
