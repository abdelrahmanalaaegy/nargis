import {useEffect,useState} from 'react';

const roleHomeCache = new Map();
let roleHomeRequestSequence = 0;
const roleHomeRequestIds = new Map();
const roleHomeInflight = new Map();
const roleHomePrefetched = new Set();
let roleHomeCacheEpoch = 0;
const ROLE_HOME_CACHE_TTL_MS = 5 * 60 * 1000;
const ROLE_HOME_STORAGE_PREFIX = 'nargis:role-home-feed:v1:';
const ROLE_HOME_TIMEOUT_MS = 22000;
const ADMIN_REVIEW_TIMEOUT_MS = 10000;
const roleHomeKey = role => {
  if(role==='business'&&window.nargisBusinessPreviewDemo===true)return 'business|preview-demo';
  let identity = 'anon';
  try { identity = window.nargisIdentityKey?.() || identity; } catch {}
  return String(role || 'unknown') + '|' + identity;
};
function requestRoleHomeFeed(role,signal) {
  if(role==='business'&&window.nargisBusinessPreviewDemo===true)return Promise.resolve({state:'ready',demo:true,complianceIssues:[],compliancePending:false,complianceError:false,businesses:[
    {id:'preview-demo-business-01',name:'مخبز النرجس التجريبي',area:'النرجس 1',category:'مأكولات ومشروبات',status:'approved',paused:false,deletedAt:null},
    {id:'preview-demo-business-02',name:'زهرة النرجس للخدمات',area:'النرجس 2',category:'خدمات',status:'pending',paused:false,deletedAt:null},
    {id:'preview-demo-business-03',name:'متجر البيت الجميل',area:'النرجس 1',category:'متاجر',status:'approved',paused:true,deletedAt:null}
  ]});
  const key=roleHomeKey(role),existing=roleHomeInflight.get(key);
  if(existing)return existing.promise;
  const epoch=roleHomeCacheEpoch;
  const promise=Promise.resolve().then(()=>window.nargisRoleHomeFeed(role,{signal})).then(result=>{
    if(epoch===roleHomeCacheEpoch&&roleHomeKey(role)===key&&result?.state==='ready'&&!(role==='business'&&window.nargisBusinessPreviewDemo===true)){
      const entry={at:Date.now(),value:result};
      roleHomeCache.set(key,entry);
      if(role==='business')writeRoleHomePersistentCache(key,result);
      roleHomePrefetched.add(key);
    }
    return result;
  }).finally(()=>{if(roleHomeInflight.get(key)?.promise===promise)roleHomeInflight.delete(key);});
  roleHomeInflight.set(key,{promise});
  return promise;
}
export function preloadRoleHomeFeed(role) {
  if(role!=='business'||typeof window==='undefined'||(typeof window.nargisRoleHomeFeed!=='function'&&window.nargisBusinessPreviewDemo!==true))return Promise.resolve(null);
  const key=roleHomeKey(role),cached=roleHomeCache.get(key);
  if(cached&&Date.now()-cached.at<5000){roleHomePrefetched.add(key);return Promise.resolve(cached.value);}
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ROLE_HOME_TIMEOUT_MS);
  return requestRoleHomeFeed(role,controller.signal).finally(()=>clearTimeout(timer));
}
function readRoleHomePersistentCache(key) {
  if (typeof window === 'undefined') return null;
  const storageKey = ROLE_HOME_STORAGE_PREFIX + key;
  try {
    const entry = JSON.parse(window.localStorage.getItem(storageKey) || 'null');
    if (!entry || entry.expiresAt <= Date.now() || entry.value?.state !== 'ready') {
      if (entry) window.localStorage.removeItem(storageKey);
      return null;
    }
    return { at: entry.savedAt || Date.now(), value: entry.value };
  } catch { return null; }
}
function writeRoleHomePersistentCache(key, value) {
  if (typeof window === 'undefined' || value?.state !== 'ready') return;
  try {
    window.localStorage.setItem(ROLE_HOME_STORAGE_PREFIX + key, JSON.stringify({
      savedAt: Date.now(),
      expiresAt: Date.now() + ROLE_HOME_CACHE_TTL_MS,
      value
    }));
  } catch {}
}
function removeRoleHomePersistentCache(key) {
  if (typeof window === 'undefined') return;
  try { window.localStorage.removeItem(ROLE_HOME_STORAGE_PREFIX + key); } catch {}
}
function clearRoleHomePersistentCache(keepKey = null) {
  if (typeof window === 'undefined') return;
  const keepStorageKey = keepKey ? ROLE_HOME_STORAGE_PREFIX + keepKey : null;
  try {
    for (let index = window.localStorage.length - 1; index >= 0; index--) {
      const key = window.localStorage.key(index);
      if (key?.startsWith(ROLE_HOME_STORAGE_PREFIX) && key !== keepStorageKey) window.localStorage.removeItem(key);
    }
  } catch {}
}
function clearRoleHomeMemoryCache() {
  roleHomeCacheEpoch++;
  roleHomeCache.clear();
  roleHomeRequestIds.clear();
  roleHomePrefetched.clear();
  roleHomeInflight.clear();
}
function clearRoleHomeCache({ preserveCurrent = false } = {}) {
  clearRoleHomeMemoryCache();
  clearRoleHomePersistentCache(preserveCurrent ? roleHomeKey('business') : null);
}
if (typeof window !== 'undefined') {
  window.addEventListener('nargis-auth-changed', () => clearRoleHomeCache({ preserveCurrent: true }));
  // A write should refresh the feed in the background, not discard its last visible copy.
}

function useRoleHomeFeed(role,active,ready) {
  const isAdminReview = role === 'control';
  const [feed,setFeed]=useState(()=>{
    if (typeof window === 'undefined') return {state:'loading'};
    const key = roleHomeKey(role);
    const cached = roleHomeCache.get(key) || (role === 'business' ? readRoleHomePersistentCache(key) : null);
    return cached?.value || {state:'loading'};
  });
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    if(role!=='control'&&role!=='business')return;
    const key=roleHomeKey(role);
    const invalidate=()=>{setReload(x=>x+1)};
    const authChanged=()=>{if(roleHomeKey(role)!==key){roleHomeCache.delete(key);removeRoleHomePersistentCache(key);setFeed({state:'loading'});}setReload(x=>x+1);};
    const complianceReady=event=>{
      const currentKey=roleHomeKey(role);
      if(role!=='business'||event.detail?.identity!==currentKey)return;
      setFeed(current=>{
        if(current.state!=='ready')return current;
        const updated={...current,complianceIssues:Array.isArray(event.detail.complianceIssues)?event.detail.complianceIssues:[],compliancePending:false,complianceError:!!event.detail.complianceError};
        roleHomeCache.set(currentKey,{at:Date.now(),value:updated});
        writeRoleHomePersistentCache(currentKey,updated);
        return updated;
      });
    };
    window.addEventListener('nargis-data-cache-invalidated',invalidate);
    window.addEventListener('nargis-auth-changed',authChanged);
    window.addEventListener('nargis-business-compliance-ready',complianceReady);
    return()=>{window.removeEventListener('nargis-data-cache-invalidated',invalidate);window.removeEventListener('nargis-auth-changed',authChanged);window.removeEventListener('nargis-business-compliance-ready',complianceReady)};
  },[role]);
  useEffect(()=>{
    if(!active||!ready)return;
    const key=roleHomeKey(role),cached=roleHomeCache.get(key)||(role==='business'?readRoleHomePersistentCache(key):null);
    if(typeof window.nargisRoleHomeFeed!=='function'&&!(role==='business'&&window.nargisBusinessPreviewDemo===true)){setFeed({state:'error'});return;}
    if(cached){roleHomeCache.set(key,cached);setFeed(cached.value);}else setFeed({state:'loading'});
    if(role==='business'&&roleHomePrefetched.has(key)&&cached){roleHomePrefetched.delete(key);return;}
    let cancelled=false,timer;const requestId=++roleHomeRequestSequence;roleHomeRequestIds.set(key,requestId);const controller=new AbortController();
    const refreshTask=window.nargisRefreshTaskStarted?.();
    const timeoutMs=isAdminReview?ADMIN_REVIEW_TIMEOUT_MS:ROLE_HOME_TIMEOUT_MS;
    const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error('FEED_TIMEOUT'));},timeoutMs);});
    const feedRequest=role==='business'?requestRoleHomeFeed(role,controller.signal):Promise.resolve().then(()=>window.nargisRoleHomeFeed(role,{signal:controller.signal}));
    Promise.race([feedRequest,timeout]).then(result=>{
      if(role==='business')roleHomePrefetched.delete(key);
      if((role==='control'||role==='business')&&roleHomeRequestIds.get(key)===requestId&&roleHomeKey(role)===key&&result?.state==='ready'){roleHomeCache.set(key,{at:Date.now(),value:result});if(role==='business')writeRoleHomePersistentCache(key,result);}
      if(!cancelled&&roleHomeKey(role)===key&&roleHomeRequestIds.get(key)===requestId)window.nargisStageRefresh?.(()=>setFeed(result));
    }).catch(error=>{
      if(cancelled||error?.name==='AbortError'||error?.code==='NARGIS_ABORTED')return;
      window.nargisRefreshError?.();
      if(!cancelled&&roleHomeKey(role)===key&&roleHomeRequestIds.get(key)===requestId&&!cached){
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
        window.nargisStageRefresh?.(()=>setFeed({state:'error',message}));
      }
    }).finally(()=>{clearTimeout(timer);if(refreshTask)window.nargisRefreshTaskDone?.(refreshTask);});
    return()=>{cancelled=true;clearTimeout(timer);controller.abort();};
  },[role,active,ready,reload,isAdminReview]);
  return {feed,retry:()=>{if(role==='control'||role==='business'){clearRoleHomeMemoryCache();if(role==='business')removeRoleHomePersistentCache(roleHomeKey(role));}setReload(x=>x+1);}};
}

export {useRoleHomeFeed};
