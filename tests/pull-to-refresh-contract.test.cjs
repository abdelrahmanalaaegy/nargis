'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');

test('pull-to-refresh is handled in-app and suppresses browser navigation refresh',()=>{
 const main=read('src/main.jsx'),styles=read('src/styles.css');
 assert.match(styles,/overscroll-behavior-y:none/);
 assert.match(main,/document\.addEventListener\('touchstart',start/);
 assert.match(main,/document\.addEventListener\('touchmove',move,\{passive:false\}\)/);
 assert.match(main,/source:'pull-to-refresh'/);
 assert.match(main,/finishTimer=setTimeout\(\(\)=>stop\([^)]*\),12000\)/);
 assert.match(main,/nargis-route-loading__flower nargis-pull-refresh__flower/);
});

test('home feeds and role dashboards retain their previous visible data during refresh',()=>{
 const home=read('src/resident-home-workspace.jsx'),role=read('src/role-home-feed.jsx'),offers=read('src/resident-offers.jsx');
 assert.match(home,/old\.state==='ready'\?'ready':fallbackState/);
 assert.match(role,/const invalidate=\(\)=>\{setReload/);
 assert.doesNotMatch(role,/nargis-data-cache-invalidated', clearRoleHomeMemoryCache/);
 assert.match(offers,/old\.state==='ready'\?'ready':fallbackState/);
 assert.match(offers,/old\.offers\?\.length\?old:/);
});

test('ad placements reserve the exact ad-frame ratio and preload selected creative before swapping',()=>{
 const ads=read('src/smart-ads-ui.jsx'),home=read('src/resident-home-workspace.jsx'),styles=read('src/styles.css');
 assert.match(ads,/smart-ad-reserved/);
 assert.match(ads,/await Promise\.all\(Object\.values\(next\)/);
 assert.match(ads,/await image\.decode\(\)/);
 assert.match(home,/reserve=\{homeAds\.state==='loading'\}/);
 assert.match(styles,/smart-ad-reserved \.home-ad-frame\{aspect-ratio:2\.5/);
});

test('directory and offers refresh paths report completion and retain existing offers on failure',()=>{
 assert.match(read('src/resident-directory-workspace.jsx'),/nargisRefreshTaskDone/);
 assert.match(read('src/resident-offers.jsx'),/nargisRefreshTaskDone/);
 assert.match(read('src/resident-offers.jsx'),/old\.offers\?\.length\?old:/);
});

test('resume startup does not flash the obsolete tiny centered refresh glyph',()=>{
 const html=read('index.html');
 assert.match(html,/html\[data-launch=\"resume\"\] #boot-resume \.resume-center:before\{content:none!important;display:none!important\}/);
});
