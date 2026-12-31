'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('resident business, product, offer and store photos use the shared square media frame',()=>{
 const main=fs.readFileSync('src/main.jsx','utf8'),listing=fs.readFileSync('src/listing-photo-v5.jsx','utf8'),store=fs.readFileSync('src/resident-store-workspace.jsx','utf8'),css=fs.readFileSync('src/commerce-v4.css','utf8');
 assert.match(main,/ResidentSquareMedia ref=\{card\}/);
 assert.match(main,/setPhoto\(\{id:businessId,\.\.\.photo\}\)/);
 assert.match(listing,/return <ResidentSquareMedia/);
 assert.match(store,/<ResidentSquareMedia className="resident-store-photo-stack">/);
 assert.match(css,/\.resident-square-media\{[\s\S]*aspect-ratio:1\/1!important/);
 assert.match(css,/object-fit:contain!important/);
});
test('listing image encoding keeps the full source inside the square canvas',()=>{
 const source=fs.readFileSync('src/listing-photo-v5.jsx','utf8');
 assert.match(source,/const padding=Math\.round\(size\*\.045\),scale=Math\.min\(\(size-padding\*2\)\/width,\(size-padding\*2\)\/height\)/);
 assert.match(source,/ctx\.drawImage\(source,\(size-drawWidth\)\/2,\(size-drawHeight\)\/2,drawWidth,drawHeight\)/);
});
test('business image loading retains its existing near-viewport request margin',()=>{
 const source=fs.readFileSync('src/main.jsx','utf8');
 assert.match(source,/rootMargin:'64px'/);
});

test('resident directory and activity detail use the same no-photo category artwork',()=>{
 const main=fs.readFileSync('src/main.jsx','utf8');
 const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 assert.match(main,/ReferenceCategoryArt name=\{art\}/);
 assert.match(store,/<div className="resident-store-photo-fallback"><ReferenceCategoryArt name="store"\/><\/div>/);
});
test('offer details action spans the card width and report action stays below it',()=>{
 const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 const css=fs.readFileSync('src/commerce-v4.css','utf8');
 assert.match(store,/className="offer-card-actions"[\s\S]*تفاصيل العرض[\s\S]*إبلاغ عن العرض/);
 assert.match(css,/\.resident-offers \.offer-card-actions\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/\.resident-offers \.offer-card-actions>\.btn\{display:flex;width:100%/);
});
