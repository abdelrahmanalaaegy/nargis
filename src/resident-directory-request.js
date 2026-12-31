export function createResidentDirectoryRequestGate(){
 let epoch=0,active=null;
 const cancelActive=()=>{
  if(!active)return;
  active.controller.abort();
  active=null;
  epoch++;
 };
 return {
  begin(){
   cancelActive();
   const controller=new AbortController(),token=++epoch;
   active={controller,token};
   const isCurrent=()=>active?.token===token&&!controller.signal.aborted;
   return {signal:controller.signal,isCurrent,cancel:()=>{if(active?.token===token)cancelActive();else controller.abort();}};
  },
  cancel:cancelActive
 };
}

export function scheduleResidentDirectoryRequest(callback,delay,{schedule=(fn,ms)=>setTimeout(fn,ms),cancel=timer=>clearTimeout(timer)}={}){
 let pending=true;
 const timer=schedule(()=>{
  if(!pending)return;
  pending=false;
  callback();
 },delay);
 return ()=>{
  if(!pending)return;
  pending=false;
  cancel(timer);
 };
}

export async function runResidentDirectoryRequest({fetchPage,isCurrent,signal,onBase,onComplete,onError}){
 try{
  const data=await fetchPage({signal});
  if(!isCurrent()||signal?.aborted||!data)return null;
  const {loadExtras,...initial}=data;
  onBase?.(initial,typeof loadExtras==='function');
  if(!isCurrent()||signal?.aborted)return null;
  if(typeof loadExtras!=='function')return initial;
  const extras=await loadExtras({signal});
  if(!isCurrent()||signal?.aborted||!extras)return null;
  const complete={...initial,...extras};
  onComplete?.(complete,initial);
  return complete;
 }catch(error){
  if(!isCurrent()||signal?.aborted||error?.name==='AbortError'||error?.code==='NARGIS_ABORTED')return null;
  onError?.(error);
  return null;
 }
}

export function mergeResidentDirectoryPage(previous,next){
 const previousPage=Number(previous?.page),nextPage=Number(next?.page);
 const hasMatchingScope=typeof previous?.scopeKey==='string'&&previous.scopeKey.length>0&&previous.scopeKey===next?.scopeKey;
 if(!previous||previous.state!=='ready'||!hasMatchingScope||!Number.isFinite(previousPage)||!Number.isFinite(nextPage))return next;
 if(nextPage<previousPage)return previous;
 if(nextPage>previousPage+1)return next;
 const merge=(a,b,keyOf)=>{
  const rows=[],positions=new Map(),previousRows=Array.isArray(a)?a:[],nextRows=Array.isArray(b)?b:[];
  const add=(item,isNext)=>{
   const key=keyOf(item);
   if(key===null){rows.push(item);return;}
   if(positions.has(key)){
    if(isNext&&nextPage===previousPage)rows[positions.get(key)]=item;
    return;
   }
   positions.set(key,rows.length);rows.push(item);
  };
  previousRows.forEach(item=>add(item,false));
  nextRows.forEach(item=>add(item,true));
  return rows;
 };
 const idKey=row=>row&&row.id!==null&&row.id!==undefined?String(row.id):null;
 const listingKey=row=>row&&row.type!==null&&row.type!==undefined&&row.id!==null&&row.id!==undefined?JSON.stringify([String(row.type),String(row.id)]):null;
 return {...previous,...next,page:Math.max(previousPage,nextPage),items:merge(previous.items,next.items,idKey),listings:merge(previous.listings,next.listings,listingKey),posts:merge(previous.posts,next.posts,idKey),places:merge(previous.places,next.places,idKey)};
}
