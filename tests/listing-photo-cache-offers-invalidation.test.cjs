'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const photos=fs.readFileSync('src/listing-photo-v5.jsx','utf8');
const offers=fs.readFileSync('src/resident-offers.jsx','utf8');

test('lazy listing photo cache is bounded, expires, and rejects stale responses after invalidation',()=>{
 assert.match(photos,/listingPhotoCacheTtlMs=90000/);
 assert.match(photos,/listingPhotoCacheMax=100/);
 assert.match(photos,/while\(listingPhotoCache\.size>listingPhotoCacheMax\)/);
 assert.match(photos,/Date\.now\(\)-cached\.at<listingPhotoCacheTtlMs/);
 assert.match(photos,/requestEpoch===listingPhotoCacheEpoch/);
 assert.match(photos,/nargis-data-cache-invalidated/);
 assert.match(photos,/nargis-auth-changed/);
 assert.match(photos,/nargis-demo-change/);
 assert.match(photos,/controller\.abort\(\)/);
});

test('resident offers refresh after changes to offer, listing, section, or business visibility data',()=>{
 assert.match(offers,/nargis-data-cache-invalidated/);
 assert.match(offers,/const endpoints=new Set\(\['\/rest\/v1\/offers','\/rest\/v1\/businesses','\/rest\/v1\/catalog_items'/);
 assert.match(offers,/if\(!endpoint\|\|endpoints\.has\(endpoint\)\)/);
 assert.match(offers,/setPage\(0\);setRefresh\(value=>value\+1\)/);
});


test('resident product photo link has a measurable box and failed images return to the fallback',()=>{
 const commerce=fs.readFileSync('src/commerce-v4.css','utf8');
 assert.match(commerce,/\.shell \.resident-store-item-icon\{[^}]*display:grid/);
 assert.match(photos,/onError=\{\(\)=>\{listingPhotoCache\.delete\(key\);setPhoto\(\{key,src:''\}\);setResolved\(true\);\}\}/);
});


test('business product and offer cards read the owner photo state without sharing public cache entries',()=>{
 const business=fs.readFileSync('src/business-workspace.jsx','utf8');
 assert.match(photos,/owner=false/);
 assert.match(photos,/const key=kind\+':'\+id\+':'\+\(owner\?'owner':'public'\)/);
 assert.match(photos,/window\.nargisListingPhotoV5\(kind,id,owner/);
 assert.match(business,/kind="product" id=\{row\.id\} owner/);
 assert.match(business,/kind="offer" id=\{row\.id\} owner/);
});
