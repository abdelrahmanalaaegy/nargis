'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');

let helpers;
test.before(async()=>{helpers=await import('../src/resident-directory-request.js');});

test('a newer directory request aborts the previous request and invalidates its result',()=>{
 const gate=helpers.createResidentDirectoryRequestGate();
 const first=gate.begin();
 const second=gate.begin();
 assert.equal(first.signal.aborted,true);
 assert.equal(first.isCurrent(),false);
 assert.equal(second.isCurrent(),true);
 second.cancel();
 assert.equal(second.signal.aborted,true);
 assert.equal(second.isCurrent(),false);
});

test('scheduled directory work can be cancelled only once',()=>{
 let callback=null,cleared=[];
 const cancel=helpers.scheduleResidentDirectoryRequest(()=>{},250,{
  schedule:(fn,delay)=>{callback={fn,delay};return 7;},
  cancel:id=>cleared.push(id)
 });
 assert.equal(callback.delay,250);
 cancel();cancel();
 assert.deepEqual(cleared,[7]);
});

test('a fired directory timer cannot be cancelled retroactively',()=>{
 let callback,cleared=[],calls=0;
 const cancel=helpers.scheduleResidentDirectoryRequest(()=>calls++,10,{
  schedule:fn=>{callback=fn;return 9;},
  cancel:id=>cleared.push(id)
 });
 callback();
 cancel();
 assert.equal(calls,1);
 assert.deepEqual(cleared,[]);
});

test('directory request publishes base and complete data in order',async()=>{
 const gate=helpers.createResidentDirectoryRequestGate(),request=gate.begin();
 const events=[];
 const result=await helpers.runResidentDirectoryRequest({
  fetchPage:async()=>({items:[1],loadExtras:async()=>({places:[2]})}),
  isCurrent:request.isCurrent,signal:request.signal,
  onBase:(value,hasExtras)=>events.push(['base',value.items,hasExtras]),
  onComplete:value=>events.push(['complete',value.items,value.places])
 });
 assert.deepEqual(result,{items:[1],places:[2]});
 assert.deepEqual(events,[['base',[1],true],['complete',[1],[2]]]);
});

test('directory request ignores extras after its request becomes stale',async()=>{
 const gate=helpers.createResidentDirectoryRequestGate(),request=gate.begin();
 let resolveExtras,completed=0;
 const pending=helpers.runResidentDirectoryRequest({
  fetchPage:async()=>({items:[1],loadExtras:()=>new Promise(resolve=>{resolveExtras=resolve;})}),
  isCurrent:request.isCurrent,signal:request.signal,
  onComplete:()=>completed++
 });
 await Promise.resolve();
 await Promise.resolve();
 gate.begin();
 resolveExtras({places:[2]});
 assert.equal(await pending,null);
 assert.equal(completed,0);
});

test('non-abort request failures are reported once without escaping',async()=>{
 const gate=helpers.createResidentDirectoryRequestGate(),request=gate.begin();
 const failure=new Error('network');
 const errors=[];
 const result=await helpers.runResidentDirectoryRequest({
  fetchPage:async()=>{throw failure;},
  isCurrent:request.isCurrent,signal:request.signal,
  onError:error=>errors.push(error)
 });
 assert.equal(result,null);
 assert.deepEqual(errors,[failure]);
});

test('directory pagination merges unique rows only for the same scope and a later page',()=>{
 const previous={state:'ready',scopeKey:'all',page:0,items:[{id:1}],listings:[{type:'product',id:2}],posts:[{id:3}],places:[{id:4}]};
 const next={state:'ready',scopeKey:'all',page:1,items:[{id:1},{id:5}],listings:[{type:'product',id:2},{type:'offer',id:6}],posts:[{id:3},{id:7}],places:[{id:4},{id:8}]};
 const merged=helpers.mergeResidentDirectoryPage(previous,next);
 assert.deepEqual(merged.items.map(x=>x.id),[1,5]);
 assert.deepEqual(merged.listings.map(x=>x.id),[2,6]);
 assert.deepEqual(merged.posts.map(x=>x.id),[3,7]);
 assert.deepEqual(merged.places.map(x=>x.id),[4,8]);
 assert.equal(helpers.mergeResidentDirectoryPage(previous,{...next,scopeKey:'other'}).items.length,2);
});
