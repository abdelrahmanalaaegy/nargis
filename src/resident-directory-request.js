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
  const data=await fetchPage();
  if(!isCurrent()||!data)return null;
  const {loadExtras,...initial}=data;
  onBase?.(initial,typeof loadExtras==='function');
  if(typeof loadExtras!=='function')return initial;
  const extras=await loadExtras();
  if(!isCurrent()||!extras)return null;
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
 if(!previous||previous.state!=='ready'||previous.scopeKey!==next.scopeKey||Number(next.page)<=Number(previous.page))return next;
 const merge=(a,b,keyOf)=>{const seen=new Set();return [...(Array.isArray(a)?a:[]),...(Array.isArray(b)?b:[])].filter(item=>{const key=keyOf(item);if(seen.has(key))return false;seen.add(key);return true;});};
 return {...next,items:merge(previous.items,next.items,row=>String(row.id)),listings:merge(previous.listings,next.listings,row=>String(row.type)+':'+String(row.id)),posts:merge(previous.posts,next.posts,row=>String(row.id)),places:merge(previous.places,next.places,row=>String(row.id))};
}
