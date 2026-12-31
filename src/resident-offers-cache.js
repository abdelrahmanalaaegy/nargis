export function createResidentOffersCache({now=()=>Date.now(),ttlMs=60000,maxEntries=12}={}) {
 const entries=new Map();
 const read=key=>{const cacheKey=String(key),entry=entries.get(cacheKey);if(!entry)return null;if(now()-entry.at>=ttlMs){entries.delete(cacheKey);return null;}entries.delete(cacheKey);entries.set(cacheKey,entry);return entry.feed;};
 const remember=(key,feed)=>{if(!feed||feed.state!=='ready'||feed.disabled)return false;const cacheKey=String(key);entries.delete(cacheKey);entries.set(cacheKey,{feed,at:now()});while(entries.size>maxEntries)entries.delete(entries.keys().next().value);return true;};
 return {read,remember,clear:()=>entries.clear(),size:()=>entries.size};
}
export function createResidentOffersSessionCache({now=()=>Date.now(),ttlMs=120000,maxEntries=8}={}) {
 const entries=new Map();
 const read=area=>{const key=String(area||'all'),entry=entries.get(key);if(!entry)return null;if(now()-entry.at>=ttlMs){entries.delete(key);return null;}entries.delete(key);entries.set(key,entry);return entry.value;};
 const remember=(area,value)=>{if(!value||value.feed?.state!=='ready'||value.feed.disabled)return false;const key=String(area||'all');entries.delete(key);entries.set(key,{value,at:now()});while(entries.size>maxEntries)entries.delete(entries.keys().next().value);return true;};
 return {read,remember,clear:()=>entries.clear(),size:()=>entries.size};
}
export function residentOffersCacheKey(query,category,page,area){return JSON.stringify([String(query||'').trim(),String(category||''),Number(page)||0,String(area||'all')]);}
export function residentOffersScopeKey(query,category,area){return JSON.stringify([String(query||'').trim(),String(category||''),String(area||'all')]);}
export function appendUniqueOffers(previous,next){const seen=new Set((previous||[]).map(row=>String(row.id)));return [...(previous||[]),...(next||[]).filter(row=>!seen.has(String(row.id))&&seen.add(String(row.id)))];}
