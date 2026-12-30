'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('boot-mode.js','utf8');

function launch(role,stored=null,navigationType='navigate',storageAvailable=true){
 const values=new Map(stored===null?[]:[[('nargis-intro-seen-v1:'+role),stored]]);
 const document={documentElement:{dataset:{bootRole:role}}};
 const context={document,sessionStorage:{
  getItem(key){if(!storageAvailable)throw new Error('blocked');return values.get(key)||null;},
  setItem(key,value){if(!storageAvailable)throw new Error('blocked');values.set(key,value);}
 },performance:{getEntriesByType:()=>[{type:navigationType}]}};
 vm.runInNewContext(source,context);
 return {mode:document.documentElement.dataset.launch,values};
}

test('first visit shows the full splash once for each app role in the current tab session',()=>{
 for(const role of ['resident','business','control']){
  const first=launch(role);
  assert.equal(first.mode,'intro');
  assert.equal(first.values.get('nargis-intro-seen-v1:'+role),'1');
  assert.equal(launch(role,'1','reload').mode,'resume');
 }
});

test('refresh never replays the full splash after the first visit',()=>{
 assert.equal(launch('resident','1','reload').mode,'resume');
 assert.equal(launch('business','1','reload').mode,'resume');
 assert.equal(launch('control','1','reload').mode,'resume');
});

test('each app role keeps its own first-visit splash state',()=>{
 assert.equal(launch('resident','1').mode,'resume');
 assert.equal(launch('business').mode,'intro');
});

test('storage failure safely avoids replaying the intro on a reload',()=>{
 assert.equal(launch('resident',null,'reload',false).mode,'resume');
 assert.equal(launch('resident',null,'navigate',false).mode,'intro');
});

test('all app shells replace the full-page resume skeleton with a tiny rotating flower only',()=>{
 for(const path of ['index.html','business.html','control.html']){
  const html=fs.readFileSync(path,'utf8');
  assert.doesNotMatch(html,/body\[data-react-shell-ready\]\s+#root\s*\{/,`${path}: React must stay hidden until boot-ready`);
  assert.match(html,/html\[data-launch="resume"\] #boot-resume\{/,path);
  assert.match(html,/background:transparent!important/,path);
  assert.match(html,/resume-center>\*\{display:none!important\}/,path);
  assert.match(html,/html\[data-launch="resume"\] #boot-resume \.resume-center:before/,path);
  assert.match(html,/html\[data-launch="resume"\] #main \.boot-fallback\{display:none!important\}/,path);
  assert.match(html,/nargis-flower-spin \.9s linear infinite/,path);
  assert.match(html,/prefers-reduced-motion:reduce/,path);
 }
});

test('React lazy-route loading never renders visible loading copy or a page overlay',()=>{
 const source=fs.readFileSync('src/main.jsx','utf8');
 assert.match(source,/nargis-route-loading__flower/);
 assert.doesNotMatch(source,/جاري (?:التحميل|تجهيز)/);
 const styles=fs.readFileSync('src/styles.css','utf8');
 assert.match(styles,/nargis-route-loading\{[^}]*background:transparent!important/s);
 assert.match(styles,/nargis-route-loading__flower\{[^}]*width:64px;height:64px/s);
 assert.match(styles,/viewBox%3D%2248%2048%2064%2064%22/);
});
