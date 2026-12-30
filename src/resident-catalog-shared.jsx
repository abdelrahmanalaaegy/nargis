import React, { useEffect, useState } from 'react';

export const homeCategories=[
  ['food','مطاعم وأكل','food'],['grocery','بقالة وأكل','grocery'],['health','دكاترة وصيدليات','health'],['beauty','كوافير وتجميل','beauty'],['services','صنايعية وصيانة','services'],['home_services','خدمات للبيت','home_services'],['shops','محلات ومنتجات','shops'],['homebiz','شغل من البيت','homebiz'],['delivery','توصيل ونقل','delivery'],['car_services','خدمات العربيات','car_services'],['education','تعليم وحضانات','education'],['games','رياضة وخروجات','games']
];
export const homeCategorySections=Object.fromEntries(homeCategories.map(([id])=>[id,id]));

const commerceCategoryIcons={food:'🍽️',grocery:'🛒',health:'💊',beauty:'💇',services:'🛠️',home_services:'🧹',shops:'🛍️',homebiz:'🧵',delivery:'🛵',car_services:'🚗',education:'📚',games:'⚽'};
export function CommerceCategoryArt({id}){return <span aria-hidden="true" className="commerce-art commerce-art-emoji" data-category={id}>{commerceCategoryIcons[id]||'📍'}</span>;}

export function useResidentFavoriteState(rows,active,ready,demo) {
 const [snapshot,setSnapshot]=useState({key:'',ids:new Set(),status:'idle'});
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
  const changed=()=>{setSnapshot({key:'',ids:new Set(),status:'idle'});setRetry(value=>value+1);};
  const invalidated=()=>setRetry(value=>value+1);
  window.addEventListener('nargis-auth-changed',changed);
  window.addEventListener('nargis-favorites-invalidated',invalidated);
  return()=>{window.removeEventListener('nargis-auth-changed',changed);window.removeEventListener('nargis-favorites-invalidated',invalidated);};
 },[]);
 const businessIds=Array.isArray(rows)?rows.map(row=>String(row?.id||'')).filter(Boolean):[];
 const key=businessIds.join('|');
 useEffect(()=>{
  if(!active||!ready||demo||!businessIds.length){setSnapshot({key,ids:new Set(),status:'ready'});return;}
  const controller=new AbortController();
  setSnapshot(current=>({...current,key,status:'loading'}));
  const read=window.nargisFavoriteBusinessIds;
  if(typeof read!=='function'){setSnapshot({key,ids:new Set(),status:'error'});return()=>controller.abort();}
  Promise.resolve(read(businessIds,{signal:controller.signal})).then(result=>{
   if(!controller.signal.aborted)setSnapshot({key,ids:new Set(result?.ids||[]),status:result?.signedOut?'guest':'ready'});
  }).catch(error=>{
   if(!controller.signal.aborted&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED')setSnapshot({key,ids:new Set(),status:'error'});
  });
  return()=>controller.abort();
 },[key,active,ready,demo,retry]);
 const ids=snapshot.key===key?snapshot.ids:new Set();
 const status=snapshot.key===key?snapshot.status:(active&&ready?'loading':'idle');
 const markSaved=id=>setSnapshot(current=>{const next=new Set(current.key===key?current.ids:[]);next.add(String(id));return{key,ids:next,status:'ready'};});
 return {ids,status,markSaved,retry:()=>setRetry(value=>value+1)};
}

const residentStoreCardCache=new Map();
const RESIDENT_STORE_CARD_CACHE_TTL_MS=120000,RESIDENT_STORE_CARD_CACHE_MAX=32;
export function rememberResidentStoreCard(row){if(!row||row.demo||!row.id)return;const photo=window.nargisCachedApprovedBusinessPhoto?.(String(row.id))||null;const value={id:String(row.id),name:String(row.name||''),description:String(row.description||''),category:String(row.category||''),categoryId:String(row.categoryId||row.category_id||''),area:String(row.area||''),areaId:String(row.areaId||row.area_id||''),publicPhone:String(row.publicPhone||row.public_phone||''),photo};residentStoreCardCache.delete(value.id);residentStoreCardCache.set(value.id,{value,at:Date.now()});while(residentStoreCardCache.size>RESIDENT_STORE_CARD_CACHE_MAX)residentStoreCardCache.delete(residentStoreCardCache.keys().next().value);}
export function getResidentStoreCard(id){const key=String(id||''),entry=residentStoreCardCache.get(key);if(!entry)return null;if(Date.now()-entry.at>=RESIDENT_STORE_CARD_CACHE_TTL_MS){residentStoreCardCache.delete(key);return null;}residentStoreCardCache.delete(key);residentStoreCardCache.set(key,entry);return entry.value;}
if(typeof window!=='undefined')window.nargisGetResidentStoreCard=getResidentStoreCard;
function clearResidentStoreCardCache(event){const endpoint=String(event?.detail?.endpoint||'').split('?')[0];if(endpoint&&!['/rest/v1/businesses','/rest/v1/entity_photos'].includes(endpoint))return;residentStoreCardCache.clear();}
if(typeof window!=='undefined'){window.addEventListener('nargis-data-cache-invalidated',clearResidentStoreCardCache);window.addEventListener('nargis-auth-changed',clearResidentStoreCardCache);window.addEventListener('nargis-demo-change',clearResidentStoreCardCache);}

export function ResidentApprovedBusinessCard({row,index,rating,ratingState='ready',Icon,ApprovedBusinessPhoto,RatingStars,saved:storedSaved=false,favoriteState='ready',onFavoriteSaved}) {
 const [optimisticSaved,setOptimisticSaved]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const saved=storedSaved||optimisticSaved;
 useEffect(()=>{if(favoriteState==='loading'&&!storedSaved)setOptimisticSaved(false);},[favoriteState,storedSaved,row.id]);
 const href=`#${row.demo?'demo-store':'store'}/${encodeURIComponent(row.id)}`;
 const links=!row.demo?window.nargisPublicContactLinks?.(row.publicPhone):null;
 const record=()=>window.nargisRecordStoreInteraction?.(row.id,'contact');
 const save=async()=>{if(busy||saved||favoriteState==='loading')return;setOptimisticSaved(true);setBusy(true);setNotice('');try{const status=await window.nargisSaveFavorite?.(row.id);if(status==='saved'){onFavoriteSaved?.(row.id);window.nargisSuccessV51?.('تم الحفظ في المفضلة');}else{setOptimisticSaved(false);setNotice(status==='signed-out'?'سجّل الدخول الأول علشان تحفظ النشاط في المفضلة.':'تعذر الحفظ، حاول مرة أخرى.');}}catch{setOptimisticSaved(false);setNotice('تعذر الحفظ، حاول مرة أخرى.');}finally{setBusy(false);}};
 return <article className="resident-business-card lock-business-card">
  <div className="lock-card-cover"><a href={href} onClick={()=>rememberResidentStoreCard(row)} aria-label={'عرض '+row.name}><ApprovedBusinessPhoto businessId={row.demo?'':row.id} index={index} className="resident-business-photo"/></a></div>
  <a className="resident-business-copy" href={href} onClick={()=>rememberResidentStoreCard(row)}><small>{row.demo?'مثال توضيحي · ليس نشاطًا حقيقيًا':row.area}</small><b>{row.name}</b><span>{row.category}</span><RatingStars rating={rating} reserve state={ratingState}/></a>
  {(!row.demo||links)?<div className="lock-card-actions">
   {!row.demo&&<button className={'lock-favorite'+(saved?' saved':'')} type="button" onClick={save} disabled={busy||saved||favoriteState==='loading'} aria-busy={busy||favoriteState==='loading'} aria-label={busy?'جاري الحفظ في المفضلة':favoriteState==='loading'?'جاري التحقق من المفضلة':saved?'محفوظ في المفضلة':'حفظ '+row.name} aria-pressed={saved}><Icon name="heart" size={20}/></button>}
   {links?<><a href={`tel:${links.tel}`} onClick={record} aria-label={`الاتصال بـ ${row.name}`}><Icon name="phone" size={15}/> اتصال</a><a href={`https://wa.me/${links.whatsapp}`} onClick={record} target="_blank" rel="noopener noreferrer" aria-label={`مراسلة ${row.name} عبر واتساب`}>واتساب</a></>:null}
  </div>:null}
  {notice&&<small className="lock-card-notice" role="status">{notice}</small>}
 </article>;
}
