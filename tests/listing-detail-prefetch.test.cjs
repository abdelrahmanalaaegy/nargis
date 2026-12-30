'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');

let prefetch;
test.before(async()=>{prefetch=await import('../src/listing-detail-prefetch.js');});

test('listing prefetch accepts only product and offer details',()=>{
  prefetch.primeListingDetail('business','b1',{id:'b1'});
  prefetch.primeListingDetail('product','',{id:'p1'});
  assert.equal(prefetch.readPrefetchedListingDetail('business','b1'),null);
  assert.equal(prefetch.readPrefetchedListingDetail('product',''),null);
});

test('listing prefetch merges repeated detail data and nested business fields',()=>{
  prefetch.primeListingDetail('product','p-merge',{id:'p-merge',name:'منتج',businesses:{name:'متجر'}});
  prefetch.primeListingDetail('product','p-merge',{description:'وصف',businesses:{id:'b-1'}});
  assert.deepEqual(prefetch.readPrefetchedListingDetail('product','p-merge'),{
    id:'p-merge',name:'منتج',description:'وصف',businesses:{name:'متجر',id:'b-1'}
  });
});

test('listing prefetch expires entries after its short lifetime',()=>{
  const originalNow=Date.now;
  let now=1000;
  Date.now=()=>now;
  try{
    prefetch.primeListingDetail('offer','o-expire',{id:'o-expire',title:'عرض'});
    assert.equal(prefetch.readPrefetchedListingDetail('offer','o-expire').title,'عرض');
    now+=60000;
    assert.equal(prefetch.readPrefetchedListingDetail('offer','o-expire'),null);
  }finally{Date.now=originalNow;}
});

test('listing prefetch stays bounded to the newest 48 entries',()=>{
  for(let i=0;i<49;i++)prefetch.primeListingDetail('product','p-'+i,{id:'p-'+i});
  assert.equal(prefetch.readPrefetchedListingDetail('product','p-0'),null);
  assert.equal(prefetch.readPrefetchedListingDetail('product','p-48').id,'p-48');
});
