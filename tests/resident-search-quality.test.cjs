'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const runtime=fs.readFileSync('n03.js','utf8');
const directory=fs.readFileSync('src/resident-directory-workspace.jsx','utf8');
const shell=fs.readFileSync('src/main.jsx','utf8');
const photos=fs.readFileSync('src/listing-photo-v5.jsx','utf8');
const photos=fs.readFileSync('src/listing-photo-v5.jsx','utf8');
const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
const css=fs.readFileSync('src/commerce-v4.css','utf8');
const rankStart=runtime.indexOf('function smartSearchRankV51(');
const rankEnd=runtime.indexOf('\nconst catalogFields',rankStart);
assert.ok(rankStart>=0&&rankEnd>rankStart,'search ranker is present');
const normalize=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/[ـًٌٍَُِّْ]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\p{L}\p{N}\s]/gu,' ').trim().replace(/\s+/g,' ');
function withinOneEdit(a,b){if(!a||!b||Math.abs(a.length-b.length)>1)return false;let i=0,j=0,edits=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue;}if(++edits>1)return false;if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++;}}if(i<a.length||j<b.length)edits++;return edits<=1;}
const rank=vm.runInNewContext('('+runtime.slice(rankStart,rankEnd)+')',{personalInterestNormalizeV1:normalize,personalInterestSearchTopicsV1:()=>[],personalInterestWithinOneEditV1:withinOneEdit});

test('سما ranks an exact whole-word business name ahead of similar words and descriptions',()=>{
 const rows=[{name:'سمان',description:'مواد غذائية'},{name:'حواوشي سمارت',description:'وجبات سريعة'},{name:'مخبز الحي',description:'سمانه'},{name:'صيدلية سما',description:'أدوية ومستحضرات'}];
 assert.equal(rank(rows,'سما',['name','description'])[0].name,'صيدلية سما');
});
test('صيدلية ranks the exact business-name token ahead of description-only matches',()=>{
 const rows=[{name:'مركز طبي قريب',description:'صيدلية متاحة وخدمة ممتازة'},{name:'صيدلية سما',description:'أدوية'},{name:'متجر النرجس',description:'كل ما تحتاجه من صيدلية'}];
 assert.equal(rank(rows,'صيدلية',['name','description'])[0].name,'صيدلية سما');
});
test('دارك keeps exact business-name matches ahead of typo-tolerant candidates',()=>{
 const rows=[{name:'مفروشات دارق',description:'أثاث منزلي'},{name:'دارك للمفروشات',description:'غرف نوم وستائر'}];
 assert.equal(rank(rows,'دارك',['name','description'])[0].name,'دارك للمفروشات');
});
test('directory preserves prior results while the debounced request runs and keeps shops before products',()=>{
 assert.match(directory,/const delay=q!==previousQuery\.current\?400:0/);
 assert.match(directory,/old\.state==='ready'\s*\?\{\.\.\.old,refreshing:true,refreshError:false\}/);
 const shops=directory.indexOf("{result.state==='ready'&&result.items.length?");
 const products=directory.indexOf("{result.state==='ready'&&result.listings?.length?");
 assert.ok(shops>=0&&products>shops);
 assert.match(directory,/displayedQuery\?/);
 assert.match(directory,/<bdi className="directory-search-query" dir="rtl">/);
});
test('search punctuation remains in one unbroken RTL unit',()=>{
 assert.match(directory,/<bdi className="directory-search-query" dir="rtl">«\{displayedQuery\}»<\/bdi>/);
 assert.match(css,/directory-search-query\{display:inline-block;max-width:100%;white-space:nowrap/);
});
test('activity and listing photos use neutral pending skeletons and show category art only after failure or confirmed absence',()=>{
 assert.match(shell,/showCategoryArt=resolved&&!hasPhoto/);
 assert.match(shell,/resident-business-photo-skeleton/);
 assert.match(photos,/photo\?\.key===key&&resolved/);
 assert.doesNotMatch(photos,/listing-photo-placeholder[^>]*>\{fallback\}.*listing-photo-pending/);
});
test('search cards constrain image, text and actions at narrow RTL mobile widths',()=>{
 assert.match(css,/\.shell \.lock-business-card\{min-width:0;overflow:hidden\}/);
 assert.match(css,/\.shell \.lock-card-cover>a\{display:block;width:100%;height:100%;min-width:0;overflow:hidden\}/);
 assert.match(css,/object-fit:cover/);
 assert.match(css,/@media\(max-width:390px\)/);
 assert.match(css,/resident-business-copy\{min-width:0;overflow-wrap:anywhere/);
 assert.match(css,/lock-card-actions\{display:flex;flex-wrap:wrap/);
});
test('resident detail reuses a fresh cached aggregate and reserves delayed detail rows',()=>{
 assert.match(store,/if\(currentCache\|\|currentAggregate\)\{setResult\(currentCache\|\|currentAggregate\);return;\}/);
 assert.match(store,/resident-store-meta-slot/);
 assert.match(store,/resident-store-socials-slot/);
 assert.match(css,/resident-store-meta-slot\{min-height:68px/);
 assert.match(css,/resident-store-socials-slot\{min-height:48px/);
 assert.match(css,/resident-store-actions\{min-height:96px/);
});
