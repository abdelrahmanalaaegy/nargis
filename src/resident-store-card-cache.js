export function createResidentStoreCardCache({now=()=>Date.now(),loadPhoto=()=>Promise.resolve('')}={}){
 const entries=new Map(),listeners=new Map(),ttl=120000,max=32;
 const notify=id=>{
  const current=listeners.get(String(id));
  if(!current)return;
  const value=get(id);
  for(const listener of [...current])listener(value);
 };
 const get=id=>{
  const key=String(id||''),entry=entries.get(key);if(!entry)return null;
  if(now()-entry.at>=ttl){entries.delete(key);return null;}
  entries.delete(key);entries.set(key,entry);return entry.value;
 };
 const remember=row=>{
  if(!row||row.demo||!row.id)return null;
  const id=String(row.id),value={id,name:String(row.name||''),description:String(row.description||''),category:String(row.category||''),categoryId:String(row.categoryId||row.category_id||''),area:String(row.area||''),areaId:String(row.areaId||row.area_id||''),publicPhone:String(row.publicPhone||row.public_phone||''),photo:null};
  const entry={value,at:now()};entries.delete(id);entries.set(id,entry);
  while(entries.size>max)entries.delete(entries.keys().next().value);
  Promise.resolve().then(()=>loadPhoto(id)).then(src=>{
   if(!src||entries.get(id)!==entry)return;
   entry.value={...entry.value,photo:{src}};
   notify(id);
  }).catch(()=>{});
  return value;
 };
 const subscribe=(id,listener)=>{
  const key=String(id||'');if(!key||typeof listener!=='function')return()=>{};
  let bucket=listeners.get(key);if(!bucket){bucket=new Set();listeners.set(key,bucket);}
  bucket.add(listener);
  return()=>{bucket.delete(listener);if(!bucket.size)listeners.delete(key);};
 };
 const clear=()=>{
  const ids=[...listeners.keys()];
  entries.clear();
  for(const id of ids)for(const listener of [...(listeners.get(id)||[])])listener(null);
 };
 return {get,remember,subscribe,clear,size:()=>entries.size};
}
export function shouldInvalidateResidentStoreCardCache(endpoint){
 const value=String(endpoint||'').split('?')[0];
 return !value||value==='/rest/v1/businesses'||value==='/rest/v1/entity_photos';
}
export function resolveResidentStoreRouteResult(state,id,snapshot){
 return state?.id===id?state.result:(snapshot||{state:'loading'});
}
export function mergeResidentStoreResult(previous,next){
 const sameBusiness=!previous?.business?.id||!next?.business?.id||String(previous.business.id)===String(next.business.id);
 const base=sameBusiness?(previous||{}):{};
 return {...base,...next,
  photoCover:next?.photoCover||base.photoCover||null,
  photoCoverLegacy:next?.photoCover?!!next.photoCoverLegacy:!!base.photoCoverLegacy,
  photoCard:next?.photoCard||base.photoCard||null,
  photoCardLegacy:next?.photoCard?!!next.photoCardLegacy:!!base.photoCardLegacy,
  _residentCardSnapshotPhoto:next?.photoCover?false:!!base._residentCardSnapshotPhoto
 };
}
export function clearResidentStoreCardSnapshot(previous){
 if(!previous)return previous;
 if(previous.state==='partial')return {state:'loading'};
 if(previous.state==='ready'&&previous._residentCardSnapshotPhoto)return {...previous,photoCover:null,photoCoverLegacy:false,_residentCardSnapshotPhoto:false};
 return previous;
}
export function mergeResidentStoreCardSnapshot(previous,snapshot){
 if(!snapshot)return previous;
 if(!previous||previous.state==='loading')return snapshot;
 const sameBusiness=!previous.business?.id||String(previous.business.id)===String(snapshot.business?.id);
 if(!sameBusiness)return previous;
 return {...previous,
  business:{...snapshot.business,...previous.business},
  photoCover:snapshot.photoCover||previous.photoCover||null,
  photoCoverLegacy:snapshot.photoCover?!!snapshot.photoCoverLegacy:!!previous.photoCoverLegacy,
  _residentCardSnapshotPhoto:!!snapshot.photoCover||!!previous._residentCardSnapshotPhoto
 };
}
