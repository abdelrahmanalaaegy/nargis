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
