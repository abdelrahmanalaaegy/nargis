import { useEffect, useRef, useState } from 'react';
import {origins} from './navigation-core.jsx';
import {SmartPlacement,useSmartPlacements} from './smart-ads-ui.jsx';
import {useRatingSummaries,RatingStars,RatingPanel} from './ratings.jsx';
import {ListingPhoto} from './listing-photo-v5.jsx';
import {primeListingDetail} from './listing-detail-prefetch.js';
import {useResidentFavoriteState,getResidentStoreCard,rememberResidentStoreCard} from './resident-catalog-shared.jsx';
import {ResidentImageViewer} from './resident-image-viewer.jsx';
import './resident-related-cards.css';

function BackLink({fallback='#home'}){return <a className="form-back" href={origins.get(location.hash)||fallback}>‹ رجوع</a>}

const publicSocialLabels={facebook:'Facebook',instagram:'Instagram',tiktok:'TikTok',youtube:'YouTube',website:'الموقع الإلكتروني',whatsapp_group:'جروب واتساب'};
const publicSocialHosts={facebook:['facebook.com','fb.com'],instagram:['instagram.com'],tiktok:['tiktok.com'],youtube:['youtube.com','youtu.be'],whatsapp_group:['chat.whatsapp.com']};
function visibleBusinessSocialLinks(value){
 const source=value&&typeof value==='object'&&!Array.isArray(value)?value:{};
 return Object.keys(publicSocialLabels).flatMap(key=>{
  const raw=source[key];if(typeof raw!=='string'||raw.length>300)return [];
  try{const url=new URL(raw);if(url.protocol!=='https:'||url.username||url.password)return [];
   if(key==='whatsapp_group'){if(url.hostname!=='chat.whatsapp.com')return [];}else if(key!=='website'&&!publicSocialHosts[key].some(host=>url.hostname===host||url.hostname.endsWith('.'+host)))return [];
   return [{key,label:publicSocialLabels[key],href:url.href}];
  }catch{return [];}
 });
}
const residentStoreDataCache=new Map(),residentStoreInflight=new Map(),residentStoreLoadedCoverSources=new Set();
const RESIDENT_STORE_DATA_CACHE_TTL_MS=120000,RESIDENT_STORE_DATA_CACHE_MAX=12;
const residentStoreCacheEndpoints=new Set(['/rest/v1/businesses','/rest/v1/catalog_items','/rest/v1/offers','/rest/v1/entity_photos','/rest/v1/business_availability','/rest/v1/listing_photos_v5']);
function residentStoreCacheKey(id,itemPage,offerPage,area){return JSON.stringify([String(id),itemPage,offerPage,area||'all']);}
function readResidentStoreData(key){const entry=residentStoreDataCache.get(key);if(!entry)return null;if(Date.now()-entry.at>=RESIDENT_STORE_DATA_CACHE_TTL_MS){residentStoreDataCache.delete(key);return null;}residentStoreDataCache.delete(key);residentStoreDataCache.set(key,entry);return entry.value;}
function rememberResidentStoreData(key,value){if(!value||value.state!=='ready'||value.extrasState!=='ready')return;residentStoreDataCache.delete(key);residentStoreDataCache.set(key,{value,at:Date.now()});while(residentStoreDataCache.size>RESIDENT_STORE_DATA_CACHE_MAX)residentStoreDataCache.delete(residentStoreDataCache.keys().next().value);}
function clearResidentStoreDataCache(event){const endpoint=String(event?.detail?.endpoint||'').split('?')[0];if(endpoint&&!residentStoreCacheEndpoints.has(endpoint))return;residentStoreDataCache.clear();residentStoreAggregateCache.clear();residentStoreLoadedCoverSources.clear();for(const task of residentStoreInflight.values())task.controller.abort();residentStoreInflight.clear();}
if(typeof window!=='undefined'){window.addEventListener('nargis-data-cache-invalidated',clearResidentStoreDataCache);window.addEventListener('nargis-auth-changed',clearResidentStoreDataCache);window.addEventListener('nargis-demo-change',clearResidentStoreDataCache);}
function appendUniqueStoreItems(previous,next){const seen=new Set((previous||[]).map(row=>String(row.id)));return [...(previous||[]),...(next||[]).filter(row=>!seen.has(String(row.id))&&seen.add(String(row.id)))];}
const residentStoreAggregateCache=new Map();
function residentStoreAggregateKey(id,area){return JSON.stringify([String(id),String(area||'all')]);}
function readResidentStoreAggregate(key){const entry=residentStoreAggregateCache.get(key);if(!entry)return null;if(Date.now()-entry.at>=RESIDENT_STORE_DATA_CACHE_TTL_MS){residentStoreAggregateCache.delete(key);return null;}residentStoreAggregateCache.delete(key);residentStoreAggregateCache.set(key,entry);return entry.value;}
function mergeResidentStorePages(previous,next){
 if(!previous||String(previous.business?.id||'')!==String(next.business?.id||''))return next;
 const previousItemPage=Number(previous.itemPage)||0,nextItemPage=Number(next.itemPage)||0,previousOfferPage=Number(previous.offerPage)||0,nextOfferPage=Number(next.offerPage)||0;
 return {...previous,...next,items:appendUniqueStoreItems(previous.items,next.items),offers:appendUniqueStoreItems(previous.offers,next.offers),itemPage:Math.max(previousItemPage,nextItemPage),offerPage:Math.max(previousOfferPage,nextOfferPage),hasMoreItems:nextItemPage>=previousItemPage?next.hasMoreItems:previous.hasMoreItems,hasMoreOffers:nextOfferPage>=previousOfferPage?next.hasMoreOffers:previous.hasMoreOffers};
}
function rememberResidentStoreAggregate(key,value){if(!value||value.state!=='ready'||value.extrasState!=='ready')return;residentStoreAggregateCache.delete(key);residentStoreAggregateCache.set(key,{value,at:Date.now()});while(residentStoreAggregateCache.size>RESIDENT_STORE_DATA_CACHE_MAX)residentStoreAggregateCache.delete(residentStoreAggregateCache.keys().next().value);}
function residentStoreCardSnapshot(card){if(!card)return null;const photo=card.photo||null,primary=photo?.card?.src?photo.card:photo;return {state:'partial',business:{id:card.id,name:card.name,description:card.description||'',category_id:card.categoryId||'',area_id:card.areaId||'',public_phone:card.publicPhone||'',social_links:{}},categoryLabel:card.category||'',areaLabel:card.area||'',items:[],offers:[],hasMoreItems:false,hasMoreOffers:false,itemPage:0,offerPage:0,photoCover:photo?.cover?.src||primary?.src||null,photoCoverLegacy:!!(photo?.cover?.legacy??primary?.legacy),extrasState:'loading'};}
function getResidentStoreTask(key,id,itemPage,offerPage,area,card){const existing=residentStoreInflight.get(key);if(existing)return existing;if(residentStoreInflight.size>=4){const first=residentStoreInflight.entries().next().value;if(first){first[1].controller.abort();residentStoreInflight.delete(first[0]);}}const controller=new AbortController(),task={controller,basePromise:null,completePromise:null};task.basePromise=Promise.resolve().then(()=>window.nargisResidentStoreData(id,itemPage,offerPage,{signal:controller.signal,card}));task.completePromise=task.basePromise.then(async data=>{if(!data||data.state!=='ready'){if(data?.state==='unavailable')residentStoreDataCache.delete(key);return data||{state:'error'};}const {loadExtras,...base}=data;const extras=typeof loadExtras==='function'?await loadExtras():{};const complete={...base,...extras,state:'ready',extrasState:'ready'};rememberResidentStoreData(key,complete);return complete;}).catch(error=>({state:'error',error})).finally(()=>{if(residentStoreInflight.get(key)===task)residentStoreInflight.delete(key);});residentStoreInflight.set(key,task);return task;}

export function createResidentStore(shared) {
  const {Icon,ApprovedBusinessPhoto,ReferenceCategoryArt,catName,areaName}=shared;
  function ResidentRelatedCard({row,index,rating,saved:storedSaved=false,favoriteState='ready',onFavoriteSaved}) {
    const [optimisticSaved,setOptimisticSaved]=useState(false),[busy,setBusy]=useState(false);
    const saved=storedSaved||optimisticSaved;
    useEffect(()=>{if(favoriteState==='loading'&&!storedSaved)setOptimisticSaved(false);},[favoriteState,storedSaved,row.id]);
    const href=`#${row.demo?'demo-store':'store'}/${encodeURIComponent(row.id)}`;
    const save=async()=>{if(busy||saved||favoriteState==='loading')return;setOptimisticSaved(true);setBusy(true);try{const status=await window.nargisSaveFavorite?.(row.id);if(status==='saved'){onFavoriteSaved?.(row.id);window.nargisSuccessV51?.('تم الحفظ في المفضلة');}else setOptimisticSaved(false);}catch{setOptimisticSaved(false);}finally{setBusy(false);}};
    return <article className="resident-related-card"><a className="resident-related-card-link" href={href} onClick={event=>{event.preventDefault();rememberResidentStoreCard(row);const scrollTop=()=>{document.scrollingElement&&(document.scrollingElement.scrollTop=0);document.documentElement.scrollTop=0;document.body.scrollTop=0;window.scrollTo({top:0,left:0,behavior:'instant'});};if(window.location.hash!==href){window.addEventListener('hashchange',()=>{scrollTop();requestAnimationFrame(()=>{scrollTop();requestAnimationFrame(scrollTop);});},{once:true});window.location.hash=href.slice(1);}scrollTop();setTimeout(scrollTop,0);}} aria-label={'عرض '+row.name}><ApprovedBusinessPhoto businessId={row.demo?'':row.id} index={index} className="resident-related-photo"/><span className="resident-related-card-copy"><b>{row.name}</b><span>{row.category}</span><RatingStars rating={rating} reserve/></span></a>{!row.demo&&<button className={'resident-related-favorite'+(saved?' saved':'')} type="button" onClick={save} disabled={busy||saved||favoriteState==='loading'} aria-busy={busy||favoriteState==='loading'} aria-label={busy?'جاري الحفظ في المفضلة':favoriteState==='loading'?'جاري التحقق من المفضلة':saved?'محفوظ في المفضلة':'حفظ '+row.name} aria-pressed={saved}><Icon name="heart" size={16}/></button>}</article>;
  }
  function StoreLoyalty({id,ready}) {
   const [data,setData]=useState({state:'loading'}),[busy,setBusy]=useState(false),[note,setNote]=useState(''),[revision,setRevision]=useState(0);
   const mounted=useRef(false);
   useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
   useEffect(()=>{const update=()=>{setData({state:'loading'});setNote('');setRevision(n=>n+1)};window.addEventListener('nargis-auth-changed',update);return()=>window.removeEventListener('nargis-auth-changed',update)},[]);
   useEffect(()=>{if(!ready)return;let stale=false;window.nargisStoreLoyalty(id).then(x=>{if(!stale)setData(x)}).catch(()=>{if(!stale)setData({state:'error'})});return()=>{stale=true}},[ready,id,revision]);
   if(data.state==='unavailable'||data.state==='loading')return null;
   const join=async()=>{if(busy)return;setBusy(true);setNote('');try{const result=await window.nargisJoinStoreLoyalty(id);if(mounted.current&&result==='joined')setRevision(n=>n+1)}catch{if(mounted.current)setNote('تعذر الانضمام. تأكد من إتاحة البرنامج وحاول مرة أخرى.')}finally{if(mounted.current)setBusy(false)}};
   return <section className="panel" data-store-loyalty="true"><h2>كارت الولاء</h2>{data.state==='error'?<><p role="status">تعذر تحميل برنامج الولاء.</p><button className="btn secondary" type="button" onClick={()=>setRevision(n=>n+1)}>حاول مرة تانية</button></>:<><p>{data.program.reward} بعد {data.program.target} أختام</p>{data.state==='joined'?<><p>رصيدك: {data.member.balance} / {data.program.target}</p><a className="btn secondary" href="#loyalty">كارتك</a></>:<button className="btn secondary" type="button" disabled={busy} onClick={join}>{busy?'جاري الانضمام…':data.state==='signed-out'?'سجل دخولك للانضمام':'انضم للولاء'}</button>}</>}{note&&<p role="status">{note}</p>}</section>;
  }
  
  function ResidentStore({active,ready,routeHash}) {
    const parts=routeHash.slice(1).split('/');
    const id=(()=>{try{return decodeURIComponent(parts[1]||'');}catch{return '__invalid__';}})();
    const itemPage=Number.isSafeInteger(Number(parts[2]))&&Number(parts[2])>=0?Math.min(Number(parts[2]),10000):0;
    const offerPage=Number.isSafeInteger(Number(parts[3]))&&Number(parts[3])>=0?Math.min(Number(parts[3]),10000):0;
    const area=document.getElementById('region')?.value||'all';
    const storeKey=residentStoreCacheKey(id,itemPage,offerPage,area);
    const cardSummary=getResidentStoreCard(id);
    const cachedInitial=readResidentStoreData(storeKey),aggregateKey=residentStoreAggregateKey(id,area),cachedAggregate=readResidentStoreAggregate(aggregateKey);
    const [result,setResult]=useState(()=>cachedAggregate||cachedInitial||residentStoreCardSnapshot(cardSummary)||{state:'loading'});
    const [relatedBusinesses,setRelatedBusinesses]=useState({state:'idle',items:[]});
    const [retry,setRetry]=useState(0),[areaVersion,setAreaVersion]=useState(0);
    useEffect(()=>{const region=document.getElementById('region');if(!region)return;const changed=()=>setAreaVersion(value=>value+1);region.addEventListener('change',changed);return()=>region.removeEventListener('change',changed);},[]);
    useEffect(()=>{const changed=event=>{const endpoint=String(event?.detail?.endpoint||'').split('?')[0];if(endpoint&&!residentStoreCacheEndpoints.has(endpoint))return;clearResidentStoreDataCache();if(active){setResult({state:'loading'});setRetry(value=>value+1);}};window.addEventListener('nargis-data-cache-invalidated',changed);window.addEventListener('nargis-auth-changed',changed);window.addEventListener('nargis-demo-change',changed);return()=>{window.removeEventListener('nargis-data-cache-invalidated',changed);window.removeEventListener('nargis-auth-changed',changed);window.removeEventListener('nargis-demo-change',changed);};},[active]);
    const [saving,setSaving]=useState(false),[notice,setNotice]=useState('');
    const [catalogKind,setCatalogKind]=useState('all');
    const [openImage,setOpenImage]=useState(null),[loadedCoverSrc,setLoadedCoverSrc]=useState(()=>residentStoreLoadedCoverSources.has(result.photoCover)?result.photoCover:''),[failedCoverSrc,setFailedCoverSrc]=useState('');
    const coverLoaded=!!result.photoCover&&loadedCoverSrc===result.photoCover,coverFailed=!!result.photoCover&&failedCoverSrc===result.photoCover;
    const coverKnownMissing=!result.photoCover&&result.extrasState==='ready';
    const ratings=useRatingSummaries(result.business?[result.business]:[],active&&ready&&result.state==='ready');
    const favoriteState=useResidentFavoriteState(result.business?[{id:result.business.id}]:[],active&&ready,result.state==='ready',false);
    const relatedRows=relatedBusinesses.items.filter(item=>String(item?.id)!==String(result.business?.id)).slice(0,10).map(item=>({...item,category:item.subcategory_name||catName(item.category_id),demo:false}));
    const relatedRatings=useRatingSummaries(relatedRows,active&&ready&&relatedBusinesses.state==='ready');
    const relatedFavoriteState=useResidentFavoriteState(relatedRows,active&&ready,relatedBusinesses.state==='ready',false);
    const saved=favoriteState.ids.has(String(id));
    useEffect(()=>{
      if(!active||!ready||typeof window.nargisResidentStoreData!=='function')return;
      let cancelled=false;
      const currentCache=readResidentStoreData(storeKey),currentAggregate=readResidentStoreAggregate(aggregateKey);
      const currentCard=getResidentStoreCard(id);
      if(currentCache||currentAggregate){setResult(currentCache||currentAggregate);return;}
      setResult(residentStoreCardSnapshot(currentCard)||{state:'loading'});
      const task=getResidentStoreTask(storeKey,id,itemPage,offerPage,area,currentCard);
      task.basePromise.then(data=>{
        if(cancelled)return;
        if(data?.state==='unavailable'){residentStoreDataCache.delete(storeKey);setResult(data);return;}
        if(data?.state!=='ready')return;
        window.nargisRecordStoreInteraction?.(id,'view');
        if(!currentCache){
          const {loadExtras,...base}=data;
          setResult(old=>mergeResidentStorePages(old.business?.id===base.business?.id?old:currentAggregate,{...base,photoCover:old.photoCover||base.photoCover||null,photoCoverLegacy:old.photoCoverLegacy||base.photoCoverLegacy||false,extrasState:'loading'}));
        }
      }).catch(error=>{if(!cancelled&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED'&&!currentCache)setResult(old=>old.business?{...old,extrasState:'error'}:{state:'error'});});
      task.completePromise.then(data=>{
        if(cancelled)return;
        if(data?.state==='unavailable'){residentStoreDataCache.delete(storeKey);setResult(data);return;}
        if(data?.state==='ready'){setResult(old=>{const merged=mergeResidentStorePages(old.business?.id===data.business?.id?old:readResidentStoreAggregate(aggregateKey),data);rememberResidentStoreAggregate(aggregateKey,merged);return merged;});if(data.items?.length||data.offers?.length)window.nargisRecordStoreInteraction?.(id,'catalog');return;}
        if(currentCache)setResult({...currentCache,refreshError:true});
        else setResult(old=>old.business?{...old,extrasState:'error',refreshError:true}:{state:'error'});
      });
      return()=>{cancelled=true;};
    },[active,ready,id,itemPage,offerPage,retry,areaVersion]);
    useEffect(()=>{
      if(!active||!ready||result.state!=='ready'||!result.business?.id||result.business.mall_place_id||typeof window.nargisResidentRelatedBusinesses!=='function'){
        setRelatedBusinesses({state:'idle',items:[]});return;
      }
      let cancelled=false;const controller=new AbortController();setRelatedBusinesses({state:'loading',items:[]});
      window.nargisResidentRelatedBusinesses(result.business.id,{signal:controller.signal}).then(items=>{
        if(!cancelled)setRelatedBusinesses({state:'ready',items:Array.isArray(items)?items:[]});
      }).catch(error=>{if(!cancelled&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED')setRelatedBusinesses({state:'error',items:[]});});
      return()=>{cancelled=true;controller.abort();};
    },[active,ready,result.state,result.business?.id,result.business?.mall_place_id,retry]);
    const detailAds=useSmartPlacements(active&&ready&&result.state==='ready',['A08'],{page:'detail',query:result.business?.name||'',category:result.business?.category_id||'',businessId:result.business?.id});
    if(!active)return null;
    const money=value=>value==null?'السعر عند التواصل':`${new Intl.NumberFormat('ar-EG',{maximumFractionDigits:2}).format(Number(value))} ج.م`;
    const pageLink=(items,offset)=>`#store/${encodeURIComponent(id)}/${items?offset:itemPage}/${items?offerPage:offset}`;
    const publicContact=window.nargisPublicContactLinks?.(result.business?.public_phone,result.business?.social_links?.whatsapp_phone);
    const socialLinks=visibleBusinessSocialLinks(result.business?.social_links);
    const contact=()=>window.nargisRecordStoreInteraction?.(id,'contact');
    const save=async()=>{if(saving||saved||favoriteState.status==='loading')return;setSaving(true);setNotice('');try{const state=await window.nargisSaveFavorite?.(id);if(state==='saved'){favoriteState.markSaved(id);window.nargisSuccessV51?.('تم الحفظ في المفضلة');}else{setNotice(state==='signed-out'?'سجّل الدخول الأول علشان تحفظ النشاط في المفضلة.':'تعذر الحفظ، حاول مرة أخرى.');}}catch{setNotice('تعذر الحفظ، حاول مرة أخرى.')}finally{setSaving(false)}};
    const share=async()=>{const url=new URL('/share/store/'+encodeURIComponent(id),location.origin).toString();try{if(navigator.share)await navigator.share({url});else if(navigator.clipboard){await navigator.clipboard.writeText(url);setNotice('تم نسخ رابط المتجر الجاهز للمشاركة.')}else setNotice('تعذرت المشاركة. انسخ الرابط من شريط العنوان.')}catch(e){if(e.name!=='AbortError')setNotice('تعذرت المشاركة. انسخ الرابط من شريط العنوان.')}};
    const visibleItems=(result.items||[]).filter(item=>catalogKind==='all'||item.kind===catalogKind);
    return <main className="resident-store">
      <BackLink fallback="#directory-ui"/>
      {result.state==='loading'?<div className="business-form-skeleton" aria-label="جاري تحميل النشاط"><i/><i/><i/></div>:null}
      {result.state==='error'?<section className="resident-empty" role="status"><b>تعذر تحميل النشاط</b><p>تحقق من الاتصال وحاول مرة أخرى.</p><button className="btn secondary" type="button" onClick={()=>setRetry(x=>x+1)}>حاول مرة تانية</button></section>:null}
      {result.state==='unavailable'?<section className="resident-empty"><b>النشاط غير متاح</b><p>قد يكون غير منشور حاليًا أو انتهت إتاحته.</p><a className="btn secondary" href="#directory-ui">العودة للاستكشاف</a></section>:null}
      {(result.state==='ready'||result.state==='partial')?<>
        <section className="resident-store-hero"><div className="commerce-store-cover">
          <div className={'resident-store-photo-stack'+(coverLoaded?' is-loaded':'')} aria-label={result.photoCover?`صورة ${result.business.name}`:'صورة النشاط'}>
            {coverFailed||coverKnownMissing?<ReferenceCategoryArt name="store" loading="eager" fetchPriority="high"/>:!coverLoaded?<span className="resident-store-photo-skeleton" aria-hidden="true"/>:null}
            {result.photoCover?<img className={'resident-store-photo'+(result.photoCoverLegacy?' resident-store-photo-legacy':'')+(coverLoaded?' is-loaded':'')} src={result.photoCover} alt={`صورة ${result.business.name}`} width="1200" height="900" loading="eager" fetchPriority="high" decoding="async" onLoad={()=>{residentStoreLoadedCoverSources.add(result.photoCover);setLoadedCoverSrc(result.photoCover);setFailedCoverSrc('');}} onError={()=>{residentStoreLoadedCoverSources.delete(result.photoCover);setLoadedCoverSrc('');setFailedCoverSrc(result.photoCover);}} role="button" tabIndex={0} aria-label="فتح صورة النشاط" onClick={()=>setOpenImage({src:result.photoCover,alt:`صورة ${result.business.name}`})} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();setOpenImage({src:result.photoCover,alt:`صورة ${result.business.name}`});}}}/>:null}{coverFailed?<span className="resident-store-photo-empty">تعذر تحميل صورة الغلاف</span>:!result.photoCover&&result.extrasState==='ready'?<span className="resident-store-photo-empty">لا توجد صورة منشورة</span>:null}
          </div><div className="commerce-store-cover-actions"><button type="button" aria-label={saving?'جاري الحفظ في المفضلة':saved?'النشاط محفوظ في المفضلة':'حفظ النشاط في المفضلة'} aria-pressed={saved} aria-busy={saving||favoriteState.status==='loading'} disabled={saving||saved||favoriteState.status==='loading'} onClick={save}><Icon name="heart" size={22}/></button><button type="button" aria-label="مشاركة النشاط" onClick={share}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-3M9 14l6 3"/></svg></button></div></div>
          <div className="resident-store-copy"><small>{result.categoryLabel||catName(result.business.category_id)} · {result.areaLabel||areaName(result.business.area_id)}</small><div className="commerce-store-title"><h1>{result.business.name}</h1><RatingStars rating={ratings[id]}/></div><p className="resident-store-description">{result.business.description}</p><div className="resident-store-meta-slot">{[result.availabilityText,result.business.public_location,result.business.hours_text].some(value=>String(value||'').trim())?<div className="resident-store-meta">{result.availabilityText?<span className="lock-availability">{result.availabilityText}</span>:null}{result.business.public_location?<span>{result.business.public_location}</span>:null}{result.business.hours_text?<span>{result.business.hours_text}</span>:null}</div>:result.extrasState==='loading'?<span className="resident-detail-slot-skeleton" aria-hidden="true"/>:null}</div><div className="resident-store-socials-slot">{socialLinks.length?<nav className="resident-store-socials" aria-label="روابط التواصل الاجتماعي">{socialLinks.map(link=><a key={link.key} href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</a>)}</nav>:result.extrasState==='loading'?<span className="resident-detail-slot-skeleton resident-detail-slot-short" aria-hidden="true"/>:null}</div>
            <div className="resident-store-actions">{publicContact?<><a className="btn" href={`tel:${publicContact.tel}`} onClick={contact}><Icon name="phone" size={18}/> {publicContact.tel}</a><a className="btn resident-whatsapp" href={`https://wa.me/${publicContact.whatsapp}`} target="_blank" rel="noopener noreferrer" onClick={contact}>واتساب</a>{publicContact.whatsappAlternate?<a className="btn resident-whatsapp" href={`https://wa.me/${publicContact.whatsappAlternate}`} target="_blank" rel="noopener noreferrer" onClick={contact}>واتساب إضافي</a>:null}</>:null}<a className="resident-store-report" href={`#report/business_id/${encodeURIComponent(id)}`}>إبلاغ</a></div>
          </div>
        {notice&&<p role="status" className="commerce-store-notice">{notice}</p>}</section>
        <section className="resident-section"><div className="resident-section-head"><div><small>معلومات منشورة من صاحب النشاط</small><h2>المنتجات والمنيو والخدمات</h2></div></div>
          {result.items.length>0&&<div className="commerce-catalog-filters" aria-label="أقسام المتجر">{[['all','كل الأقسام'],['product','منتجات'],['menu','منيو'],['service','خدمات']].filter(([kind])=>kind==='all'||result.items.some(x=>x.kind===kind)).map(([kind,label])=><button key={kind} type="button" aria-pressed={catalogKind===kind} onClick={()=>setCatalogKind(kind)}>{label}</button>)}</div>}
          {visibleItems.length?<div className="resident-store-items">{visibleItems.map(item=><article className="resident-store-item" key={item.id}><a className="resident-store-item-icon" href={`#listing/product/${item.id}`} onClick={()=>primeListingDetail('product',item.id,{id:item.id,name:item.name,description:item.description,price:item.price,kind:item.kind,business_id:id,businesses:{name:result.business?.name||''}})} aria-label={item.name}><ListingPhoto kind="product" id={item.id} alt={item.name} fallback={<ReferenceCategoryArt name={item.kind==='service'?'tools':item.kind==='menu'?'bowl':'store'}/>}/></a><div><small>{item.kind==='menu'?'منيو':item.kind==='service'?'خدمة':'منتج'}</small><h3><a href={`#listing/product/${item.id}`} onClick={()=>primeListingDetail('product',item.id,{id:item.id,name:item.name,description:item.description,price:item.price,kind:item.kind,business_id:id,businesses:{name:result.business?.name||''}})}>{item.name}</a></h3><p>{item.description}</p></div><strong>{money(item.price)}</strong></article>)}</div>:result.extrasState==='loading'?<p className="resident-load-status" role="status">جاري تحميل المنتجات والخدمات…</p>:result.extrasState==='error'?<p className="resident-load-status" role="status">تعذر تحميل تفاصيل النشاط. <button className="btn secondary" type="button" disabled={result.extrasState==='loading'} onClick={()=>setRetry(x=>x+1)}>إعادة المحاولة</button></p>:<div className="resident-empty"><b>لا توجد منتجات أو خدمات منشورة</b><p>يمكنك التواصل مع النشاط للاستفسار.</p></div>}
          {result.hasMoreItems?<div className="directory-pagination"><a className="btn" href={pageLink(true,result.itemPage+1)}>نتائج أكثر</a></div>:null}
        </section>
        <section className="resident-section"><div className="resident-section-head"><div><small>عروض حالية من النشاط</small><h2>العروض</h2></div></div>
          {result.offers.length?<div className="offers-grid">{result.offers.map(offer=><article className="offer-card" key={offer.id}><ListingPhoto kind="offer" id={offer.id} alt={offer.title} className="offer-card-photo" onOpen={src=>setOpenImage({src,alt:offer.title})} fallback={<ReferenceCategoryArt name="offer"/>}/><div className="offer-card-top"><span className="offer-tag">عرض متاح</span><Icon name="tag" size={22}/></div><h3><a href={`#listing/offer/${offer.id}`}>{offer.title}</a></h3><p>{offer.description}</p><a className="btn secondary" href={`#listing/offer/${offer.id}`}>تفاصيل العرض</a><div className="offer-prices">{offer.old_price!=null?<del>{money(offer.old_price)}</del>:null}<strong>{money(offer.price)}</strong></div><small>حتى {new Date(offer.ends_at).toLocaleDateString('ar-EG')}</small><a className="offer-report" href={`#report/offer_id/${encodeURIComponent(offer.id)}`}>إبلاغ عن العرض</a></article>)}</div>:result.extrasState==='loading'?<p className="resident-load-status" role="status">جاري تحميل العروض…</p>:result.extrasState==='error'?null:<div className="resident-empty"><b>لا توجد عروض متاحة حاليًا</b><p>تابع النشاط أو تواصل معه لمعرفة التفاصيل.</p></div>}
          {result.offerPage>0||result.hasMoreOffers?<div className="directory-pagination">{result.offerPage>0?<a className="btn secondary" href={pageLink(false,result.offerPage-1)}>السابق</a>:<span/>}{result.hasMoreOffers?<a className="btn" href={pageLink(false,result.offerPage+1)}>عرض المزيد</a>:null}</div>:null}
        </section>
        <SmartPlacement placement="A08" match={detailAds.ads.A08}/>
        <StoreLoyalty id={id} ready={ready&&result.state==='ready'}/>
        <RatingPanel business={result.business} ready={ready&&result.state==='ready'}/>
        {!result.business.mall_place_id&&relatedBusinesses.state==='ready'&&relatedRows.length>0?<section className="resident-section resident-related-section" aria-label="قد تهمك">
          <div className="resident-section-head"><div><h2>قد تهمك</h2><p>أنشطة مشابهة أو خدمات مكملة لهذا النشاط.</p></div></div>
          <div className="resident-related-grid">{relatedRows.map((row,index)=><ResidentRelatedCard key={row.id} row={row} index={index} rating={relatedRatings.values[row.id]} saved={relatedFavoriteState.ids.has(row.id)} favoriteState={relatedFavoriteState.status} onFavoriteSaved={relatedFavoriteState.markSaved}/>)}</div>
        </section>:null}
      </>:null}
      {openImage&&<ResidentImageViewer src={openImage.src} alt={openImage.alt} onClose={()=>setOpenImage(null)}/>}
    </main>;
  }
  return ResidentStore;
}
