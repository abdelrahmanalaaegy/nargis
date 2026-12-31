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
 now+=599999;assert.equal(cache.get('32').name,'Activity 32');\n now+=1;assert.equal(cache.get('32'),null);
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

test('subscribed route listeners repaint when the approved photo resolves after the card snapshot',async()=>{
 const {createResidentStoreCardCache}=await load();
 let resolvePhoto;const cache=createResidentStoreCardCache({loadPhoto:()=>new Promise(resolve=>{resolvePhoto=resolve;})});
 const row={id:'photo-late',name:'نشاط بصورة متأخرة'};
 cache.remember(row);
 const updates=[];const unsubscribe=cache.subscribe(row.id,value=>updates.push(value));
 await Promise.resolve();
 resolvePhoto('approved-photo-src');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(updates.length,1);
 assert.deepEqual(updates[0].photo,{src:'approved-photo-src'});
 unsubscribe();
});

test('route subscription cleanup prevents updates after switching to another activity',async()=>{
 const {createResidentStoreCardCache}=await load();
 let resolvePhoto;const cache=createResidentStoreCardCache({loadPhoto:()=>new Promise(resolve=>{resolvePhoto=resolve;})});
 cache.remember({id:'activity-a',name:'أ'});
 const seen=[];const unsubscribeA=cache.subscribe('activity-a',value=>seen.push(value));
 unsubscribeA();
 cache.remember({id:'activity-b',name:'ب'});
 await Promise.resolve();
 resolvePhoto('late-photo-a');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(seen.length,0);
});

test('clearing the card cache notifies mounted routes and blocks an in-flight photo response',async()=>{
 const {createResidentStoreCardCache}=await load();
 let resolvePhoto;const cache=createResidentStoreCardCache({loadPhoto:()=>new Promise(resolve=>{resolvePhoto=resolve;})});
 cache.remember({id:'invalidate-me'});
 const updates=[];cache.subscribe('invalidate-me',value=>updates.push(value));
 await Promise.resolve();
 cache.clear();
 resolvePhoto('stale-photo');
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(updates,[null]);
 assert.equal(cache.get('invalidate-me'),null);
});

test('late card-photo snapshot updates preserve fully loaded activity details and extras',async()=>{
 const {mergeResidentStoreCardSnapshot}=await load();
 const ready={state:'ready',business:{id:'a',name:'الاسم الكامل',public_location:'موقع منشور',hours_text:'ساعات العمل'},items:[{id:'item-1'}],offers:[{id:'offer-1'}],extrasState:'ready'};
 const updated=mergeResidentStoreCardSnapshot(ready,{state:'partial',business:{id:'a',name:'اسم مختصر'},photoCover:'approved-photo'});
 assert.equal(updated.business.name,'الاسم الكامل');
 assert.equal(updated.business.public_location,'موقع منشور');
 assert.equal(updated.items[0].id,'item-1');
 assert.equal(updated.offers[0].id,'offer-1');
 assert.equal(updated.photoCover,'approved-photo');
});

test('a card snapshot from a different route cannot overwrite the active activity',async()=>{
 const {mergeResidentStoreCardSnapshot}=await load();
 const active={state:'ready',business:{id:'activity-b',name:'النشاط الحالي'},photoCover:'current-photo'};
 const stale=mergeResidentStoreCardSnapshot(active,{state:'partial',business:{id:'activity-a',name:'نشاط قديم'},photoCover:'old-photo'});
 assert.equal(stale,active);
 assert.equal(stale.business.id,'activity-b');
 assert.equal(stale.photoCover,'current-photo');
});

test('photo notifications are isolated per activity and unsubscribe removes only its listener',async()=>{
 const {createResidentStoreCardCache}=await load();
 const cache=createResidentStoreCardCache({loadPhoto:async id=>'photo-'+id});
 cache.remember({id:'one'});cache.remember({id:'two'});
 const one=[],two=[];const stopOne=cache.subscribe('one',value=>one.push(value));cache.subscribe('two',value=>two.push(value));
 stopOne();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(one.length,0);
 assert.equal(two.length,1);
 assert.deepEqual(two[0].photo,{src:'photo-two'});
});

test('cache invalidation clears partial summaries but preserves ready details and removes only cached photos',async()=>{
 const {clearResidentStoreCardSnapshot,mergeResidentStoreCardSnapshot,mergeResidentStoreResult}=await load();
 const partial={state:'partial',business:{id:'a',name:'Cached'},photoCover:'cached.jpg',_residentCardSnapshotPhoto:true};
 assert.deepEqual(clearResidentStoreCardSnapshot(partial),{state:'loading'});
 const ready=mergeResidentStoreResult(partial,{state:'ready',business:{id:'a',name:'Full'},photoCover:null,items:[{id:'item'}],offers:[{id:'offer'}],extrasState:'ready'});
 const cleared=clearResidentStoreCardSnapshot(ready);
 assert.equal(cleared.state,'ready');
 assert.equal(cleared.business.name,'Full');
 assert.deepEqual(cleared.items,[{id:'item'}]);
 assert.deepEqual(cleared.offers,[{id:'offer'}]);
 assert.equal(cleared.extrasState,'ready');
 assert.equal(cleared.photoCover,null);
 assert.equal(cleared._residentCardSnapshotPhoto,false);
 const serverPhoto=mergeResidentStoreResult(partial,{state:'ready',business:{id:'a',name:'Full'},photoCover:'server.jpg'});
 assert.equal(clearResidentStoreCardSnapshot(serverPhoto),serverPhoto);
});


test('late approved card photo replaces an empty detail snapshot without losing full details',async()=>{
 const {mergeResidentStoreCardSnapshot}=await load();
 const ready={state:'ready',business:{id:'late-a',name:'الاسم الكامل',description:'التفاصيل الكاملة'},items:[{id:'p1'}],offers:[{id:'o1'}],photoCover:null,photoCard:null,photoState:'empty',extrasState:'ready'};
 const updated=mergeResidentStoreCardSnapshot(ready,{state:'partial',business:{id:'late-a',name:'اسم البطاقة'},photoCover:'approved-cover',photoCoverLegacy:true});
 assert.equal(updated.photoCover,'approved-cover');
 assert.equal(updated.photoCoverLegacy,true);
 assert.equal(updated.photoState,'ready');
 assert.equal(updated.business.name,'الاسم الكامل');
 assert.equal(updated.business.description,'التفاصيل الكاملة');
 assert.deepEqual(updated.items,[{id:'p1'}]);
 assert.deepEqual(updated.offers,[{id:'o1'}]);
 assert.equal(updated._residentCardSnapshotPhoto,true);
});

test('invalidation removes only card-owned photos while preserving loaded activity data',async()=>{
 const {mergeResidentStoreResult,clearResidentStoreCardSnapshot}=await load();
 const card={state:'partial',business:{id:'owned-a',name:'نشاط كامل'},photoCover:'card-photo',photoCoverLegacy:true,_residentCardSnapshotPhoto:true,items:[{id:'p1'}],offers:[{id:'o1'}],extrasState:'ready'};
 const merged=mergeResidentStoreResult(card,{state:'ready',business:{id:'owned-a'},photoCover:null,items:[{id:'p1'}],offers:[{id:'o1'}],extrasState:'ready'});
 assert.equal(merged._residentCardSnapshotPhoto,true);
 const cleared=clearResidentStoreCardSnapshot(merged);
 assert.equal(cleared.photoCover,null);
 assert.equal(cleared.photoCoverLegacy,false);
 assert.equal(cleared.photoState,'loading');
 assert.equal(cleared._residentCardSnapshotPhoto,false);
 assert.equal(cleared.business.name,'نشاط كامل');
 assert.deepEqual(cleared.items,[{id:'p1'}]);
 assert.deepEqual(cleared.offers,[{id:'o1'}]);
});

test('server-confirmed detail photo takes ownership and survives card-cache invalidation',async()=>{
 const {mergeResidentStoreResult,clearResidentStoreCardSnapshot}=await load();
 const card={state:'partial',business:{id:'server-a',name:'نشاط'},photoCover:'card-photo',_residentCardSnapshotPhoto:true};
 const server=mergeResidentStoreResult(card,{state:'ready',business:{id:'server-a'},photoCover:'server-photo',photoCoverLegacy:false});
 assert.equal(server.photoCover,'server-photo');
 assert.equal(server._residentCardSnapshotPhoto,false);
 assert.equal(clearResidentStoreCardSnapshot(server),server);
});
