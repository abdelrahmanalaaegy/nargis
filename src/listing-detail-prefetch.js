const listingDetailPrefetchCache=new Map();
const LISTING_DETAIL_PREFETCH_TTL_MS=60000,LISTING_DETAIL_PREFETCH_MAX=48;

export function primeListingDetail(kind,id,row){
  const key=String(kind||'')+':'+String(id||'');
  if(!['product','offer'].includes(kind)||!id||!row||typeof row!=='object')return;
  const existing=listingDetailPrefetchCache.get(key);
  const value={...(existing?.value||{}),...row};
  if(existing?.value?.businesses||row.businesses)value.businesses={...(existing?.value?.businesses||{}),...(row.businesses||{})};
  listingDetailPrefetchCache.delete(key);
  listingDetailPrefetchCache.set(key,{value,at:Date.now()});
  while(listingDetailPrefetchCache.size>LISTING_DETAIL_PREFETCH_MAX)listingDetailPrefetchCache.delete(listingDetailPrefetchCache.keys().next().value);
}

export function readPrefetchedListingDetail(kind,id){
  const key=String(kind||'')+':'+String(id||''),entry=listingDetailPrefetchCache.get(key);
  if(!entry)return null;
  if(Date.now()-entry.at>=LISTING_DETAIL_PREFETCH_TTL_MS){listingDetailPrefetchCache.delete(key);return null;}
  listingDetailPrefetchCache.delete(key);
  listingDetailPrefetchCache.set(key,entry);
  return entry.value;
}

if(typeof window!=='undefined'){
  const clear=event=>{
    const endpoint=String(event?.detail?.endpoint||'').split('?')[0];
    if(!endpoint||['/rest/v1/catalog_items','/rest/v1/offers','/rest/v1/businesses'].includes(endpoint))listingDetailPrefetchCache.clear();
  };
  window.addEventListener('nargis-data-cache-invalidated',clear);
  window.addEventListener('nargis-auth-changed',()=>listingDetailPrefetchCache.clear());
  window.addEventListener('nargis-demo-change',()=>listingDetailPrefetchCache.clear());
}
