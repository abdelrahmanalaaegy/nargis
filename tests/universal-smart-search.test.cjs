const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const importantUi=fs.readFileSync('src/important-places.jsx','utf8');
const residentDirectory=fs.readFileSync('src/resident-directory-workspace.jsx','utf8');
const searchRuntime=fs.readFileSync('reference-ui.js','utf8');
const searchCore=fs.readFileSync('n03.js','utf8');
const mallMigration=fs.readFileSync('supabase/migrations/20261225230000_add_mall_important_place_category.sql','utf8');

test('mall is a first-class important-place category in the admin editor and resident discovery',()=>{
 assert.match(importantUi,/\['mall','المولات','shop'\]/);
 assert.match(importantUi,/\['mall','المولات','shop','مولات'\]/);
 assert.match(mallMigration,/drop constraint if exists important_places_category_check/);
 assert.match(mallMigration,/'mall'/);
});

test('Arabic search normalizes common forms, ignores filler, expands intent aliases and tolerates typos',()=>{
 assert.match(searchCore,/mall:\['مول','مولات','مراكز تجارية'/);
 assert.match(searchCore,/const stopWords=new Set/);
 assert.match(searchCore,/personalInterestTopicsV1\(q\)/);
 assert.match(searchCore,/function personalInterestWithinOneEditV1/);
 assert.match(searchCore,/v\.length>=5/);
 assert.match(searchCore,/v\.slice\(i\+1\)/);
 assert.match(searchCore,/function smartSearchRankV51/);
 assert.match(searchRuntime,/smartSearchRankV51\(rankedPlaces,term/);
 assert.match(searchRuntime,/smartSearchRankV51\(rankedProducts,term/);
});

test('universal resident search queries products independently and includes important places',()=>{
 assert.match(searchRuntime,/const placesQuery=async\(\)=>/);
 assert.match(searchRuntime,/api\.rest\('important_places',p,\{public:true,signal\}\)/);
 assert.match(searchRuntime,/directoryCursorFor\(cursors,'places',safePage\)/);
 assert.match(searchRuntime,/updated_at\.lt\./);
 assert.doesNotMatch(searchRuntime.slice(searchRuntime.indexOf('window.nargisDirectoryPage=async function'),searchRuntime.indexOf('window.nargisOffersFeed=')),/offset:String\(safePage\*24\)/);
 assert.match(searchRuntime,/listingQuery\('catalog_items','products'\)/);
 assert.match(searchRuntime,/queryParams\(table,\{q:term,area:scope,cat:safeCat,cursor\}\)/);
 assert.doesNotMatch(searchRuntime,/p\.business_id='in\.\('\+businessIds\.join/);
 assert.match(residentDirectory,/أماكن وخدمات في المنطقة/);
 assert.match(residentDirectory,/result\.places/);
});
