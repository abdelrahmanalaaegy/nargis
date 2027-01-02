import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { merchantProfileRouteDecision } from './merchant-onboarding.js';
import {ResidentSquareMedia} from './resident-square-media.jsx';
import {loadResidentBusinessPhoto,readResidentBusinessPhotoCache,invalidateResidentBusinessPhotoCache} from './resident-business-photo-cache.js';

import { createRoot } from 'react-dom/client';
import './styles.css';
import '../style.css';
import '../reference-ui.css';
import '../video-ui02.css';
import '../video-ui03.css';
import '../video-ui05.css';
import './vibrant-v2.css';


import './visual-lock.css';
import './visual-lock-inner.css';
if(document.body.dataset.appRole==='control')import('./review-snapshot.css');

import {installNavigation,restoreNavigationPosition} from './navigation-core.jsx';
import './smart-navigation.css';
import './commerce-v4.css';
if(document.body.dataset.appRole==='business')import('./merchant-redesign.css');
class RouteChunkBoundary extends React.Component {
  constructor(props){super(props);this.state={failed:false};}
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?<main className="smart-page"><section className="resident-empty"><h2>تعذر تحميل الصفحة</h2><p>تحقق من الاتصال ثم حاول مرة أخرى.</p><button className="btn secondary" type="button" onClick={()=>location.reload()}>إعادة المحاولة</button></section></main>:this.props.children;}
}
function LazyRoute({children}){return <RouteChunkBoundary><React.Suspense fallback={<main className="nargis-route-loading" aria-busy="true"><span className="nargis-route-loading__flower" aria-hidden="true"/></main>}>{children}</React.Suspense></RouteChunkBoundary>;}
installNavigation();
const deferredInstallPrompt={current:null};
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferredInstallPrompt.current=event;});
const legacyScripts = ['legacy-runtime.js'];
window.nargisReactShell = true;
window.nargisPullRefreshActive=false;
const nargisPullRefreshBatch={generation:0,pending:0,commits:[],idleTimer:null};
window.nargisStageRefresh=callback=>{if(typeof callback!=='function')return;if(window.nargisPullRefreshActive)nargisPullRefreshBatch.commits.push(callback);else callback();};
window.nargisCommitPendingRefresh=()=>{if(nargisPullRefreshBatch.idleTimer)clearTimeout(nargisPullRefreshBatch.idleTimer);nargisPullRefreshBatch.idleTimer=null;const generation=nargisPullRefreshBatch.generation,commits=nargisPullRefreshBatch.commits.splice(0);if(commits.length)requestAnimationFrame(()=>{if(generation!==nargisPullRefreshBatch.generation)return;commits.forEach(commit=>{try{commit();}catch(error){console.error('[NARGIS refresh commit]',error);}});});};
window.nargisRefreshTaskStarted=()=>{if(!window.nargisPullRefreshActive)return 0;nargisPullRefreshBatch.pending++;if(nargisPullRefreshBatch.idleTimer)clearTimeout(nargisPullRefreshBatch.idleTimer);nargisPullRefreshBatch.idleTimer=null;return nargisPullRefreshBatch.generation;};
window.nargisRefreshTaskDone=generation=>{if(!window.nargisPullRefreshActive||generation!==nargisPullRefreshBatch.generation)return;nargisPullRefreshBatch.pending=Math.max(0,nargisPullRefreshBatch.pending-1);if(nargisPullRefreshBatch.pending===0){if(nargisPullRefreshBatch.idleTimer)clearTimeout(nargisPullRefreshBatch.idleTimer);nargisPullRefreshBatch.idleTimer=setTimeout(()=>{window.nargisCommitPendingRefresh?.();window.nargisRefreshSettled?.();},450);}};
window.nargisRefreshSettled=()=>{if(window.nargisPullRefreshActive)window.dispatchEvent(new Event('nargis-refresh-settled'));};
window.nargisRefreshError=()=>{if(window.nargisPullRefreshActive)window.dispatchEvent(new Event('nargis-refresh-error'));};

const applications = {
  resident: { name: 'النرجس', tagline: 'مجتمع أقرب، يوم أجمل', logo: 'assets/brand/resident-full.svg', icon: 'assets/brand/resident-install-v2-192.png', start: 'home', nav: [['#home','الرئيسية','home'],['#directory-ui','استكشف','search'],['#publish','انشر','plus'],['#favorites','المفضلة','heart'],['#account','الحساب','user']] },
  business: { name: 'النرجس بيزنس', tagline: 'نشاطك أقرب لجيرانك', logo: 'assets/brand/business-full.svg', icon: 'assets/brand/business-install-v2-192.png', start: 'mine', nav: [['#mine','لوحة النشاط','shop'],['#growth','الترويج','megaphone'],['#notices','الإشعارات','bell'],['#account','الحساب','user']] },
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
  'map-pin': <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.5"/></>,
  'chevron-left': <path d="m15 18-6-6 6-6"/>,
  x: <path d="M18 6 6 18M6 6l12 12"/>,
  navigation: <><path d="m3 3 7.5 18 3.5-7 7-3.5z"/><path d="m14 14 7-7"/></>,
  wrench: <path d="M14 6a5 5 0 0 0-6 6l-5 5 4 4 5-5a5 5 0 0 0 6-6l-3 3-4-4z"/>,
  phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.2 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.79.62 2.65a2 2 0 0 1-.45 2.11L8 9.76a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.86.29 1.75.5 2.65.62a2 2 0 0 1 1.97 2.26z"/>,

  star: <path d="m12 3 2.75 5.57 6.15.89-4.45 4.34 1.05 6.13L12 17.04 6.5 19.93l1.05-6.13L3.1 9.46l6.15-.89z"/>,
  briefcase: <><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/></>,
  'clipboard-list': <><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 9h6M9 13h6M9 17h6"/></>,
  'clipboard-check': <><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M8 12l2 2 5-5M8 17h8"/></>,
  megaphone: <><path d="M3 11v2a2 2 0 0 0 2 2h2l10 5V4L7 9H5a2 2 0 0 0-2 2zM7 15l2 6h4l-2-8M20 9a4 4 0 0 1 0 6"/></>,
  'chart-line': <><path d="M3 3v18h18M7 14l4-4 3 3 6-7M16 6h4v4"/></>,
  settings: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42m0-14.14-1.42 1.42m-11.3 11.3-1.42 1.42"/></>,
  'message-square': <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 3H13a8.5 8.5 0 0 1 8 8.5z"/>,
  'messages-square': <><path d="M21 11.5a7.5 7.5 0 0 1-7.5 7.5 8 8 0 0 1-3.5-.8L5 20l1.5-4.5a8 8 0 0 1-.8-3.5A7.5 7.5 0 0 1 13.2 4H14a7.5 7.5 0 0 1 7 7.5z"/><path d="M3 11.5A7.5 7.5 0 0 1 10.5 4"/></>,
  'shield-check': <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m9 12 2 2 4-4"/></>,
  flag: <><path d="M4 22V4m0 1c5-4 9 4 16 0v11c-7 4-11-4-16 0"/></>,
  'rotate-ccw': <><path d="M3 7v6h6M3.5 13a9 9 0 1 0 2.1-6.4L3 9"/></>,
  'user-plus': <><circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 7 0 0 1 14 0v2m4-12v6m-3-3h6"/></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></>,
  package: <><path d="m12 3 9 5v8l-9 5-9-5V8z"/><path d="m3.3 8 8.7 5 8.7-5M12 13v8M7.5 5.5l9 5"/></>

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
    if(page==='growth')return '#growth';
    if(page==='business'&&String(hash).startsWith('#business/new'))return '#mine';
    if(['account','profile','recover','reset-password','auth-return'].includes(page))return '#account';
    return '#mine';
  }
  if(page==='admin-accounts')return '#admin-accounts/0';
  if(page==='audit-log')return '#audit-log';
  if(['account','recover','reset-password','auth-return'].includes(page))return '#account';
  return '#admin-center';
}
const referenceArt='assets/visual-lock/';
function BrandLock({role,large=false}) {
 const app=applications[role];
 return role==='resident'?<img className={large?'lock-logo-large':'video-header-mark app-full-logo lock-logo'} src={referenceArt+'resident-logo.webp'} alt={app.name} width="182" height="88"/>:<span className={'lock-role-brand lock-'+role+(large?' large':'')}><img src={referenceArt+role+'-symbol.webp'} alt="" width="148" height="82"/><strong>{app.name}</strong></span>;
}
function ReferenceCategoryArt({name}) {return <img className="lock-category-image" src={'assets/hd/'+name+'.webp'} width="508" height="320" alt="" loading="lazy" decoding="async"/>;}
function ApprovedBusinessPhoto({businessId,index=0,className='',art='store'}) {
  const card=useRef(null);
  const [residentPhoto,setResidentPhoto]=useState(()=>{
    const cached=businessId?readResidentBusinessPhotoCache(businessId):{hit:true,photo:null};
    return {id:businessId||'',status:cached.hit?'ready':businessId?'loading':'empty',value:cached.photo||null};
  });
  const [photo,setPhoto]=useState(null);
  const businessApp=document.body.dataset.appRole==='business';
  useEffect(()=>{
    if(!businessApp)return;
    if(!businessId||typeof window.nargisApprovedBusinessPhoto!=='function')return;
    const target=card.current;if(!target)return;const controller=new AbortController();
    const load=()=>window.nargisApprovedBusinessPhoto(businessId,{signal:controller.signal}).then(photo=>{if(!controller.signal.aborted&&photo?.src)setPhoto({id:businessId,...photo});}).catch(()=>{});
    if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();load();}},{rootMargin:'64px'});observer.observe(target);return()=>{controller.abort();observer.disconnect();};}
    load();return()=>controller.abort();
  },[businessApp,businessId]);
  useEffect(()=>{
    if(businessApp)return;
    if(!businessId){setResidentPhoto({id:'',status:'empty',value:null});return;}
    let cancelled=false;
    const cached=readResidentBusinessPhotoCache(businessId);
    if(cached.hit){setResidentPhoto({id:businessId,status:'ready',value:cached.photo});return;}
    setResidentPhoto({id:businessId,status:'loading',value:null});
    const load=()=>loadResidentBusinessPhoto(businessId).then(value=>{
      if(!cancelled)setResidentPhoto({id:businessId,status:'ready',value});
    }).catch(()=>{
      if(!cancelled)setResidentPhoto({id:businessId,status:'error',value:null});
    });
    if(index<3||!('IntersectionObserver' in window)||!card.current){load();return()=>{cancelled=true;};}
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();load();}
    },{rootMargin:'300px'});
    observer.observe(card.current);
    return()=>{cancelled=true;observer.disconnect();};
  },[businessApp,businessId,index]);
  if(businessApp){
    if(photo?.id===businessId&&photo.src)return <img ref={card} className={className+(photo.legacy?' resident-business-photo-legacy':'')} src={photo.src} alt="" width="800" height="800" loading={index<3?'eager':'lazy'} fetchPriority={index<3?'high':'low'} decoding="async" onError={()=>setPhoto(null)}/>;
    return <span ref={card} className={`${className} resident-business-photo-fallback tone-${index%6+1}`}><ReferenceCategoryArt name={art}/></span>;
  }
  const current=residentPhoto.id===businessId?residentPhoto:{id:businessId||'',status:businessId?'loading':'empty',value:null};
  const hasPhoto=current.status==='ready'&&current.value?.src;
  const pending=current.status==='loading'||current.status==='error';
  return <ResidentSquareMedia ref={card} className={className+' resident-business-photo-frame'+(hasPhoto?' has-approved-photo':' resident-business-photo-fallback tone-'+(index%6+1))} aria-hidden="true">
    {hasPhoto?<img className={'resident-business-photo resident-business-photo-image'+(current.value.legacy?' resident-business-photo-legacy':'')} src={current.value.src} alt="" width="800" height="800" loading={index<3?'eager':'lazy'} fetchPriority={index<3?'high':'low'} decoding="async" onError={()=>{invalidateResidentBusinessPhotoCache(businessId);setResidentPhoto({id:businessId,status:'error',value:null});}}/>:pending?<span className={'resident-business-photo-pending'+(current.status==='error'?' is-error':'')}/>:<ReferenceCategoryArt name={art}/>}
  </ResidentSquareMedia>;
}
function ContentSkeleton({kind='card'}) {
  return <div className={'ux-content-skeleton ux-skeleton-'+kind} aria-hidden="true"><span className="ux-skeleton-media"/><div className="ux-skeleton-copy"><i/><i/><i/></div><span className="ux-skeleton-action"/></div>;
}

const ResidentRoutes=React.lazy(()=>import('./resident-routes.jsx').then(m=>({default:m.createResidentRoutes({Icon,ApprovedBusinessPhoto,ContentSkeleton,ReferenceCategoryArt,catName,areaName,LazyRoute})})));
const BusinessRoutes=React.lazy(()=>import('./business-routes.jsx').then(m=>({default:m.createBusinessRoutes({applications,referenceArt,Icon,ContentSkeleton,ApprovedBusinessPhoto,LazyRoute,ReferenceCategoryArt})})));
const ControlRoutes=React.lazy(()=>import('./control-routes.jsx').then(m=>({default:m.createControlRoutes({applications,referenceArt,Icon,ContentSkeleton,LazyRoute})})));
const MerchantTermsGate=React.lazy(()=>import('./merchant-terms.jsx').then(m=>({default:m.MerchantTermsGate})));

const InstallOffer=React.lazy(()=>import('./onboarding-offers.jsx').then(m=>({default:m.InstallOffer})));
const PushOffer=React.lazy(()=>import('./onboarding-offers.jsx').then(m=>({default:m.PushOffer})));
// Persistent feedback, outside route components, survives navigation.
function ActionFeedback(){
 const [feedback,setFeedback]=useState(null);
 const seq=useRef(0);
 useEffect(()=>{const receive=event=>{const message=event.detail;if(typeof message==='string'&&message.trim())setFeedback({message:message.trim().slice(0,180),id:++seq.current})};window.addEventListener('nargis-action-success',receive);return()=>window.removeEventListener('nargis-action-success',receive)},[]);
 useEffect(()=>{if(!feedback)return;const timer=setTimeout(()=>setFeedback(null),3200);return()=>clearTimeout(timer)},[feedback]);
 return <div className="v51-feedback-region" role="status" aria-live="polite" aria-atomic="true">{feedback&&<div key={feedback.id} className="v51-feedback"><span aria-hidden="true"><Icon name="check" size={24}/></span><strong>{feedback.message}</strong><button type="button" aria-label="إغلاق الرسالة" onClick={()=>setFeedback(null)}>×</button></div>}</div>;
}
window.nargisSuccessV51=message=>window.dispatchEvent(new CustomEvent('nargis-action-success',{detail:message}));
function NotificationBell({ready,routeHash,onRouteChange,role,onCountChange}){
 const [unread,setUnread]=useState(0);
 const isNotice=hash=>/^#notices(?:[/?]|$)/.test(hash);
 const open=isNotice(routeHash);
 const previous=useRef(null);
 const fallback='#'+(applications[document.body.dataset.appRole]?.start||'home');
 const toggle=event=>{event.preventDefault();const hash=location.hash||fallback;if(isNotice(hash)){const target=previous.current&&!isNotice(previous.current)?previous.current:fallback;location.replace(target);onRouteChange(location.hash||target);}else{previous.current=hash;location.hash='#notices';onRouteChange(location.hash||'#notices');}};
 useEffect(()=>{if(!ready)return;let live=true,busy=false,queued=false,generation=0,timer=null;const refresh=async()=>{if(!live||document.visibilityState==='hidden')return;if(busy){queued=true;return}busy=true;const token=generation;try{const value=await window.nargisUnreadCountV3();if(live&&token===generation){const count=Math.max(0,Number(value)||0);setUnread(count);onCountChange?.(count);}}catch{}finally{if(token===generation){busy=false;if(queued){queued=false;refresh()}}}};const authChanged=()=>{generation++;busy=false;queued=false;setUnread(0);onCountChange?.(0);refresh()};refresh();timer=setInterval(refresh,20000);document.addEventListener('visibilitychange',refresh);window.addEventListener('nargis-notices-changed',refresh);window.addEventListener('nargis-auth-changed',authChanged);return()=>{live=false;if(timer)clearInterval(timer);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('nargis-notices-changed',refresh);window.removeEventListener('nargis-auth-changed',authChanged)}},[ready]);
 if(role==='business')return null;
 return <a className="header-action icon-only v51-bell" href="#notices" onClick={toggle} aria-expanded={open} aria-label={open?'إغلاق الإشعارات':unread?'الإشعارات، لديك '+unread+' غير مقروء':'الإشعارات'}><Icon name="bell" size={21}/>{unread>0&&<span className="v51-unread-dot" style={{width:'auto',minWidth:18,height:18,padding:'0 4px',fontSize:10,lineHeight:'18px',textAlign:'center'}} aria-hidden="true">{unread>99?'99+':unread}</span>}</a>;
}
function AppShell({entryRole}={}) {
  const role = Object.hasOwn(applications,entryRole) ? entryRole : (Object.hasOwn(applications,document.body.dataset.appRole) ? document.body.dataset.appRole : 'resident');
  const navRef = useRef(null);
  const merchantProfileRouteInitialized=useRef(false);
  const [routeHash,setRouteHash]=useState(()=>location.hash||'#'+(applications[role]?.start||'home'));
  useLayoutEffect(()=>{restoreNavigationPosition(routeHash);},[routeHash]);
  const [merchantAuth,setMerchantAuth]=useState(()=>role==='business'?'checking':'authenticated');
  const [merchantTerms,setMerchantTerms]=useState(()=>role==='business'?{state:'loading'}:{state:'accepted'});
  const [merchantProfile,setMerchantProfile]=useState(()=>role==='business'?'checking':'complete');
  const [merchantProfileRetry,setMerchantProfileRetry]=useState(0);
  const [unreadCount,setUnreadCount]=useState(0);
  const [legacyReady,setLegacyReady]=useState(false);
  const [residentStylesReady,setResidentStylesReady]=useState(()=>role!=='resident');
  const [residentDiscoveryStylesReady,setResidentDiscoveryStylesReady]=useState(false);
  useEffect(()=>{
    if(window.__NARGIS_TEST_DIAGNOSTICS__!==true)return;
    window.__nargisResidentShellDiagnostics={
      role,routeHash,legacyReady,residentStylesReady,residentDiscoveryStylesReady,
      reactShellReady:document.body.hasAttribute('data-react-shell-ready'),
      booting:document.body.hasAttribute('data-booting'),
      directoryPageType:typeof window.nargisDirectoryPage
    };
  },[role,routeHash,legacyReady,residentStylesReady,residentDiscoveryStylesReady]);
  const [installSlot,setInstallSlot]=useState(null);
  const [pullRefreshing,setPullRefreshing]=useState(false);
  const [pullMessage,setPullMessage]=useState('');
  const app = applications[role];
  const businessReactRoute=role==='business'&&window.nargisReactOwnsRoute?.()===true;
  useEffect(()=>{if(role!=='business')return;
    // Warm the exact lazy home component promise before profile verification finishes.
    // This loads code only; the feed request still starts when the hidden dashboard mounts.
    import('./business-routes.jsx').then(module=>module.preloadBusinessHome({applications,referenceArt,Icon,ContentSkeleton,ApprovedBusinessPhoto})).catch(()=>{});
  },[role]);
  useEffect(()=>{if(role!=='resident')return;let cancelled=false;
    // Warm the resident route and home-feed chunks while the legacy runtime boots.
    // They are needed for the first home render, so fetching them only after legacyReady
    // serializes avoidable network work on slower devices. Importing early does not start data reads.
    void Promise.all([import('./resident-routes.jsx'),import('./resident-home-workspace.jsx')]).catch(()=>{});
    Promise.all([import('./resident-home.css'),import('./startup-community.css')]).then(()=>{if(!cancelled){performance.mark('nargis-resident-styles-ready');performance.measure('nargis-resident-react-shell-to-styles','nargis-react-shell-mounted','nargis-resident-styles-ready');setResidentStylesReady(true);}}).catch(()=>{if(!cancelled)setResidentStylesReady(true);});return()=>{cancelled=true;};},[role]);
  useEffect(()=>{if(role!=='resident'||routeHash!=='#directory-ui')return;let cancelled=false;Promise.all([import('./resident-discovery-v2.css'),import('./resident-directory-workspace.jsx')]).then(()=>{if(!cancelled)setResidentDiscoveryStylesReady(true);}).catch(()=>{if(!cancelled)setResidentDiscoveryStylesReady(true);});return()=>{cancelled=true;};},[role,routeHash]);
  useEffect(()=>{window.dispatchEvent(new Event('nargis-react-shell-ready'));performance.mark('nargis-react-shell-mounted');},[]);
  useEffect(()=>{const changed=()=>setRouteHash(location.hash||'#'+app.start);changed();window.addEventListener('hashchange',changed);return()=>window.removeEventListener('hashchange',changed);},[app.start]);
  useEffect(()=>{
    let startY=0,tracking=false,finishTimer=null,messageTimer=null,settleTimer=null,noWorkTimer=null;
    const stop=(message='')=>{window.nargisCommitPendingRefresh?.();window.nargisPullRefreshActive=false;setPullRefreshing(false);if(finishTimer)clearTimeout(finishTimer);if(settleTimer)clearTimeout(settleTimer);if(noWorkTimer)clearTimeout(noWorkTimer);if(message){setPullMessage(message);if(messageTimer)clearTimeout(messageTimer);messageTimer=setTimeout(()=>setPullMessage(''),3200);}};
    const atTop=target=>{if(window.scrollY>1)return false;let node=target;while(node&&node!==document.body){const style=window.getComputedStyle(node);if(/auto|scroll|overlay/.test(style.overflowY)&&node.scrollHeight>node.clientHeight+1&&node.scrollTop>1)return false;node=node.parentElement;}return true;};
    const start=event=>{if(window.nargisPullRefreshActive||event.touches?.length!==1||!atTop(event.target))return;const target=event.target;if(target?.closest?.('input,textarea,select,button,[contenteditable="true"],dialog,[data-no-pull-refresh]'))return;startY=event.touches[0].clientY;tracking=true;};
    const move=event=>{if(!tracking||event.touches?.length!==1)return;const delta=event.touches[0].clientY-startY;if(delta>10&&atTop(event.target))event.preventDefault();else if(delta<0)tracking=false;};
    const end=event=>{if(!tracking)return;tracking=false;if(window.nargisPullRefreshActive)return;const endY=event.changedTouches?.[0]?.clientY??startY;if(endY-startY<72||!atTop(event.target))return;setPullMessage('');window.nargisPullRefreshActive=true;nargisPullRefreshBatch.generation++;nargisPullRefreshBatch.pending=0;nargisPullRefreshBatch.commits.length=0;if(nargisPullRefreshBatch.idleTimer)clearTimeout(nargisPullRefreshBatch.idleTimer);setPullRefreshing(true);if(finishTimer)clearTimeout(finishTimer);window.dispatchEvent(new CustomEvent('nargis-data-cache-invalidated',{detail:{source:'pull-to-refresh',role}}));noWorkTimer=setTimeout(()=>{if(window.nargisPullRefreshActive&&nargisPullRefreshBatch.pending===0&&!nargisPullRefreshBatch.commits.length)stop();},1800);finishTimer=setTimeout(()=>stop('التحديث استغرق وقتًا أطول؛ البيانات السابقة ما زالت ظاهرة.'),12000);};
    const cancel=()=>{tracking=false;};
    const settled=()=>{if(!document.body.dataset.appRole||document.body.dataset.appRole!==role)return;if(settleTimer)clearTimeout(settleTimer);settleTimer=setTimeout(()=>stop(),650);};
    const failed=()=>{setPullMessage('تعذر تحديث بعض البيانات؛ بنعرض البيانات السابقة.');if(messageTimer)clearTimeout(messageTimer);messageTimer=setTimeout(()=>setPullMessage(''),3200);if(nargisPullRefreshBatch.pending===0)stop();};
    document.addEventListener('touchstart',start,{passive:true});document.addEventListener('touchmove',move,{passive:false});document.addEventListener('touchend',end,{passive:true});document.addEventListener('touchcancel',cancel,{passive:true});
    window.addEventListener('nargis-refresh-settled',settled);window.addEventListener('nargis-refresh-error',failed);
    return()=>{document.removeEventListener('touchstart',start);document.removeEventListener('touchmove',move);document.removeEventListener('touchend',end);document.removeEventListener('touchcancel',cancel);window.removeEventListener('nargis-refresh-settled',settled);window.removeEventListener('nargis-refresh-error',failed);if(finishTimer)clearTimeout(finishTimer);if(messageTimer)clearTimeout(messageTimer);if(settleTimer)clearTimeout(settleTimer);if(noWorkTimer)clearTimeout(noWorkTimer);if(nargisPullRefreshBatch.idleTimer)clearTimeout(nargisPullRefreshBatch.idleTimer);};
  },[role]);
  useEffect(()=>{
    if(role!=='business'||!legacyReady)return;
    let alive=true,revision=0;
    const verify=async()=>{
      const current=++revision;
      setMerchantTerms({state:'loading'});
      setMerchantAuth('checking');
      try{
        const authenticated=await window.nargisMerchantSessionCheck?.();
        if(alive&&current===revision)setMerchantAuth(authenticated?'authenticated':'guest');
      }catch{if(alive&&current===revision)setMerchantAuth('guest');}
    };
    void verify();
    const changed=()=>{void verify();};
    window.addEventListener('nargis-auth-changed',changed);
    return()=>{alive=false;revision++;window.removeEventListener('nargis-auth-changed',changed);};
  },[role,legacyReady]);
  useEffect(()=>{
    if(role!=='business'||!legacyReady||merchantAuth!=='authenticated')return;
    let alive=true;
    const load=async()=>{
      setMerchantTerms({state:'loading'});
      try{
        const value=await window.nargisMerchantTermsStatus?.();
        if(!value||!['required','accepted'].includes(value.state)||!value.version||!Array.isArray(value.terms)||value.terms.length<1)throw Error('Invalid merchant terms status');
        if(alive)setMerchantTerms(value);
      }catch{if(alive)setMerchantTerms({state:'error'});}
    };
    void load();
    window.addEventListener('nargis-auth-changed',load);
    return()=>{alive=false;window.removeEventListener('nargis-auth-changed',load);};
  },[role,legacyReady,merchantAuth]);
  useEffect(()=>{
    if(role!=='business'||!legacyReady||merchantAuth!=='authenticated'||merchantTerms.state!=='accepted'||routeHash!=='#mine')return;
    void import('./role-home-feed.jsx').then(module=>module.preloadRoleHomeFeed('business')).catch(()=>{});
  },[role,legacyReady,merchantAuth,merchantTerms.state,routeHash]);
  useEffect(()=>{
    if(role!=='business')return;
    if(merchantAuth==='guest'||merchantTerms.state==='required'||merchantTerms.state==='error')merchantProfileRouteInitialized.current=false;
    if(merchantAuth!=='authenticated'||merchantTerms.state!=='accepted'){setMerchantProfile('checking');return;}
    let alive=true;
    const verify=async()=>{
      setMerchantProfile('checking');
      try{
        const state=await window.nargisMerchantProfileStatus?.();
        if(!['complete','incomplete'].includes(state))throw Error('Merchant profile status unavailable');
        if(!alive)return;
        setMerchantProfile(state);
        const destination=merchantProfileRouteDecision(state,location.hash,merchantProfileRouteInitialized.current);
        merchantProfileRouteInitialized.current=true;
        if(destination)location.replace(destination);
      }catch{if(alive)setMerchantProfile('error');}
    };
    void verify();
    window.addEventListener('nargis-merchant-profile-saved',verify);
    return()=>{alive=false;window.removeEventListener('nargis-merchant-profile-saved',verify);};
  },[role,merchantAuth,merchantTerms.state,merchantProfileRetry]);
  useEffect(()=>{
    if(role!=='business'||merchantAuth!=='authenticated'||merchantTerms.state!=='accepted'||merchantProfile!=='incomplete'||!merchantProfileRouteInitialized.current)return;
    const destination=merchantProfileRouteDecision('incomplete',routeHash,true);
    if(destination)location.replace(destination);
  },[role,merchantAuth,merchantTerms.state,merchantProfile,routeHash]);
  const merchantAuthRoute=new RegExp('^#(?:account|profile|recover|reset-password|auth-return)(?:/|$)').test(routeHash||'#account');
  const merchantGuest=role==='business'&&merchantAuth!=='authenticated';
  const merchantLoginRoute=role==='business'&&merchantGuest&&['#account','#profile'].includes(routeHash||'#account');
  const merchantTermsGate=role==='business'&&merchantAuth==='authenticated'&&merchantTerms.state!=='accepted';
  const merchantProfileIncomplete=role==='business'&&merchantAuth==='authenticated'&&merchantTerms.state==='accepted'&&merchantProfile==='incomplete';
  const merchantProfileLocked=role==='business'&&merchantAuth==='authenticated'&&merchantTerms.state==='accepted'&&!['complete','incomplete'].includes(merchantProfile);
  const merchantProfileRouting=merchantProfileIncomplete&&merchantProfileRouteDecision('incomplete',routeHash,true)!==null;
  const merchantProfileRestricted=merchantProfileLocked||merchantProfileIncomplete||merchantProfileRouting;
  useEffect(()=>{
    if(role!=='business')return;
    document.body.dataset.merchantAuth=merchantAuth;
    document.body.dataset.merchantAuthView=merchantAuthRoute?'auth':'app';
    const legacyMain=document.getElementById('main');
    if(legacyMain){if(role==='business'){legacyMain.style.visibility='';legacyMain.style.display=merchantAuth==='checking'||merchantTermsGate||merchantProfileLocked||merchantProfileRouting||(merchantAuth==='guest'&&!merchantAuthRoute)?'none':'';}else{legacyMain.style.display='';legacyMain.style.visibility=merchantAuth==='checking'||(merchantAuth==='guest'&&!merchantAuthRoute)?'hidden':'';}}
    if(merchantAuth==='guest'&&!merchantAuthRoute){location.replace('#account');setRouteHash('#account');}
  },[role,merchantAuth,merchantAuthRoute,merchantTermsGate,merchantProfileLocked,merchantProfileRouting]);
  useEffect(()=>{if(role==='business')window.scrollTo(0,0);},[role,routeHash]);
  useEffect(() => {
    const updateCurrent = () => {
      const active=selectedNav(role,location.hash||'#'+app.start);
      document.querySelectorAll('#nav a,.merchant-sidebar-nav a').forEach(link=>{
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
      if(rolePreload&&(!extra||rolePreload.dataset.legacyRole!==role||!['resident','business','control'].includes(role)))throw Error('Invalid role runtime preload');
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
      // ResidentHome owns its initial data reads; avoid a parallel prefetch that repeats them.
      setLegacyReady(true);
      requestAnimationFrame(()=>requestAnimationFrame(()=>{if(stopped)return;window.dispatchEvent(new Event('nargis-boot-ready'));}));
    };
    load().catch(error => {
      if(stopped)return;
      document.getElementById('main')?.setAttribute('aria-busy','false');
      window.nargisRecordStartupDiagnostic?.('boot-load-failed',{message:String(error?.message||error).slice(0,240)});
      window.dispatchEvent(new Event('nargis-boot-failed'));
    });
    return () => { stopped = true; };
  }, []);
  return <>
    {(!merchantGuest||role!=='business')&&!merchantTermsGate&&!merchantProfileRestricted&&<ActionFeedback/>}
    {(!merchantGuest||role!=='business')&&!merchantTermsGate&&!merchantProfileRestricted&&<button type="button" id="skip16" className="skip16">انتقل إلى المحتوى</button>}
    <div className={`shell ${role==='business'?'merchant-shell':''} ${role==='business'&&!businessReactRoute?'merchant-shell-legacy':''}`}>
      {role==='business'&&!merchantGuest&&!merchantTermsGate&&!merchantProfileRestricted&&<aside className="merchant-sidebar" aria-label="تنقل التاجر"><a className="merchant-sidebar-brand" href="#mine"><BrandLock role="business"/><span><b>النرجس بيزنس</b><small>مساحة إدارة النشاط</small></span></a><nav className="merchant-sidebar-nav" aria-label="الأقسام الرئيسية">{app.nav.map(([href,label,ico])=><a key={href} href={href}><Icon name={ico} size={19}/><span>{label}</span>{href==='#notices'&&unreadCount>0&&<span aria-label={unreadCount+' إشعار غير مقروء'} style={{minWidth:18,height:18,padding:'0 4px',borderRadius:99,background:'#DC2626',color:'#fff',fontSize:10,lineHeight:'18px',textAlign:'center',fontWeight:800}}>{unreadCount>99?'99+':unreadCount}</span>}</a>)}</nav><div className="merchant-sidebar-foot"><span className="merchant-sidebar-mark">N</span><span><b>النرجس</b><small>إدارة أعمالك المحلية</small></span></div></aside>}
      <header id="ref-header"><div className={`ref-header-inner app-header-${role}`}>
        {role==='business'&&(merchantGuest||merchantTermsGate)?<div className="brand" aria-label={app.name}><BrandLock role={role}/></div>:<a className="brand" href={'#'+app.start} aria-label={app.name+' الرئيسية'}><BrandLock role={role}/></a>}
        {<div className="ref-region-wrap" hidden={role!=='resident'} aria-hidden={role!=='resident'?true:undefined}><label className="region"><span className="region-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg></span><span className="region-copy"><small>منطقتك</small><select id="region" aria-label="اختر المنطقة" defaultValue="all"><option value="all">النرجس 1 و 2</option><option value="n1">النرجس 1</option><option value="n2">النرجس 2</option></select></span><span className="region-arrow" aria-hidden="true">⌄</span></label></div>}
        <div id="ref-head-actions">{role==='resident'&&<button className="video-circle" id="video-menu" type="button" aria-label="فتح القائمة"><Icon name="menu" size={20}/></button>}{role==='business'&&!merchantGuest&&!merchantTermsGate&&!merchantProfileRestricted&&<a className="merchant-header-add" href="#business/new"><Icon name="plus" size={18}/><span>إضافة نشاط</span></a>}{role==='business'&&merchantGuest&&!merchantLoginRoute&&<a className="merchant-header-auth" href="#account">تسجيل الدخول / إنشاء حساب</a>}{(!merchantGuest||role!=='business')&&!merchantTermsGate&&!merchantProfileRestricted&&<NotificationBell ready={legacyReady} routeHash={routeHash} onRouteChange={setRouteHash} role={role} onCountChange={setUnreadCount}/>}</div>
      </div></header>
      {merchantTermsGate&&<React.Suspense fallback={<main className="nargis-route-loading" aria-busy="true"><span className="nargis-route-loading__flower" aria-hidden="true"/></main>}><MerchantTermsGate status={merchantTerms} onAccepted={setMerchantTerms} onRetry={async()=>{setMerchantTerms({state:'loading'});try{const value=await window.nargisMerchantTermsStatus?.();setMerchantTerms(value&&['required','accepted'].includes(value.state)&&value.version&&Array.isArray(value.terms)&&value.terms.length>0?value:{state:'error'});}catch{setMerchantTerms({state:'error'});}}}/></React.Suspense>}
      {merchantProfileLocked&&routeHash!=='#merchant-terms'&&<main className="merchant-terms-page" aria-busy={merchantProfile!=='error'}><section className="merchant-terms-card">{merchantProfile==='error'?<><h1>تعذر التحقق من بيانات حسابك</h1><p>لم نتمكن من التأكد من اكتمال بياناتك. لن نفتح لوحة التاجر قبل نجاح التحقق.</p><button className="btn" type="button" onClick={()=>setMerchantProfileRetry(value=>value+1)}>إعادة المحاولة</button></>:<><span className="nargis-route-loading__flower" aria-hidden="true"/><p>بنتأكد من بيانات حسابك…</p></>}</section></main>}
      {pullRefreshing&&<div className="nargis-pull-refresh" role="status" aria-live="polite"><span className="nargis-route-loading__flower nargis-pull-refresh__flower" aria-hidden="true"/><span> </span></div>}
      {pullMessage&&<p className="nargis-pull-refresh-message" role="status">{pullMessage}</p>}
      {(!merchantGuest||role!=='business')&&!merchantTermsGate&&!merchantProfileRestricted&&legacyReady&&<React.Suspense fallback={null}><InstallOffer role={role} ready={legacyReady} routeHash={routeHash} installSlot={installSlot} applications={applications} Icon={Icon} nativePromptRef={deferredInstallPrompt}/></React.Suspense>}
      {(!merchantGuest||role!=='business')&&!merchantTermsGate&&!merchantProfileRestricted&&legacyReady&&<React.Suspense fallback={null}><PushOffer role={role} ready={legacyReady} routeHash={routeHash} Icon={Icon}/></React.Suspense>}
      {role==='resident'&&!residentStylesReady&&<main className="nargis-route-loading" aria-busy="true"><span className="nargis-route-loading__flower" aria-hidden="true"/></main>}
      {role==='resident'&&legacyReady&&<div className="resident-route-stage" style={{display:residentStylesReady?'contents':'none'}}><LazyRoute key="resident-routes"><ResidentRoutes routeHash={routeHash} legacyReady={legacyReady} residentDiscoveryStylesReady={residentDiscoveryStylesReady} setInstallSlot={setInstallSlot}/></LazyRoute></div>}
      {role==='business'&&!merchantGuest&&!merchantTermsGate&&merchantAuth==='authenticated'&&merchantTerms.state==='accepted'&&(!merchantProfileRestricted||merchantProfile==='checking'||routeHash==='#merchant-terms')&&businessReactRoute&&<main className={`merchant-main ${(['#mine','#growth','#business/new'].includes(routeHash)||routeHash.startsWith('#rating-feedback/')||routeHash.startsWith('#edit/')||routeHash.startsWith('#manage/')||routeHash.startsWith('#item/')||routeHash.startsWith('#photo/business/')||routeHash.startsWith('#edit-submission/')||routeHash.startsWith('#submission/'))?'merchant-main-react':''}`} style={{display:merchantProfile==='checking'&&routeHash!=='#merchant-terms'?'none':''}}><LazyRoute key="business-routes"><BusinessRoutes routeHash={routeHash} legacyReady={legacyReady}/></LazyRoute></main>}
      {role==='control'&&<LazyRoute key="control-routes"><ControlRoutes routeHash={routeHash} legacyReady={legacyReady}/></LazyRoute>}
      {!merchantGuest&&!merchantTermsGate&&!merchantProfileRestricted&&<nav aria-label="القائمة الرئيسية" id="nav" ref={navRef}>{app.nav.map(([href,label,ico])=><a key={href} href={href}><Icon name={ico}/><span>{label}</span>{href==='#notices'&&unreadCount>0&&<span aria-label={unreadCount+' إشعار غير مقروء'} style={{minWidth:18,height:18,padding:'0 4px',borderRadius:99,background:'#DC2626',color:'#fff',fontSize:10,lineHeight:'18px',textAlign:'center',fontWeight:800}}>{unreadCount>99?'99+':unreadCount}</span>}</a>)}</nav>}
    </div>

  </>;
}

window.nargisReactOwnsRoute=()=>{const role=document.body.dataset.appRole,hash=location.hash;return role==='resident'&&(!hash||hash==='#home'||hash==='#directory-ui'||hash==='#offers-ui'||hash==='#maintenance-ui'||hash==='#important-places'||hash==='#category/offers'||hash.startsWith('#store/')||hash.startsWith('#listing/'))||role==='business'&&(!hash||hash==='#mine'||hash==='#growth'||hash==='#business/new'||hash==='#merchant-terms'||hash.startsWith('#edit/')||hash.startsWith('#manage/')||hash.startsWith('#item/')||hash.startsWith('#rating-feedback/')||hash.startsWith('#photo/business/')||hash.startsWith('#edit-submission/')||hash.startsWith('#submission/'))||role==='control'&&(!hash||hash==='#unified-moderation'||(hash==='#admin-center'||hash==='#merchant-terms-admin'||hash==='#admin-sections'||hash==='#taxonomy'||hash.startsWith('#taxonomy/')||hash==='#catalog-archive'||hash.startsWith('#catalog-archive/')||hash==='#ads-admin'||hash==='#ratings-admin'||hash==='#growth-admin'||hash==='#broadcast-admin'||hash==='#important-places-admin'||hash==='#business-quality'));};

export function mountNargisApp(role) {
  if(!Object.hasOwn(applications,role))throw new Error('Unknown Nargis application entry: '+role);
  if(document.body.dataset.appRole!==role)throw new Error('Nargis entry does not match the HTML role');
  createRoot(document.getElementById('root')).render(<AppShell entryRole={role}/>);
}
