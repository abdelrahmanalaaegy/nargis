'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=path=>fs.readFileSync(path,'utf8');

test('resident product and offer cards prefill a bounded, expiring detail cache',()=>{
 const prefetch=read('src/listing-detail-prefetch.js');
 const detail=read('src/smart-navigation.jsx');
 const offers=read('src/resident-offers.jsx');
 const store=read('src/resident-store-workspace.jsx');
 assert.match(prefetch,/LISTING_DETAIL_PREFETCH_TTL_MS=60000,LISTING_DETAIL_PREFETCH_MAX=48/);
 assert.match(prefetch,/export function primeListingDetail\(kind,id,row\)/);
 assert.match(prefetch,/export function readPrefetchedListingDetail\(kind,id\)/);
 assert.match(prefetch,/nargis-data-cache-invalidated/);
 assert.match(detail,/readListingDetail\(detailCacheKey\)\|\|readPrefetchedListingDetail\(kind,id\)/);
 assert.match(detail,/rememberListingDetail\(detailCacheKey,r\)/);
 assert.match(offers,/primeListingDetail\('offer',offer\.id/);
 assert.match(store,/primeListingDetail\('product',item\.id/);
});

test('resident search ranks exact business-name matches above description-only and typo matches',()=>{
 const runtime=read('n03.js');
 const start=runtime.indexOf('function smartSearchRankV51(');
 const end=runtime.indexOf('\nconst catalogFields',start);
 assert.ok(start>=0&&end>start,'search ranker exists');
 const normalize=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/[ـًٌٍَُِّْ]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\p{L}\p{N}\s]/gu,' ').trim().replace(/\s+/g,' ');
 function withinOneEdit(a,b){if(!a||!b||Math.abs(a.length-b.length)>1)return false;let i=0,j=0,edits=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue;}if(++edits>1)return false;if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++;}}if(i<a.length||j<b.length)edits++;return edits<=1;}
 const rank=vm.runInNewContext('('+runtime.slice(start,end)+')',{personalInterestNormalizeV1:normalize,personalInterestSearchTopicsV1:()=>[],personalInterestWithinOneEditV1:withinOneEdit});
 const rows=[{name:'سمان',description:'مواد غذائية'},{name:'حواوشي سمارت',description:'وجبات سريعة'},{name:'مخبز الحي',description:'سمانه'},{name:'صيدلية سما',description:'أدوية ومستحضرات'}];
 assert.equal(rank(rows,'سما',['name','description'])[0].name,'صيدلية سما');
 const descriptions=[{name:'مركز طبي قريب',description:'صيدلية متاحة وخدمة ممتازة'},{name:'صيدلية سما',description:'أدوية'},{name:'متجر النرجس',description:'كل ما تحتاجه من صيدلية'}];
 assert.equal(rank(descriptions,'صيدلية',['name','description'])[0].name,'صيدلية سما');
 const typos=[{name:'مفروشات دارق',description:'أثاث منزلي'},{name:'دارك للمفروشات',description:'غرف نوم وستائر'}];
 assert.equal(rank(typos,'دارك',['name','description'])[0].name,'دارك للمفروشات');
});

test('invalid listing photo payloads fail instead of being cached as a confirmed missing image',()=>{
 const runtime=read('reference-ui.js');
 const start=runtime.indexOf('window.nargisListingPhotoV5=async');
 const end=runtime.indexOf('window.nargisPrepareListingPhotoV5',start);
 assert.match(runtime.slice(start,end),/if\(!src\)throw Error\('Invalid listing photo data'\)/);
 const photos=read('src/listing-photo-v5.jsx');
 assert.doesNotMatch(photos,/rememberListingPhoto\(key,''\)/);
});
