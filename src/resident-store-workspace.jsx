import React, { useEffect, useRef, useState } from 'react';
import {BackLink} from './smart-navigation.jsx';
import {SmartPlacement,useSmartPlacements} from './smart-ads-ui.jsx';
import {useRatingSummaries,RatingStars,RatingPanel} from './ratings.jsx';
import {ListingPhoto} from './listing-photo-v5.jsx';
import {primeListingDetail} from './listing-detail-prefetch.js';
import {useResidentFavoriteState,getResidentStoreCard,rememberResidentStoreCard,subscribeResidentStoreCard} from './resident-catalog-shared.jsx';
import {mergeResidentStoreResult,createResidentStoreCoverCache,createResidentStoreAggregateCache} from './resident-store-card-cache.js';
const residentStoreCoverCache=createResidentStoreCoverCache();
const residentStoreAggregateCache=createResidentStoreAggregateCache();
if(typeof window!=='undefined'){
 window.addEventListener('nargis-data-cache-invalidated',event=>{const endpoint=String(event?.detail?.endpoint||'').split('?')[0];if(!endpoint||['/rest/v1/businesses','/rest/v1/catalog_items','/rest/v1/offers','/rest/v1/entity_photos'].includes(endpoint)){residentStoreCoverCache.clear();residentStoreAggregateCache.clear();}});
 window.addEventListener('nargis-auth-changed',()=>{residentStoreCoverCache.clear();residentStoreAggregateCache.clear();});
 window.addEventListener('nargis-demo-change',()=>{residentStoreCoverCache.clear();residentStoreAggregateCache.clear();});
}
import {useResidentStoreCardSnapshot} from './use-resident-store-card-snapshot.js';
import {ResidentSquareMedia} from './resident-square-media.jsx';
import {ResidentImageViewer} from './resident-image-viewer.jsx';
import './resident-related-cards.css';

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
function residentStoreCardSnapshot(card){
 if(!card)return null;
 const photo=card.photo||null,cachedCover=residentStoreCoverCache.read(card.id);
 return {state:'partial',business:{id:card.id,name:card.name,description:card.description||'',category_id:card.categoryId||'',area_id:card.areaId||'',public_phone:card.publicPhone||'',social_links:{}},categoryLabel:card.category||'',areaLabel:card.area||'',items:[],offers:[],itemsState:'loading',offersState:'loading',hasMoreItems:false,hasMoreOffers:false,itemPage:0,offerPage:0,photoCover:cachedCover?.photoCover||null,photoCoverLegacy:!!cachedCover?.photoCoverLegacy,photoCard:cachedCover?.photoCard||photo?.src||null,photoCardLegacy:!!cachedCover?.photoCardLegacy,photoState:cachedCover?.photoState||'loading',_residentCardSnapshotPhoto:false,extrasState:'loading'};
}
function getResidentStoreCardSnapshot(id){const cached=residentStoreAggregateCache.read(id);return cached?{...cached,metadataRefreshing:true}:residentStoreCardSnapshot(getResidentStoreCard(id));}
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
    const [result,setSnapshotResult]=useResidentStoreCardSnapshot(id,{getSnapshot:getResidentStoreCardSnapshot,subscribe:subscribeResidentStoreCard});
    const setResult=next=>setSnapshotResult(previous=>{const value=typeof next==='function'?next(previous):next;return value===previous?previous:mergeResidentStoreResult(previous,value);});
    const [relatedBusinesses,setRelatedBusinesses]=useState({state:'idle',items:[]});
    const [retry,setRetry]=useState(0);
    const [saving,setSaving]=useState(false),[notice,setNotice]=useState('');
    const [catalogKind,setCatalogKind]=useState('all');
    const [descriptionExpanded,setDescriptionExpanded]=useState(false);
    const [openImage,setOpenImage]=useState(null);
    const hasStoreSnapshot=result.state==='ready'||result.state==='partial';
    const ratings=useRatingSummaries(result.business?[result.business]:[],active&&ready&&hasStoreSnapshot);
    const favoriteState=useResidentFavoriteState(result.business?[{id:result.business.id}]:[],active&&ready,hasStoreSnapshot,false);
    const relatedRows=relatedBusinesses.items.filter(item=>String(item?.id)!==String(result.business?.id)).slice(0,10).map(item=>({...item,category:item.subcategory_name||catName(item.category_id),demo:false}));
    const relatedRatings=useRatingSummaries(relatedRows,active&&ready&&relatedBusinesses.state==='ready');
    const relatedFavoriteState=useResidentFavoriteState(relatedRows,active&&ready,relatedBusinesses.state==='ready',false);
    const saved=favoriteState.ids.has(String(id));
    useEffect(()=>{
      if(!active||!ready||typeof window.nargisResidentStoreData!=='function')return;
      const cached=residentStoreAggregateCache.read(id);
      const warm=!!cached&&Number(cached.itemPage||0)===itemPage&&Number(cached.offerPage||0)===offerPage&&cached.itemsState==='ready'&&cached.offersState==='ready'&&cached.photoState!=='error';
      let cancelled=false;const controller=new AbortController();
      setSnapshotResult(cached?{...cached,metadataRefreshing:true}:residentStoreCardSnapshot(getResidentStoreCard(id))||{state:'loading'});
      window.nargisResidentStoreData(id,itemPage,offerPage,{signal:controller.signal}).then(data=>{
        if(cancelled)return;
        residentStoreAggregateCache.remember(id,{...data,metadataRefreshing:false});
        setResult(old=>old.business?.id===id?mergeResidentStoreResult(old,{...data,metadataRefreshing:false}):{...data,metadataRefreshing:false});
        if(data.photoCover)residentStoreCoverCache.remember(id,data).catch(()=>{});
        if(data.state!=='ready')return;
        window.nargisRecordStoreInteraction?.(id,'view');
        if(warm)return;
        if(typeof data.loadExtras!=='function'){setResult(old=>({...old,extrasState:'error',itemsState:'error',offersState:'error'}));return;}
        data.loadExtras({signal:controller.signal}).then(extras=>{
          if(cancelled)return;
          residentStoreAggregateCache.remember(id,extras);
          setResult(old=>{if(old.business?.id!==id)return old;return {...mergeResidentStoreResult(old,extras),extrasState:extras.extrasState||'ready',availabilityText:extras.availabilityText||old.availabilityText||''};});
          if(extras.photoCover)residentStoreCoverCache.remember(id,extras).catch(()=>{});
          else if(extras.photoState==='empty')residentStoreCoverCache.remember(id,{...extras,extrasState:extras.extrasState||'ready'});
          if(extras.items?.length||extras.offers?.length)window.nargisRecordStoreInteraction?.(id,'catalog');
        }).catch(error=>{
          if(!cancelled&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED')setResult(old=>['ready','partial'].includes(old.state)?{...old,extrasState:'error',itemsState:old.itemsState==='ready'?'ready':'error',offersState:old.offersState==='ready'?'ready':'error'}:old);
        });
      }).catch(error=>{if(!cancelled&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED')setResult(old=>['partial','ready'].includes(old.state)?{...old,refreshError:true,metadataRefreshing:false}:{state:'error'});});
      return()=>{cancelled=true;controller.abort();};
    },[active,ready,id,itemPage,offerPage,retry]);
    useEffect(()=>{
      if(!active||!ready||result.state!=='ready'||result.metadataRefreshing||!result.business?.id||result.business.mall_place_id||typeof window.nargisResidentRelatedBusinesses!=='function'){
        setRelatedBusinesses({state:'idle',items:[]});return;
      }
      let cancelled=false;const controller=new AbortController();setRelatedBusinesses({state:'loading',items:[]});
      window.nargisResidentRelatedBusinesses(result.business.id,{signal:controller.signal}).then(items=>{
        if(!cancelled)setRelatedBusinesses({state:'ready',items:Array.isArray(items)?items:[]});
      }).catch(error=>{if(!cancelled&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED')setRelatedBusinesses({state:'error',items:[]});});
      return()=>{cancelled=true;controller.abort();};
    },[active,ready,result.state,result.metadataRefreshing,result.business?.id,result.business?.mall_place_id,retry]);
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
    const coverPhoto=result.photoState==='ready'&&result.photoCover?result.photoCover:(['empty','error'].includes(result.photoState)?result.photoCard:null);
    const coverPhotoLegacy=coverPhoto&&coverPhoto===result.photoCover?!!result.photoCoverLegacy:!!result.photoCardLegacy;
    const coverPending=!coverPhoto&&(result.photoState==='loading'||!result.photoState);
    return <main className="resident-store">
      <BackLink fallback="#directory-ui"/>
      {result.state==='loading'?<div className="business-form-skeleton" aria-label="جاري تحميل النشاط"><i/><i/><i/></div>:null}
      {result.state==='error'?<section className="resident-empty" role="status"><b>تعذر تحميل النشاط</b><p>تحقق من الاتصال وحاول مرة أخرى.</p><button className="btn secondary" type="button" onClick={()=>setRetry(x=>x+1)}>حاول مرة تانية</button></section>:null}
      {result.state==='unavailable'?<section className="resident-empty"><b>النشاط غير متاح</b><p>قد يكون غير منشور حاليًا أو انتهت إتاحته.</p><a className="btn secondary" href="#directory-ui">العودة للاستكشاف</a></section>:null}
      {(result.state==='ready'||result.state==='partial')?<>
        <section className="resident-store-hero"><div className="commerce-store-cover">
          <ResidentSquareMedia className="resident-store-photo-stack">{coverPhoto?<img className={'resident-store-photo'+(coverPhotoLegacy?' resident-store-photo-legacy':'')} src={coverPhoto} alt={`صورة ${result.business.name}`} width="1200" height="1200" role="button" tabIndex={0} aria-label="فتح صورة النشاط" onError={()=>{residentStoreAggregateCache.clear(id);residentStoreCoverCache.clear();setSnapshotResult(old=>old.business?.id===id?{...old,photoCover:old.photoCover===coverPhoto?null:old.photoCover,photoCard:old.photoCard===coverPhoto?null:old.photoCard,photoState:'error'}:old);}} onClick={()=>setOpenImage({src:coverPhoto,alt:`صورة ${result.business.name}`})} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();setOpenImage({src:coverPhoto,alt:`صورة ${result.business.name}`});}}}/>:coverPending?<div className={'resident-store-photo-pending'+(result.photoState==='error'?' is-error':'')} role="status" aria-label={result.photoState==='error'?'تعذر تحميل صورة النشاط':'جاري تحميل صورة النشاط'}/>:<div className="resident-store-photo-fallback"><ReferenceCategoryArt name="store"/></div>}</ResidentSquareMedia><div className="commerce-store-cover-actions"><button type="button" aria-label={saving?'جاري الحفظ في المفضلة':saved?'النشاط محفوظ في المفضلة':'حفظ النشاط في المفضلة'} aria-pressed={saved} aria-busy={saving||favoriteState.status==='loading'} disabled={saving||saved||favoriteState.status==='loading'} onClick={save}><Icon name="heart" size={22}/></button><button type="button" aria-label="مشاركة النشاط" onClick={share}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-3M9 14l6 3"/></svg></button></div></div>
          <div className="resident-store-copy"><small>{result.categoryLabel||catName(result.business.category_id)} · {result.areaLabel||areaName(result.business.area_id)}</small><div className="commerce-store-title"><h1>{result.business.name}</h1><RatingStars rating={ratings[id]}/></div>            <div className="resident-store-actions">{publicContact?<><a className="btn" href={`tel:${publicContact.tel}`} onClick={contact}><Icon name="phone" size={18}/> {publicContact.tel}</a><a className="btn resident-whatsapp" href={`https://wa.me/${publicContact.whatsapp}`} target="_blank" rel="noopener noreferrer" onClick={contact}>واتساب</a>{publicContact.whatsappAlternate?<a className="btn resident-whatsapp" href={`https://wa.me/${publicContact.whatsappAlternate}`} target="_blank" rel="noopener noreferrer" onClick={contact}>واتساب إضافي</a>:null}</>:null}<a className="resident-store-report" href={`#report/business_id/${encodeURIComponent(id)}`}>إبلاغ</a></div><p className={'resident-store-description'+(descriptionExpanded?' is-expanded':'')}>{result.business.description|| (result.extrasState==='loading'?<span className="resident-store-description-skeleton" aria-hidden="true"/>:null)}</p>{String(result.business.description||'').length>110?<button className="resident-store-description-toggle" type="button" aria-expanded={descriptionExpanded} onClick={()=>setDescriptionExpanded(value=>!value)}>{descriptionExpanded?'عرض أقل':'عرض المزيد'}</button>:null}{[result.availabilityText,result.business.public_location,result.business.hours_text].some(value=>String(value||'').trim())||result.extrasState==='loading'?<div className="resident-store-meta">{result.availabilityText?<span className="lock-availability">{result.availabilityText}</span>:null}{result.business.public_location?<span>{result.business.public_location}</span>:null}{result.business.hours_text?<span>{result.business.hours_text}</span>:null}{![result.availabilityText,result.business.public_location,result.business.hours_text].some(value=>String(value||'').trim())&&result.extrasState==='loading'?<span className="resident-store-meta-skeleton" aria-hidden="true"/>:null}</div>:null}{socialLinks.length?<nav className="resident-store-socials" aria-label="روابط التواصل الاجتماعي">{socialLinks.map(link=><a key={link.key} href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</a>)}</nav>:null}

          </div>
        {notice&&<p role="status" className="commerce-store-notice">{notice}</p>}</section>
        <section className="resident-section"><div className="resident-section-head"><div><small>معلومات منشورة من صاحب النشاط</small><h2>المنتجات والمنيو والخدمات</h2></div></div>
          {result.items.length>0&&<div className="commerce-catalog-filters" aria-label="أقسام المتجر">{[['all','كل الأقسام'],['product','منتجات'],['menu','منيو'],['service','خدمات']].filter(([kind])=>kind==='all'||result.items.some(x=>x.kind===kind)).map(([kind,label])=><button key={kind} type="button" aria-pressed={catalogKind===kind} onClick={()=>setCatalogKind(kind)}>{label}</button>)}</div>}
          {visibleItems.length?<div className="resident-store-items">{visibleItems.map(item=><article className="resident-store-item" key={item.id}><a className="resident-store-item-icon" href={`#listing/product/${item.id}`} onClick={()=>primeListingDetail('product',item.id,{id:item.id,name:item.name,description:item.description,price:item.price,kind:item.kind,business_id:id,businesses:{name:result.business?.name||''}})} aria-label={item.name}><ListingPhoto kind="product" id={item.id} alt={item.name} fallback={<ReferenceCategoryArt name={item.kind==='service'?'tools':item.kind==='menu'?'bowl':'store'}/>}/></a><div><small>{item.kind==='menu'?'منيو':item.kind==='service'?'خدمة':'منتج'}</small><h3><a href={`#listing/product/${item.id}`} onClick={()=>primeListingDetail('product',item.id,{id:item.id,name:item.name,description:item.description,price:item.price,kind:item.kind,business_id:id,businesses:{name:result.business?.name||''}})}>{item.name}</a></h3><p>{item.description}</p></div><strong>{money(item.price)}</strong></article>)}</div>:(result.itemsState||result.extrasState)==='loading'?<p className="resident-load-status" role="status">جاري تحميل المنتجات والخدمات…</p>:(result.itemsState||result.extrasState)==='error'?<p className="resident-load-status" role="status">تعذر تحميل المنتجات والخدمات. <button className="btn secondary" type="button" disabled={result.extrasState==='loading'} onClick={()=>setRetry(x=>x+1)}>إعادة المحاولة</button></p>:<div className="resident-empty"><b>لا توجد منتجات أو خدمات منشورة</b><p>يمكنك التواصل مع النشاط للاستفسار.</p></div>}
          {result.itemPage>0||result.hasMoreItems?<div className="directory-pagination">{result.itemPage>0?<a className="btn secondary" href={pageLink(true,result.itemPage-1)}>السابق</a>:<span/>}{result.hasMoreItems?<a className="btn" href={pageLink(true,result.itemPage+1)}>عرض المزيد</a>:null}</div>:null}
        </section>
        <section className="resident-section"><div className="resident-section-head"><div><small>عروض حالية من النشاط</small><h2>العروض</h2></div></div>
          {result.offers.length?<div className="offers-grid">{result.offers.map(offer=><article className="offer-card" key={offer.id}><ListingPhoto kind="offer" id={offer.id} alt={offer.title} className="offer-card-photo" onOpen={src=>setOpenImage({src,alt:offer.title})} fallback={<ReferenceCategoryArt name="offer"/>}/><div className="offer-card-top"><span className="offer-tag">عرض متاح</span><Icon name="tag" size={22}/></div><h3><a href={`#listing/offer/${offer.id}`}>{offer.title}</a></h3><p>{offer.description}</p><div className="offer-card-actions"><a className="btn secondary" href={`#listing/offer/${offer.id}`}>تفاصيل العرض</a><a className="offer-report" href={`#report/offer_id/${encodeURIComponent(offer.id)}`}>إبلاغ عن العرض</a></div><div className="offer-prices">{offer.old_price!=null?<del>{money(offer.old_price)}</del>:null}<strong>{money(offer.price)}</strong></div><small>حتى {new Date(offer.ends_at).toLocaleDateString('ar-EG')}</small></article>)}</div>:(result.offersState||result.extrasState)==='loading'?<p className="resident-load-status" role="status">جاري تحميل العروض…</p>:(result.offersState||result.extrasState)==='error'?<p className="resident-load-status" role="status">تعذر تحميل العروض. <button className="btn secondary" type="button" onClick={()=>setRetry(x=>x+1)}>إعادة المحاولة</button></p>:<div className="resident-empty"><b>لا توجد عروض متاحة حاليًا</b><p>تابع النشاط أو تواصل معه لمعرفة التفاصيل.</p></div>}
          {result.offerPage>0||result.hasMoreOffers?<div className="directory-pagination">{result.offerPage>0?<a className="btn secondary" href={pageLink(false,result.offerPage-1)}>السابق</a>:<span/>}{result.hasMoreOffers?<a className="btn" href={pageLink(false,result.offerPage+1)}>عرض المزيد</a>:null}</div>:null}
        </section>
        <SmartPlacement placement="A08" match={detailAds.ads.A08}/>
        <StoreLoyalty id={id} ready={ready}/>
        <RatingPanel business={result.business} ready={ready}/>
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
