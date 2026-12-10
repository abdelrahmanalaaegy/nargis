const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const main=fs.readFileSync('src/main.jsx','utf8');
const nav=fs.readFileSync('src/smart-navigation.jsx','utf8');
test('invalid edit URLs cannot turn into create requests',()=>{
 const expression=main.match(/const editId=(.*);/)[1];
 const decode=routeHash=>vm.runInNewContext(expression,{routeHash,decodeURIComponent});
 assert.equal(decode('#business/new'),'');
 assert.equal(decode('#edit/'),'__invalid__');
 assert.equal(decode('#edit/%ZZ'),'__invalid__');
 assert.equal(decode('#edit/123'),'123');
});
test('role-aware return routes',()=>{
 const expression=nav.match(/const defaultHash=(.*?);/)[1];
 const home=role=>vm.runInNewContext('('+expression+')()',{document:{body:{dataset:{appRole:role}}}});
 assert.equal(home('resident'),'#home');
 assert.equal(home('business'),'#mine');
 assert.equal(home('control'),'#admin-center');
});
test('merchant input and asynchronous saves use the correct route',()=>{
 assert.match(main,/value=\{\(type==='offers'\?item.title:item.name\)\?\?''\}/);
 assert.match(main,/await window.nargisSaveBusiness\(editId,form\);if\(location.hash===routeHash\)/);
 assert.match(main,/await window.nargisSaveBusinessItem\(type,businessId,itemId,item\);if\(location.hash===routeHash\)/);
});
test('admin ad refresh keeps unrelated editor keys stable',()=>{
 assert.match(nav,/key=\{r\.slot\+'-'\+\(slotVersions\[r\.slot\]\|\|0\)\}/);
 assert.match(nav,/hidden=\{selected!==r\.slot\}/);
 assert.match(nav,/setSlotVersions\(v=>\(\{\.\.\.v,\[slot\]:\(v\[slot\]\|\|0\)\+1\}\)\)/);
 assert.match(nav,/تعذر تحديث المعاينة/);
});
