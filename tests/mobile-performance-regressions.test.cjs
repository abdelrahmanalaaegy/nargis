'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=path=>fs.readFileSync(path,'utf8');

test('directory styles and route chunk load in parallel only when the directory opens',()=>{
 const main=read('src/main.jsx');
 assert.match(main,/Promise\.all\(\[import\('\.\/resident-discovery-v2\.css'\),import\('\.\/resident-directory-workspace\.jsx'\)\]\)/);
 assert.doesNotMatch(main,/preloadRoleHomeChunks/);
});
test('directory search debounces input and prevents stale requests from fanning out',()=>{
 const directory=read('src/resident-directory-workspace.jsx');
 const reference=read('reference-ui.js');
 assert.match(directory,/const delay=q\.trim\(\)&&q!==previousQuery\.current\?300:0/);
 assert.match(directory,/nargisCancelDirectoryPage/);
 assert.match(directory,/refreshing:true/);
 assert.match(directory,/directory-refresh-status/);
 assert.match(reference,/directoryPageRequestEpoch/);
 assert.match(reference,/window\.nargisCancelDirectoryPage/);
 assert.match(reference,/if\(!stillCurrent\(\)\)return null/);
});

test('resident home and directory cards do not download image_b64',()=>{
 const reference=read('reference-ui.js');
 const main=read('src/main.jsx');
 const photo=reference.slice(reference.indexOf('window.nargisApprovedBusinessPhoto=async'),reference.indexOf('// V5 listing photographs'));
 assert.match(photo,/return ''/);
 assert.doesNotMatch(photo,/image_b64|entity_photos|api\\.rest/);
 assert.match(main,/resident-business-photo-fallback/);
 assert.doesNotMatch(main,/nargisApprovedBusinessPhoto|IntersectionObserver/);
});

test('public rating comments are deferred and rating reads can retry',()=>{
 const ratings=read('src/ratings.jsx');
 const backend=read('backend.js');
 assert.match(ratings,/IntersectionObserver/);
 assert.match(ratings,/loading:true/);
 assert.match(ratings,/values:enabled&&result\.key===ids\?result\.values:\{\}/);
 assert.match(ratings,/\[businessId,nearBusinessId,retry\]/);
 assert.match(backend,/timeoutMs:4500/);
 assert.match(backend,/business_rating_public_comments/);
 assert.match(backend,/business_rating_public_comments','business_rating_feedback','business_rating_quality_metrics','admin_queue_counts/);
});

test('smart ad reads avoid the nested campaign-to-creative RLS join',()=>{
 const reference=read('reference-ui.js');
 assert.doesNotMatch(reference,/ad_creatives_v1!inner\(campaign_id\)/);
 assert.match(reference,/api\.rest\('ad_creatives_v1',\{select:'campaign_id'/);
 assert.match(reference,/if\(!batch\.length\)return \[\]/);
});

test('business management action has explicit vertical and grid alignment',()=>{
 const css=read('src/role-experiences-v2.css');
 assert.match(css,/\.owned-business-action\{[^}]*line-height:1\.2[^}]*grid-column:3[^}]*grid-row:1/);
 assert.match(css,/\.owned-business-quality\{grid-column:2\/-1/);
});

test('business and admin home feeds retain cached content and have bounded read deadlines',()=>{
 const home=read('src/role-home-feed.jsx');
 assert.match(home,/ROLE_HOME_TIMEOUT_MS = 22000/);
 assert.match(home,/ADMIN_REVIEW_TIMEOUT_MS = 10000/);
 assert.match(home,/const snapshot=roleHomeCacheSnapshot\(cached\)/);
 assert.match(home,/role==='control'\|\|role==='business'/);
});
