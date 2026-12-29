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

test('route scroll is restored synchronously in the layout phase before the first paint',()=>{\n assert.match(navigation,/pendingRestore=\\{hash:next,top,token\\}/);\n assert.match(navigation,/export function restoreNavigationPosition\\(hash\\)/);\n assert.match(shell,/useLayoutEffect\\(\\(\\)=>\\{restoreNavigationPosition\\(routeHash\\);\\},\\[routeHash\\]\\)/);\n});\n