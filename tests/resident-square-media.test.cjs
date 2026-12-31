'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {getResidentSquareContainRect}=require('../src/resident-square-media.js');
const fs=require('node:fs');
test('square media contains portrait photos without cropping',()=>{
 const rect=getResidentSquareContainRect(1200,800,1600);
 assert.deepEqual(rect,{x:300,y:0,width:600,height:1200});
});
test('square media contains landscape photos without cropping',()=>{
 const rect=getResidentSquareContainRect(1200,1600,800);
 assert.deepEqual(rect,{x:0,y:300,width:1200,height:600});
});
test('square photos fill the frame exactly',()=>{
 assert.deepEqual(getResidentSquareContainRect(1200,1000,1000),{x:0,y:0,width:1200,height:1200});
});
test('invalid image dimensions are rejected',()=>{
 for(const values of [[0,100,100],[-1,100,100],[100,0,100],[100,100,Infinity]])assert.throws(()=>getResidentSquareContainRect(...values),RangeError);
});
test('resident business, product, offer and store photos use the shared square media frame',()=>{
 const main=fs.readFileSync('src/main.jsx','utf8'),listing=fs.readFileSync('src/listing-photo-v5.jsx','utf8'),store=fs.readFileSync('src/resident-store-workspace.jsx','utf8'),css=fs.readFileSync('src/commerce-v4.css','utf8');
 assert.match(main,/ResidentSquareMedia ref=\{card\}/);
 assert.match(listing,/return <ResidentSquareMedia/);
 assert.match(store,/<ResidentSquareMedia className="resident-store-photo-stack">/);
 assert.match(css,/\.resident-square-media\{[\s\S]*aspect-ratio:1\/1!important/);
 assert.match(css,/object-fit:contain!important/);
});
test('square listing-photo preparation uses a centered contain transform without extra inset padding',()=>{
 const source=fs.readFileSync('src/listing-photo-v5.jsx','utf8');
 assert.match(source,/getResidentSquareContainRect\(size,width,height\)/);
 assert.doesNotMatch(source,/const padding=Math\.round\(size\*\.045\)/);
});
