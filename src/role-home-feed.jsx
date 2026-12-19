import {useEffect,useState} from 'react';
import {makeRoleHomeCacheKey,roleHomeCacheSnapshot,roleHomeCacheFailure} from './role-home-cache-state.js';

const roleHomeCache = new Map();
let roleHomeCacheEpoch = 0;
const ROLE_HOME_TIMEOUT_MS = 22000;
const ADMIN_REVIEW_TIMEOUT_MS = 10000;
const roleHomeKey = role => {
  let identity = 'anon';
  try { identity = window.nargisIdentityKey?.() || identity; } catch {}
  return makeRoleHomeCacheKey(role,identity);
};
function clearRoleHomeCache() { roleHomeCacheEpoch++; roleHomeCache.clear(); }
if (typeof window !== 'undefined') {
  window.addEventListener('nargis-auth-changed', clearRoleHomeCache);
  window.addEventListener('nargis-data-cache-invalidated', clearRoleHomeCache);
}

function useRoleHomeFeed(role,active,ready) {
  const isAdminReview = role === 'control';
  const [feed,setFeed]=useState(()=>{
    const cached = isAdminReview && typeof window !== 'undefined' ? roleHomeCache.get(roleHomeKey(role)) : null;
    const snapshot = roleHomeCacheSnapshot(cached);
    return snapshot ? {...snapshot.value,...(!snapshot.fresh?{cacheStatus:'stale'}:{})} : {state:'loading'};
  });
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    if(role!=='control'&&role!=='business')return;
    const key=roleHomeKey(role);
    const invalidate=()=>{roleHomeCache.delete(key);setReload(x=>x+1)};
    window.addEventListener('nargis-data-cache-invalidated',invalidate);
    window.addEventListener('nargis-auth-changed',invalidate);
    return()=>{window.removeEventListener('nargis-data-cache-invalidated',invalidate);window.removeEventListener('nargis-auth-changed',invalidate)};
  },[role]);
  useEffect(()=>{
    if(!active||!ready)return;
    const key=roleHomeKey(role),cached=roleHomeCache.get(key);
    if(typeof window.nargisRoleHomeFeed!=='function'){setFeed({state:'error'});return;}
    const snapshot=roleHomeCacheSnapshot(cached);
    if(snapshot)setFeed({...snapshot.value,...(!snapshot.fresh?{cacheStatus:'stale'}:{})});else setFeed({state:'loading'});
    let cancelled=false,timer;const epoch=roleHomeCacheEpoch,controller=new AbortController();
    const timeoutMs=isAdminReview?ADMIN_REVIEW_TIMEOUT_MS:ROLE_HOME_TIMEOUT_MS;
    const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error('FEED_TIMEOUT'));},timeoutMs);});
    Promise.race([Promise.resolve().then(()=>window.nargisRoleHomeFeed(role,{signal:controller.signal})),timeout]).then(result=>{
      if((role==='control'||role==='business')&&epoch===roleHomeCacheEpoch&&result?.state==='ready')roleHomeCache.set(key,{at:Date.now(),value:result});
      if(!cancelled)setFeed(result?.state==='ready'?{...result,cacheStatus:null}:result);
    }).catch(error=>{
      if(cancelled||error?.name==='AbortError'||error?.code==='NARGIS_ABORTED')return;
      if(!cancelled){
        const code=String(error?.code||error?.message||'');
        const status=Number(error?.status||0);
        const message=code==='FEED_TIMEOUT'||code==='NARGIS_TIMEOUT'
          ?'استغرق الاتصال وقتًا أطول من المتوقع.'
          :code==='NARGIS_NETWORK'
            ?'تعذر الاتصال بالخادم. تحقق من الإنترنت.'
            :status>=500
              ?'الخادم واجه مشكلة مؤقتة. حاول بعد قليل.'
              :status===401||status===403
                ?'انتهت صلاحية الجلسة أو لا تملك صلاحية الوصول.'
                :'تعذر تحميل البيانات من الخادم.';
        const stale=epoch===roleHomeCacheEpoch?roleHomeCacheFailure(cached):null;
        setFeed(stale?{...stale,message}:{state:'error',message});
      }
    }).finally(()=>clearTimeout(timer));
    return()=>{cancelled=true;clearTimeout(timer);controller.abort();};
  },[role,active,ready,reload,isAdminReview]);
  return {feed,retry:()=>setReload(x=>x+1)};
}

export {useRoleHomeFeed};
