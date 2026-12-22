const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const source=fs.readFileSync('reference-ui.js','utf8');
const routeStart=source.indexOf('route=function(){');
const routeEnd=source.indexOf('\n};',routeStart);
assert.ok(routeStart>=0&&routeEnd>routeStart,'legacy route wrapper must exist');
const route=source.slice(routeStart,routeEnd+3);
const adsStart=source.indexOf('window.nargisMerchantAdsV2Read=async function(');
const adsEnd=source.indexOf('\n};',adsStart);
assert.ok(adsStart>=0&&adsEnd>adsStart,'unified ads read API must exist');
const adsRead=source.slice(adsStart,adsEnd+3);

test('React-owned merchant routes return before the legacy router',()=>{
 const guard=route.indexOf('if(reactOwnsRoute()){videoMark();return;}');
 const legacy=route.indexOf('videoBeforeRoute();videoDecor();');
 assert.ok(guard>=0,'React ownership guard must exist');
 assert.ok(legacy>guard,'legacy router must only run after the ownership guard');
});

test('resident route handling always exits before generic legacy routing',()=>{
 const resident=route.indexOf("['home','directory-ui','offers-ui','maintenance-ui','more']");
 const next=route.indexOf('if(reactOwnsRoute()){videoMark();return;}');
 assert.ok(resident>=0&&next>resident);
 assert.match(route,/else if\(!reactOwnsRoute\(\)\)fail\(v\);\s*return;/);
});

test('new ads center reads legacy history without invoking the legacy ads loader',()=>{
 assert.doesNotMatch(adsRead,/nargisGrowthRead|merchant_ad_campaigns_v1/);
 assert.match(adsRead,/api\.rest\('ad_requests_v1'/);
 assert.match(adsRead,/requester_id:'eq\.'\+user\.id/);
 assert.match(adsRead,/\.catch\(\(\)=>\[\]\)/);
});

test('core new ads RPC failures remain fatal while legacy history stays optional',()=>{
 assert.match(adsRead,/settled\.slice\(0,3\)\.find\(x=>x\.status==='rejected'\)/);
 assert.match(adsRead,/legacyRequests:Array\.isArray\(settled\[3\]\?\.value\)/);
});

test('obsolete legacy ads loader is removed from the shared runtime',()=>{
 assert.doesNotMatch(source,/window\\.nargisGrowthRead\\s*=/);
 assert.doesNotMatch(source,/merchant_ad_campaigns_v1/);
});
