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
const BusinessForm=React.lazy(()=>import('./business-workspace.jsx').then(m=>({default:m.BusinessForm})));
const BusinessManage=React.lazy(()=>import('./business-workspace.jsx').then(m=>({default:m.BusinessManage})));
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
const ResidentHome=React.lazy(()=>import('./resident-home-workspace.jsx').then(m=>({default:m.createResidentHome({Icon,homeCategories,homeCategorySections,CommerceCategoryArt,ApprovedBusinessPhoto,RatingStars,ApprovedBusinessCard,SmartPlacement,HomeAds,useSmartPlacements,useRatingSummaries})})));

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
const ResidentDirectory=React.lazy(()=>import('./resident-directory-workspace.jsx').then(m=>({default:m.createResidentDirectory({Icon,CommerceFilters,ContentSkeleton,ApprovedBusinessCard,SmartPlacement,useRatingSummaries,useSmartPlacements,recordSearchInterest})})));

let residentOffersPromise;
const loadResidentOffers=()=>residentOffersPromise ||= import('./resident-offers.jsx').then(m=>m.createResidentOffers({Icon,ContentSkeleton,SmartPlacement,ListingPhoto,ReferenceCategoryArt,useSmartPlacements}));
const ResidentOffers=React.lazy(()=>loadResidentOffers().then(Component=>({default:Component})));

let residentStorePromise;
const loadResidentStore=()=>residentStorePromise ||= import('./resident-store-workspace.jsx').then(m=>m.createResidentStore({Icon,BackLink,ListingPhoto,ReferenceCategoryArt,SmartPlacement,useRatingSummaries,RatingStars,RatingPanel,useSmartPlacements,catName,areaName}));
const ResidentStore=React.lazy(()=>loadResidentStore().then(Component=>({default:Component})));

const controlLinks=[['#moderate/businesses/pending/0','الأنشطة','shop',['businesses']],['#moderate/catalog_items/all/0','المنتجات والمنيو','tag',['catalog_items']],['#moderate/offers/all/0','العروض','tag',['offers']],['#moderate/community_posts/all/0','المنشورات','list',['community_posts']],['#moderate/request_replies/all/0','ردود مين عنده؟','list',['request_replies']],['#moderate/business_verifications/pending/0','طلبات التوثيق','check',['business_verifications']],['#moderate/reports/pending/0','البلاغات','bell',['reports']],['#request-admin/moderation_appeals/pending/0','الاعتراضات','check',['moderation_appeals']],['#request-admin/account_requests/pending/0','طلبات الحسابات','user',['account_requests']],['#photo-review/0/pending','صور الأنشطة والمنشورات','list',['entity_photos']],['#listing-photo-review/0/approved','صور المنتجات والعروض','shop',[]],['#audit-log','سجل القرارات','list',[]],['#admin-accounts/0','حسابات الإدارة','user',[]]];
const businessState={pending:'قيد المراجعة',approved:'منشور',rejected:'يحتاج تعديلًا',suspended:'موقوف'};
function useRoleHomeFeed(role,active,ready) {
  const [feed,setFeed]=useState({state:'loading'});
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    if(!active||!ready||typeof window.nargisRoleHomeFeed!=='function')return;
    let cancelled=false;setFeed({state:'loading'});
    window.nargisRoleHomeFeed(role).then(result=>{if(!cancelled)setFeed(result);})
      .catch(()=>{if(!cancelled)setFeed({state:'error'});});
    return()=>{cancelled=true;};
  },[role,active,ready,reload]);
  return {feed,retry:()=>setReload(x=>x+1)};
}
let businessHomePromise,controlHomePromise;
const loadBusinessHome=()=>businessHomePromise ||= import('./business-home-workspace.jsx').then(m=>m.createBusinessHome({useRoleHomeFeed,applications,referenceArt,Icon,ContentSkeleton,ApprovedBusinessPhoto,businessState}));
const loadControlHome=()=>controlHomePromise ||= import('./control-home-workspace.jsx').then(m=>m.createControlHome({useRoleHomeFeed,applications,referenceArt,Icon,ContentSkeleton,controlLinks}));
const BusinessHome=React.lazy(()=>loadBusinessHome().then(Component=>({default:Component})));
const ControlHome=React.lazy(()=>loadControlHome().then(Component=>({default:Component})));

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
const ResidentMaintenance=React.lazy(()=>import('./resident-maintenance.jsx').then(m=>({default:m.ResidentMaintenance})));

function AppShell({entryRole}={}) {
  const role = Object.hasOwn(applications,entryRole) ? entryRole : (Object.hasOwn(applications,document.body.dataset.appRole) ? document.body.dataset.appRole : 'resident');
  const navRef = useRef(null);
  const [routeHash,setRouteHash]=useState(()=>location.hash||'#'+(applications[role]?.start||'home'));
  const [legacyReady,setLegacyReady]=useState(false);
  const [residentStylesReady,setResidentStylesReady]=useState(()=>role!=='resident');
  const [residentDiscoveryStylesReady,setResidentDiscoveryStylesReady]=useState(false);
  const [installSlot,setInstallSlot]=useState(null);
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
      {role==='resident'&&<LazyRoute key="resident-home"><ResidentHome active={(routeHash||'#home')==='#home'} ready={legacyReady} installSlotRef={setInstallSlot}/></LazyRoute>}
      {role==='resident'&&routeHash==='#directory-ui'&&!residentDiscoveryStylesReady&&<main className="smart-page" aria-busy="true"><section className="resident-empty" role="status">جاري تجهيز الاستكشاف…</section></main>}
      {role==='resident'&&routeHash==='#directory-ui'&&residentDiscoveryStylesReady&&<LazyRoute key={routeHash}><ResidentDirectory active ready={legacyReady}/></LazyRoute>}
      {role==='resident'&&routeHash==='#maintenance-ui'&&<LazyRoute key={routeHash}><ResidentMaintenance ready={legacyReady}/></LazyRoute>}
      {role==='resident'&&(routeHash==='#offers-ui'||routeHash==='#category/offers')&&<LazyRoute key={routeHash}><ResidentOffers active ready={legacyReady}/></LazyRoute>}
      {role==='resident'&&routeHash.startsWith('#listing/')&&<ListingDetail key={'listing:'+routeHash} ready={legacyReady} hash={routeHash}/>}
      </>}
      {role==='control'&&routeHash==='#admin-sections'&&<LazyRoute key={routeHash}><AdminSections ready={legacyReady}/></LazyRoute>}
      {role==='control'&&routeHash==='#ads-admin'&&<LazyRoute key={routeHash}><AdminAds ready={legacyReady}/></LazyRoute>}
      {role==='business'&&routeHash==='#growth'&&<LazyRoute key={routeHash}><MerchantGrowth ready={legacyReady}/></LazyRoute>}
      {role==='control'&&routeHash==='#growth-admin'&&<LazyRoute key={routeHash}><GrowthAdmin ready={legacyReady}/></LazyRoute>}
      {role==='control'&&routeHash==='#broadcast-admin'&&<LazyRoute key={routeHash}><BroadcastAdmin ready={legacyReady}/></LazyRoute>}
      {((role==='business'&&routeHash.startsWith('#rating-feedback/'))||(role==='control'&&routeHash==='#ratings-admin'))&&<LazyRoute key={routeHash}><RatingFeedback key={routeHash} role={role} ready={legacyReady} routeHash={routeHash}/></LazyRoute> }
      {role==='resident'&&routeHash.startsWith('#store/')&&<LazyRoute key={routeHash}><ResidentStore active ready={legacyReady} routeHash={routeHash}/></LazyRoute>}
      {role==='business'&&routeHash==='#mine'&&<LazyRoute key={routeHash}><BusinessHome active ready={legacyReady}/></LazyRoute>}
      {role==='business'&&(routeHash==='#business/new'||routeHash.startsWith('#edit/'))&&<LazyRoute key={routeHash}><BusinessForm key={'business-form:'+routeHash} active ready={legacyReady} routeHash={routeHash} shared={{Icon,SpecialtyPicker}}/></LazyRoute>}
      {role==='business'&&(routeHash.startsWith('#manage/')||routeHash.startsWith('#item/'))&&<LazyRoute key={routeHash}><BusinessManage key={'business-manage:'+routeHash} active ready={legacyReady} routeHash={routeHash} shared={{Icon,ReferenceCategoryArt,businessState,ListingPhoto,ListingPhotoEditor}}/></LazyRoute>}
      {role==='control'&&routeHash==='#admin-center'&&<LazyRoute key={routeHash}><ControlHome active ready={legacyReady}/></LazyRoute>}
      <nav aria-label="القائمة الرئيسية" id="nav" ref={navRef}>{app.nav.map(([href,label,ico])=><a key={href} href={href}><Icon name={ico}/><span>{label}</span></a>)}</nav>
    </div>

  </>;
}

window.nargisReactOwnsRoute=()=>{const role=document.body.dataset.appRole,hash=location.hash;return role==='resident'&&(!hash||hash==='#home'||hash==='#directory-ui'||hash==='#offers-ui'||hash==='#maintenance-ui'||hash==='#category/offers'||hash.startsWith('#store/')||hash.startsWith('#listing/'))||role==='business'&&(!hash||hash==='#mine'||hash==='#growth'||hash==='#business/new'||hash.startsWith('#edit/')||hash.startsWith('#manage/')||hash.startsWith('#item/')||hash.startsWith('#rating-feedback/'))||role==='control'&&(!hash||(hash==='#admin-center'||hash==='#admin-sections'||hash==='#ads-admin'||hash==='#ratings-admin'||hash==='#growth-admin'||hash==='#broadcast-admin'));};

export function mountNargisApp(role) {
  if(!Object.hasOwn(applications,role))throw new Error('Unknown Nargis application entry: '+role);
  if(document.body.dataset.appRole!==role)throw new Error('Nargis entry does not match the HTML role');
  createRoot(document.getElementById('root')).render(<AppShell entryRole={role}/>);
}
