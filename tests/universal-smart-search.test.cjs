const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const importantUi=fs.readFileSync('src/important-places.jsx','utf8');
const residentDirectory=fs.readFileSync('src/resident-directory-workspace.jsx','utf8');
const searchRuntime=fs.readFileSync('reference-ui.js','utf8');
const searchCore=fs.readFileSync('n03.js','utf8');
const mallMigration=fs.readFileSync('supabase/migrations/20261225230000_add_mall_important_place_category.sql','utf8');

test('mall is a first-class important-place category in the admin editor and resident discovery',()=>{
 assert.match(importantUi,/\['mall','المولات','shop'\]/);
 assert.match(importantUi,/categories\.map\(\(\[id,label,icon\]\)/,'resident category cards must use the shared admin-defined category list');
 assert.match(mallMigration,/drop constraint if exists important_places_category_check/);
 assert.match(mallMigration,/'mall'/);
});

test('Arabic search normalizes common forms, ignores filler, expands intent aliases and tolerates typos',()=>{
 assert.match(searchCore,/mall:\['مول','مولات','مراكز تجارية'/);
 assert.match(searchCore,/const stopWords=new Set/);
 assert.match(searchCore,/personalInterestSearchTopicsV1\(q\)/);
 assert.match(searchCore,/function personalInterestWithinOneEditV1/);
 assert.match(searchCore,/v\.length>=5/);
 assert.match(searchCore,/v\.slice\(i\+1\)/);
 assert.match(searchCore,/function smartSearchRankV51/);
 assert.match(searchRuntime,/smartSearchRankV51\(places,term/);
 assert.match(searchRuntime,/smartSearchRankV51\(products,term/);
});

test('fuzzy Arabic mall query resolves the mall category and ranks it above unrelated places',()=>{
 const context=vm.createContext({businessFields:'id,name,description'});
 vm.runInContext(searchCore.split('function itemCards(')[0],context);
 const topics=Array.from(vm.runInContext("personalInterestSearchTopicsV1('عايز مولاتت في النرجس')",context));
 assert.deepEqual(topics,['mall']);
 const predicate=vm.runInContext("smartSearchV51('مولاتت',['name','description','address','category'])",context);
 assert.match(predicate.or,/category\.ilike\.\*mall\*/);
 const ranked=vm.runInContext("smartSearchRankV51([{name:'مكان عام',category:'other'},{name:'مول المدينة',category:'mall'}],'مولات',['name','category'])",context);
 assert.equal(ranked[0].category,'mall');
});

test('universal resident search queries products independently and includes important places',()=>{
 assert.match(searchRuntime,/const placesQuery=async\(\)=>/);
 assert.match(searchRuntime,/api\.rest\('important_places',p,\{public:true,signal\}\)/);
 assert.match(searchRuntime,/directoryCursorFor\(cursors,'places',safePage\)/);
 assert.match(searchRuntime,/updated_at\.lt\./);
 assert.doesNotMatch(searchRuntime.slice(searchRuntime.indexOf('window.nargisDirectoryPage=async function'),searchRuntime.indexOf('window.nargisOffersFeed=')),/offset:String\(safePage\*24\)/);
 assert.match(searchRuntime,/listingQuery\('catalog_items','products'\)/);
 assert.ok(searchRuntime.includes("queryParams(table,{q:table==='catalog_items'&&productIntent?'':term,area:scope,cat:safeCat,cursor})"));
 assert.doesNotMatch(searchRuntime,/p\.business_id='in\.\('\+businessIds\.join/);
 assert.match(residentDirectory,/أماكن وخدمات في المنطقة/);
 assert.match(residentDirectory,/result\.places/);
});

test('resident directory treats a misspelled product category as product browsing intent',()=>{
 assert.ok(searchCore.includes("products:['منتجات','منتج','بضاعة'"));
 assert.ok(searchRuntime.includes("const productIntent=personalInterestSearchTopicsV1(term).includes('products')"));
 assert.ok(searchRuntime.includes("q:table==='catalog_items'&&productIntent?'':term"));
});
