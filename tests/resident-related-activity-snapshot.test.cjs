const test = require('node:test');
const assert = require('node:assert/strict');
const load = () => import('../src/resident-store-card-cache.js');

test('related-card cache ignores demos, stores the summary and asynchronously uses the approved-photo API result', async()=>{
 const {createResidentStoreCardCache}=await load();
 let resolvePhoto;const cache=createResidentStoreCardCache({loadPhoto:()=>new Promise(resolve=>{resolvePhoto=resolve;})});
 const row={id:'activity-1',name:'نشاط أول',description:'وصف',category:'مطاعم',area:'النرجس 1'};
 cache.remember({...row,demo:true});assert.equal(cache.size(),0);
 cache.remember(row);assert.equal(cache.get(row.id).name,row.name);assert.equal(cache.get(row.id).photo,null);
 await Promise.resolve();resolvePhoto('data:image/webp;base64,approved');await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(cache.get(row.id).photo,{src:'data:image/webp;base64,approved'});
});

test('cache expires at its TTL and enforces the maximum entry count',async()=>{
 const {createResidentStoreCardCache}=await load();
 let now=1000;const cache=createResidentStoreCardCache({now:()=>now});
 for(let i=0;i<33;i++)cache.remember({id:String(i),name:'Activity '+i});
 assert.equal(cache.size(),32);assert.equal(cache.get('0'),null);assert.equal(cache.get('32').name,'Activity 32');
 now+=120000;assert.equal(cache.get('32'),null);
});

test('cache invalidation targets business and approved-photo changes, plus global events',async()=>{
 const {createResidentStoreCardCache,shouldInvalidateResidentStoreCardCache}=await load();
 assert.equal(shouldInvalidateResidentStoreCardCache('/rest/v1/businesses?select=id'),true);
 assert.equal(shouldInvalidateResidentStoreCardCache('/rest/v1/entity_photos'),true);
 assert.equal(shouldInvalidateResidentStoreCardCache('/rest/v1/catalog_items'),false);
 assert.equal(shouldInvalidateResidentStoreCardCache(''),true);
 const cache=createResidentStoreCardCache();cache.remember({id:'a'});cache.clear();assert.equal(cache.get('a'),null);
});

test('route-scoped state never renders a previous activity snapshot for a new route',async()=>{
 const {resolveResidentStoreRouteResult}=await load();
 const old={id:'a',result:{state:'ready',business:{id:'a',name:'Old'}}};
 assert.deepEqual(resolveResidentStoreRouteResult(old,'b',null),{state:'loading'});
 assert.deepEqual(resolveResidentStoreRouteResult(old,'b',{state:'partial',business:{id:'b',name:'New'}}),{state:'partial',business:{id:'b',name:'New'}});
 assert.equal(resolveResidentStoreRouteResult(old,'a',null).business.name,'Old');
});

test('base and extras responses merge without dropping an already visible approved photo',async()=>{
 const {mergeResidentStoreResult}=await load();
 const partial={state:'partial',business:{id:'a',name:'Activity'},photoCover:'approved-src',photoCoverLegacy:false};
 const base=mergeResidentStoreResult(partial,{state:'ready',business:{id:'a',name:'Activity full'},photoCover:null});
 assert.equal(base.state,'ready');assert.equal(base.photoCover,'approved-src');
 const extras=mergeResidentStoreResult(base,{items:[{id:'item'}],photoCover:null,photoCard:'card-src'});
 assert.equal(extras.photoCover,'approved-src');assert.equal(extras.photoCard,'card-src');
 const other=mergeResidentStoreResult(partial,{state:'ready',business:{id:'b',name:'Other'}});
 assert.equal(other.photoCover,null);
});

test('a late approved-photo response cannot repopulate the cache after invalidation',async()=>{
 const {createResidentStoreCardCache}=await load();
 let resolvePhoto;const cache=createResidentStoreCardCache({loadPhoto:()=>new Promise(resolve=>{resolvePhoto=resolve;})});
 cache.remember({id:'late-photo'});await Promise.resolve();cache.clear();resolvePhoto('stale-photo');await new Promise(resolve=>setImmediate(resolve));
 assert.equal(cache.get('late-photo'),null);
});
