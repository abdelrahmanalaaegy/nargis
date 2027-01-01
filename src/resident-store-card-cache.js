export function createResidentStoreCardCache({now=()=>Date.now(),loadPhoto=()=>Promise.resolve('')}={}){
 const entries=new Map(),listeners=new Map(),ttl=600000,max=32;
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
  const id=String(row.id);
  let entry=entries.get(id);
  if(entry&&now()-entry.at>=ttl){entries.delete(id);entry=null;}
  if(!entry)entry={value:null,at:now(),photoLoading:false};
  entry.value={id,name:String(row.name||''),description:String(row.description||''),category:String(row.category||''),categoryId:String(row.categoryId||row.category_id||''),area:String(row.area||''),areaId:String(row.areaId||row.area_id||''),publicPhone:String(row.publicPhone||row.public_phone||''),photo:entry.value?.photo||null,photoState:entry.value?.photo?'ready':entry.value?.photoState==='empty'?'empty':'loading'};
  entry.at=now();entries.delete(id);entries.set(id,entry);
  while(entries.size>max)entries.delete(entries.keys().next().value);
  if(!entry.value.photo&&!entry.photoLoading&&entry.value.photoState==='loading'){
   entry.photoLoading=true;
   Promise.resolve().then(()=>loadPhoto(id)).then(src=>{
    if(entries.get(id)!==entry)return;
    entry.photoLoading=false;
    entry.value={...entry.value,photo:src?{src}:null,photoState:src?'ready':'empty'};
    notify(id);
   }).catch(()=>{
    if(entries.get(id)!==entry)return;
    entry.photoLoading=false;
    entry.value={...entry.value,photoState:'error'};
    notify(id);
   });
  }
  return entry.value;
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
function mergeResidentStoreRows(previous,next,appendOnly){
 const rows=[],positions=new Map();
 const add=(item,isNext)=>{
  const key=item&&item.id!==null&&item.id!==undefined?String(item.id):null;
  if(key===null){rows.push(item);return;}
  if(positions.has(key)){if(isNext&&!appendOnly)rows[positions.get(key)]=item;return;}
  positions.set(key,rows.length);rows.push(item);
 };
 (Array.isArray(previous)?previous:[]).forEach(item=>add(item,false));
 (Array.isArray(next)?next:[]).forEach(item=>add(item,true));
 return rows;
}
export function mergeResidentStoreResult(previous,next){
 if(!next||typeof next!=='object')return previous;
 const sameBusiness=!previous?.business?.id||!next?.business?.id||String(previous.business.id)===String(next.business.id);
 const base=sameBusiness?(previous||{}):{};
 const result={...base,...next};
 if(sameBusiness){
  result.business={...(base.business||{}),...(next.business||{})};
  result.categoryLabel=next.categoryLabel||base.categoryLabel||'';
  result.areaLabel=next.areaLabel||base.areaLabel||'';
  for(const [field,pageKey,moreKey] of [['items','itemPage','hasMoreItems'],['offers','offerPage','hasMoreOffers']]){
   const incoming=Array.isArray(next[field])?next[field]:null;
   const existing=Array.isArray(base[field])?base[field]:[];
   const previousPage=Number(base[pageKey])||0;
   const hasIncomingPage=next[pageKey]!==undefined&&next[pageKey]!==null;
   const incomingPage=hasIncomingPage?(Number(next[pageKey])||0):previousPage;
   const incomplete=typeof next.loadExtras==='function'&&incoming?.length===0;
   const failed=next[field==='items'?'itemsState':'offersState']==='error';
   const stale=hasIncomingPage&&incomingPage<previousPage;
   if(!incoming)result[field]=existing;
   else if(incomplete||failed||stale)result[field]=existing;
   else result[field]=mergeResidentStoreRows(existing,incoming,hasIncomingPage&&incomingPage>previousPage);
   result[pageKey]=hasIncomingPage?Math.max(previousPage,incomingPage):(base[pageKey]??next[pageKey]);
   if(incomplete||failed||stale)result[moreKey]=base[moreKey]??next[moreKey];
   else if(next[moreKey]!==undefined)result[moreKey]=next[moreKey];
  }
 }
 return {...result,
  photoCover:next?.photoCover||base.photoCover||null,
  photoCoverLegacy:next?.photoCover?!!next.photoCoverLegacy:!!base.photoCoverLegacy,
  photoCard:next?.photoCard||base.photoCard||null,
  photoCardLegacy:next?.photoCard?!!next.photoCardLegacy:!!base.photoCardLegacy,
  photoState:next?.photoCover?'ready':(base.photoCover&&['loading','error','empty'].includes(next?.photoState)?'ready':(next?.photoState||(next?.extrasState==='ready'?'empty':next?.extrasState==='error'?'error':base.photoState||'loading'))),
  itemsState:typeof next?.loadExtras==='function'&&next?.itemsState==='loading'&&Array.isArray(next?.items)&&next.items.length===0?base.itemsState||'loading':next?.itemsState||(Array.isArray(next?.items)?'ready':base.itemsState||'loading'),
  offersState:typeof next?.loadExtras==='function'&&next?.offersState==='loading'&&Array.isArray(next?.offers)&&next.offers.length===0?base.offersState||'loading':next?.offersState||(Array.isArray(next?.offers)?'ready':base.offersState||'loading'),
  extrasState:typeof next?.loadExtras==='function'&&next?.extrasState==='loading'?base.extrasState||'loading':next?.extrasState||base.extrasState||'loading',
  _residentCardSnapshotPhoto:next?.photoCover?false:!!base._residentCardSnapshotPhoto
 };
}
export function clearResidentStoreCardSnapshot(previous){
 if(!previous)return previous;
 if(previous.state==='partial')return {state:'loading'};
 if(previous.state==='ready'&&previous._residentCardSnapshotPhoto)return {...previous,photoCover:null,photoCoverLegacy:false,photoState:'loading',_residentCardSnapshotPhoto:false};
 return previous;
}
export function mergeResidentStoreCardSnapshot(previous,snapshot){
 if(!snapshot)return previous;
 if(!previous||previous.state==='loading')return snapshot;
 const sameBusiness=!previous.business?.id||String(previous.business.id)===String(snapshot.business?.id);
 if(!sameBusiness)return previous;
 return {...previous,
  business:{...snapshot.business,...previous.business},
  categoryLabel:snapshot.categoryLabel||previous.categoryLabel||'',
  areaLabel:snapshot.areaLabel||previous.areaLabel||'',
  photoCover:snapshot.photoCover||previous.photoCover||null,
  photoCoverLegacy:snapshot.photoCover?!!snapshot.photoCoverLegacy:!!previous.photoCoverLegacy,
  photoCard:snapshot.photoCard||previous.photoCard||null,
  photoCardLegacy:snapshot.photoCard?!!snapshot.photoCardLegacy:!!previous.photoCardLegacy,
  photoState:snapshot.photoCover?'ready':(previous.photoState||'loading'),
  _residentCardSnapshotPhoto:snapshot.photoCover?true:!!previous._residentCardSnapshotPhoto
 };
}

export function createResidentStoreCoverCache({maxEntries=60,decodeImage=decodeResidentStoreCoverImage}={}){
 const entries=new Map(),pending=new Map();
 const read=id=>entries.get(String(id||''))||null;
 const remember=(id,result)=>{
  if(!id||!result||typeof result!=='object')return Promise.resolve(read(id));
  const photoState=result.photoCover?'ready':(result.photoState==='empty'||result.extrasState==='ready'?'empty':result.photoState==='error'||result.extrasState==='error'?'error':'loading');
  if(photoState==='loading')return Promise.resolve(read(id));
  const key=String(id);
  if(photoState==='ready'){
   const existing=read(key);
   if(existing?.photoCover===result.photoCover&&existing.photoCoverLegacy===!!result.photoCoverLegacy)return Promise.resolve(existing);
   entries.delete(key);
   if(pending.has(key))return pending.get(key);
   const task=Promise.resolve().then(()=>decodeImage(result.photoCover)).then(()=>{
    const entry={photoCover:result.photoCover,photoCoverLegacy:!!result.photoCoverLegacy,photoCard:result.photoCard||null,photoCardLegacy:!!result.photoCardLegacy,photoState:'ready'};
    entries.delete(key);entries.set(key,entry);
    while(entries.size>Math.max(1,maxEntries))entries.delete(entries.keys().next().value);
    return entry;
   }).finally(()=>pending.delete(key));
   pending.set(key,task);return task;
  }
  const entry={photoCover:null,photoCoverLegacy:false,photoCard:result.photoCard||null,photoCardLegacy:!!result.photoCardLegacy,photoState};
  entries.delete(key);entries.set(key,entry);
  while(entries.size>Math.max(1,maxEntries))entries.delete(entries.keys().next().value);
  return Promise.resolve(entry);
 };
 return {read,remember,clear:()=>{entries.clear();pending.clear();},size:()=>entries.size};
}
function decodeResidentStoreCoverImage(src){
 if(!src||typeof Image==='undefined')return Promise.resolve();
 return new Promise((resolve,reject)=>{
  const image=new Image();image.onload=()=>resolve();image.onerror=()=>reject(new Error('Cover image failed to load'));image.src=src;
  if(typeof image.decode==='function')image.decode().then(resolve,reject);
  else if(image.complete&&image.naturalWidth>0)resolve();
 });
}

 
export function createResidentStoreAggregateCache({now=()=>Date.now(),ttlMs=120000,maxEntries=32}={}){
 const entries=new Map();
 const read=id=>{
  const key=String(id||''),entry=entries.get(key);
  if(!entry)return null;
  if(now()-entry.at>=Math.max(1,ttlMs)){entries.delete(key);return null;}
  entries.delete(key);entries.set(key,entry);
  return entry.value;
 };
 const remember=(id,result)=>{
  const key=String(id||'');
  if(!key||!result||typeof result!=='object')return null;
  const previous=read(key);
  const value=previous?mergeResidentStoreResult(previous,result):result;
  entries.set(key,{value,at:now()});
  while(entries.size>Math.max(1,maxEntries))entries.delete(entries.keys().next().value);
  return value;
 };
 const clear=id=>{
  if(id!==undefined&&id!==null){entries.delete(String(id));return;}
  entries.clear();
 };
 return {read,remember,clear,size:()=>entries.size};
}
