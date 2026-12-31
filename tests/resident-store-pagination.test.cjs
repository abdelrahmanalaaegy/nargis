'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../src/resident-store-card-cache.js');
test('catalog item pages append unique products without losing earlier pages',async()=>{
 const {mergeResidentStoreResult}=await load();
 const first={state:'ready',business:{id:'b1'},itemPage:0,offerPage:0,items:[{id:'a'},{id:'b'}],offers:[{id:'o1'}],hasMoreItems:true,hasMoreOffers:true};
 const next={state:'ready',business:{id:'b1'},itemPage:1,offerPage:0,items:[{id:'b',name:'duplicate'},{id:'c'}],offers:[{id:'o1',name:'refresh'}],hasMoreItems:false,hasMoreOffers:true};
 const merged=mergeResidentStoreResult(first,next);
 assert.deepEqual(merged.items.map(x=>x.id),['a','b','c']);
 assert.equal(merged.offers.length,1);
 assert.equal(merged.offers[0].name,'refresh');
 assert.equal(merged.itemPage,1);
 assert.equal(merged.hasMoreItems,false);
});
test('offer pages append independently while retaining all catalog items',async()=>{
 const {mergeResidentStoreResult}=await load();
 const first={state:'ready',business:{id:'b1'},itemPage:1,offerPage:0,items:[{id:'p1'},{id:'p2'}],offers:[{id:'o1'}],hasMoreItems:true,hasMoreOffers:true};
 const next={state:'ready',business:{id:'b1'},itemPage:1,offerPage:1,items:[{id:'p2',name:'updated'},{id:'p3'}],offers:[{id:'o1'},{id:'o2'}],hasMoreItems:true,hasMoreOffers:false};
 const merged=mergeResidentStoreResult(first,next);
 assert.deepEqual(merged.items.map(x=>x.id),['p1','p2','p3']);
 assert.deepEqual(merged.offers.map(x=>x.id),['o1','o2']);
 assert.equal(merged.offerPage,1);
});
test('empty base response waits for extras and does not erase previous catalog pages',async()=>{
 const {mergeResidentStoreResult}=await load();
 const previous={state:'ready',business:{id:'b1'},itemPage:0,offerPage:0,items:[{id:'a'}],offers:[{id:'o1'}],hasMoreItems:true,hasMoreOffers:true};
 const base={state:'ready',business:{id:'b1'},itemPage:1,offerPage:0,items:[],offers:[],hasMoreItems:false,hasMoreOffers:false,loadExtras:async()=>({})};
 const merged=mergeResidentStoreResult(previous,base);
 assert.deepEqual(merged.items,[{id:'a'}]);
 assert.deepEqual(merged.offers,[{id:'o1'}]);
 assert.equal(merged.hasMoreItems,true);
 assert.equal(merged.hasMoreOffers,true);
 assert.equal(merged.itemPage,1);
});
test('same-page refresh updates duplicate rows but keeps the rest of the aggregate',async()=>{
 const {mergeResidentStoreResult}=await load();
 const previous={state:'ready',business:{id:'b1'},itemPage:1,offerPage:0,items:[{id:'a',name:'old'},{id:'b'}],offers:[],hasMoreItems:true};
 const next={state:'ready',business:{id:'b1'},itemPage:1,offerPage:0,items:[{id:'a',name:'new'}],offers:[],hasMoreItems:false};
 const merged=mergeResidentStoreResult(previous,next);
 assert.deepEqual(merged.items,[{id:'a',name:'new'},{id:'b'}]);
 assert.equal(merged.hasMoreItems,false);
});
test('stale pages cannot replace newer data and a different activity resets the aggregate',async()=>{
 const {mergeResidentStoreResult}=await load();
 const previous={state:'ready',business:{id:'b1'},itemPage:2,offerPage:0,items:[{id:'a'},{id:'b'}],offers:[{id:'o1'}]};
 const stale=mergeResidentStoreResult(previous,{state:'ready',business:{id:'b1'},itemPage:1,offerPage:0,items:[{id:'stale'}],offers:[]});
 assert.deepEqual(stale.items.map(x=>x.id),['a','b']);
 const other=mergeResidentStoreResult(previous,{state:'ready',business:{id:'b2'},itemPage:0,offerPage:0,items:[{id:'new'}],offers:[]});
 assert.deepEqual(other.items,[{id:'new'}]);
 assert.deepEqual(other.offers,[]);
});
test('store workspace always merges direct base results and functional extras updates',async()=>{
 const fs=require('node:fs'),source=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 assert.match(source,/const setResult=next=>setSnapshotResult\(previous=>\{const value=typeof next==='function'\?next\(previous\):next;return value===previous\?previous:mergeResidentStoreResult\(previous,value\);\}\)/);
});
