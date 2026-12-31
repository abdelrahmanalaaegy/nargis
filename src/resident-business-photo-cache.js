const cache=new Map(),ttlMs=30000,maxEntries=80;
function readEntry(id){
 const key=String(id||''),entry=cache.get(key);
 if(!entry)return {hit:false,photo:null};
 if(Date.now()-entry.at>=ttlMs&&!entry.promise){cache.delete(key);return {hit:false,photo:null};}
 cache.delete(key);cache.set(key,entry);
 return {hit:!entry.promise,photo:entry.value||null};
}
function remember(key,entry){cache.delete(key);cache.set(key,entry);while(cache.size>maxEntries)cache.delete(cache.keys().next().value);}
export function readResidentBusinessPhotoCache(id){return readEntry(id);}
export function loadResidentBusinessPhoto(id){
 const key=String(id||'');
 if(!key||typeof window==='undefined'||typeof window.nargisApprovedBusinessPhoto!=='function')return Promise.resolve(null);
 const cached=readEntry(key);if(cached.hit)return Promise.resolve(cached.photo);
 const existing=cache.get(key);if(existing?.promise)return existing.promise;
 const entry={at:Date.now(),value:null,promise:null};
 entry.promise=Promise.resolve().then(()=>window.nargisApprovedBusinessPhoto(key)).then(row=>{
  const photo=row?.src?{src:String(row.src),legacy:!!row.legacy}:null;
  entry.value=photo;entry.promise=null;entry.at=Date.now();
  return photo;
 }).catch(error=>{if(cache.get(key)===entry)cache.delete(key);throw error;});
 remember(key,entry);
 return entry.promise;
}
export function clearResidentBusinessPhotoCache(event){
 const endpoint=String(event?.detail?.endpoint||'').split('?')[0];
 if(endpoint&&endpoint!=='/rest/v1/businesses'&&endpoint!=='/rest/v1/entity_photos')return;
 cache.clear();
}
if(typeof window!=='undefined'){
 window.addEventListener('nargis-data-cache-invalidated',clearResidentBusinessPhotoCache);
 window.addEventListener('nargis-auth-changed',()=>cache.clear());
 window.addEventListener('nargis-demo-change',()=>cache.clear());
}
