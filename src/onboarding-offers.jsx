import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export function InstallOffer({role,ready,routeHash,installSlot,applications,Icon,nativePromptRef}){
 const app=applications[role],key='nargis-install-offer-v2:'+role;
 const dialog=useRef(null),seen=useRef(false);
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[instructions,setInstructions]=useState(false);
 const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const [installed,setInstalled]=useState(standalone);
 const home=routeHash==='#'+app.start;
 const markSeen=()=>{seen.current=true;try{sessionStorage.setItem(key,'1')}catch{}};
 const dismiss=()=>{markSeen();setOpen(false);setInstructions(false);};
 useEffect(()=>{
  const done=()=>{nativePromptRef.current=null;markSeen();setInstalled(true);setOpen(false);};
  const mode=window.matchMedia('(display-mode: standalone)');
  const changed=()=>{if(standalone())done();else setInstalled(false);};
  window.addEventListener('appinstalled',done);mode.addEventListener?.('change',changed);
  return()=>{window.removeEventListener('appinstalled',done);mode.removeEventListener?.('change',changed)};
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
 useEffect(()=>{
  // A modal opened on the home screen must not keep blocking navigation to
  // account, profile, notices, or another deep-linked task.
  if(!home&&open){setOpen(false);setInstructions(false);}
 },[home,open]);

 const install=async()=>{
  if(busy)return;const event=nativePromptRef.current;
  if(!event){setInstructions(true);return}
  setBusy(true);nativePromptRef.current=null;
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
export function PushOffer({role,ready,routeHash,Icon}){
 const dialog=useRef(null),generation=useRef(0),inFlight=useRef(false);
 const [candidate,setCandidate]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[authRevision,setAuthRevision]=useState(0);
 const key='nargis-push-onboarding-v2:'+role;
 const home=routeHash===(role==='business'?'#mine':role==='control'?'#admin-center':'#home');
 const deferred=()=>{let saved='';try{saved=localStorage.getItem(key)||''}catch{}return saved==='enabled'||Number(saved)>Date.now()};
 const remember=value=>{try{localStorage.setItem(key,value)}catch{}};
 const close=(defer=false)=>{if(defer)remember(String(Date.now()+7*86400000));setCandidate(false);setError('')};
 useEffect(()=>{const changed=()=>{generation.current++;setCandidate(false);setError('');setAuthRevision(x=>x+1)};window.addEventListener('nargis-auth-changed',changed);return()=>window.removeEventListener('nargis-auth-changed',changed)},[]);
 useEffect(()=>{
  if(!ready||!home||!['resident','business','control'].includes(role)){setCandidate(false);return}
  let alive=true,timer;
  const run=async()=>{
   if(!alive||!home)return;
   if(document.body.hasAttribute('data-booting')||document.querySelector('dialog[open]')||inFlight.current||document.visibilityState==='hidden'){timer=setTimeout(run,500);return}
   try{
    const state=await window.nargisPushOfferState?.();
    if(!alive||!home)return;
    if(state?.offer&&!deferred()){
     if(document.querySelector('dialog[open]')){timer=setTimeout(run,500);return}
     setError('');setCandidate(true);
    }
   }catch{/* Keep the app usable if push setup is unavailable. */}
  };
  const resume=()=>{if(document.visibilityState==='visible')run()};
  document.addEventListener('visibilitychange',resume);
  timer=setTimeout(run,250);
  return()=>{alive=false;clearTimeout(timer);document.removeEventListener('visibilitychange',resume)};
 },[role,ready,home,authRevision]);
 useEffect(()=>{const d=dialog.current;if(!d)return;if(candidate&&!d.open){if(!document.querySelector('dialog[open]'))d.showModal();else setCandidate(false)}else if(!candidate&&d.open)d.close()},[candidate]);
 const enable=async()=>{
  if(!candidate||busy||inFlight.current)return;
  const epoch=generation.current;inFlight.current=true;setBusy(true);setError('');
  try{
   if(await window.nargisEnablePush()!==true)throw Error('تعذر تفعيل الإشعارات. حاول مرة أخرى.');
   if(epoch!==generation.current)return;
   remember('enabled');close();
   window.nargisSuccessV51?.('تم تفعيل الإشعارات وربط هذا الجهاز بحسابك.');
   window.dispatchEvent(new Event('nargis-notices-changed'));
  }catch(e){
   if(epoch!==generation.current)return;
   if(typeof Notification!=='undefined'&&Notification.permission==='denied'){remember(String(Date.now()+7*86400000));setError('الإشعارات محظورة. يمكنك السماح بها لاحقًا من إعدادات المتصفح أو الهاتف.')}
   else setError(window.nargisSafeUiErrorMessage?.(e,'تعذر تفعيل الإشعارات. حاول مرة أخرى.')||'تعذر تفعيل الإشعارات. حاول مرة أخرى.');
  }finally{inFlight.current=false;setBusy(false)}
 };
 if(!['resident','business','control'].includes(role)||!ready)return null;
 return <dialog ref={dialog} className={'install-offer install-offer-'+role+' push-offer'} aria-labelledby="push-offer-title" aria-describedby="push-offer-desc" onCancel={e=>{e.preventDefault();if(!busy)close(true)}} onClick={e=>{if(e.target===e.currentTarget&&!busy)close(true)}}>
  <div className="install-offer-body">
   <button type="button" className="install-offer-close" aria-label="إغلاق" disabled={busy} onClick={()=>close(true)}>×</button>
   <div className="install-offer-art"><span className="install-offer-device"><Icon name="bell" size={54}/></span></div>
   <h2 id="push-offer-title">خليك على اطلاع بكل جديد 🔔</h2>
   <p id="push-offer-desc">{role==='business'?'اعرف أول بأول طلبات العملاء وتحديثات نشاطك ورسائل الإدارة، حتى والتطبيق مقفول.':role==='control'?'تابع الأنشطة والبلاغات والطلبات التي تحتاج مراجعتك، حتى والتطبيق مقفول.':'تابع الردود على طلباتك والعروض المهمة ورسائل النرجس، حتى والتطبيق مقفول.'}</p>
   <p className="muted">تقدر توقف الإشعارات أو تغيّر تفضيلاتك في أي وقت.</p>
   {error&&<p role="status" className="install-offer-guide">{error}</p>}
   <button type="button" className="install-offer-primary" id="push-offer-enable" disabled={busy||(typeof Notification!=='undefined'&&Notification.permission==='denied')} onClick={enable}>{busy?'جاري التفعيل…':'فعّل الإشعارات'}</button>
   <button type="button" className="install-offer-later" disabled={busy} onClick={()=>close(true)}>مش دلوقتي</button>
  </div>
 </dialog>;
}
