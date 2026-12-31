'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../src/resident-directory-cache.js');
test('directory session restores query, filters, page and feed for the same area',async()=>{
 const {createResidentDirectorySessionCache}=await load();
 let now=1000;const cache=createResidentDirectorySessionCache({now:()=>now});
 const session={q:'صيدلية',cat:'health',sort:'rating',page:2,filters:[['health','صحة']],filtersState:'ready',specialties:[],taxonomyState:'ready',result:{state:'ready',demo:false,items:[{id:'b1'}]}};
 assert.equal(cache.remember('n1',session),true);
 assert.deepEqual(cache.read('n1'),session);
 assert.equal(cache.read('n2'),null);
});
test('directory session expires and invalidation clears cached pages',async()=>{
 const {createResidentDirectorySessionCache}=await load();
 let now=0;const cache=createResidentDirectorySessionCache({now:()=>now,ttl:50});
 const session={result:{state:'ready',demo:false,items:[]}};
 cache.remember('all',session);now=50;assert.equal(cache.read('all'),null);
 cache.remember('n1',session);cache.remember('n2',session);cache.clear('n1');
 assert.equal(cache.read('n1'),null);assert.ok(cache.read('n2'));
});
test('directory session rejects loading, failed and demo results',async()=>{
 const {createResidentDirectorySessionCache}=await load();
 const cache=createResidentDirectorySessionCache();
 assert.equal(cache.remember('all',{result:{state:'loading'}}),false);
 assert.equal(cache.remember('all',{result:{state:'error'}}),false);
 assert.equal(cache.remember('all',{result:{state:'ready',demo:true}}),false);
 assert.equal(cache.size(),0);
});

test('directory restoration safely rejects a missing session',async()=>{
 const {resolveResidentDirectoryRestoredSession}=await load();
 assert.equal(resolveResidentDirectoryRestoredSession(null,'n1'),null);
 assert.equal(resolveResidentDirectoryRestoredSession(undefined,'n1'),null);
});
test('directory restoration accepts a complete matching session',async()=>{
 const {resolveResidentDirectoryRestoredSession}=await load();
 const session={q:'صيدلية',cat:'health',sort:'rating',page:2,filters:[['health','صحة']],filtersState:'ready',specialties:[],taxonomyState:'ready',result:{state:'ready',demo:false,scopeKey:JSON.stringify(['صيدلية','health','rating','n1']),queryKey:'صيدلية',items:[{id:'b1'}]}};
 assert.equal(resolveResidentDirectoryRestoredSession(session,'n1'),session);
});
test('directory restoration rejects incomplete or mismatched sessions',async()=>{
 const {resolveResidentDirectoryRestoredSession}=await load();
 const session={q:'',cat:'',sort:'auto',page:0,filters:[],filtersState:'ready',specialties:[],taxonomyState:'ready',result:{state:'ready',demo:false,scopeKey:JSON.stringify(['','','auto','n1']),queryKey:''}};
 assert.equal(resolveResidentDirectoryRestoredSession({...session,q:undefined},'n1'),null);
 assert.equal(resolveResidentDirectoryRestoredSession({...session,result:null},'n1'),null);
 assert.equal(resolveResidentDirectoryRestoredSession({...session,result:{...session.result,scopeKey:'wrong'}},'n1'),null);
});
