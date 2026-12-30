import React, { useEffect, useState } from 'react';
import {SmartPlacement,useSmartPlacements} from './smart-ads-ui.jsx';
import {ListingPhoto} from './listing-photo-v5.jsx';
import {primeListingDetail} from './listing-detail-prefetch.js';

const residentOffersResultCache=new Map(),residentOffersSessionCache=new Map();
const RESIDENT_OFFERS_SESSION_TTL_MS=120000;
function readResidentOffersSession(area){const key=String(area||'all'),entry=residentOffersSessionCache.get(key);if(!entry)return null;if(Date.now()-entry.at>=RESIDENT_OFFERS_SESSION_TTL_MS){residentOffersSessionCache.delete(key);return null;}return entry.value;}
function rememberResidentOffersSession(area,value){if(!value||value.feed?.state!=='ready'||value.feed.disabled)return;const key=String(area||'all');residentOffersSessionCache.delete(key);residentOffersSessionCache.set(key,{value,at:Date.now()});while(residentOffersSessionCache.size>8)residentOffersSessionCache.delete(residentOffersSessionCache.keys().next().value);}
const RESIDENT_OFFERS_CACHE_TTL_MS=60000,RESIDENT_OFFERS_CACHE_MAX=12;
function residentOffersCacheKey(query,category,page,area){
  return JSON.stringify([String(query||'').trim(),String(category||''),Number(page)||0,String(area||'all')]);
}
function residentOffersScopeKey(query,category,area){return JSON.stringify([String(query||'').trim(),String(category||''),String(area||'all')]);}
function appendUniqueOffers(previous,next){const seen=new Set((previous||[]).map(row=>String(row.id)));return [...(previous||[]),...(next||[]).filter(row=>!seen.has(String(row.id))&&seen.add(String(row.id)))];}
function readResidentOffersResult(key){
  const entry=residentOffersResultCache.get(key);
  if(!entry)return null;
  if(Date.now()-entry.at>=RESIDENT_OFFERS_CACHE_TTL_MS){residentOffersResultCache.delete(key);return null;}
  residentOffersResultCache.delete(key);residentOffersResultCache.set(key,entry);
  return entry.feed;
}
function rememberResidentOffersResult(key,feed){
  if(!feed||feed.state!=='ready'||feed.disabled)return;
  residentOffersResultCache.delete(key);
  residentOffersResultCache.set(key,{feed,at:Date.now()});
  while(residentOffersResultCache.size>RESIDENT_OFFERS_CACHE_MAX)residentOffersResultCache.delete(residentOffersResultCache.keys().next().value);
}

export function createResidentOffers(shared) {
  const {Icon,ContentSkeleton,ReferenceCategoryArt}=shared;
  function ResidentOffers({active,ready}) {
    const initialArea=document.getElementById('region')?.value||'all';
    const restoredSession=readResidentOffersSession(initialArea);
    const [query,setQuery]=useState(()=>restoredSession?.query||''),[cat,setCat]=useState(()=>restoredSession?.cat||''),[page,setPage]=useState(()=>Number(restoredSession?.page)||0);
    const [offerCategories,setOfferCategories]=useState([]);
    const [areaVersion,setAreaVersion]=useState(0);
    const initialCacheKey=residentOffersCacheKey(query,cat,page,initialArea);
    const [feed,setFeed]=useState(()=>restoredSession?.feed||readResidentOffersResult(initialCacheKey)||{state:'loading',offers:[],demo:false,requestKey:initialCacheKey});
    const [refresh,setRefresh]=useState(0);
    const lastSuccessfulLoad=React.useRef(0);
    const lastResumeRefresh=React.useRef(0);
    useEffect(()=>{const area=document.getElementById('region')?.value||'all';if(feed.state==='ready'&&feed.scopeKey===residentOffersScopeKey(query,cat,area))rememberResidentOffersSession(area,{query,cat,page,feed});},[query,cat,page,feed]);
    useEffect(()=>{
      const changed=()=>{residentOffersResultCache.clear();residentOffersSessionCache.clear();setRefresh(x=>x+1);};
      const refreshOnResume=()=>{
        const now=Date.now(),cooldown=lastSuccessfulLoad.current?60000:15000;
        if(now-lastSuccessfulLoad.current<cooldown||now-lastResumeRefresh.current<1000)return;
        lastResumeRefresh.current=now;
        setRefresh(x=>x+1);
      };
      const visible=()=>{if(document.visibilityState==='visible')refreshOnResume();};
      window.addEventListener('nargis-demo-change',changed);
      window.addEventListener('focus',refreshOnResume);
      document.addEventListener('visibilitychange',visible);
      return()=>{window.removeEventListener('nargis-demo-change',changed);window.removeEventListener('focus',refreshOnResume);document.removeEventListener('visibilitychange',visible);};
    },[]);
    useEffect(()=>{const region=document.getElementById('region');if(!region)return;const changed=()=>{setPage(0);setAreaVersion(x=>x+1);};region.addEventListener('change',changed);return()=>region.removeEventListener('change',changed);},[]);
    useEffect(()=>{
      const endpoints=new Set(['/rest/v1/offers','/rest/v1/businesses','/rest/v1/catalog_items','/rest/v1/app_sections','/rest/v1/rpc/admin_set_app_section_visibility','/rest/v1/rpc/merchant_soft_delete_business','/rest/v1/rpc/merchant_restore_business','/rest/v1/rpc/set_business_control_v1']);
      const invalidate=event=>{
        const endpoint=String(event?.detail?.endpoint||'').split('?')[0];
        if(!endpoint||endpoints.has(endpoint)){residentOffersResultCache.clear();residentOffersSessionCache.clear();setPage(0);setRefresh(value=>value+1);}
      };
      window.addEventListener('nargis-data-cache-invalidated',invalidate);
      return()=>window.removeEventListener('nargis-data-cache-invalidated',invalidate);
    },[]);
    useEffect(()=>{if(!active||!ready)return;const controller=new AbortController();const refreshTask=window.nargisRefreshTaskStarted?.();Promise.resolve().then(()=>window.nargisOfferCategories?.({signal:controller.signal})||[]).then(rows=>{if(!controller.signal.aborted)window.nargisStageRefresh?.(()=>setOfferCategories(Array.isArray(rows)?rows:[]));}).catch(error=>{if(!controller.signal.aborted)window.nargisRefreshError?.();}).finally(()=>{if(refreshTask)window.nargisRefreshTaskDone?.(refreshTask);});return()=>controller.abort();},[active,ready,refresh]);
    useEffect(()=>{
      if(!active||!ready||typeof window.nargisOffersFeed!=='function')return;
      const area=document.getElementById('region')?.value||'all';
      const requestKey=residentOffersCacheKey(query,cat,page,area),scopeKey=residentOffersScopeKey(query,cat,area);
      const cached=readResidentOffersResult(requestKey);
      const controller=new AbortController();
      setFeed(old=>{if(cached){const same=old.state==='ready'&&old.scopeKey===scopeKey;return {...cached,offers:same?appendUniqueOffers(old.offers,cached.offers):cached.offers,scopeKey,page:same?Math.max(Number(old.page)||0,page):page,hasMore:same&&page<Number(old.page||0)?old.hasMore:cached.hasMore,requestKey,loadingMore:false};}if(old.state==='ready'&&old.requestKey===requestKey)return old;if(old.state==='ready'&&old.scopeKey===scopeKey)return {...old,requestKey,loadingMore:page>Number(old.page||0)};return {state:'loading',offers:[],demo:false,requestKey,scopeKey,page,loadingMore:false};});
      const timer=setTimeout(()=>{const refreshTask=window.nargisRefreshTaskStarted?.();window.nargisOffersFeed({q:query,cat,page,signal:controller.signal}).then(data=>{if(!controller.signal.aborted)window.nargisStageRefresh?.(()=>{lastSuccessfulLoad.current=Date.now();const pageFeed={state:'ready',...data,requestKey,scopeKey,page};rememberResidentOffersResult(requestKey,pageFeed);setFeed(old=>{const same=old.state==='ready'&&old.scopeKey===scopeKey;return same?{...pageFeed,offers:appendUniqueOffers(old.offers,pageFeed.offers),page:Math.max(Number(old.page)||0,page),hasMore:page<Number(old.page||0)?old.hasMore:pageFeed.hasMore,loadingMore:false}:{...pageFeed,loadingMore:false};});});})
        .catch(()=>{if(!controller.signal.aborted){window.nargisStageRefresh?.(()=>setFeed(old=>{if(old.state==='ready'&&old.scopeKey===scopeKey)return {...old,loadingMore:false,loadMoreError:page>Number(old.page||0)};if(old.state==='ready'&&old.requestKey===requestKey)return old;return {state:'error',offers:[],demo:false,requestKey,scopeKey,page};}));window.nargisRefreshError?.();}}).finally(()=>{if(refreshTask)window.nargisRefreshTaskDone?.(refreshTask);});},query?180:0);
      return()=>{clearTimeout(timer);controller.abort();};
    },[active,ready,refresh,areaVersion,query,cat,page]);
    const offerAds=useSmartPlacements(active&&ready,['A06'],{page:'offers',query,category:cat});
    const primeOffer=offer=>{if(!feed.demo)primeListingDetail('offer',offer.id,{id:offer.id,title:offer.title,description:offer.description,price:offer.price,old_price:offer.oldPrice,business_id:offer.businessId,businesses:{name:offer.business},kind:'offer'});};
    if(!active||feed.state==='ready'&&feed.disabled)return null;
    const money=value=>value==null?'السعر عند التواصل':`${new Intl.NumberFormat('ar-EG',{maximumFractionDigits:2}).format(Number(value))} ج.م`;
    return <div className="resident-offers">
      <section className="offers-heading"><div><h1>العروض</h1><p>عروض وخصومات من محلات منطقتك</p></div><span><Icon name="tag" size={26}/></span></section>
      <form className="directory-search" role="search" onSubmit={e=>{e.preventDefault();setRefresh(x=>x+1)}}><Icon name="search" size={21}/><input type="search" maxLength={80} aria-label="ابحث في العروض" placeholder="ابحث عن عرض أو منتج" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/></form>
      <div className="commerce-offer-filters" aria-label="تصنيف العروض">{[{id:'',label:'الكل'},...offerCategories].map(x=><button key={x.id} type="button" aria-pressed={cat===x.id} onClick={()=>{setCat(x.id);setPage(0)}}><Icon name={x.id==='services'?'wrench':x.id==='shops'?'shop':'tag'} size={21}/><span>{x.label}</span></button>)}</div>
      {feed.state==='ready'&&!feed.demo&&<SmartPlacement placement="A06" match={offerAds.ads.A06} reserve={offerAds.state==='loading'}/>}
      {feed.state==='loading'?<div className="offers-grid" role="status" aria-label="جاري تحميل العروض">{[0,1,2].map(i=><ContentSkeleton key={i} kind="offer"/>)}</div>:null}
      {feed.state==='error'?<section className="role-home-message" role="status"><b>تعذر تحميل العروض</b><p>تحقق من الاتصال وحاول مرة أخرى.</p><button type="button" className="btn secondary" onClick={()=>setRefresh(x=>x+1)}>حاول مرة تانية</button></section>:null}
      {feed.state==='ready'&&feed.offers.length?<><div className="resident-section-head"><h2>{feed.demo?'أمثلة توضيحية فقط':'أحدث العروض في منطقتك'}</h2></div><div className="offers-grid">{feed.offers.map((offer,index)=><article className="offer-card" key={`${feed.demo?'demo-':''}${offer.id}`}><a href={offer.url} onClick={()=>primeOffer(offer)} aria-label={offer.title}><ListingPhoto kind="offer" id={feed.demo?'':offer.id} alt={offer.title} className="offer-card-photo" fallback={<ReferenceCategoryArt name="offer"/>}/></a><div className="offer-card-content"><div className="offer-card-top"><span className="offer-tag">{feed.demo?'مثال توضيحي':Number(offer.oldPrice)>Number(offer.price)&&offer.price!=null&&Number(offer.price)>=0?`خصم ${Math.round((1-Number(offer.price)/Number(offer.oldPrice))*100)}%`:'عرض متاح'}</span><Icon name="tag" size={22}/></div><h2><a href={offer.url} onClick={()=>primeOffer(offer)}>{offer.title}</a></h2><p>{offer.description}</p><div className="offer-card-business"><span><Icon name="shop" size={17}/></span><b>{offer.business}</b><small>{offer.area}</small></div><div className="offer-prices">{offer.oldPrice!=null?<del>{money(offer.oldPrice)}</del>:null}<strong>{money(offer.price)}</strong></div>{offer.untilSoldOut?<small className="commerce-offer-expiry">حتى نفاد الكمية</small>:offer.endsAt&&Number.isFinite(Date.parse(offer.endsAt))?<small className="commerce-offer-expiry">حتى {new Date(offer.endsAt).toLocaleDateString('ar-EG')}</small>:null}<div className="offer-card-actions"><a className="btn" href={offer.url} onClick={()=>primeOffer(offer)}>تفاصيل العرض</a>{offer.report?<a className="offer-report" href={offer.report}>إبلاغ عن العرض</a>:null}</div></div></article>)}</div></>:null}
      {feed.state==='ready'&&feed.loadMoreError?<p className="directory-refresh-status" role="status">تعذر تحميل نتائج أكثر. <button type="button" className="btn secondary" onClick={()=>setRefresh(x=>x+1)}>حاول مرة تانية</button></p>:null}
      {feed.state==='ready'&&feed.hasMore&&page<100?<div className="directory-pagination"><button className="btn" type="button" disabled={!!feed.loadingMore} onClick={()=>setPage(x=>x+1)}>{feed.loadingMore?'جاري تحميل نتائج أكثر…':'نتائج أكثر'}</button></div>:null}
      {feed.state==='ready'&&!feed.offers.length?<section className="resident-empty"><b>مفيش عروض متاحة حاليًا</b><p>ارجع لاحقًا أو استكشف الأنشطة المنشورة في منطقتك.</p><a href="#directory-ui" className="btn secondary">استكشف الأنشطة</a></section>:null}
    </div>;
  }
  return ResidentOffers;
}
