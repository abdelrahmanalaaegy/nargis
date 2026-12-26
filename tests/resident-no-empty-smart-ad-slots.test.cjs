'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const home=fs.readFileSync('src/resident-home-workspace.jsx','utf8');
const ads=fs.readFileSync('src/smart-ads-ui.jsx','utf8');

test('resident homepage never reserves A01-A03 when there is no eligible campaign',()=>{
 assert.match(home,/useSmartPlacements\(active&&ready,\['A01','A02','A03'\]/);
 assert.doesNotMatch(home,/SmartPlacement[^>]*\breserve\b/);
 assert.doesNotMatch(home,/homeAds\.state===['"]loading['"][\s\S]{0,120}SmartPlacement/);
});

test('a placement without a campaign renders no element or reserved space',()=>{
 assert.match(ads,/export function SmartPlacement\(\{match,placement\}\)\{\s*if\(!match\?\.campaign\)return null;/);
 assert.doesNotMatch(ads,/smart-ad-reserved/);
});

test('a campaign without a successfully loaded creative is not rendered as an empty card',()=>{
 assert.match(ads,/if\(failed\|\|!href\|\|!media\?\.source\)return null;/);
});
