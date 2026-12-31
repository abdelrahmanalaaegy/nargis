'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('the first visible offer image is prioritized without changing offer pagination',()=>{
 const offers=fs.readFileSync('src/resident-offers.jsx','utf8');
 const photos=fs.readFileSync('src/listing-photo-v5.jsx','utf8');
 assert.match(offers,/loading=\{index===0\?'eager':'lazy'\}/);
 assert.match(photos,/if\(loading==='eager'\)\{load\(\);return\(\)=>controller\.abort\(\);\}/);
 assert.match(photos,/fetchPriority=\{loading==='eager'\?'high':'auto'\}/);
 assert.match(offers,/feed\.hasMore&&page<100/);
 assert.match(offers,/appendUniqueOffers\(old\.offers,pageFeed\.offers\)/);
});
