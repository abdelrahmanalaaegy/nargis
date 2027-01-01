'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('resident explore restores its last successful session instead of starting empty',()=>{
 const source=fs.readFileSync('src/resident-directory-workspace.jsx','utf8');
 assert.match(source,/directorySessionCache\.read\(initialArea\)/);
 assert.match(source,/useState\(\(\)=>restoredSession\?\.result/);
 assert.match(source,/directorySessionCache\.remember\(area,/);
 assert.match(source,/directorySessionCache\.clear\(\)/);
});
test('opening an activity primes its detail snapshot before navigation',()=>{
 const source=fs.readFileSync('src/resident-catalog-shared.jsx','utf8');
 assert.equal((source.match(/onClick=\{\(\)=>rememberResidentStoreCard\(row\)\}/g)||[]).length,2);
});
test('navigation already preserves the directory scroll position when returning from a detail route',()=>{
 const source=fs.readFileSync('src/navigation-core.jsx','utf8');
 assert.match(source,/rememberRoute\(positions,lastHash,lastY\)/);
 assert.match(source,/const back=origins\.get\(lastHash\)===next/);
 assert.match(source,/positions\.get\(next\)/);
});

test('Explore appends next pages and same-page refreshes without losing earlier results',async()=>{
 const {mergeResidentDirectoryPage}=await import('../src/resident-directory-request.js');
 const scopeKey='same-scope';
 const first={state:'ready',scopeKey,page:0,items:[{id:'a',name:'A'},{id:'b',name:'B'}],listings:[{id:'p1',type:'product'}],posts:[{id:'post1'}],places:[{id:'place1'}],hasMore:true};
 const second=mergeResidentDirectoryPage(first,{state:'ready',scopeKey,page:1,items:[{id:'c',name:'C'},{id:'a',name:'A from later page'}],listings:[{id:'p2',type:'product'}],posts:[{id:'post2'}],places:[{id:'place2'}],hasMore:true});
 assert.deepEqual(second.items.map(row=>row.id),['a','b','c']);
 assert.equal(second.items[0].name,'A');
 const refreshed=mergeResidentDirectoryPage(second,{state:'ready',scopeKey,page:1,items:[{id:'b',name:'B refreshed'},{id:'d',name:'D'}],listings:[{id:'p2',type:'product'},{id:'p3',type:'product'}],posts:[{id:'post2'}],places:[{id:'place3'}],hasMore:false});
 assert.deepEqual(refreshed.items.map(row=>row.id),['a','b','c','d']);
 assert.equal(refreshed.items[1].name,'B refreshed');
 assert.deepEqual(refreshed.listings.map(row=>row.id),['p1','p2','p3']);
 assert.deepEqual(refreshed.posts.map(row=>row.id),['post1','post2']);
 assert.deepEqual(refreshed.places.map(row=>row.id),['place1','place2','place3']);
 assert.equal(refreshed.hasMore,false);
});
test('Explore exposes load-more only and keeps the existing cards while another page loads',()=>{
 const source=fs.readFileSync('src/resident-directory-workspace.jsx','utf8');
 assert.match(source,/result\.state==='ready'&&result\.hasMore&&page<100/);
 assert.match(source,/result\.loadingMore\?'جاري تحميل نتائج أكثر…':'نتائج أكثر'/);
 assert.doesNotMatch(source,/className="btn secondary" onClick=\{\(\)=>\{const next=Math\.max\(0,page-1\)/);
 assert.match(source,/ratingState=\{ratingFeed\.loading\?'loading':ratingFeed\.error\?'error':'ready'\}/);
});

test('route scroll restoration consumes the pending position in React layout phase',()=>{
 const navigation=fs.readFileSync('src/navigation-core.jsx','utf8');
 const shell=fs.readFileSync('src/main.jsx','utf8');
 assert.match(navigation,/pendingRestore=\{hash:next,top,token\}/);
 assert.match(navigation,/export function restoreNavigationPosition\(hash\)/);
 assert.match(shell,/import React, \{ useEffect, useLayoutEffect, useRef, useState \}/);
 assert.match(shell,/import \{installNavigation,restoreNavigationPosition\} from '\.\/navigation-core\.jsx'/);
 assert.match(shell,/useLayoutEffect\(\(\)=>\{restoreNavigationPosition\(routeHash\);\},\[routeHash\]\)/);
});
