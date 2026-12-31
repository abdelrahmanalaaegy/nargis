'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../src/resident-directory-request.js');
test('directory pagination appends unique rows across consecutive pages in every result group',async()=>{
 const {mergeResidentDirectoryPage}=await load();
 const first={state:'ready',scopeKey:'same',page:0,items:[{id:'a'},{id:'b'}],listings:[{type:'product',id:'p1'}],posts:[{id:'post1'}],places:[{id:'place1'}]};
 const second={state:'ready',scopeKey:'same',page:1,items:[{id:'b',name:'duplicate'},{id:'c'}],listings:[{type:'product',id:'p1'},{type:'offer',id:'o1'}],posts:[{id:'post1'},{id:'post2'}],places:[{id:'place1'},{id:'place2'}],hasMore:false};
 const merged=mergeResidentDirectoryPage(first,second);
 assert.deepEqual(merged.items.map(x=>x.id),['a','b','c']);
 assert.deepEqual(merged.listings.map(x=>x.id),['p1','o1']);
 assert.deepEqual(merged.posts.map(x=>x.id),['post1','post2']);
 assert.deepEqual(merged.places.map(x=>x.id),['place1','place2']);
 assert.equal(merged.page,1);
});
test('same-page refresh updates existing records and adds new extras without duplicates',async()=>{
 const {mergeResidentDirectoryPage}=await load();
 const previous={state:'ready',scopeKey:'same',page:1,items:[{id:'a',name:'old'}],listings:[],posts:[],places:[]};
 const next={state:'ready',scopeKey:'same',page:1,items:[{id:'a',name:'updated'},{id:'b'}],listings:[],posts:[],places:[]};
 const merged=mergeResidentDirectoryPage(previous,next);
 assert.notEqual(merged,next);\n assert.deepEqual(merged.items,[{id:'a',name:'updated'},{id:'b'}]);\n assert.equal(new Set(merged.items.map(row=>row.id)).size,merged.items.length);\n assert.equal(merged.page,1);
});
test('non-contiguous pages do not merge and different scopes reset safely',async()=>{
 const {mergeResidentDirectoryPage}=await load();
 const current={state:'ready',scopeKey:'same',page:2,items:[{id:'a'},{id:'b'}],listings:[],posts:[],places:[]};
 const skipped={state:'ready',scopeKey:'same',page:1,items:[{id:'skipped'}]};
 assert.equal(mergeResidentDirectoryPage(current,skipped),skipped);
 const other=mergeResidentDirectoryPage(current,{state:'ready',scopeKey:'other',page:0,items:[{id:'new-scope'}]});
 assert.deepEqual(other.items,[{id:'new-scope'}]);
});
test('directory component preserves current scope while loading more and merges base and extras',async()=>{
 const fs=require('node:fs'),source=fs.readFileSync('src/resident-directory-workspace.jsx','utf8');
 assert.match(source,/scopeKey=JSON\.stringify\(\[q,cat,sort,area\]\)/);
 assert.match(source,/setResult\(old=>mergeResidentDirectoryPage\(old,initialResult\)\)/);
 assert.match(source,/setResult\(old=>mergeResidentDirectoryPage\(old,completedResult\)\)/);
 assert.match(source,/old\.scopeKey===scopeKey/);
});
