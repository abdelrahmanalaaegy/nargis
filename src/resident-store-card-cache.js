export function createResidentStoreCardCache({now=()=>Date.now(),loadPhoto=()=>Promise.resolve('')}={}){
 const entries=new Map(),ttl=120000,max=32;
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
  }).catch(()=>{});
  return value;
 };
 return {get,remember,clear:()=>entries.clear(),size:()=>entries.size};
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
  photoCardLegacy:next?.photoCard?!!next.photoCardLegacy:!!base.photoCardLegacy
 };
}
