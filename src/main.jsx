import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import './styles.css';
import '../style.css';
import '../reference-ui.css';
import '../video-ui02.css';
import '../video-ui03.css';
import '../video-ui05.css';
import './vibrant-v2.css';


import './role-experiences-v2.css';
import './visual-lock.css';
import './visual-lock-inner.css';

import {HomeAds,ListingDetail,installNavigation,BackLink} from './smart-navigation.jsx';
import {SmartPlacement,useSmartPlacements,installSmartCommunityAds,recordSearchInterest} from './smart-ads-ui.jsx';
import './smart-navigation.css';
import './commerce-v4.css';
import {ListingPhoto,ListingPhotoEditor} from './listing-photo-v5.jsx';
import {useRatingSummaries,RatingStars,RatingPanel} from './ratings.jsx';
// Each restricted route imports only its own UI when it is actually opened.
const AdminAds=React.lazy(()=>import('./ads-admin.jsx').then(m=>({default:m.AdminAds})));
const MerchantGrowth=React.lazy(()=>import('./growth-v1.jsx').then(m=>({default:m.MerchantGrowth})));
const GrowthAdmin=React.lazy(()=>import('./growth-admin.jsx').then(m=>({default:m.GrowthAdmin})));
const BroadcastAdmin=React.lazy(()=>import('./broadcast-admin.jsx').then(m=>({default:m.BroadcastAdmin})));
const RatingFeedback=React.lazy(()=>import('./rating-feedback.jsx').then(m=>({default:m.RatingFeedback})));
class RouteChunkBoundary extends React.Component {
  constructor(props){super(props);this.state={failed:false};}
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?<main className="smart-page"><section className="resident-empty"><h2>تعذر تحميل الصفحة</h2><p>تحقق من الاتصال ثم حاول مرة أخرى.</p><button className="btn secondary" type="button" onClick={()=>location.reload()}>إعادة المحاولة</button></section></main>:this.props.children;}
}
function LazyRoute({children}){return <RouteChunkBoundary><React.Suspense fallback={<main className="smart-page" aria-busy="true"><section className="resident-empty" role="status">جاري التحميل…</section></main>}>{children}</React.Suspense></RouteChunkBoundary>;}
installNavigation();
installSmartCommunityAds();

window.nargisReactShell = true;

const applications = {
  resident: { name: 'النرجس', tagline: 'مجتمع أقرب، يوم أجمل', logo: 'assets/brand/resident-full.svg', icon: 'assets/brand/resident-install-v2-192.png', start: 'home', nav: [['#home','الرئيسية','home'],['#directory-ui','استكشف','search'],['#publish','انشر','plus'],['#favorites','المفضلة','heart'],['#account','حسابي','user']] },
  business: { name: 'النرجس بيزنس', tagline: 'نشاطك أقرب لجيرانك', logo: 'assets/brand/business-full.svg', icon: 'assets/brand/business-install-v2-192.png', start: 'mine', nav: [['#mine','نشاطي','shop'],['#business/new','أضف نشاطًا','plus'],['#account','حسابي','user']] },
  control: { name: 'إدارة النرجس', tagline: 'إشراف واضح وقرارات موثقة', logo: 'assets/brand/control-full.svg', icon: 'assets/brand/control-install-v2-192.png', start: 'admin-center', nav: [['#admin-center','المراجعات','check'],['#admin-accounts/0','الحسابات','user'],['#audit-log','سجل القرارات','list'],['#account','حسابي','user']] }
};
const iconPaths = {
  home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-7h6v7"/></>,
  search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8-7.6a5.5 5.5 0 0 0 .8-8.8z"/>,
  user: <><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
  shop: <><path d="M3 9 6 3h12l3 6v3a3 3 0 0 1-4.5 2.6A3 3 0 0 1 12 14a3 3 0 0 1-4.5.6A3 3 0 0 1 3 12z"/><path d="M5 15v6h14v-6M10 21v-6h4v6"/></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
  check: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m9 12 2 2 4-4"/></>,
  list: <><path d="M9 6h12M9 12h12M9 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/></>,
  filter: <><path d="M3 6h18M6 12h12M10 18h4"/><circle cx="7" cy="6" r="2" fill="white"/><circle cx="16" cy="12" r="2" fill="white"/></>,
  menu: <path d="M4 6h16M4 12h16M4 18h16"/>,
  cup: <><path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10h2a3 3 0 1 1 0 6h-2M7 3v2m5-2v2"/></>,
  tag: <><path d="M20 13 11 4H4v7l9 9a2 2 0 0 0 3 0l4-4a2 2 0 0 0 0-3z"/><circle cx="8.5" cy="8.5" r="1"/></>,
  wrench: <path d="M14 6a5 5 0 0 0-6 6l-5 5 4 4 5-5a5 5 0 0 0 6-6l-3 3-4-4z"/>,
  phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.2 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.79.62 2.65a2 2 0 0 1-.45 2.11L8 9.76a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.86.29 1.75.5 2.65.62a2 2 0 0 1 1.97 2.26z"/>
};
function Icon({name,size=23}) { return <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{iconPaths[name]||iconPaths.list}</svg>; }
function selectedNav(role,hash) {
  const page=String(hash||'').replace(/^#/,'').split('/')[0];
  if(role==='resident'){
    if(page==='home')return '#home';
    if(['publish','new-post'].includes(page))return '#publish';
    if(page==='favorites')return '#favorites';
    if(['account','recover','reset-password','auth-return','my-reports','account-export','loyalty','loyalty-history','my-groups','activity','account-requests','my-posts','my-appeals'].includes(page))return '#account';
    return '#directory-ui';
  }
  if(role==='business'){
    if(page==='notices')return '#notices';
    if(page==='business'&&String(hash).startsWith('#business/new'))return '#business/new';
    if(['account','recover','reset-password','auth-return'].includes(page))return '#account';
    return '#mine';
  }
  if(page==='admin-accounts')return '#admin-accounts/0';
  if(page==='audit-log')return '#audit-log';
  if(['account','recover','reset-password','auth-return'].includes(page))return '#account';
  return '#admin-center';
}
const homeCategories=[
  ['restaurants','مطاعم','coffee'],['market','سوبر ماركت','basket'],['pharmacy','صيدليات','store'],['fitness','جيم','tools'],['services','خدمات منزلية','tools'],['men-salon','كوافير رجالي','store'],['women-salon','كوافير حريمي','store'],['nursery','حضانة','request'],['games','الألعاب','store'],['car_services','خدمات السيارات','tools']
];
const homeCategorySections={restaurants:'shops',market:'shops',pharmacy:'shops',fitness:'services',services:'services','men-salon':'services','women-salon':'services',nursery:'education',games:'games',car_services:'car_services'};
const referenceArt='assets/visual-lock/';
function BrandLock({role,large=false}) {
 const app=applications[role];
 return role==='resident'?<img className={large?'lock-logo-large':'video-header-mark app-full-logo lock-logo'} src={referenceArt+'resident-logo.webp'} alt={app.name} width="182" height="88"/>:<span className={'lock-role-brand lock-'+role+(large?' large':'')}><img src={referenceArt+role+'-symbol.webp'} alt="" width="148" height="82"/><strong>{app.name}</strong></span>;
}
function ReferenceCategoryArt({name}) {return <img className="lock-category-image" src={'assets/hd/'+name+'.webp'} width="508" height="320" alt="" decoding="async"/>;}
const commerceArtIds=['restaurants','market','pharmacy','fitness','services','men-salon','women-salon','nursery'];
function CommerceCategoryArt({id}){if(id==='games')return <span aria-hidden="true" className="commerce-art commerce-art-emoji">🎮</span>;if(id==='car_services')return <span aria-hidden="true" className="commerce-art commerce-art-emoji">🚗</span>;return <span aria-hidden="true" className="commerce-art" data-art={commerceArtIds.indexOf(id)}><img src="assets/hd/commerce-v4-icons.svg" alt="" width="320" height="128" decoding="async"/></span>;}
function ApprovedBusinessPhoto({businessId,index=0,className='',art='store'}) {
  const card=useRef(null);
  const [photo,setPhoto]=useState(null);
  useEffect(()=>{
    if(!businessId||typeof window.nargisApprovedBusinessPhoto!=='function')return;
    const target=card.current;if(!target)return;let cancelled=false;
    const load=()=>window.nargisApprovedBusinessPhoto(businessId).then(src=>{if(!cancelled&&src)setPhoto({id:businessId,src});}).catch(()=>{});
    if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();load();}},{rootMargin:'120px'});observer.observe(target);return()=>{cancelled=true;observer.disconnect();};}
    load();return()=>{cancelled=true;};
  },[businessId]);
  if(photo?.id===businessId&&photo.src)return <img ref={card} className={className} src={photo.src} alt="" width="640" height="400" loading="lazy" decoding="async"/>;
  return <span ref={card} className={`${className} resident-business-photo-fallback tone-${index%6+1}`}><ReferenceCategoryArt name={art}/></span>;
}
function ApprovedBusinessCard({row,index,rating}) {
 const [saved,setSaved]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const href=`#${row.demo?'demo-store':'store'}/${encodeURIComponent(row.id)}`;
 const links=!row.demo?window.nargisPublicContactLinks?.(row.publicPhone):null;
 const record=()=>window.nargisRecordStoreInteraction?.(row.id,'contact');
 const save=async()=>{if(busy||saved)return;setBusy(true);setNotice('');try{const status=await window.nargisSaveFavorite?.(row.id);if(status==='saved'){setSaved(true);window.nargisSuccessV51?.('تم الحفظ في المفضلة');}else if(status!=='signed-out')setNotice('تعذر الحفظ، حاول مرة أخرى.');}catch{setNotice('تعذر الحفظ، حاول مرة أخرى.');}finally{setBusy(false);}};
 return <article className="resident-business-card lock-business-card">
  <div className="lock-card-cover"><a href={href} aria-label={'عرض '+row.name}><ApprovedBusinessPhoto businessId={row.demo?'':row.id} index={index} className="resident-business-photo"/></a>
  {!row.demo&&<button className={'lock-favorite'+(saved?' saved':'')} type="button" onClick={save} disabled={busy||saved} aria-label={saved?'محفوظ في المفضلة':'حفظ '+row.name} aria-pressed={saved}><Icon name="heart" size={20}/></button>}</div>
  <a className="resident-business-copy" href={href}><small>{row.demo?'مثال توضيحي · ليس نشاطًا حقيقيًا':row.area}</small><b>{row.name}</b><span>{row.category}</span><RatingStars rating={rating}/></a>
  {links?<div className="lock-card-actions"><a href={`tel:${links.tel}`} onClick={record}><Icon name="phone" size={15}/> اتصال</a><a href={`https://wa.me/${links.whatsapp}`} onClick={record} target="_blank" rel="noopener noreferrer">واتساب</a></div>:null}
  {notice&&<small className="lock-card-notice" role="status">{notice}</small>}
 </article>;
}
function ResidentHome({active,ready,installSlotRef}) {
  const [feed,setFeed]=useState({state:'loading',rows:[],demo:false,error:false});
  const [visibleSections,setVisibleSections]=useState(null);
  const [sectionsError,setSectionsError]=useState(false);
  const [reload,setReload]=useState(0);
  const [areaVersion,setAreaVersion]=useState(0);
  useEffect(()=>{const changed=()=>setReload(x=>x+1);window.addEventListener('nargis-demo-change',changed);return()=>window.removeEventListener('nargis-demo-change',changed);},[]);
  useEffect(()=>{
    const region=document.getElementById('region');
    if(!region)return;
    const changed=()=>setAreaVersion(x=>x+1);
    region.addEventListener('change',changed);
    return()=>region.removeEventListener('change',changed);
  },[]);
  useEffect(()=>{
    if(!active||!ready||typeof window.nargisHomeFeed!=='function')return;
    let cancelled=false;
    setFeed(old=>({...old,state:old.rows.length?'ready':'loading',error:false}));
    window.nargisHomeFeed().then(result=>{if(!cancelled)setFeed({state:'ready',rows:result.rows,demo:result.demo,error:false});})
      .catch(()=>{if(!cancelled)setFeed(old=>({...old,state:old.rows.length?'ready':'error',error:true}));});
    return()=>{cancelled=true;};
  },[active,ready,reload,areaVersion]);
  useEffect(()=>{if(!active||!ready||typeof window.nargisVisibleSectionIds!=='function')return;let cancelled=false;window.nargisVisibleSectionIds().then(ids=>{if(!cancelled){setVisibleSections(new Set(ids));setSectionsError(false);}}).catch(()=>{if(!cancelled)setSectionsError(true);});return()=>{cancelled=true;};},[active,ready,reload]);
  useEffect(()=>{const refresh=()=>setReload(value=>value+1);const visible=()=>{if(document.visibilityState==='visible')refresh();};window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',visible);return()=>{window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',visible);};},[]);
  const ratings=useRatingSummaries(feed.rows,active&&ready&&feed.state==='ready'&&!feed.demo);
  const homeAds=useSmartPlacements(active&&ready,['A01','A02','A03'],{page:'home'});
  if(!active)return null;
  const search=e=>{e.preventDefault();const q=String(new FormData(e.currentTarget).get('q')||'').trim();window.nargisOpenDirectory?.(q);};
  const openCategory=id=>{
    if(id==='offers'){location.hash='#offers-ui';return;}
    window.nargisOpenDirectory?.('',id);
  };
  const visibleHomeCategories=visibleSections?homeCategories.filter(([id])=>visibleSections.has(homeCategorySections[id])):[];
  return <div className="resident-home" aria-label="اكتشف النرجس">
    <form className="resident-search" role="search" onSubmit={search}>
      <Icon name="search" size={21}/><input name="q" type="search" maxLength="80" aria-label="ابحث عن محل أو منتج أو خدمة" placeholder="بتدور على محل أو خدمة؟"/>
      <button type="submit" aria-label="بحث"><Icon name="search" size={20}/></button>
    </form>
    <div className="resident-install-slot" ref={installSlotRef}/>
    {homeAds.ads.A01?<SmartPlacement placement="A01" match={homeAds.ads.A01}/>:homeAds.state!=='loading'?<HomeAds ready={ready}/>:null}
    {visibleSections?.has('offers')?<a className="resident-offer-link" href="#offers-ui">
      <img src="assets/hd/commerce-v4-market.svg" alt="" width="224" height="149" fetchPriority="high" decoding="async"/>
      <span className="resident-offer-copy"><b>كل احتياجاتك<br/><strong>أقرب مما تتخيل</strong></b><small>محلات ومطاعم وخدمات وعروض في منطقتك</small></span>
      <span className="resident-offer-action">استكشف منطقتك ←</span>
    </a>:null}
    <section className="resident-section">
      <div className="resident-section-head"><h2>الأقسام</h2><a href="#directory-ui">عرض الكل <span aria-hidden="true">‹</span></a></div>
      {sectionsError&&<p className="resident-load-error" role="alert">تعذر تحميل الأقسام. البيانات السابقة محفوظة إن وُجدت. <button type="button" onClick={()=>setReload(x=>x+1)}>إعادة المحاولة</button></p>}
      {!visibleSections&&!sectionsError&&<p className="resident-load-status" role="status">جاري تحميل الأقسام…</p>}
      <div className="resident-category-grid">{visibleHomeCategories.map(([id,label,art],i)=><button type="button" key={`${id}-${art}`} className={`resident-category tone-${i+1}`} onClick={()=>openCategory(id)}><span className="resident-category-art">{id==='games'?'🎮':id==='car_services'?'🚗':<CommerceCategoryArt id={id}/>}</span><b>{label}</b></button>)}</div>
    </section>
    <SmartPlacement placement="A02" match={homeAds.ads.A02}/>
    {feed.error&&<p className="resident-load-error" role="alert">تعذر تحديث المحلات. {feed.rows.length?'نعرض آخر بيانات تم تحميلها بنجاح.':'حاول إعادة التحميل.'} <button type="button" onClick={()=>setReload(x=>x+1)}>إعادة المحاولة</button></p>}
    {feed.state==='ready'&&!feed.demo&&feed.rows.length>0&&<section className="resident-section resident-featured">
      <div className="resident-section-head"><h2>محلات قريبة منك</h2><a href="#directory-ui">عرض الكل</a></div>
      <div className="resident-business-grid">{feed.rows.map((row,i)=><ApprovedBusinessCard row={row} index={i} rating={ratings[row.id]} key={row.id}/>)}</div>
    </section>}
    <SmartPlacement placement="A03" match={homeAds.ads.A03}/>
    <section className="community-hub" aria-label="مجتمع النرجس">
      <div className="resident-section-head"><h2>مجتمع النرجس</h2></div>
      {visibleSections?.has('requests')?<a className="community-request-hero" href="#community/requests"><div><b>مين عنده؟</b><span>اسأل جيرانك عن منتج أو خدمة</span><strong>شوف الطلبات ‹</strong></div><img src="assets/hd/request.webp" alt="" width="508" height="347" loading="lazy"/></a>:null}
      <div className="community-hub-grid">{[['used','بيع وشراء المستعمل','used'],['news','أخبار المنطقة','news'],['lost','المفقودات والمعثورات','request'],['urgent','خدمات عاجلة','tools'],['jobs','فرص العمل','store'],['community','مبادرات الجيران','basket']].filter(([route])=>visibleSections?.has(route==='urgent'?'requests':route)).map(([route,label,art])=><a href={'#community/'+route} key={route}><img src={'assets/hd/'+art+'.webp'} alt="" width="508" height="320" loading="lazy"/><b>{label}</b><span aria-hidden="true">‹</span></a>)}</div>
    </section>
    <footer className="resident-home-footer"><b>النرجس</b><span>دليلك المحلي لحياة أقرب</span><a href="#account">الحساب والخصوصية</a></footer>
  </div>;
}
function ContentSkeleton({kind='card'}) {
  return <div className={'ux-content-skeleton ux-skeleton-'+kind} aria-hidden="true"><span className="ux-skeleton-media"/><div className="ux-skeleton-copy"><i/><i/><i/></div><span className="ux-skeleton-action"/></div>;
}
function SpecialtyPicker({items,value,onChange,disabled=false,label='التخصص',placeholder='كل التخصصات',emptyLabel='كل التخصصات'}) {
  const dialog=useRef(null),trigger=useRef(null);
  const [open,setOpen]=useState(false),[group,setGroup]=useState(''),[query,setQuery]=useState('');
  const groups=[...new Set(items.map(x=>x.group||'التخصصات'))];
  const selected=items.find(x=>x.id===value);
  const normalized=x=>String(x||'').normalize('NFKD').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').toLowerCase().trim();
  const matches=items.filter(x=>(!group||group===(x.group||'التخصصات'))&&(!query||normalized(x.name).includes(normalized(query))));
  const close=()=>{setOpen(false);trigger.current?.focus();};
  useEffect(()=>{const d=dialog.current;if(!d)return;if(open&&!d.open)d.showModal();else if(!open&&d.open)d.close();},[open]);
  const choose=id=>{onChange(id);close();};
  return <div className="directory-specialty ux-specialty"><span className="ux-specialty-label">{label}</span><button ref={trigger} type="button" className="ux-specialty-trigger" aria-label="اختيار تخصص النشاط" aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={()=>{setQuery('');setGroup(selected?.group||'');setOpen(true)}}><span><Icon name="search" size={19}/>{selected?.name||placeholder}</span><span aria-hidden="true">⌄</span></button>
    <dialog ref={dialog} className="ux-specialty-sheet" aria-label="اختيار التخصص" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
      <div className="ux-specialty-body"><div className="ux-specialty-head"><div><h2>بتدور على إيه؟</h2><p>اختار قسم أو ابحث عن تخصص</p></div><button type="button" className="ux-sheet-close" aria-label="إغلاق" onClick={close}>×</button></div>
      <label className="ux-specialty-search"><Icon name="search" size={20}/><input type="search" aria-label="بحث التخصصات" placeholder="مثلاً صيدلية، جيم، حضانة" maxLength={80} value={query} onChange={e=>{setQuery(e.target.value);setGroup('')}}/></label>
      <button type="button" className="ux-specialty-all" onClick={()=>choose('')}>{emptyLabel}<span>←</span></button>
      {!group&&!query&&groups.length>1?<div className="ux-specialty-groups">{groups.map(g=><button type="button" key={g} onClick={()=>setGroup(g)}><span>{g}</span><span aria-hidden="true">‹</span></button>)}</div>:<><div className="ux-specialty-results-head">{group?<button type="button" onClick={()=>setGroup('')}>‹ الأقسام</button>:<span>نتائج البحث</span>}</div><div className="ux-specialty-options">{matches.map(x=><button type="button" key={x.id} aria-pressed={x.id===value} onClick={()=>choose(x.id)}><span>{x.name}{!group&&groups.length>1?<small>{x.group}</small>:null}</span><span aria-hidden="true">{x.id===value?'✓':'‹'}</span></button>)}{!matches.length&&<p role="status">مفيش تخصص مطابق، جرّب كلمة تانية.</p>}</div></>}
      </div>
    </dialog></div>;
}
function CommerceFilters({cat,sort,filters,specialties,taxonomyState,retry,onApply}){
 const dialog=useRef(null),trigger=useRef(null);
 const [open,setOpen]=useState(false),[draft,setDraft]=useState(cat),[order,setOrder]=useState(sort),[more,setMore]=useState(false),[query,setQuery]=useState('');
 const primary=homeCategories.map(([id,label,art])=>({id,name:label,art})).filter(x=>filters.some(([id])=>id===x.id));
 const norm=x=>String(x||'').normalize('NFKD').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').toLowerCase().trim();
 const chosen=specialties.find(x=>x.id===cat)?.name||filters.find(x=>x[0]===cat)?.[1]||'';
 const extras=[...filters.filter(([id])=>!primary.some(x=>x.id===id)).map(([id,name])=>({id,name})),...specialties].filter(x=>!query||norm(x.name).includes(norm(query)));
 const close=()=>setOpen(false);
 useEffect(()=>{const d=dialog.current;if(!d)return;if(open&&!d.open)d.showModal();else if(!open&&d.open){d.close();trigger.current?.focus()}},[open]);
 return <div className="commerce-filter"><button ref={trigger} type="button" className="ux-specialty-trigger commerce-filter-trigger" aria-label="تصفية النتائج" aria-haspopup="dialog" aria-expanded={open} onClick={()=>{setDraft(cat);setOrder(sort);setMore(false);setQuery('');setOpen(true)}}><span><Icon name="filter" size={19}/> تصفية{chosen?' · '+chosen:''}</span><span aria-hidden="true">⌄</span></button>
 <dialog ref={dialog} className="ux-specialty-sheet commerce-filter-sheet" aria-label="تصفية النتائج" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}><div className="commerce-filter-body">
 <div className="commerce-sheet-handle" aria-hidden="true"/><header className="ux-specialty-head"><div><h2>تصفية النتائج</h2><p>اختار اللي يناسبك</p></div><button type="button" className="ux-sheet-close" aria-label="إغلاق" onClick={close}>×</button></header>
 <h3>التصنيف</h3><div className="commerce-filter-grid"><button type="button" aria-pressed={!draft} onClick={()=>setDraft('')}><span className="commerce-filter-art"><Icon name="check" size={25}/></span>الكل</button>{primary.map((x,i)=><button key={x.id} type="button" className={'commerce-tone-'+i} aria-pressed={draft===x.id} onClick={()=>setDraft(x.id)}><CommerceCategoryArt id={x.id}/><span>{x.name}</span></button>)}<button type="button" onClick={()=>setMore(x=>!x)} aria-expanded={more}><Icon name="list" size={25}/> تخصص آخر</button></div>
 {more&&<div className="commerce-more"><label className="ux-specialty-search"><Icon name="search" size={20}/><input type="search" aria-label="بحث التخصصات" placeholder="ابحث عن تخصص" maxLength={80} value={query} onChange={e=>setQuery(e.target.value)}/></label>{taxonomyState==='error'&&<button type="button" onClick={retry}>إعادة تحميل التخصصات</button>}<div className="ux-specialty-options">{extras.map(x=><button type="button" key={x.id} aria-pressed={draft===x.id} onClick={()=>{setDraft(x.id);setMore(false)}}>{x.name}</button>)}{!extras.length&&<p role="status">مفيش تخصص مطابق، جرّب كلمة تانية.</p>}</div></div>}
 <h3>الترتيب</h3><div className="commerce-sort" role="radiogroup" aria-label="ترتيب النتائج">{[['auto','الترتيب التلقائي'],['latest','الأحدث']].map(([id,label])=><label key={id}><input type="radio" name="commerce-order" checked={order===id} onChange={()=>setOrder(id)}/><span>{label}</span></label>)}</div>
 <div className="commerce-filter-actions"><button type="button" className="btn" onClick={()=>{onApply(draft,order);close()}}>تطبيق الفلاتر</button><button type="button" className="commerce-reset" onClick={()=>{setDraft('');setOrder('auto');setMore(false);setQuery('')}}>إعادة تعيين</button></div></div></dialog></div>;
}
function ResidentDirectory({active,ready}) {
  const [q,setQ]=useState('');
  const [cat,setCat]=useState('');
  const [sort,setSort]=useState('auto');
  const [page,setPage]=useState(0);
  const [filters,setFilters]=useState([]);
  const [specialties,setSpecialties]=useState([]);
  const [taxonomyState,setTaxonomyState]=useState('loading');
  const [taxonomyRetry,setTaxonomyRetry]=useState(0);
  const [result,setResult]=useState({state:'idle',items:[],hasMore:false,demo:false});
  const [refresh,setRefresh]=useState(0);
  const [areaVersion,setAreaVersion]=useState(0);
  useEffect(()=>{const changed=()=>{setPage(0);window.nargisDirectoryUpdate?.({page:0});setRefresh(x=>x+1);};const visible=()=>{if(document.visibilityState==='visible')setRefresh(x=>x+1);};window.addEventListener('nargis-demo-change',changed);window.addEventListener('focus',changed);document.addEventListener('visibilitychange',visible);return()=>{window.removeEventListener('nargis-demo-change',changed);window.removeEventListener('focus',changed);document.removeEventListener('visibilitychange',visible);};},[]);
  useEffect(()=>{
    const region=document.getElementById('region');if(!region)return;
    const changed=()=>{setPage(0);window.nargisDirectoryUpdate?.({page:0});setAreaVersion(x=>x+1);};region.addEventListener('change',changed);
    return()=>region.removeEventListener('change',changed);
  },[]);
  useEffect(()=>{
    if(!active||!ready)return;
    let cancelled=false;
    const selection=window.nargisDirectorySelection?.();
    if(selection){setQ(selection.q||'');setCat(selection.cat||'');setSort(selection.sort||'auto');setPage(selection.page||0);}
    Promise.resolve().then(()=>window.nargisDirectoryFilters?.()||[]).then(rows=>{if(!cancelled)setFilters(Array.isArray(rows)?rows:[]);}).catch(()=>{if(!cancelled)setFilters([]);});
    return()=>{cancelled=true;};
  },[active,ready,refresh]);
  useEffect(()=>{if(!active||!ready)return;let cancelled=false;setTaxonomyState('loading');Promise.resolve().then(()=>window.nargisDirectorySpecialties()).then(rows=>{if(!cancelled){setSpecialties(rows);setTaxonomyState('ready');}}).catch(()=>{if(!cancelled)setTaxonomyState('error');});return()=>{cancelled=true;};},[active,ready,taxonomyRetry]);
  useEffect(()=>{
    if(!active||!ready||typeof window.nargisDirectoryPage!=='function')return;
    let cancelled=false;setResult(old=>({...old,state:'loading'}));
    const timer=window.setTimeout(()=>window.nargisDirectoryPage({q,cat,sort,page,area:document.getElementById('region')?.value||'all'})
      .then(data=>{if(!cancelled)setResult({state:'ready',...data,queryKey:q});})
      .catch(()=>{if(!cancelled)setResult({state:'error',items:[],hasMore:false,demo:false});}),180);
    return()=>{cancelled=true;window.clearTimeout(timer);};
  },[active,ready,q,cat,sort,page,refresh,areaVersion]);
  useEffect(()=>{if(!active||!ready||!q.trim()||page!==0||result.state!=='ready'||result.demo||result.queryKey!==q)return;const timer=setTimeout(()=>recordSearchInterest(q),850);return()=>clearTimeout(timer);},[active,ready,q,page,result,areaVersion]);
  const ratings=useRatingSummaries(result.items,active&&ready&&result.state==='ready'&&!result.demo);
  const categoryLabel=specialties.find(x=>x.id===cat)?.name||filters.find(x=>x[0]===cat)?.[1]||cat;
  const categoryMode=!!cat&&!q.trim();
  const directoryAds=useSmartPlacements(active&&ready,categoryMode?['A07']:['A04','A05'],{page:categoryMode?'category':'search',query:q,category:categoryLabel});
  const organicCount=(result.listings?.length||0)+result.items.length+(result.posts?.length||0);
  const middle=organicCount>3?directoryAds.ads.A05:null;
  if(!active)return null;
  return <div className="resident-directory">
    <header className="directory-heading directory-compact"><div><h1>استكشف النرجس</h1><p>المحلات والخدمات القريبة منك</p></div></header>
    <form className="directory-search" role="search" onSubmit={e=>{e.preventDefault();setPage(0);window.nargisDirectoryUpdate?.({q,cat,sort,page:0});setRefresh(x=>x+1);}}><Icon name="search" size={21}/><input type="search" maxLength="80" value={q} onChange={e=>{const value=e.target.value;setQ(value);setPage(0);window.nargisDirectoryUpdate?.({q:value,cat,sort,page:0});}} aria-label="ابحث عن نشاط أو منتج أو خدمة" placeholder="اسم محل، منتج، أو خدمة"/><button type="submit" aria-label="تحديث النتائج"><Icon name="search" size={20}/></button></form>
    <div className="commerce-result-toolbar"><h2>{q?'نتائج البحث عن «'+q+'»':'الأنشطة'}</h2><CommerceFilters cat={cat} sort={sort} filters={filters} specialties={specialties} taxonomyState={taxonomyState} retry={()=>setTaxonomyRetry(x=>x+1)} onApply={(value,order)=>{setCat(value);setSort(order);setPage(0);window.nargisDirectoryUpdate?.({q,cat:value,sort:order,page:0})}}/></div>
    {result.state==='ready'&&!result.demo&&<SmartPlacement placement={categoryMode?'A07':'A04'} match={directoryAds.ads[categoryMode?'A07':'A04']}/>}
    {result.state==='loading'?<div className="directory-result-grid" role="status" aria-label="جاري تحميل النتائج">{[0,1,2,3].map(i=><ContentSkeleton key={i}/>)}</div>:null}
    {result.state==='error'?<section className="role-home-message" role="status"><b>تعذر تحميل النتائج</b><p>راجع اتصال الإنترنت وحاول مرة أخرى.</p><button className="btn secondary" onClick={()=>setRefresh(x=>x+1)} type="button">حاول مرة تانية</button></section>:null}
    {result.state==='ready'&&result.listings?.length?<section className="v51-search-section"><h2>المنتجات والخدمات والعروض</h2><div className="v51-search-results">{result.listings.map((x,i)=><React.Fragment key={x.type+x.id}><article className="panel"><span className="tag">{x.type==='offer'?'عرض':'منتج أو خدمة'}</span><h3><a href={'#listing/'+x.type+'/'+x.id}>{x.title}</a></h3><p>{x.description}</p>{x.price!=null&&<strong>{new Intl.NumberFormat('ar-EG').format(x.price)} ج.م</strong>}<a className="btn secondary" href={'#store/'+x.businessId}>متوفر لدى {x.business}</a></article>{i===2&&!result.demo&&<SmartPlacement placement="A05" match={middle}/>}</React.Fragment>)}</div></section>:null}
    {result.state==='ready'&&result.items.length?<>{q&&<h2>محلات وأنشطة مطابقة</h2>}<div className="directory-result-grid">{result.items.map((row,index)=><React.Fragment key={`${row.demo?'demo-':''}${row.id}`}><ApprovedBusinessCard row={row} index={index} rating={ratings[row.id]}/>{index+(result.listings?.length||0)===2&&!result.demo&&<SmartPlacement placement="A05" match={middle}/>}</React.Fragment>)}</div></>:null}
    {result.state==='ready'&&result.posts?.length?<section className="v51-search-section"><h2>منشورات المجتمع</h2>{result.posts.map((x,index)=><React.Fragment key={x.id}><article className="panel"><span className="tag">{x.kind} · {x.area}</span><h3><a href={'#post/'+x.id}>{x.title}</a></h3></article>{index+(result.listings?.length||0)+result.items.length===2&&!result.demo&&<SmartPlacement placement="A05" match={middle}/>}</React.Fragment>)}</section>:null}
    {result.state==='ready'&&!result.items.length&&!result.listings?.length&&!result.posts?.length?<section className="resident-empty"><b>مفيش نتائج لبحثك</b><p>جرّب كلمة أبسط أو اختار قسم تاني.</p><button type="button" className="btn secondary" onClick={()=>{setQ('');setCat('');setPage(0);window.nargisDirectoryUpdate?.({q:'',cat:'',sort,page:0});}}>مسح البحث والفلاتر</button></section>:null}
    {result.state==='ready'&&(page>0||result.hasMore)?<div className="directory-pagination">{page>0?<button type="button" className="btn secondary" onClick={()=>{const next=Math.max(0,page-1);setPage(next);window.nargisDirectoryUpdate?.({q,cat,sort,page:next});}}>السابق</button>:<span/>}{result.hasMore&&page<100?<button type="button" className="btn" onClick={()=>{const next=page+1;setPage(next);window.nargisDirectoryUpdate?.({q,cat,sort,page:next});}}>نتائج أكثر</button>:null}</div>:null}
  </div>;
}
function ResidentOffers({active,ready}) {
  const [feed,setFeed]=useState({state:'loading',offers:[],demo:false});
  const [refresh,setRefresh]=useState(0);
  const [query,setQuery]=useState(''),[cat,setCat]=useState(''),[page,setPage]=useState(0);
  const [offerCategories,setOfferCategories]=useState([]);
  const [areaVersion,setAreaVersion]=useState(0);
  useEffect(()=>{const changed=()=>setRefresh(x=>x+1);const visible=()=>{if(document.visibilityState==='visible')changed();};window.addEventListener('nargis-demo-change',changed);window.addEventListener('focus',changed);document.addEventListener('visibilitychange',visible);return()=>{window.removeEventListener('nargis-demo-change',changed);window.removeEventListener('focus',changed);document.removeEventListener('visibilitychange',visible);};},[]);
  useEffect(()=>{const region=document.getElementById('region');if(!region)return;const changed=()=>{setPage(0);setAreaVersion(x=>x+1);};region.addEventListener('change',changed);return()=>region.removeEventListener('change',changed);},[]);
  useEffect(()=>{if(!active||!ready)return;let cancelled=false;Promise.resolve().then(()=>window.nargisOfferCategories?.()||[]).then(rows=>{if(!cancelled)setOfferCategories(Array.isArray(rows)?rows:[]);}).catch(()=>{if(!cancelled)setOfferCategories([]);});return()=>{cancelled=true;};},[active,ready,refresh]);
  useEffect(()=>{
    if(!active||!ready||typeof window.nargisOffersFeed!=='function')return;
    let cancelled=false;setFeed(old=>({...old,state:'loading'}));
    const timer=setTimeout(()=>window.nargisOffersFeed({q:query,cat,page}).then(data=>{if(!cancelled)setFeed({state:'ready',...data});})
      .catch(()=>{if(!cancelled)setFeed({state:'error',offers:[],demo:false});}),180);
    return()=>{cancelled=true;clearTimeout(timer);};
  },[active,ready,refresh,areaVersion,query,cat,page]);
  const offerAds=useSmartPlacements(active&&ready,['A06'],{page:'offers',query,category:cat});
  if(!active||feed.state==='ready'&&feed.disabled)return null;
  const money=value=>value==null?'السعر عند التواصل':`${new Intl.NumberFormat('ar-EG',{maximumFractionDigits:2}).format(Number(value))} ج.م`;
  return <div className="resident-offers">
    <section className="offers-heading"><div><h1>العروض</h1><p>عروض وخصومات من محلات منطقتك</p></div><span><Icon name="tag" size={26}/></span></section>
    <form className="directory-search" role="search" onSubmit={e=>{e.preventDefault();setRefresh(x=>x+1)}}><Icon name="search" size={21}/><input type="search" maxLength={80} aria-label="ابحث في العروض" placeholder="ابحث عن عرض أو منتج" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/></form>
    <div className="commerce-offer-filters" aria-label="تصنيف العروض">{[{id:'',label:'الكل'},...offerCategories].map(x=><button key={x.id} type="button" aria-pressed={cat===x.id} onClick={()=>{setCat(x.id);setPage(0)}}><Icon name={x.id==='services'?'wrench':x.id==='shops'?'shop':'tag'} size={21}/><span>{x.label}</span></button>)}</div>
    {feed.state==='ready'&&!feed.demo&&<SmartPlacement placement="A06" match={offerAds.ads.A06}/>}
    {feed.state==='loading'?<div className="offers-grid" role="status" aria-label="جاري تحميل العروض">{[0,1,2].map(i=><ContentSkeleton key={i} kind="offer"/>)}</div>:null}
    {feed.state==='error'?<section className="role-home-message" role="status"><b>تعذر تحميل العروض</b><p>تحقق من الاتصال وحاول مرة أخرى.</p><button type="button" className="btn secondary" onClick={()=>setRefresh(x=>x+1)}>حاول مرة تانية</button></section>:null}
    {feed.state==='ready'&&feed.offers.length?<><div className="resident-section-head"><h2>{feed.demo?'أمثلة توضيحية فقط':'أحدث العروض في منطقتك'}</h2></div><div className="offers-grid">{feed.offers.map((offer,index)=><article className="offer-card" key={`${feed.demo?'demo-':''}${offer.id}`}><a href={offer.url} aria-label={offer.title}><ListingPhoto kind="offer" id={feed.demo?'':offer.id} alt={offer.title} className="offer-card-photo" fallback={<ReferenceCategoryArt name="offer"/>}/></a><div className="offer-card-content"><div className="offer-card-top"><span className="offer-tag">{feed.demo?'مثال توضيحي':Number(offer.oldPrice)>Number(offer.price)&&offer.price!=null&&Number(offer.price)>=0?`خصم ${Math.round((1-Number(offer.price)/Number(offer.oldPrice))*100)}%`:'عرض متاح'}</span><Icon name="tag" size={22}/></div><h2><a href={offer.url}>{offer.title}</a></h2><p>{offer.description}</p><div className="offer-card-business"><span><Icon name="shop" size={17}/></span><b>{offer.business}</b><small>{offer.area}</small></div><div className="offer-prices">{offer.oldPrice!=null?<del>{money(offer.oldPrice)}</del>:null}<strong>{money(offer.price)}</strong></div>{offer.endsAt&&Number.isFinite(Date.parse(offer.endsAt))&&<small className="commerce-offer-expiry">حتى {new Date(offer.endsAt).toLocaleDateString('ar-EG')}</small>}<div className="offer-card-actions"><a className="btn" href={offer.url}>تفاصيل العرض</a>{offer.report?<a className="offer-report" href={offer.report}>إبلاغ عن العرض</a>:null}</div></div></article>)}</div></>:null}
    {feed.state==='ready'&&(page>0||feed.hasMore)&&<div className="directory-pagination">{page>0?<button className="btn secondary" onClick={()=>setPage(x=>x-1)}>السابق</button>:<span/>}{feed.hasMore&&page<100&&<button className="btn" onClick={()=>setPage(x=>x+1)}>عرض المزيد</button>}</div>}
    {feed.state==='ready'&&!feed.offers.length?<section className="resident-empty"><b>مفيش عروض متاحة حاليًا</b><p>ارجع لاحقًا أو استكشف الأنشطة المنشورة في منطقتك.</p><a href="#directory-ui" className="btn secondary">استكشف الأنشطة</a></section>:null}
  </div>;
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
  const [result,setResult]=useState({state:'loading'});
  const [retry,setRetry]=useState(0);
  const [saved,setSaved]=useState(false),[saving,setSaving]=useState(false),[notice,setNotice]=useState('');
  const [catalogKind,setCatalogKind]=useState('all');
  const ratings=useRatingSummaries(result.business?[result.business]:[],active&&ready&&result.state==='ready');
  useEffect(()=>{
    if(!active||!ready||typeof window.nargisResidentStoreData!=='function')return;
    let cancelled=false;setResult({state:'loading'});
    window.nargisResidentStoreData(id,itemPage,offerPage).then(data=>{if(!cancelled){setResult(data);if(data.state==='ready'){window.nargisRecordStoreInteraction?.(id,'view');if(data.items.length||data.offers.length)window.nargisRecordStoreInteraction?.(id,'catalog');}}}).catch(()=>{if(!cancelled)setResult({state:'error'});});
    return()=>{cancelled=true;};
  },[active,ready,id,itemPage,offerPage,retry]);
  const detailAds=useSmartPlacements(active&&ready&&result.state==='ready',['A08'],{page:'detail',query:result.business?.name||'',category:result.business?.category_id||'',businessId:result.business?.id});
  if(!active)return null;
  const money=value=>value==null?'السعر عند التواصل':`${new Intl.NumberFormat('ar-EG',{maximumFractionDigits:2}).format(Number(value))} ج.م`;
  const pageLink=(items,offset)=>`#store/${encodeURIComponent(id)}/${items?offset:itemPage}/${items?offerPage:offset}`;
  const publicContact=window.nargisPublicContactLinks?.(result.business?.public_phone);
  const contact=()=>window.nargisRecordStoreInteraction?.(id,'contact');
  const save=async()=>{if(saving||saved)return;setSaving(true);try{const state=await window.nargisSaveFavorite?.(id);if(state==='saved'){setSaved(true);window.nargisSuccessV51?.('تم الحفظ في المفضلة');}else if(state!=='signed-out')setNotice('تعذر الحفظ، حاول مرة أخرى.')}catch{setNotice('تعذر الحفظ، حاول مرة أخرى.')}finally{setSaving(false)}};
  const share=async()=>{const url=location.href;try{if(navigator.share)await navigator.share({title:result.business.name,url});else if(navigator.clipboard){await navigator.clipboard.writeText(url);setNotice('تم نسخ رابط النشاط.')}else setNotice('يمكنك نسخ الرابط من شريط العنوان.')}catch(e){if(e.name!=='AbortError')setNotice('تعذرت المشاركة. انسخ الرابط من شريط العنوان.')}};
  const visibleItems=(result.items||[]).filter(item=>catalogKind==='all'||item.kind===catalogKind);
  return <main className="resident-store">
    <BackLink fallback="#directory-ui"/>
    {result.state==='loading'?<div className="business-form-skeleton" aria-label="جاري تحميل النشاط"><i/><i/><i/></div>:null}
    {result.state==='error'?<section className="resident-empty" role="status"><b>تعذر تحميل النشاط</b><p>تحقق من الاتصال وحاول مرة أخرى.</p><button className="btn secondary" type="button" onClick={()=>setRetry(x=>x+1)}>حاول مرة تانية</button></section>:null}
    {result.state==='unavailable'?<section className="resident-empty"><b>النشاط غير متاح</b><p>قد يكون غير منشور حاليًا أو انتهت إتاحته.</p><a className="btn secondary" href="#directory-ui">العودة للاستكشاف</a></section>:null}
    {result.state==='ready'?<>
      <section className="resident-store-hero"><div className="commerce-store-cover">
        {result.photo?<img className="resident-store-photo" src={`data:image/jpeg;base64,${result.photo}`} alt={`صورة ${result.business.name}`} width="720" height="420"/>:<div className="resident-store-photo-fallback"><Icon name="shop" size={42}/><span>لا توجد صورة منشورة</span></div>}<div className="commerce-store-cover-actions"><button type="button" aria-label="حفظ النشاط" aria-pressed={saved} disabled={saving||saved} onClick={save}><Icon name="heart" size={22}/></button><button type="button" aria-label="مشاركة النشاط" onClick={share}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-3M9 14l6 3"/></svg></button></div></div>
        <div className="resident-store-copy"><small>{catName(result.business.category_id)} · {areaName(result.business.area_id)}</small><div className="commerce-store-title"><h1>{result.business.name}</h1><RatingStars rating={ratings[id]}/></div><p>{result.business.description}</p><div className="resident-store-meta">{result.availabilityText?<span className="lock-availability">{result.availabilityText}</span>:null}{result.business.public_location?<span>{result.business.public_location}</span>:null}{result.business.hours_text?<span>{result.business.hours_text}</span>:null}</div>
          <div className="resident-store-actions">{publicContact?<><a className="btn" href={`tel:${publicContact.tel}`} onClick={contact}><Icon name="phone" size={18}/> اتصل</a><a className="btn resident-whatsapp" href={`https://wa.me/${publicContact.whatsapp}`} target="_blank" rel="noopener noreferrer" onClick={contact}>واتساب</a></>:null}<a className="resident-store-report" href={`#report/business_id/${encodeURIComponent(id)}`}>إبلاغ</a></div>
        </div>
      {notice&&<p role="status" className="commerce-store-notice">{notice}</p>}</section>
      <section className="resident-section"><div className="resident-section-head"><div><small>معلومات منشورة من صاحب النشاط</small><h2>المنتجات والمنيو والخدمات</h2></div><span>{result.items.length}{result.hasMoreItems?'+':''}</span></div>
        {result.items.length>0&&<div className="commerce-catalog-filters" aria-label="أقسام المتجر">{[['all','كل الأقسام'],['product','منتجات'],['menu','منيو'],['service','خدمات']].filter(([kind])=>kind==='all'||result.items.some(x=>x.kind===kind)).map(([kind,label])=><button key={kind} type="button" aria-pressed={catalogKind===kind} onClick={()=>setCatalogKind(kind)}>{label}</button>)}</div>}
        {visibleItems.length?<div className="resident-store-items">{visibleItems.map(item=><article className="resident-store-item" key={item.id}><a className="resident-store-item-icon" href={`#listing/product/${item.id}`} aria-label={item.name}><ListingPhoto kind="product" id={item.id} alt={item.name} fallback={<ReferenceCategoryArt name={item.kind==='service'?'tools':item.kind==='menu'?'bowl':'store'}/>}/></a><div><small>{item.kind==='menu'?'منيو':item.kind==='service'?'خدمة':'منتج'}</small><h3><a href={`#listing/product/${item.id}`}>{item.name}</a></h3><p>{item.description}</p></div><strong>{money(item.price)}</strong></article>)}</div>:<div className="resident-empty"><b>لا توجد منتجات أو خدمات منشورة</b><p>يمكنك التواصل مع النشاط للاستفسار.</p></div>}
        {result.itemPage>0||result.hasMoreItems?<div className="directory-pagination">{result.itemPage>0?<a className="btn secondary" href={pageLink(true,result.itemPage-1)}>السابق</a>:<span/>}{result.hasMoreItems?<a className="btn" href={pageLink(true,result.itemPage+1)}>عرض المزيد</a>:null}</div>:null}
      </section>
      <section className="resident-section"><div className="resident-section-head"><div><small>عروض حالية من النشاط</small><h2>العروض</h2></div><span>{result.offers.length}{result.hasMoreOffers?'+':''}</span></div>
        {result.offers.length?<div className="offers-grid">{result.offers.map(offer=><article className="offer-card" key={offer.id}><ListingPhoto kind="offer" id={offer.id} alt={offer.title} className="offer-card-photo" fallback={<ReferenceCategoryArt name="offer"/>}/><div className="offer-card-top"><span className="offer-tag">عرض متاح</span><Icon name="tag" size={22}/></div><h3><a href={`#listing/offer/${offer.id}`}>{offer.title}</a></h3><p>{offer.description}</p><a className="btn secondary" href={`#listing/offer/${offer.id}`}>تفاصيل العرض</a><div className="offer-prices">{offer.old_price!=null?<del>{money(offer.old_price)}</del>:null}<strong>{money(offer.price)}</strong></div><small>حتى {new Date(offer.ends_at).toLocaleDateString('ar-EG')}</small><a className="offer-report" href={`#report/offer_id/${encodeURIComponent(offer.id)}`}>إبلاغ عن العرض</a></article>)}</div>:<div className="resident-empty"><b>لا توجد عروض متاحة حاليًا</b><p>تابع النشاط أو تواصل معه لمعرفة التفاصيل.</p></div>}
        {result.offerPage>0||result.hasMoreOffers?<div className="directory-pagination">{result.offerPage>0?<a className="btn secondary" href={pageLink(false,result.offerPage-1)}>السابق</a>:<span/>}{result.hasMoreOffers?<a className="btn" href={pageLink(false,result.offerPage+1)}>عرض المزيد</a>:null}</div>:null}
      </section>
      <SmartPlacement placement="A08" match={detailAds.ads.A08}/>
      <StoreLoyalty id={id} ready={ready}/>
      <RatingPanel business={result.business} ready={ready}/>
    </>:null}
  </main>;
}
function BusinessForm({active,ready,routeHash}) {
  const editId=(()=>{try{return routeHash.startsWith('#edit/')?(decodeURIComponent(routeHash.slice(6))||'__invalid__'):'';}catch{return '__invalid__';}})();
  const [state,setState]=useState('loading');
  const [config,setConfig]=useState({categories:[],specialties:[],directorySections:[],modes:{}});
  const [form,setForm]=useState({name:'',category_id:'shops',subcategory_id:'',area_id:'n1',description:'',public_location:'',hours_text:'',service_mode:'contact',public_phone:'',contact_consent:false,directory_section_ids:['shops']});
  const [notice,setNotice]=useState('');
  const [saving,setSaving]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const [step,setStep]=useState(1);
  const formRef=useRef(null);
  const moveStep=n=>{setStep(n);setNotice('');requestAnimationFrame(()=>{formRef.current?.scrollIntoView({block:'start',behavior:'instant'});formRef.current?.querySelector('[data-step="'+n+'"] input')?.focus({preventScroll:true})});};
  useEffect(()=>{
    if(!active||!ready||typeof window.nargisBusinessFormData!=='function')return;
    let cancelled=false;setState('loading');setNotice('');
    window.nargisBusinessFormData(editId).then(data=>{if(cancelled)return;if(data.state!=='ready'){setState(data.state||'error');return;}setConfig({categories:data.categories,specialties:data.specialties,directorySections:data.directorySections||[],modes:data.modes});setForm(data.business);setState('ready');})
      .catch(()=>{if(!cancelled)setState('error');});
    return()=>{cancelled=true;};
  },[active,ready,editId,attempt]);
  if(!active)return null;
  const set=(key,value)=>setForm(current=>({...current,[key]:value}));
  const specialties=config.specialties.filter(x=>x.category_id===form.category_id);
  const submit=async e=>{e.preventDefault();if(step!==2||saving)return;setSaving(true);setNotice('');try{const saved=await window.nargisSaveBusiness(editId,form);if(location.hash===routeHash){window.nargisSuccessV51?.(saved?.status==='approved'?'تم حفظ النشاط ونشر التعديلات':'تم حفظ النشاط. تابع حالته');setNotice('تم حفظ النشاط. تابع حالة النشر من أنشطتي.');location.hash='#mine';}}catch(error){setNotice(error?.message||'تعذر الحفظ. راجع البيانات وحاول مرة أخرى.');setSaving(false);}};
  return <div className="business-form-page">
    <a className="form-back" href="#mine">‹ رجوع لأنشطتي</a>
    <header className="business-form-heading"><small>النرجس بيزنس</small><h1>{editId?'تعديل النشاط':'أضف نشاطك'}</h1><p>{editId?'التعديلات العادية تظهر فورًا للنشاط المعتمد. تغييرات هوية النشاط تحتاج مراجعة.':'اعتماد النشاط لأول مرة فقط، ثم يمكنك النشر مباشرة.'}</p></header>
    {state==='loading'?<div className="business-form-skeleton" aria-label="جاري تجهيز النموذج"><i/><i/><i/><i/></div>:null}
    {state==='profile-required'?<section className="role-home-message"><b>كمّل بيانات حسابك أولًا</b><p>بعد حفظ الاسم ورقم الموبايل تقدر تضيف نشاطك.</p><a className="btn" href="#account">استكمال البيانات</a></section>:null}
    {state==='signed-out'?<section className="role-home-message"><b>سجّل الدخول لإضافة نشاط</b><p>لازم تستخدم حسابك قبل إرسال البيانات للمراجعة.</p><a className="btn" href="#account">تسجيل الدخول</a></section>:null}
    {state==='error'?<section className="role-home-message" role="status"><b>تعذر تجهيز النموذج</b><p>قد يكون النشاط غير متاح للتعديل أو تعذر الاتصال.</p><button type="button" className="btn secondary" onClick={()=>setAttempt(x=>x+1)}>حاول مرة تانية</button></section>:null}
    {state==='ready'?<form ref={formRef} className="business-form-card" onSubmit={submit}>
      <div className="business-step-indicator" aria-label={"الخطوة "+step+" من 2"}><span className={step===1?"active":""}>1. بيانات النشاط</span><span className={step===2?"active":""}>2. التواصل والمراجعة</span></div>
      <div className="business-form-step" data-step="1" hidden={step!==1}>
      <div className="lock-form-section"><Icon name="shop" size={20}/><h2>بيانات النشاط</h2></div>
      <label className="field">اسم النشاط<input name="name" required minLength="2" maxLength="80" value={form.name} onChange={e=>set('name',e.target.value)}/></label>
      <div className="business-form-row"><label className="field">نوع النشاط<select name="category_id" value={form.category_id} onChange={e=>{set('category_id',e.target.value);set('subcategory_id','');}}>{config.categories.map(([id,label])=>{const visible=config.directorySections.some(section=>section.id===id);return <option value={id} key={id} disabled={!visible}>{label}{visible?'':' · مخفي مؤقتًا'}</option>;})}</select></label><SpecialtyPicker items={specialties} value={form.subcategory_id||''} label="التخصص (اختياري)" placeholder="اختار تخصص" emptyLabel="بدون تخصص" onChange={value=>set('subcategory_id',value)}/></div>
      {config.directorySections.length?<fieldset className="business-directory-sections"><legend>الأدلة التي يظهر فيها نشاطك</legend><p className="muted">اختار حتى 4 أدلة إضافية مناسبة. التصنيف الأساسي يظل محفوظًا، وملف نشاطك واحد ولن يتكرر.</p><div className="business-directory-options">{config.directorySections.map(section=><label className="business-consent" key={section.id}><input type="checkbox" checked={(form.directory_section_ids||[]).includes(section.id)} onChange={e=>set('directory_section_ids',e.target.checked?[...new Set([...(form.directory_section_ids||[]),section.id])].slice(0,4):(form.directory_section_ids||[]).filter(id=>id!==section.id))}/><span>{section.name}</span></label>)}</div></fieldset>:null}
      <div className="business-form-row"><label className="field">المنطقة<select name="area_id" value={form.area_id} onChange={e=>set('area_id',e.target.value)}><option value="n1">النرجس 1 · 645 فدان</option><option value="n2">النرجس 2 · 309 فدان</option></select></label><label className="field">طريقة تقديم الخدمة<select name="service_mode" value={form.service_mode||'contact'} onChange={e=>set('service_mode',e.target.value)}>{Object.entries(config.modes).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label></div>
      <label className="field">وصف النشاط<textarea name="description" required minLength="5" maxLength="500" value={form.description} onChange={e=>set('description',e.target.value)} placeholder="اكتب وصفًا مختصرًا يساعد الجيران على معرفة نشاطك."/></label>
      <button className="btn business-next" type="button" onClick={()=>{const fields=[...formRef.current.querySelectorAll('[data-step="1"] input,[data-step="1"] select,[data-step="1"] textarea')];if(fields.every(field=>field.reportValidity()))moveStep(2)}}>التالي: التواصل</button>
      </div>
      <div className="business-form-step" data-step="2" hidden={step!==2}>
      <details className="ux-fold" open={editId?true:undefined}><summary><span className="lock-form-section"><Icon name="home" size={20}/><span>المكان والمواعيد</span></span><small>اختياري</small></summary>
      <div className="business-form-row"><label className="field">عنوان أو معلم عام <small>اختياري</small><input name="public_location" maxLength="120" value={form.public_location||''} onChange={e=>set('public_location',e.target.value)} placeholder="مثال: بجوار ميدان معروف"/></label><label className="field">مواعيد العمل <small>اختياري</small><input name="hours_text" maxLength="120" value={form.hours_text||''} onChange={e=>set('hours_text',e.target.value)} placeholder="مثال: يوميًا من 10 ص إلى 8 م"/></label></div>
      </details>
      <div className="lock-form-section"><Icon name="phone" size={20}/><h2>التواصل مع الجيران</h2></div>
      <label className="field">رقم التواصل المعلن<input name="public_phone" type="tel" inputMode="numeric" pattern="01[0125][0-9]{8}" maxLength="11" required value={form.public_phone||''} onChange={e=>set('public_phone',e.target.value.replace(/[^0-9]/g,'').slice(0,11))} placeholder="01xxxxxxxxx"/><small>لن يظهر الرقم للجمهور إلا بعد اعتماد النشاط وموافقتك.</small></label>
      <label className="business-consent"><input type="checkbox" checked={form.contact_consent} onChange={e=>set('contact_consent',e.target.checked)} required/><span>أوافق على نشر رقم التواصل للجمهور بعد اعتماد النشاط. لن أضع عنوان منزلي أو بيانات خاصة بالآخرين.</span></label>
      <button type="button" className="btn secondary business-prev" onClick={()=>moveStep(1)} disabled={saving}>رجوع للبيانات</button>
      <button className="btn business-submit" type="submit" disabled={saving}>{saving?'جارٍ الإرسال…':editId?'حفظ التعديلات':'إرسال للاعتماد الأول'}</button><p className="business-form-status" role="status" aria-live="polite">{notice}</p>
      </div>
    </form>:null}
  </div>;
}
function BusinessManage({active,ready,routeHash}) {
  const parts=routeHash.slice(1).split('/');
  const mode=parts[0]==='manage'?'manage':parts[0]==='item'?'item':'';
  const type=mode==='item'?(parts[1]==='offers'||parts[1]==='catalog_items'?parts[1]:'__invalid__'):'catalog_items';
  const businessId=(()=>{try{return decodeURIComponent(mode==='manage'?parts[1]||'':parts[2]||'');}catch{return '__invalid__';}})();
  const itemId=(()=>{try{return mode==='item'?decodeURIComponent(parts[3]||''):'';}catch{return '__invalid__';}})();
  const [state,setState]=useState('loading');
  const [data,setData]=useState({business:null,items:[],offers:[],metrics:null});
  const [item,setItem]=useState({name:'',title:'',kind:'product',description:'',price:'',old_price:'',available:true,starts_at:'',ends_at:''});
  const [notice,setNotice]=useState('');
  const [saving,setSaving]=useState(false);
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    if(!active||!ready||!mode)return;
    let cancelled=false;setState('loading');setNotice('');
    const load=mode==='manage'?window.nargisBusinessManageFeed?.(businessId):window.nargisBusinessItemFormData?.(type,businessId,itemId);
    if(!load||typeof load.then!=='function'){setState('error');return;}
    Promise.resolve(load).then(result=>{if(cancelled)return;if(result.state!=='ready'){setState(result.state||'error');return;}if(mode==='manage'){setData(result);setState('ready');}else{setData({business:result.business,items:[],offers:[]});setItem(result.item);setState('ready');}}).catch(()=>{if(!cancelled)setState('error');});
    return()=>{cancelled=true;};
  },[active,ready,mode,type,businessId,itemId,attempt]);
  if(!active)return null;
  const money=value=>value==null||value===''?'السعر عند التواصل':`${new Intl.NumberFormat('ar-EG',{maximumFractionDigits:2}).format(Number(value))} ج.م`;
  const metricValue=event=>{const row=data.metrics?.find(item=>item.event===event);return row?new Intl.NumberFormat('ar-EG').format(Number(row.total)||0):'٠';};
  const dateValue=value=>{const date=new Date(value);return Number.isNaN(+date)?'':new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,16);};
  const set=(key,value)=>setItem(current=>({...current,[key]:value}));
  const submit=async e=>{e.preventDefault();if(saving)return;setSaving(true);setNotice('');try{const saved=await window.nargisSaveBusinessItem(type,businessId,itemId,item);if(location.hash===routeHash){window.nargisSuccessV51?.(saved?.status==='approved'?'تم النشر بنجاح':'تم حفظ العنصر. تابع حالته');location.hash=!itemId&&saved?.status==='approved'&&saved?.id?'#item/'+type+'/'+encodeURIComponent(businessId)+'/'+encodeURIComponent(saved.id):'#manage/'+encodeURIComponent(businessId);}}catch(error){setNotice(error?.message||'تعذر الحفظ. راجع البيانات وحاول مرة أخرى.');setSaving(false);}};
  return <div className="business-manage-page">
    <a className="form-back" href={mode==='item'?`#manage/${encodeURIComponent(businessId)}`:'#mine'}>‹ {mode==='item'?'إدارة النشاط':'أنشطتي'}</a>
    {state==='loading'?<div className="business-form-skeleton" aria-label="جاري تحميل النشاط"><i/><i/><i/></div>:null}
    {state==='signed-out'?<section className="role-home-message"><b>سجّل الدخول للمتابعة</b><p>إدارة المنتجات والعروض مرتبطة بحساب صاحب النشاط.</p><a className="btn" href="#account">تسجيل الدخول</a></section>:null}
    {state==='unavailable'?<section className="role-home-message"><b>النشاط غير متاح لهذه العملية</b><p>تأكد من ملكية النشاط أو حالة اعتماده.</p><a className="btn secondary" href="#mine">العودة لأنشطتي</a></section>:null}
    {state==='error'?<section className="role-home-message" role="status"><b>تعذر تحميل بيانات النشاط</b><p>تحقق من الاتصال وحاول مرة أخرى.</p><button className="btn secondary" type="button" onClick={()=>setAttempt(x=>x+1)}>حاول مرة تانية</button></section>:null}
    {state==='ready'&&mode==='manage'?<>
      <header className="business-manage-heading"><small>{data.business?.area_id==='n2'?'النرجس 2':'النرجس 1'} · {businessState[data.business?.status]||data.business?.status}</small><h1>{data.business?.name}</h1><p>{data.business?.description}</p><div className="business-manage-actions"><a className="btn secondary" href={`#edit/${encodeURIComponent(businessId)}`}>تعديل بيانات النشاط</a>{data.business?.status==='approved'?<><a className="btn" href={`#item/catalog_items/${encodeURIComponent(businessId)}`}>إضافة منتج أو منيو</a><a className="btn business-offer-cta" href={`#item/offers/${encodeURIComponent(businessId)}`}>إنشاء عرض</a></>:null}</div></header>
      <section className="lock-tools" aria-label="أدوات النشاط"><h2>أدوات النشاط</h2><div className="lock-tools-grid">
        <a href={`#business-life/${encodeURIComponent(businessId)}`}><Icon name="home" size={21}/><span>الحالة والمواعيد</span></a>
        {data.business?.status!=='suspended'?<a href={`#photo/business/${encodeURIComponent(businessId)}`}><Icon name="shop" size={21}/><span>صورة النشاط</span></a>:null}
        {data.business?.status==='approved'?<><a href={`#merchant-inbox/${encodeURIComponent(businessId)}/0`}><Icon name="list" size={21}/><span>طلبات الجيران</span></a><a href={`#catalog-tools/${encodeURIComponent(businessId)}`}><Icon name="tag" size={21}/><span>إدارة المنتجات</span></a><a href={`#merchant05/${encodeURIComponent(businessId)}`}><Icon name="check" size={21}/><span>التوثيق والولاء</span></a></>:null}
        </div></section>
      {data.business?.status==='approved'&&<a className="rating-feedback-link" href={`#rating-feedback/${encodeURIComponent(businessId)}`}><span>★ تقييمات نشاطك</span><small>آراء العملاء الخاصة ‹</small></a>}
      {data.business?.status==='approved'?<section className="business-metrics" aria-label="تفاعلات النشاط المسجلة خلال آخر 30 يومًا"><div><small>آخر 30 يومًا · تفاعلات مسجلة</small><b>حضور نشاطك</b></div>{data.metrics===null?<p role="status">الإحصاءات غير متاحة حاليًا.</p>:<div className="business-metrics-grid">{[['view','مشاهدات'],['contact','نقرات التواصل'],['catalog','فتح المنتجات']].map(([key,label])=><article key={key}><strong>{metricValue(key)}</strong><span>{label}</span></article>)}</div>}</section>:null}
      {data.business?.status!=='approved'?<section className="role-home-message"><b>إضافة المنتجات والعروض متاحة بعد اعتماد النشاط</b><p>تقدر تعديل بيانات النشاط وإعادة تقديمه للمراجعة من هنا.</p></section>:null}
      <div className="role-home-section-title"><div><small>عناصر مرتبطة بهذا النشاط</small><h2>المنتجات والمنيو والخدمات</h2></div></div>
      {data.items?.length?<div className="managed-items">{data.items.map(row=><article className="managed-item" key={row.id}><ListingPhoto className="managed-item-icon" kind="product" id={row.id} fallback={<ReferenceCategoryArt name={row.kind==='service'?'tools':row.kind==='menu'?'bowl':'store'}/>}/><div><b>{row.name}</b><small>{row.kind==='menu'?'منيو':row.kind==='service'?'خدمة':'منتج'} · {businessState[row.status]||row.status}{row.available===false?' · غير متاح':''}</small><p>{row.description}</p></div><div className="managed-item-side"><strong>{money(row.price)}</strong>{row.status!=='suspended'?<a href={`#item/catalog_items/${encodeURIComponent(businessId)}/${encodeURIComponent(row.id)}`}>تعديل</a>:null}</div></article>)}</div>:<section className="role-home-message"><b>لا توجد منتجات أو خدمات بعد</b><p>أضف عناصر منشورة بعد اعتماد النشاط.</p></section>}
      <div className="role-home-section-title"><div><small>بيانات العروض الفعلية</small><h2>العروض</h2></div></div>
      {data.offers?.length?<div className="managed-items">{data.offers.map(row=><article className="managed-item" key={row.id}><ListingPhoto className="managed-item-icon offer" kind="offer" id={row.id} fallback={<ReferenceCategoryArt name="offer"/>}/><div><b>{row.title}</b><small>{businessState[row.status]||row.status} · حتى {row.ends_at?new Date(row.ends_at).toLocaleDateString('ar-EG'):''}</small><p>{row.description}</p></div><div className="managed-item-side"><strong>{money(row.price)}</strong>{row.status!=='suspended'?<a href={`#item/offers/${encodeURIComponent(businessId)}/${encodeURIComponent(row.id)}`}>تعديل</a>:null}</div></article>)}</div>:<section className="role-home-message"><b>لا توجد عروض بعد</b><p>أضف عرضًا بعد اعتماد النشاط.</p></section>}
    </>:null}
    {state==='ready'&&mode==='item'?<>
      <header className="business-form-heading"><small>{data.business?.name}</small><h1>{type==='offers'?(itemId?'تعديل العرض':'إنشاء عرض'):(itemId?'تعديل عنصر':'إضافة منتج أو خدمة')}</h1><p>{itemId&&item.status!=='approved'?'تابع حالة المراجعة الحالية بعد الحفظ.':'ينشر المحتوى السليم مباشرة للنشاط المعتمد، مع إمكانية الرقابة اللاحقة.'}</p></header>
      <form className="business-form-card" onSubmit={submit} onInvalid={e=>{e.preventDefault();setNotice(e.target.validationMessage||'راجع البيانات المطلوبة.');e.target.focus();}}>
        <label className="field">{type==='offers'?'اسم العرض':'اسم المنتج أو الخدمة'}<input required minLength="2" maxLength="100" value={(type==='offers'?item.title:item.name)??''} onChange={e=>set(type==='offers'?'title':'name',e.target.value)}/></label>
        {type==='catalog_items'?<label className="field">نوع العنصر<select value={item.kind||'product'} onChange={e=>set('kind',e.target.value)}><option value="product">منتج</option><option value="menu">منيو</option><option value="service">خدمة</option></select></label>:null}
        <label className="field">الوصف {type==='offers'?null:<small>اختياري</small>}<textarea minLength={type==='offers'?5:undefined} required={type==='offers'} maxLength="500" value={item.description||''} onChange={e=>set('description',e.target.value)}/></label>
        <div className="business-form-row"><label className="field">السعر بالجنيه<input type="number" min="0" max="9999999999" step="0.01" required={type==='offers'} value={item.price??''} onChange={e=>set('price',e.target.value)}/></label>{type==='offers'?<label className="field">السعر السابق <small>اختياري</small><input type="number" min="0" max="9999999999" step="0.01" value={item.old_price??''} onChange={e=>set('old_price',e.target.value)}/></label>:null}</div>
        {type==='offers'?<><div className="v5-offer-period"><b>مدة العرض</b><div className="actions">{[1,3,7].map(days=><button key={days} type="button" className="btn secondary" onClick={()=>setItem(current=>{const start=new Date(current.starts_at);const valid=Number.isFinite(+start)?start:new Date();return {...current,starts_at:valid.toISOString(),ends_at:new Date(+valid+days*86400000).toISOString()}})}>{days===1?'يوم':days===3?'3 أيام':'أسبوع'}</button>)}</div>{Number(item.old_price)>Number(item.price)&&Number(item.old_price)>0&&item.price!==''?<p role="status">خصم {Math.round((1-Number(item.price)/Number(item.old_price))*100)}٪</p>:null}</div><div className="business-form-row"><label className="field">بداية العرض<input type="datetime-local" required value={dateValue(item.starts_at)} onChange={e=>set('starts_at',e.target.value)}/></label><label className="field">نهاية العرض<input type="datetime-local" required value={dateValue(item.ends_at)} onChange={e=>set('ends_at',e.target.value)}/></label></div></>:<label className="business-consent"><input type="checkbox" checked={item.available!==false} onChange={e=>set('available',e.target.checked)}/><span>العنصر متاح للجمهور</span></label>}
        <button className="btn business-submit" type="submit" disabled={saving}>{saving?'جارٍ الإرسال…':itemId?'حفظ التعديلات':'نشر الآن'}</button><p className="business-form-status" role="status" aria-live="polite">{notice}</p>
      </form>
      {itemId&&item.status==='approved'?<ListingPhotoEditor key={type+itemId} kind={type==='offers'?'offer':'product'} id={itemId}/>:<p className="muted">يمكنك إضافة صورة مستقلة بعد نشر العنصر.</p>}
    </>:null}
  </div>;
}
const controlLinks=[['#moderate/businesses/pending/0','الأنشطة','shop',['businesses']],['#moderate/catalog_items/all/0','المنتجات والمنيو','tag',['catalog_items']],['#moderate/offers/all/0','العروض','tag',['offers']],['#moderate/community_posts/all/0','المنشورات','list',['community_posts']],['#moderate/request_replies/all/0','ردود مين عنده؟','list',['request_replies']],['#moderate/business_verifications/pending/0','طلبات التوثيق','check',['business_verifications']],['#moderate/reports/pending/0','البلاغات','bell',['reports']],['#request-admin/moderation_appeals/pending/0','الاعتراضات','check',['moderation_appeals']],['#request-admin/account_requests/pending/0','طلبات الحسابات','user',['account_requests']],['#photo-review/0/pending','صور الأنشطة والمنشورات','list',['entity_photos']],['#listing-photo-review/0/approved','صور المنتجات والعروض','shop',[]],['#audit-log','سجل القرارات','list',[]],['#admin-accounts/0','حسابات الإدارة','user',[]]];
const businessState={pending:'قيد المراجعة',approved:'منشور',rejected:'يحتاج تعديلًا',suspended:'موقوف'};
function RoleHome({role,active,ready}) {
  const [feed,setFeed]=useState({state:'loading'});
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    if(!active||!ready||typeof window.nargisRoleHomeFeed!=='function')return;
    let cancelled=false;setFeed({state:'loading'});
    window.nargisRoleHomeFeed(role).then(result=>{if(!cancelled)setFeed(result);})
      .catch(()=>{if(!cancelled)setFeed({state:'error'});});
    return()=>{cancelled=true;};
  },[role,active,ready,reload]);
  if(!active)return null;
  const control=role==='control';
  const branding=applications[role];
  const title=control?'لوحة المراجعة':'إدارة نشاطك';
  const login=<section className="role-home-message"><b>{feed.state==='unauthorized'?'الحساب غير مخوّل للإدارة':'سجّل الدخول للمتابعة'}</b><p>{feed.state==='unauthorized'?'قدّم طلب صلاحية الإدارة من حسابك؛ يراجع المالك الطلب.':'استخدم حسابك للوصول إلى بياناتك المحفوظة.'}</p><a className="btn" href="#account">{feed.state==='unauthorized'?'طلب صلاحية الإدارة':'تسجيل الدخول'}</a></section>;
  return <div className={`role-home ${control?'control-home':'business-home'}`}>
    <section className="role-home-hero"><div className="role-home-brand"><img src={referenceArt+role+"-symbol.webp"} alt="" width="48" height="48"/><span><small>{branding.name}</small><b>{branding.tagline}</b></span></div><span className="role-home-kicker">{control?'مركز الإشراف':'مساحة صاحب النشاط'}</span><h1>{title}</h1><p>{control?'راقب المحتوى المنشور والبلاغات واعتماد الأنشطة الجديدة من مكان واحد.':'تابع حالة نشاطك وأكمل تحديث بياناته بسرعة.'}</p>{!control&&feed.state==='ready'&&feed.businesses.length>0?<a className="btn" href="#business/new"><Icon name="plus" size={18}/> إضافة نشاط</a>:null}</section>
    {feed.state==='loading'?<div className={control?"ux-queue-skeletons":"ux-owned-skeletons"} role="status" aria-label="جاري تحميل البيانات">{[0,1,2].map(i=><ContentSkeleton key={i} kind={control?"queue":"owned"}/>)}</div>:null}
    {feed.state==='error'?<section className="role-home-message" role="status"><b>تعذر تحميل البيانات</b><p>تحقق من الاتصال وحاول مرة أخرى.</p><button className="btn secondary" type="button" onClick={()=>setReload(x=>x+1)}>إعادة المحاولة</button></section>:null}
    {feed.state==='signed-out'||feed.state==='unauthorized'?login:null}
    {feed.state==='profile-required'?<section className="role-home-message"><b>كمّل بياناتك للبدء</b><p>سجّل اسمك ورقم تليفونك أولًا، ثم أضف نشاطك.</p><a className="btn" href="#account">استكمال البيانات</a></section>:null}
    {feed.state==='ready'&&!control?<>
      <div className="role-home-section-title"><div><h2>أنشطتك</h2></div>{feed.businesses.length>0&&<a href="#business/new">إضافة نشاط</a>}</div>
      {feed.businesses.length?<div className="owned-businesses">{feed.businesses.map((b,i)=><article className="owned-business" key={b.id}><ApprovedBusinessPhoto businessId={b.id} index={i} className="owned-business-photo"/><div className="owned-business-copy"><small>{b.area} · {b.category}</small><b>{b.name}</b><span className={`business-state state-${b.status}`}>{businessState[b.status]||'الحالة قيد التحقق'}{b.paused?' · متوقف مؤقتًا':''}</span></div><a className="owned-business-action" href={`#manage/${encodeURIComponent(b.id)}`}>إدارة</a>{b.status==='rejected'?<a className="owned-business-edit" href={`#edit/${encodeURIComponent(b.id)}`}>تعديل وإعادة التقديم</a>:null}</article>)}</div>:<section className="role-home-message"><b>لسه ما أضفتش نشاطًا</b><p>أضف محلًا أو خدمة أو مشروعًا منزليًا لبدء المراجعة.</p><a className="btn" href="#business/new">إضافة أول نشاط</a></section>}
      <div className="role-home-shortcuts"><a href="#growth"><Icon name="tag" size={20}/> روّج لنشاطك</a><a href="#account"><Icon name="user" size={20}/> الحساب والإعدادات</a></div>
    </>:null}
    {feed.state==='ready'&&control?<>
      <section className="control-live-total"><b>{new Intl.NumberFormat('ar-EG').format(feed.total||0)}</b><span>عنصر ينتظر المراجعة حسب قوائم الإدارة</span></section>
      <div className="role-home-section-title"><div><small>أعداد فعلية من قاعدة البيانات</small><h2>مراجعة وإشراف</h2></div><a href="#audit-log">سجل القرارات</a></div>
      <div className="control-queue-grid">{controlLinks.map(([href,label,icon,keys],i)=>{const count=keys.reduce((sum,key)=>sum+Number(feed.queue?.[key]||0),0);return <a href={href} key={href} className={`control-queue tone-${i%6+1}`}><span><Icon name={icon} size={22}/></span><b>{label}</b>{keys.length?<strong>{new Intl.NumberFormat('ar-EG').format(count)}</strong>:null}<small>{keys.length?'عنصر بانتظار الإجراء':'فتح القائمة'}</small></a>;})}</div>
      <div className="role-home-shortcuts"><a href="#ratings-admin"><span aria-hidden="true">★</span> تقييمات الأنشطة</a><a href="#admin-accounts/0"><Icon name="user" size={20}/> إدارة الحسابات</a><a href="#admin-businesses-control/0"><Icon name="briefcase" size={20}/> التحكم في الأنشطة</a><a href="#admin-control-audit/0"><Icon name="clipboard-list" size={20}/> سجل قرارات التحكم</a><a href="#ads-admin"><Icon name="tag" size={20}/> إدارة الإعلانات</a><a href="#growth-admin"><Icon name="tag" size={20}/> طلبات الإعلانات والباقات</a><a href="#broadcast-admin"><Icon name="bell" size={20}/> إرسال الإشعارات</a><a href="#taxonomy"><Icon name="list" size={20}/> التصنيفات والتخصصات</a><a href="#admin-sections"><Icon name="list" size={20}/> إدارة أقسام التطبيق</a><a href="#account"><Icon name="user" size={20}/> الحساب والإعدادات</a></div>
    </>:null}
  </div>;
}
const AdminSections=React.lazy(()=>import('./admin-sections.jsx'));
const legacyScripts = ['legacy-runtime.js'];

// Installation is a browser-controlled PWA action, never an APK download.
function InstallOffer({role,ready,routeHash,installSlot}){
 const app=applications[role],key='nargis-install-offer-v2:'+role;
 const native=useRef(null),dialog=useRef(null),seen=useRef(false);
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[instructions,setInstructions]=useState(false);
 const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const [installed,setInstalled]=useState(standalone);
 const home=routeHash==='#'+app.start;
 const markSeen=()=>{seen.current=true;try{sessionStorage.setItem(key,'1')}catch{}};
 const dismiss=()=>{markSeen();setOpen(false);setInstructions(false);};
 useEffect(()=>{
  const before=e=>{e.preventDefault();native.current=e;};
  const done=()=>{native.current=null;markSeen();setInstalled(true);setOpen(false);};
  const mode=window.matchMedia('(display-mode: standalone)');
  const changed=()=>{if(standalone())done();else setInstalled(false);};
  window.addEventListener('beforeinstallprompt',before);window.addEventListener('appinstalled',done);mode.addEventListener?.('change',changed);
  return()=>{window.removeEventListener('beforeinstallprompt',before);window.removeEventListener('appinstalled',done);mode.removeEventListener?.('change',changed)};
 },[role]);
 useEffect(()=>{
  // Never interrupt a deep-linked task or active form with an automatic install offer.
  // Keep the approved first-entry offer and manual install affordance on each role home.
  if(!ready||installed||seen.current||!home)return;
  try{if(sessionStorage.getItem(key)==='1'){seen.current=true;return}}catch{}
  let timer;const show=()=>{if(document.body.hasAttribute('data-booting'))return;observer.disconnect();timer=setTimeout(()=>{if((location.hash||'#'+app.start)==='#'+app.start&&!standalone()&&!seen.current&&!document.querySelector('dialog[open]')){markSeen();setOpen(true)}},450)};
  const observer=new MutationObserver(show);observer.observe(document.body,{attributes:true,attributeFilter:['data-booting']});show();
  return()=>{observer.disconnect();clearTimeout(timer)};
 },[ready,installed,role,routeHash,home]);
 useEffect(()=>{
  const d=dialog.current;if(!d)return;
  if(open&&!d.open)d.showModal();else if(!open&&d.open)d.close();
 },[open,installed]);

 const install=async()=>{
  if(busy)return;const event=native.current;
  if(!event){setInstructions(true);return}
  setBusy(true);native.current=null;
  try{await event.prompt();const choice=await event.userChoice;if(choice?.outcome==='accepted'){markSeen();setOpen(false);}else dismiss()}
  catch{setInstructions(true)}finally{setBusy(false)}
 };
 const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const inApp=/FBAN|FBAV|Instagram|Messenger|WhatsApp|; wv\)/i.test(navigator.userAgent);
 if(installed||!ready)return null;
 return <>
  {home&&!open&&(role==='resident'?(installSlot?createPortal(<div className="install-entry"><button id="install-app" type="button" onClick={()=>{setInstructions(false);markSeen();setOpen(true)}}><span className="install-entry-icon" aria-hidden="true"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M12 6v8m-3-3 3 3 3-3m-4 5h2"/></svg></span><span className="install-entry-copy"><strong>ثبّت التطبيق</strong><small>النرجس أقرب إليك</small></span><span className="install-entry-arrow" aria-hidden="true">‹</span></button></div>,installSlot):null):<div className="install-entry"><button id="install-app" type="button" onClick={()=>{setInstructions(false);markSeen();setOpen(true)}}><span className="install-entry-icon" aria-hidden="true"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M12 6v8m-3-3 3 3 3-3m-4 5h2"/></svg></span><span className="install-entry-copy"><strong>ثبّت التطبيق</strong><small>النرجس أقرب إليك</small></span><span className="install-entry-arrow" aria-hidden="true">‹</span></button></div>)}
  <dialog ref={dialog} className={'install-offer install-offer-'+role} aria-labelledby="install-offer-title" aria-describedby="install-offer-desc" onCancel={e=>{e.preventDefault();if(!busy)dismiss()}} onClick={e=>{if(e.target===e.currentTarget&&!busy)dismiss()}}>
   <div className="install-offer-body">
    <button className="install-offer-close" type="button" aria-label="إغلاق" disabled={busy} onClick={dismiss}>×</button>
    <div className="install-offer-art"><span className="install-offer-device"><img src={app.icon} width="80" height="80" alt=""/></span><span className="install-offer-bolt" aria-hidden="true">↯</span></div>
    <span className="install-offer-kicker">{app.name} • على موبايلك</span>
    <h2 id="install-offer-title">أهلًا بك في {app.name}</h2>
    <p id="install-offer-desc">محلات وخدمات منطقتك، بضغطة واحدة</p>
    <div className="install-offer-benefits">{[['shop','كل ما تحتاجه بالقرب منك','محلات وخدمات في منطقتك'],['tag','اكتشف أفضل العروض','عروض منشورة من أصحاب الأنشطة'],['check','وصول سهل وسريع','افتح التطبيق مباشرة من الشاشة الرئيسية']].map(([icon,title,desc])=><div key={icon}><span><Icon name={icon} size={25}/></span><div><b>{title}</b><small>{desc}</small></div></div>)}</div>
    {instructions?<div className="install-offer-guide" role="status"><strong>طريقة التثبيت</strong><p>{inApp?'افتح الرابط في Chrome أو Safari من قائمة المتصفح، وبعدها اختار تثبيت التطبيق أو إضافة إلى الشاشة الرئيسية.':ios?'من Safari اضغط مشاركة، ثم «إضافة إلى الشاشة الرئيسية»، واضغط إضافة.':'من قائمة المتصفح (⋮) اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية» لو الخيار متاح.'}</p></div>:null}
    <button className="install-offer-primary" type="button" disabled={busy} onClick={instructions?dismiss:install}>{busy?'جاري فتح التثبيت…':instructions?'تمام، فهمت':'ثبّت التطبيق'}</button>
    <button className="install-offer-later" type="button" disabled={busy} onClick={dismiss}>مش دلوقتي</button>
   </div>
  </dialog>
 </>;
}
// Contextual opt-in; never trigger native permission without an explicit click.
function PushOffer({role,ready,routeHash}){
 const dialog=useRef(null),dismissed=useRef(new Map()),generation=useRef(0),inFlight=useRef(false);
 const [candidate,setCandidate]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[authRevision,setAuthRevision]=useState(0);
 const app=applications[role],home=routeHash==='#'+app.start;
 const key=id=>'nargis-push-offer-v1:'+role+':'+id;
 const deferred=id=>{let saved=dismissed.current.get(id)||'';try{saved=localStorage.getItem(key(id))||saved}catch{}return saved==='enabled'||Number(saved)>Date.now()};
 const remember=(id,value)=>{dismissed.current.set(id,value);try{localStorage.setItem(key(id),value)}catch{}};
 const close=(defer=false)=>{if(defer&&candidate)remember(candidate,String(Date.now()+7*86400000));setCandidate(null);setError('')};
 useEffect(()=>{const changed=()=>{generation.current++;setCandidate(null);setError('');setAuthRevision(x=>x+1)};window.addEventListener('nargis-auth-changed',changed);return()=>window.removeEventListener('nargis-auth-changed',changed)},[]);
 useEffect(()=>{
  if(!ready||!home||!['resident','business'].includes(role)){setCandidate(null);return}
  let alive=true,timer;const run=async()=>{
   if(!alive)return;
   if(document.body.hasAttribute('data-booting')||document.querySelector('dialog[open]')||inFlight.current||document.visibilityState==='hidden'){timer=setTimeout(run,750);return}
   try{const state=await window.nargisPushOfferState?.();if(!alive||!state?.userId||deferred(state.userId))return;
    if(location.hash!=='#'+app.start||document.visibilityState==='hidden')return;
    if(document.querySelector('dialog[open]')){timer=setTimeout(run,750);return}
    setError('');setCandidate(state.userId);
   }catch{/* no prompt when offline or unable to confirm eligibility */}
  };
  timer=setTimeout(run,1000);return()=>{alive=false;clearTimeout(timer)};
 },[role,ready,home,routeHash,authRevision]);
 useEffect(()=>{const d=dialog.current;if(!d)return;if(candidate&&home&&!d.open){if(!document.querySelector('dialog[open]'))d.showModal();else setCandidate(null)}else if((!candidate||!home)&&d.open)d.close()},[candidate,home]);
 const enable=async()=>{
  if(!candidate||busy||inFlight.current)return;
  const id=candidate,epoch=generation.current;inFlight.current=true;setBusy(true);setError('');
  try{if(await window.nargisEnablePush()!==true)throw Error('تعذر ربط الجهاز. حاول مرة أخرى.');if(epoch!==generation.current)return;
   remember(id,'enabled');close();window.nargisSuccessV51?.('تم تفعيل إشعارات الموبايل');window.dispatchEvent(new Event('nargis-notices-changed'));
  }catch(e){if(epoch!==generation.current)return;if(typeof Notification!=='undefined'&&Notification.permission==='denied'){remember(id,String(Date.now()+7*86400000));setError('الإشعارات محظورة. يمكنك السماح بها لاحقًا من إعدادات المتصفح أو الهاتف.')}else setError(e?.message||'تعذر تفعيل الإشعارات. حاول مرة أخرى.')}
  finally{inFlight.current=false;setBusy(false)}
 };
 if(!['resident','business'].includes(role)||!ready)return null;
 return <dialog ref={dialog} className={'install-offer install-offer-'+role+' push-offer'} aria-labelledby="push-offer-title" aria-describedby="push-offer-desc" onCancel={e=>{e.preventDefault();if(!busy)close(true)}} onClick={e=>{if(e.target===e.currentTarget&&!busy)close(true)}}>
  <div className="install-offer-body">
   <button type="button" className="install-offer-close" aria-label="إغلاق" disabled={busy} onClick={()=>close(true)}>×</button>
   <div className="install-offer-art"><span className="install-offer-device"><Icon name="bell" size={54}/></span></div>
   <h2 id="push-offer-title">خليك على اطلاع بكل جديد 🔔</h2>
   <p id="push-offer-desc">{role==='business'?'اعرف أول بأول طلبات العملاء وتحديثات نشاطك ورسائل الإدارة، حتى والتطبيق مقفول.':'تابع الردود على طلباتك والعروض المهمة ورسائل النرجس، حتى والتطبيق مقفول.'}</p>
   <p className="muted">تقدر توقف الإشعارات أو تغيّر تفضيلاتك في أي وقت.</p>
   {error&&<p role="status" className="install-offer-guide">{error}</p>}
   <button type="button" className="install-offer-primary" id="push-offer-enable" disabled={busy||(typeof Notification!=='undefined'&&Notification.permission==='denied')} onClick={enable}>{busy?'جاري التفعيل…':'فعّل الإشعارات'}</button>
   <button type="button" className="install-offer-later" disabled={busy} onClick={()=>close(true)}>مش دلوقتي</button>
  </div>
 </dialog>;
}
// Persistent feedback, outside route components, survives navigation.
function ActionFeedback(){
 const [feedback,setFeedback]=useState(null);
 const seq=useRef(0);
 useEffect(()=>{const receive=event=>{const message=event.detail;if(typeof message==='string'&&message.trim())setFeedback({message:message.trim().slice(0,180),id:++seq.current})};window.addEventListener('nargis-action-success',receive);return()=>window.removeEventListener('nargis-action-success',receive)},[]);
 useEffect(()=>{if(!feedback)return;const timer=setTimeout(()=>setFeedback(null),3200);return()=>clearTimeout(timer)},[feedback]);
 return <div className="v51-feedback-region" role="status" aria-live="polite" aria-atomic="true">{feedback&&<div key={feedback.id} className="v51-feedback"><span aria-hidden="true"><Icon name="check" size={24}/></span><strong>{feedback.message}</strong><button type="button" aria-label="إغلاق الرسالة" onClick={()=>setFeedback(null)}>×</button></div>}</div>;
}
window.nargisSuccessV51=message=>window.dispatchEvent(new CustomEvent('nargis-action-success',{detail:message}));
function NotificationBell({ready,routeHash,onRouteChange}){
 const [unread,setUnread]=useState(false);
 const isNotice=hash=>/^#notices(?:\/|$)/.test(hash);
 const open=isNotice(routeHash);
 const previous=useRef(null);
 const fallback='#'+(applications[document.body.dataset.appRole]?.start||'home');
 const toggle=event=>{event.preventDefault();const hash=location.hash||fallback;if(isNotice(hash)){const target=previous.current&&!isNotice(previous.current)?previous.current:fallback;location.replace(target);onRouteChange(location.hash||target);}else{previous.current=hash;location.hash='#notices';onRouteChange(location.hash||'#notices');}};
 useEffect(()=>{if(!ready)return;let live=true,busy=false,queued=false,generation=0;const refresh=async()=>{if(!live||document.visibilityState==='hidden')return;if(busy){queued=true;return}busy=true;const token=generation;try{const value=await window.nargisUnreadV51();if(live&&token===generation)setUnread(Boolean(value));}catch{}finally{if(token===generation){busy=false;if(queued){queued=false;refresh()}}}};const authChanged=()=>{generation++;busy=false;queued=false;setUnread(false);refresh()};refresh();const timer=setInterval(refresh,60000);document.addEventListener('visibilitychange',refresh);window.addEventListener('nargis-notices-changed',refresh);window.addEventListener('nargis-auth-changed',authChanged);return()=>{live=false;clearInterval(timer);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('nargis-notices-changed',refresh);window.removeEventListener('nargis-auth-changed',authChanged)}},[ready]);
 return <a className="header-action icon-only v51-bell" href="#notices" onClick={toggle} aria-expanded={open} aria-label={open?'إغلاق الإشعارات':unread?'الإشعارات، لديك تحديث جديد':'الإشعارات'}><Icon name="bell" size={21}/>{unread&&<span className="v51-unread-dot" aria-hidden="true"/>}</a>;
}
// React owns this static screen; keep the approved legacy labels, links, icons and layout.
const maintenanceIcons={
 wrench:<path d="M14.7 6.3a4.5 4.5 0 0 0-5.9 5.9L3 18l3 3 5.8-5.8a4.5 4.5 0 0 0 5.9-5.9L15 12l-3-3z"/>,
 siren:<path d="M7 18v-6a5 5 0 0 1 10 0v6M3 18h18v3H3zM12 2v2M4 6l2 2m14-2-2 2"/>,
 shop:<path d="M3 9l3-6h12l3 6v3a3 3 0 0 1-4.5 2.6 3 3 0 0 1-4.5 0 3 3 0 0 1-4.5 0A3 3 0 0 1 3 12zM5 15v6h14v-6M10 21v-6h4v6"/>,
 arrow:<path d="M20 12H4m7-7-7 7 7 7"/>
};
function MaintenanceIcon({name,size=20}){return <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{maintenanceIcons[name]}</svg>}
function ResidentMaintenance({ready}){
 const [enabled,setEnabled]=useState(false);
 useEffect(()=>{if(!ready)return;let cancelled=false;window.nargisVisibleSectionIds?.().then(ids=>{if(!cancelled)setEnabled(ids.includes('services'));}).catch(()=>{if(!cancelled)setEnabled(false);});return()=>{cancelled=true;};},[ready]);
 if(!ready||!enabled)return null;
 return <main className="react-legacy-maintenance" data-react-maintenance="true"><section className="video-intro"><div className="video-kicker">مساحتنا المشتركة</div><h1>خدمات الصيانة</h1><p>صنايعية وخدمات قريبة منك في النرجس.</p></section>{[
 ['#category/services','wrench',32,'دليل الصنايعية','استكشف خدمات الصيانة'],
 ['#community/urgent','siren',30,'الحقني','طلبات الخدمات العاجلة'],
 ['#urgent-now','shop',30,'متاح دلوقتي','الخدمات المتاحة حاليًا']
 ].map(([href,icon,size,title,description])=><a className="video-maint-card" href={href} key={href}><MaintenanceIcon name={icon} size={size}/><span>{title}<small>{description}</small></span><MaintenanceIcon name="arrow"/></a>)}<a className="btn video-wide" href="#publish">انشر طلبك أو نشاطك</a></main>;
}

function AppShell() {
  const navRef = useRef(null);
  const [routeHash,setRouteHash]=useState(()=>location.hash||'#'+(applications[document.body.dataset.appRole]?.start||'home'));
  const [legacyReady,setLegacyReady]=useState(false);
  const [residentStylesReady,setResidentStylesReady]=useState(()=>document.body.dataset.appRole!=='resident');
  const [residentDiscoveryStylesReady,setResidentDiscoveryStylesReady]=useState(false);
  const [installSlot,setInstallSlot]=useState(null);
  const role = Object.hasOwn(applications,document.body.dataset.appRole) ? document.body.dataset.appRole : 'resident';
  const app = applications[role];
  useEffect(()=>{if(role!=='resident')return;let cancelled=false;Promise.all([import('./resident-home.css'),import('./startup-community.css')]).then(()=>{if(!cancelled){performance.mark('nargis-resident-styles-ready');performance.measure('nargis-resident-react-shell-to-styles','nargis-react-shell-mounted','nargis-resident-styles-ready');setResidentStylesReady(true);}}).catch(()=>{if(!cancelled)setResidentStylesReady(true);});return()=>{cancelled=true;};},[role]);
  useEffect(()=>{if(role!=='resident'||routeHash!=='#directory-ui')return;let cancelled=false;import('./resident-discovery-v2.css').then(()=>{if(!cancelled)setResidentDiscoveryStylesReady(true);}).catch(()=>{if(!cancelled)setResidentDiscoveryStylesReady(true);});return()=>{cancelled=true;};},[role,routeHash]);
  useEffect(()=>{window.dispatchEvent(new Event('nargis-react-shell-ready'));performance.mark('nargis-react-shell-mounted');},[]);
  useEffect(()=>{const changed=()=>setRouteHash(location.hash||'#'+app.start);window.addEventListener('hashchange',changed);return()=>window.removeEventListener('hashchange',changed);},[app.start]);
  useEffect(() => {
    const updateCurrent = () => {
      const active=selectedNav(role,location.hash||'#'+app.start);
      navRef.current?.querySelectorAll('a').forEach(link=>{
        if(link.getAttribute('href')===active)link.setAttribute('aria-current','page');
        else link.removeAttribute('aria-current');
      });
    };
    updateCurrent();
    window.addEventListener('hashchange',updateCurrent);
    return()=>window.removeEventListener('hashchange',updateCurrent);
  }, [role,app.start]);
  useEffect(() => {
    let stopped = false;
    const load = async () => {
      const rolePreload=document.querySelector('link[data-legacy-role]');
      const extra=rolePreload?.getAttribute('href');
      if(rolePreload&&(!extra||rolePreload.dataset.legacyRole!==role||!['business','control'].includes(role)))throw Error('Invalid role runtime preload');
      // Classic role declarations precede shared routing; they have no top-level side effects.
      for (const src of [...(extra?[extra]:[]),...legacyScripts]) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          const preload = document.querySelector('link[rel="preload"][as="script"][href*="legacy-runtime.js"]');
          const runtimeHref=src===legacyScripts[0]?(preload?.getAttribute('href')||src):src;
          const runtimeURL=new URL(runtimeHref,document.baseURI);
          if(runtimeURL.origin!==location.origin||!(src===legacyScripts[0]?runtimeURL.pathname.endsWith('/legacy-runtime.js'):runtimeURL.pathname.endsWith('/legacy-'+role+'.js')&&/^\?v=[0-9a-f]{16}$/.test(runtimeURL.search))){reject(new Error('Invalid runtime URL'));return;}
          script.src = runtimeURL.href;
          script.async = false;
          script.onload = resolve;
          script.onerror = () => reject(new Error('تعذر تحميل التطبيق. تحقق من الاتصال ثم أعد المحاولة.'));
          document.body.append(script);
        });
        if (stopped) return;
      }
      const root=document.getElementById('main');
      if(root)root.setAttribute('aria-busy','false');
      // Auth callbacks and the legacy role router may replace the hash during boot.
      setRouteHash(location.hash||'#'+app.start);
      setLegacyReady(true);
      requestAnimationFrame(()=>requestAnimationFrame(()=>{if(stopped)return;window.dispatchEvent(new Event('nargis-boot-ready'));}));
    };
    load().catch(error => {
      if(stopped)return;
      document.getElementById('main')?.setAttribute('aria-busy','false');
      window.dispatchEvent(new Event('nargis-boot-failed'));
    });
    return () => { stopped = true; };
  }, []);
  return <>
    <ActionFeedback/>
    <button type="button" id="skip16" className="skip16">انتقل إلى المحتوى</button>
    <div className="shell">
      <header id="ref-header"><div className={`ref-header-inner app-header-${role}`}>
        <a className="brand" href={'#'+app.start} aria-label={app.name+' الرئيسية'}>
          <BrandLock role={role}/>
        </a>
        {<div className="ref-region-wrap" hidden={role!=='resident'} aria-hidden={role!=='resident'?true:undefined}><label className="region"><span className="region-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg></span><span className="region-copy"><small>منطقتك</small><select id="region" aria-label="اختر المنطقة" defaultValue="all"><option value="all">النرجس 1 و 2</option><option value="n1">النرجس 1</option><option value="n2">النرجس 2</option></select></span><span className="region-arrow" aria-hidden="true">⌄</span></label></div>}
        <div id="ref-head-actions">{role==='resident'&&<button className="video-circle" id="video-menu" type="button" aria-label="فتح القائمة"><Icon name="menu" size={20}/></button>}<NotificationBell ready={legacyReady} routeHash={routeHash} onRouteChange={setRouteHash}/></div>
      </div></header>
      <InstallOffer role={role} ready={legacyReady} routeHash={routeHash} installSlot={installSlot}/>
      <PushOffer role={role} ready={legacyReady} routeHash={routeHash}/>
      {role==='resident'&&!residentStylesReady&&<main className="smart-page" aria-busy="true"><section className="resident-empty" role="status">جاري تجهيز الصفحة…</section></main>}
      {role==='resident'&&residentStylesReady&&<>
      {role==='resident'&&<ResidentHome active={(routeHash||'#home')==='#home'} ready={legacyReady} installSlotRef={setInstallSlot}/>}
      {role==='resident'&&routeHash==='#directory-ui'&&!residentDiscoveryStylesReady&&<main className="smart-page" aria-busy="true"><section className="resident-empty" role="status">جاري تجهيز الاستكشاف…</section></main>}
      {role==='resident'&&residentDiscoveryStylesReady&&<ResidentDirectory active={routeHash==='#directory-ui'} ready={legacyReady}/>}
      {role==='resident'&&routeHash==='#maintenance-ui'&&<ResidentMaintenance ready={legacyReady}/>}
      {role==='resident'&&<ResidentOffers active={routeHash==='#offers-ui'||routeHash==='#category/offers'} ready={legacyReady}/>}
      {role==='resident'&&routeHash.startsWith('#listing/')&&<ListingDetail key={'listing:'+routeHash} ready={legacyReady} hash={routeHash}/>}
      </>}
      {role==='control'&&routeHash==='#admin-sections'&&<LazyRoute key={routeHash}><AdminSections ready={legacyReady}/></LazyRoute>}
      {role==='control'&&routeHash==='#ads-admin'&&<LazyRoute key={routeHash}><AdminAds ready={legacyReady}/></LazyRoute>}
      {role==='business'&&routeHash==='#growth'&&<LazyRoute key={routeHash}><MerchantGrowth ready={legacyReady}/></LazyRoute>}
      {role==='control'&&routeHash==='#growth-admin'&&<LazyRoute key={routeHash}><GrowthAdmin ready={legacyReady}/></LazyRoute>}
      {role==='control'&&routeHash==='#broadcast-admin'&&<LazyRoute key={routeHash}><BroadcastAdmin ready={legacyReady}/></LazyRoute>}
      {((role==='business'&&routeHash.startsWith('#rating-feedback/'))||(role==='control'&&routeHash==='#ratings-admin'))&&<LazyRoute key={routeHash}><RatingFeedback key={routeHash} role={role} ready={legacyReady} routeHash={routeHash}/></LazyRoute> }
      {role==='resident'&&<ResidentStore key={'store:'+routeHash} active={routeHash.startsWith('#store/')} ready={legacyReady} routeHash={routeHash}/>}
      {role==='business'&&<RoleHome role={role} active={(routeHash||'#mine')==='#mine'} ready={legacyReady}/>}
      {role==='business'&&<BusinessForm key={'business-form:'+routeHash} active={routeHash==='#business/new'||routeHash.startsWith('#edit/')} ready={legacyReady} routeHash={routeHash}/>}
      {role==='business'&&<BusinessManage key={'business-manage:'+routeHash} active={routeHash.startsWith('#manage/')||routeHash.startsWith('#item/')} ready={legacyReady} routeHash={routeHash}/>}
      {role==='control'&&<RoleHome role={role} active={(routeHash||'#admin-center')==='#admin-center'} ready={legacyReady}/>}
      <nav aria-label="القائمة الرئيسية" id="nav" ref={navRef}>{app.nav.map(([href,label,ico])=><a key={href} href={href}><Icon name={ico}/><span>{label}</span></a>)}</nav>
    </div>

  </>;
}

window.nargisReactOwnsRoute=()=>{const role=document.body.dataset.appRole,hash=location.hash;return role==='resident'&&(!hash||hash==='#home'||hash==='#directory-ui'||hash==='#offers-ui'||hash==='#maintenance-ui'||hash==='#category/offers'||hash.startsWith('#store/')||hash.startsWith('#listing/'))||role==='business'&&(!hash||hash==='#mine'||hash==='#growth'||hash==='#business/new'||hash.startsWith('#edit/')||hash.startsWith('#manage/')||hash.startsWith('#item/')||hash.startsWith('#rating-feedback/'))||role==='control'&&(!hash||(hash==='#admin-center'||hash==='#admin-sections'||hash==='#ads-admin'||hash==='#ratings-admin'||hash==='#growth-admin'||hash==='#broadcast-admin'));};

createRoot(document.getElementById('root')).render(<AppShell/>);
