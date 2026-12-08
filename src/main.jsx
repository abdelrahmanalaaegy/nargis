import React, { useEffect, useId, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import '../style.css';
import '../reference-ui.css';
import '../video-ui02.css';
import '../video-ui03.css';
import '../video-ui05.css';
import './vibrant-v2.css';
import './resident-home.css';
import './resident-discovery-v2.css';
import './role-experiences-v2.css';
import './home-ads.css';

window.nargisReactShell = true;

const applications = {
  resident: { name: 'النرجس', tagline: 'مجتمع أقرب، يوم أجمل', logo: 'assets/brand/resident-full.svg', icon: 'assets/brand/resident-icon.svg', start: 'home', nav: [['#home','الرئيسية','home'],['#directory-ui','استكشف','search'],['#publish','انشر','plus'],['#favorites','المفضلة','heart'],['#account','حسابي','user']] },
  business: { name: 'النرجس بيزنس', tagline: 'نشاطك أقرب لجيرانك', logo: 'assets/brand/business-full.svg', icon: 'assets/brand/business-icon.svg', start: 'mine', nav: [['#mine','نشاطي','shop'],['#business/new','أضف نشاطًا','plus'],['#notices','الإشعارات','bell'],['#account','حسابي','user']] },
  control: { name: 'إدارة النرجس', tagline: 'إشراف واضح وقرارات موثقة', logo: 'assets/brand/control-full.svg', icon: 'assets/brand/control-icon.svg', start: 'admin-center', nav: [['#admin-center','المراجعات','check'],['#admin-accounts/0','الحسابات','user'],['#audit-log','سجل القرارات','list'],['#account','حسابي','user']] }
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
    if(['account','recover','reset-password','auth-return','my-reports','account-export'].includes(page))return '#account';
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
  ['shops','البقالة والتموين','basket'],['offers','العروض والخصومات','offer'],['shops','المحلات والأنشطة','store'],
  ['services','الصنايعية والخدمات','tools'],['homebiz','الأكل البيتي','bowl'],['food','مطاعم وكافيهات','coffee']
];
function CategoryArt({name}) {
  const gradientId=`category-${name}-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
  const shapes={
    basket:<g stroke="none"><path d="M14 31 24 16l11 15" fill="none" stroke={`url(#${gradientId})`} strokeWidth="3.2"/><path d="M11 29h28l-4 18H15z" fill="#73bd05"/><path d="M14 33h22M20 33v11m7-11v11m7-11v11" fill="none" stroke="#eaffb1" strokeWidth="2"/><circle cx="18" cy="17" r="6" fill="#ff455f"/><circle cx="29" cy="14" r="6" fill="#ffe000"/><path d="M16 11c0-5 4-7 7-5m4 3c2-5 7-5 9-1" fill="none" stroke="#317f00" strokeWidth="2.5"/><ellipse cx="17" cy="16" rx="2" ry="3" fill="#ff9bad"/><ellipse cx="28" cy="12" rx="2" ry="3" fill="#fff2a0"/></g>,
    offer:<g stroke="none" transform="rotate(-12 24 26)"><path d="m11 12 18-6 11 11-7 20-18 7-8-10z" fill="#e50080"/><path d="m13 13 16-5 8 9-6 18-16 6-6-8z" fill="#ff278d"/><circle cx="15" cy="17" r="2" fill="#ffd8eb"/><path d="m21 30 11-12" stroke="#fff" strokeWidth="3" strokeLinecap="round"/><circle cx="22" cy="20" r="2.5" fill="#fff"/><circle cx="31" cy="29" r="2.5" fill="#fff"/><path d="m34 5 2-4m3 9 4-1" stroke="#ffe000" strokeWidth="3" strokeLinecap="round"/></g>,
    store:<g stroke="none"><path d="M10 21h28v25H10z" fill="#75c5ff"/><path d="M12 24h24v20H12z" fill="#e8f7ff"/><path d="M18 31h8v15h-8z" fill="#005cd9"/><path d="M29 30h5v6h-5z" fill="#fff"/><path d="m7 23 5-13h24l5 13z" fill="#ff4a72"/><path d="m12 10 4 0-2 13h-7zm9 0h5v13h-5zm10 0h5l5 13h-7z" fill="#ffe000"/><path d="M7 23a5 5 0 0 0 10 0 5 5 0 0 0 10 0 5 5 0 0 0 10 0" fill="#ff78a0" stroke="#fff" strokeWidth="1"/></g>,
    tools:<g stroke="none"><path d="m27 9 6 2 2 7-8 8-3-4 6-7-4-2z" fill="#1a2430"/><path d="m8 16 10-8 8 3-4 5-5-1-5 5z" fill="#ffe000"/><path d="m18 19 9 9-13 14-7-7z" fill="#005cd9"/><path d="m14 23 7 7m-11-1 7 7m1-11 7 7" stroke="#f8fbff" strokeWidth="2.2" strokeLinecap="round"/><path d="m25 15 3 3" stroke="#ff6b00" strokeWidth="2.5"/></g>,
    bowl:<g stroke="none"><ellipse cx="24" cy="42" rx="17" ry="4" fill="#a94808"/><path d="M8 27h32c-1 12-7 17-16 17S9 39 8 27" fill="#e56419"/><path d="M11 28c2 8 6 11 13 11s11-3 13-11" fill="#a83a20"/><ellipse cx="24" cy="26" rx="15" ry="7" fill="#47251e"/><ellipse cx="24" cy="25" rx="12" ry="5" fill="#f4c85b"/><circle cx="18" cy="25" r="3" fill="#f05c33"/><circle cx="27" cy="23" r="3" fill="#72b600"/><circle cx="31" cy="27" r="2.5" fill="#ffdc35"/><path d="M18 21c-2-6 2-8 5-5m6 5c2-5 6-4 7-1" fill="none" stroke="#3c9412" strokeWidth="2.5" strokeLinecap="round"/></g>,
    coffee:<g stroke="none"><path d="M10 18h22v16a10 10 0 0 1-10 10h-2a10 10 0 0 1-10-10z" fill="#fff"/><path d="M32 22h4a5 5 0 0 1 0 10h-4" fill="none" stroke="#fff" strokeWidth="4"/><path d="M12 22h18v11H12z" fill="#8b4b2e"/><path d="M16 26c3-4 8 4 12 0" fill="none" stroke="#ffe1b6" strokeWidth="2" strokeLinecap="round"/><path d="M8 46h30" stroke="#795342" strokeWidth="3" strokeLinecap="round"/><path d="M12 12c-2-3 2-4 0-7m8 7c-2-3 2-4 0-7m8 7c-2-3 2-4 0-7" fill="none" stroke="#9200ff" strokeWidth="2.5" strokeLinecap="round"/><path d="M32 38c-5-5-3-10 3-11 6 3 7 8 2 12l-5-1" fill="#f3a33d"/><path d="m33 34 6 2" stroke="#ffe0a2" strokeWidth="2"/></g>
  };
  const colors={basket:['#C8FF00','#71B700'],offer:['#FF008A','#9200FF'],store:['#FFE000','#FF6B00'],tools:['#00CFFF','#005CD9'],bowl:['#FF6B00','#FF008A'],coffee:['#9200FF','#FF008A']}[name]||['#9200FF','#FF008A'];
  return <svg className={`category-art art-${name}`} aria-hidden="true" viewBox="0 0 48 52" fill="none" stroke={`url(#${gradientId})`} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><defs><linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1"><stop stopColor={colors[0]}/><stop offset="1" stopColor={colors[1]}/></linearGradient></defs>{shapes[name]}<circle className="category-art-glow" cx="38" cy="11" r="4" fill={colors[0]} stroke="white" strokeWidth="2"/></svg>;
}
function ApprovedBusinessPhoto({businessId,index=0,className=''}) {
  const card=useRef(null);
  const [photo,setPhoto]=useState('');
  useEffect(()=>{
    if(!businessId||typeof window.nargisApprovedBusinessPhoto!=='function')return;
    const target=card.current;if(!target)return;let cancelled=false;
    const load=()=>window.nargisApprovedBusinessPhoto(businessId).then(src=>{if(!cancelled&&src)setPhoto(src);}).catch(()=>{});
    if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();load();}},{rootMargin:'120px'});observer.observe(target);return()=>{cancelled=true;observer.disconnect();};}
    load();return()=>{cancelled=true;};
  },[businessId]);
  if(photo)return <img ref={card} className={className} src={photo} alt="" width="640" height="400" loading="lazy" decoding="async"/>;
  return <span ref={card} className={`${className} resident-business-photo-fallback tone-${index%6+1}`}><CategoryArt name={['store','coffee','basket','tools','bowl','offer'][index%6]}/></span>;
}
function ApprovedBusinessCard({row,index}) {
  return <a className="resident-business-card" href={`#${row.demo?'demo-store':'store'}/${encodeURIComponent(row.id)}`}>
    <ApprovedBusinessPhoto businessId={row.demo?'':row.id} index={index} className="resident-business-photo"/>
    <span className="resident-business-copy"><small>{row.demo?'مثال توضيحي · ليس نشاطًا حقيقيًا':row.area}</small><b>{row.name}</b><span>{row.category}</span></span>
  </a>;
}
function ResidentHomeAds({active,ready}) {
  const [feed,setFeed]=useState({state:'idle',rows:[]});
  const [opening,setOpening]=useState(0);
  const [message,setMessage]=useState('');
  useEffect(()=>{
    if(!active||!ready||typeof window.nargisHomeAdsFeed!=='function')return;
    let cancelled=false;setFeed({state:'loading',rows:[]});
    window.nargisHomeAdsFeed().then(rows=>{if(!cancelled)setFeed({state:'ready',rows:Array.isArray(rows)?rows:[]});})
      .catch(()=>{if(!cancelled)setFeed({state:'ready',rows:[]});});
    return()=>{cancelled=true;};
  },[active,ready]);
  if(!active||feed.state!=='ready'||!feed.rows.length)return null;
  const open=async ad=>{
    if(opening)return;setOpening(ad.slot);setMessage('');
    try{const hash=await window.nargisResolveHomeAdTarget?.(ad);if(!hash)throw new Error('الإعلان أو وجهته لم تعد متاحة.');window.nargisRememberResidentOrigin?.();location.hash=hash;}
    catch(error){setMessage(error?.message||'تعذر فتح الإعلان. حاول مرة أخرى.');}
    finally{setOpening(0);}
  };
  const reduceMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false;
  const media=ad=>ad.media_type==='video/mp4'
    ?<video src={`data:${ad.media_type};base64,${ad.media_b64}`} muted autoPlay={!reduceMotion} loop playsInline aria-label={ad.title}/>
    :<img src={`data:${ad.media_type};base64,${ad.media_b64}`} alt="" loading="lazy" decoding="async"/>;
  return <section className="resident-home-ads" aria-label="إعلانات النرجس">
    <div className="resident-section-head"><div><small>أنشطة وعروض منشورة</small><h2>إعلانات المنطقة</h2></div></div>
    <div className="resident-home-ad-rail">{feed.rows.map((ad,index)=>{
      const content=<><span className="resident-ad-media">{media(ad)}</span><span className="resident-ad-copy"><small>إعلان {index+1}</small><b>{ad.title}</b><span>اعرف التفاصيل</span></span></>;
      if(ad.externalUrl)return <a className={`resident-home-ad tone-${index+1}`} href={ad.externalUrl} key={ad.slot} target="_blank" rel="noopener noreferrer">{content}</a>;
      return <button className={`resident-home-ad tone-${index+1}`} type="button" key={ad.slot} onClick={()=>open(ad)} disabled={opening===ad.slot} aria-label={`فتح الإعلان: ${ad.title}`}>{content}</button>;
    })}</div>
    {message?<p className="resident-ad-message" role="status">{message}</p>:null}
  </section>;
}
const homeAdTargetLabels={business:'نشاط',product:'منتج',offer:'عرض',post:'منشور',external:'رابط خارجي'};
function emptyHomeAdSlots(){
  const now=new Date(),ends=new Date(now.getTime()+30*24*60*60*1000);
  const local=value=>new Date(value.getTime()-value.getTimezoneOffset()*60000).toISOString().slice(0,16);
  return [1,2,3].map(slot=>({slot,title:'',media_type:'image/webp',media_b64:'',target_kind:'business',target_value:'',enabled:false,starts_at:local(now),ends_at:local(ends)}));
}
function HomeAdsAdmin({active}) {
  const [opened,setOpened]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const [loading,setLoading]=useState(false);
  const [saving,setSaving]=useState(0);
  const [slots,setSlots]=useState(emptyHomeAdSlots);
  const [targets,setTargets]=useState([]);
  const [status,setStatus]=useState('');
  useEffect(()=>{if(!active){setOpened(false);setLoaded(false);}},[active]);
  const patchSlot=(slot,patch)=>setSlots(current=>current.map(row=>row.slot===slot?{...row,...patch}:row));
  const load=async()=>{
    if(loading||loaded)return;setLoading(true);setStatus('');
    try{
      const [rows,choices]=await Promise.all([window.nargisHomeAdsAdminFeed(),window.nargisHomeAdTargets()]);
      const bySlot=new Map((rows||[]).map(row=>[Number(row.slot),row]));
      setSlots(current=>current.map(row=>{const saved=bySlot.get(row.slot);if(!saved)return row;const local=value=>{const date=new Date(value);return Number.isNaN(date.getTime())?row.starts_at:new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);};return {...row,...saved,starts_at:local(saved.starts_at),ends_at:local(saved.ends_at)};}));
      setTargets(Array.isArray(choices)?choices:[]);setLoaded(true);
    }catch(error){setStatus(error?.message||'تعذر تحميل الإعلانات. تحقق من صلاحيات حساب الإدارة.');}
    finally{setLoading(false);}
  };
  const onToggle=e=>{const value=e.currentTarget.open;setOpened(value);if(value)load();};
  const chooseMedia=(slot,file)=>{
    if(!file)return;
    const supported=['image/jpeg','image/png','image/webp','image/gif','video/mp4'];
    if(!supported.includes(file.type)||file.size>1450000){setStatus('استخدم صورة JPEG أو PNG أو WebP أو GIF أو فيديو MP4 بحجم لا يتجاوز 1.45 ميجابايت.');return;}
    const reader=new FileReader();reader.onload=()=>{const match=String(reader.result||'').match(/^data:([^;]+);base64,([A-Za-z0-9+/]+={0,2})$/);if(!match){setStatus('تعذر قراءة الملف.');return;}patchSlot(slot,{media_type:match[1],media_b64:match[2]});setStatus('تم تجهيز الوسيط. احفظ الإعلان لتطبيق التغيير.');};reader.onerror=()=>setStatus('تعذر قراءة الملف.');reader.readAsDataURL(file);
  };
  const save=async slot=>{
    const row=slots.find(item=>item.slot===slot);if(!row||saving)return;
    if(!row.title.trim()||!row.media_b64||!row.target_value){setStatus(`أكمل العنوان والوسيط والوجهة في الإعلان ${slot}.`);return;}
    const start=new Date(row.starts_at),end=new Date(row.ends_at);
    if(Number.isNaN(start.getTime())||Number.isNaN(end.getTime())||end<=start){setStatus(`تأكد من وقت البداية والنهاية في الإعلان ${slot}.`);return;}
    if(row.target_kind==='external'){
      try{const url=new URL(row.target_value);if(url.protocol!=='https:'||url.username||url.password||row.target_value.includes('@')||!/^https:\/\/[^\s/@]+(?:\/[^\s]*)?$/.test(row.target_value)){setStatus('الرابط الخارجي يجب أن يستخدم HTTPS وبصيغة آمنة.');return;}}
      catch{setStatus('اكتب رابطًا خارجيًا صحيحًا يبدأ بـ https.');return;}
    }
    setSaving(slot);setStatus('');
    try{
      const payload={slot,title:row.title.trim(),media_type:row.media_type,media_b64:row.media_b64,target_kind:row.target_kind,target_value:row.target_value,enabled:!!row.enabled,starts_at:start.toISOString(),ends_at:end.toISOString()};
      await window.nargisSaveHomeAd(payload);patchSlot(slot,{enabled:payload.enabled});setStatus(`تم حفظ الإعلان ${slot}.`);
    }catch(error){setStatus(error?.message||`تعذر حفظ الإعلان ${slot}.`);}
    finally{setSaving(0);}
  };
  if(!active)return null;
  const targetValue=row=>`${row.target_kind}:${row.target_value}`;
  return <details className="home-ads-admin" onToggle={onToggle}>
    <summary><span>إعلانات الصفحة الرئيسية</span><small>إدارة 3 مواضع ثابتة</small></summary>
    {opened?<div className="home-ads-admin-body">
      <p className="home-ads-admin-note">تظهر الإعلانات المنشورة فقط، وتُفتح وجهتها داخل التطبيق. الصور والفيديوهات تُحفظ في قاعدة تطوير النرجس.</p>
      {loading?<div className="role-home-skeletons" aria-label="جاري تحميل الإعلانات"><div/><div/><div/></div>:null}
      {loaded?slots.map(row=>{
        const hasTarget=targets.some(item=>item.target_kind===row.target_kind&&item.target_value===row.target_value);
        const chosen=targetValue(row);
        return <form className="home-ad-editor" key={row.slot} onSubmit={e=>{e.preventDefault();save(row.slot);}}>
          <header><b>الإعلان {row.slot}</b><label><input type="checkbox" checked={!!row.enabled} onChange={e=>patchSlot(row.slot,{enabled:e.target.checked})}/> مفعّل</label></header>
          <label className="home-ad-field">عنوان الإعلان<input value={row.title} maxLength={80} required onChange={e=>patchSlot(row.slot,{title:e.target.value})} placeholder="مثال: عرض نهاية الأسبوع"/></label>
          <label className="home-ad-field">الصورة أو الفيديو<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4" onChange={e=>chooseMedia(row.slot,e.target.files?.[0])}/><small>{row.media_b64?'يوجد وسيط محفوظ — اختيار ملف يستبدله.':'JPEG أو PNG أو WebP أو GIF أو MP4، حتى 1.45 ميجابايت.'}</small></label>
          <label className="home-ad-field">الوجهة<select value={row.target_kind==='external'?'external':chosen} onChange={e=>{if(e.target.value==='external')patchSlot(row.slot,{target_kind:'external',target_value:''});else{const [kind,...id]=e.target.value.split(':');patchSlot(row.slot,{target_kind:kind,target_value:id.join(':')});}}}>
            <option value="">اختر وجهة داخل التطبيق</option>
            {['business','product','offer','post'].map(kind=><optgroup key={kind} label={homeAdTargetLabels[kind]}>{targets.filter(item=>item.target_kind===kind).map(item=><option key={item.target_value} value={targetValue(item)}>{item.label}</option>)}</optgroup>)}
            {row.target_kind!=='external'&&row.target_value&&!hasTarget?<option value={chosen} disabled>الوجهة المحفوظة غير متاحة</option>:null}
            <option value="external">رابط خارجي آمن (HTTPS)</option>
          </select></label>
          {row.target_kind==='external'?<label className="home-ad-field">الرابط الخارجي<input type="url" value={row.target_value} onChange={e=>patchSlot(row.slot,{target_value:e.target.value})} placeholder="https://example.com"/></label>:null}
          <div className="home-ad-dates"><label className="home-ad-field">يبدأ في<input type="datetime-local" value={row.starts_at} onChange={e=>patchSlot(row.slot,{starts_at:e.target.value})}/></label><label className="home-ad-field">ينتهي في<input type="datetime-local" value={row.ends_at} onChange={e=>patchSlot(row.slot,{ends_at:e.target.value})}/></label></div>
          <button className="btn home-ad-save" type="submit" disabled={saving===row.slot}>{saving===row.slot?'جارٍ الحفظ…':'حفظ الإعلان'}</button>
        </form>;
      }):null}
      {status?<p className="home-ads-admin-status" role="status">{status}</p>:null}
    </div>:null}
  </details>;
}
function ResidentHome({active,ready}) {
  const [feed,setFeed]=useState({state:'loading',rows:[],demo:false});
  const [reload,setReload]=useState(0);
  const [areaVersion,setAreaVersion]=useState(0);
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
    setFeed(old=>({...old,state:'loading'}));
    window.nargisHomeFeed().then(result=>{if(!cancelled)setFeed({state:'ready',rows:result.rows,demo:result.demo});})
      .catch(()=>{if(!cancelled)setFeed({state:'error',rows:[],demo:false});});
    return()=>{cancelled=true;};
  },[active,ready,reload,areaVersion]);
  if(!active)return null;
  const search=e=>{e.preventDefault();const q=String(new FormData(e.currentTarget).get('q')||'').trim();window.nargisRememberResidentOrigin?.();window.nargisOpenDirectory?.(q);};
  const openCategory=id=>{
    window.nargisRememberResidentOrigin?.();
    if(id==='offers'){location.hash='#offers-ui';return;}
    window.nargisOpenDirectory?.('',id);
  };
  return <div className="resident-home" aria-label="اكتشف النرجس">
    <form className="resident-search" role="search" onSubmit={search}>
      <Icon name="search" size={21}/><input name="q" type="search" maxLength="80" aria-label="ابحث عن محل أو منتج أو خدمة" placeholder="ابحث عن محل، نشاط، أو خدمة في النرجس…"/>
      <button type="submit" aria-label="بحث"><Icon name="search" size={20}/></button>
    </form>
    <a className="resident-offer-link" href="#offers-ui">
      <img src="assets/editorial-hero-640.webp" srcSet="assets/editorial-hero-640.webp 640w, assets/editorial-hero-960.webp 960w" sizes="(max-width: 700px) 42vw, 280px" alt="صورة توضيحية لمخبوزات ومقهى" width="640" height="800" fetchPriority="high" decoding="async"/>
      <span className="resident-offer-copy"><small>كل اللي حواليك في مكان واحد</small><b>اكتشف النرجس<br/><strong>أقرب وأسهل</strong></b><i>أنشطة وخدمات من منطقتك</i></span>
      <span className="resident-offer-action">استكشف الآن <Icon name="search" size={17}/></span>
    </a>
    <ResidentHomeAds active={active} ready={ready}/>
    <section className="resident-section">
      <div className="resident-section-head"><div><small>اكتشف اللي محتاجه</small><h2>أقسام النرجس</h2></div><a href="#directory-ui">عرض الكل <span aria-hidden="true">‹</span></a></div>
      <div className="resident-category-grid">{homeCategories.map(([id,label,art],i)=><button type="button" key={`${id}-${art}`} className={`resident-category tone-${i+1}`} onClick={()=>openCategory(id)}><span className="resident-category-art"><CategoryArt name={art}/></span><b>{label}</b></button>)}</div>
    </section>
    <section className="resident-section resident-featured">
      <div className="resident-section-head"><div><small>تتغير حسب المنطقة المختارة بالأعلى</small><h2>أماكن وخدمات من منطقتك</h2></div><a href="#directory-ui">افتح الدليل</a></div>
      {feed.state==='loading'?<div className="resident-business-grid" aria-label="جاري تحميل الأنشطة">{[0,1,2].map(i=><div className="resident-business-skeleton" key={i}/>)}</div>:null}
      {feed.state==='error'?<div className="resident-empty" role="status"><b>تعذر تحميل الأنشطة</b><p>تحقق من الاتصال وحاول مرة أخرى.</p><button className="btn secondary" type="button" onClick={()=>setReload(x=>x+1)}>إعادة المحاولة</button></div>:null}
      {feed.state==='ready'&&feed.rows.length?<div className="resident-business-grid">{feed.rows.map((row,i)=><ApprovedBusinessCard row={row} index={i} key={`${row.demo?'demo-':''}${row.id}`}/>)}</div>:null}
      {feed.state==='ready'&&!feed.rows.length?<div className="resident-empty"><b>مفيش نشاط معتمد منشور في المنطقة دي لسه</b><p>تقدر تستكشف الأقسام أو ترجع بعدين.</p><a className="btn secondary" href="#directory-ui">افتح الدليل</a></div>:null}
    </section>
    <section className="resident-community-grid">
      <a href="#category/requests"><span className="resident-community-icon"><Icon name="search" size={24}/></span><span><small>اسأل جيرانك</small><b>مين عنده؟</b><i>اطلب منتج أو خدمة وابحث عن ردود أصحاب الأنشطة.</i></span></a>
      <a href="#category/food"><span className="resident-community-icon pink"><Icon name="cup" size={24}/></span><span><small>من مطابخ الحي</small><b>أكل بيتي</b><i>اكتشف الأكل المنزلي المنشور في المنطقة.</i></span></a>
      <a href="#category/news"><span className="resident-community-icon blue"><Icon name="list" size={24}/></span><span><small>مساحتنا المشتركة</small><b>أخبار المنطقة</b><i>تابع المنشورات المحلية بعد مراجعتها.</i></span></a>
    </section>
    <footer className="resident-home-footer"><b>النرجس</b><span>دليلك المحلي لحياة أقرب</span><a href="#account">الحساب والخصوصية</a></footer>
  </div>;
}
function ResidentDirectory({active,ready}) {
  const [q,setQ]=useState('');
  const [cat,setCat]=useState('');
  const [sort,setSort]=useState('auto');
  const [page,setPage]=useState(0);
  const [filters,setFilters]=useState([]);
  const [result,setResult]=useState({state:'idle',items:[],hasMore:false,demo:false});
  const [refresh,setRefresh]=useState(0);
  const [areaVersion,setAreaVersion]=useState(0);
  useEffect(()=>{
    const region=document.getElementById('region');if(!region)return;
    const changed=()=>setAreaVersion(x=>x+1);region.addEventListener('change',changed);
    return()=>region.removeEventListener('change',changed);
  },[]);
  useEffect(()=>{
    if(!active||!ready)return;
    const selection=window.nargisDirectorySelection?.();
    if(selection){setQ(selection.q||'');setCat(selection.cat||'');setSort(selection.sort||'auto');setPage(selection.page||0);}
    setFilters(window.nargisDirectoryFilters?.()||[]);
  },[active,ready]);
  useEffect(()=>{
    if(!active||!ready||typeof window.nargisDirectoryPage!=='function')return;
    let cancelled=false;setResult(old=>({...old,state:'loading'}));
    const timer=window.setTimeout(()=>window.nargisDirectoryPage({q,cat,sort,page,area:document.getElementById('region')?.value||'all'})
      .then(data=>{if(!cancelled)setResult({state:'ready',...data});})
      .catch(()=>{if(!cancelled)setResult({state:'error',items:[],hasMore:false,demo:false});}),180);
    return()=>{cancelled=true;window.clearTimeout(timer);};
  },[active,ready,q,cat,sort,page,refresh,areaVersion]);
  if(!active)return null;
  return <div className="resident-directory">
    <header className="directory-heading"><div><small>دليل الأنشطة والخدمات</small><h1>استكشف النرجس</h1><p>ابحث عن مكان أو خدمة، وتواصل مباشرة مع صاحب النشاط.</p></div><span className="directory-heading-icon"><Icon name="search" size={26}/></span></header>
    <form className="directory-search" role="search" onSubmit={e=>{e.preventDefault();setPage(0);window.nargisDirectoryUpdate?.({q,cat,sort,page:0});}}><Icon name="search" size={21}/><input type="search" maxLength="80" value={q} onChange={e=>{const value=e.target.value;setQ(value);setPage(0);window.nargisDirectoryUpdate?.({q:value,cat,sort,page:0});}} aria-label="ابحث عن نشاط أو منتج أو خدمة" placeholder="اسم محل، منتج، أو خدمة"/><button type="submit" aria-label="تحديث النتائج"><Icon name="search" size={20}/></button></form>
    <div className="directory-filter-label">اختار القسم</div>
    <div className="directory-filter-rail" aria-label="تصفية حسب القسم"><button type="button" aria-pressed={!cat} onClick={()=>{setCat('');setPage(0);window.nargisDirectoryUpdate?.({q,cat:'',sort,page:0});}}>الكل</button>{filters.map(([id,label])=><button type="button" key={id} aria-pressed={cat===id} onClick={()=>{setCat(id);setPage(0);window.nargisDirectoryUpdate?.({q,cat:id,sort,page:0});}}>{label}</button>)}</div>
    <div className="directory-result-head"><h2>النتائج</h2><label>الترتيب <select aria-label="ترتيب النتائج" value={sort} onChange={e=>{const value=e.target.value;setSort(value);setPage(0);window.nargisDirectoryUpdate?.({q,cat,sort:value,page:0});}}><option value="auto">ترتيب تلقائي</option><option value="latest">الأحدث</option></select></label><span>{result.state==='ready'?(result.demo?'أمثلة توضيحية':`${result.items.length}${result.hasMore?'+':''} نشاط`):' '}</span></div>
    {result.state==='loading'?<div className="directory-result-grid" aria-label="جاري تحميل النتائج">{[0,1,2,3,4,5].map(i=><div className="resident-business-skeleton" key={i}/>)}</div>:null}
    {result.state==='error'?<section className="role-home-message" role="status"><b>تعذر تحميل النتائج</b><p>راجع اتصال الإنترنت وحاول مرة أخرى.</p><button className="btn secondary" onClick={()=>setRefresh(x=>x+1)} type="button">إعادة المحاولة</button></section>:null}
    {result.state==='ready'&&result.items.length?<div className="directory-result-grid">{result.items.map((row,index)=><ApprovedBusinessCard row={row} index={index} key={`${row.demo?'demo-':''}${row.id}`}/>)}</div>:null}
    {result.state==='ready'&&!result.items.length?<section className="resident-empty"><b>مفيش نتائج مطابقة</b><p>جرّب كلمة أبسط أو اختار قسمًا مختلفًا.</p><button type="button" className="btn secondary" onClick={()=>{setQ('');setCat('');setPage(0);window.nargisDirectoryUpdate?.({q:'',cat:'',sort,page:0});}}>مسح البحث والفلاتر</button></section>:null}
    {result.state==='ready'&&(page>0||result.hasMore)?<div className="directory-pagination">{page>0?<button type="button" className="btn secondary" onClick={()=>setPage(x=>{const next=Math.max(0,x-1);window.nargisDirectoryUpdate?.({q,cat,sort,page:next});return next;})}>السابق</button>:<span/>}{result.hasMore?<button type="button" className="btn" onClick={()=>setPage(x=>{const next=x+1;window.nargisDirectoryUpdate?.({q,cat,sort,page:next});return next;})}>نتائج أكثر</button>:null}</div>:null}
  </div>;
}
function ResidentOffers({active,ready}) {
  const [feed,setFeed]=useState({state:'loading',offers:[],demo:false});
  const [refresh,setRefresh]=useState(0);
  const [areaVersion,setAreaVersion]=useState(0);
  useEffect(()=>{const region=document.getElementById('region');if(!region)return;const changed=()=>setAreaVersion(x=>x+1);region.addEventListener('change',changed);return()=>region.removeEventListener('change',changed);},[]);
  useEffect(()=>{
    if(!active||!ready||typeof window.nargisOffersFeed!=='function')return;
    let cancelled=false;setFeed(old=>({...old,state:'loading'}));
    window.nargisOffersFeed().then(data=>{if(!cancelled)setFeed({state:'ready',...data});})
      .catch(()=>{if(!cancelled)setFeed({state:'error',offers:[],demo:false});});
    return()=>{cancelled=true;};
  },[active,ready,refresh,areaVersion]);
  if(!active)return null;
  const money=value=>value==null?'السعر عند التواصل':`${new Intl.NumberFormat('ar-EG',{maximumFractionDigits:2}).format(Number(value))} ج.م`;
  return <div className="resident-offers">
    <section className="offers-heading"><div><small>منشورة من أصحاب الأنشطة</small><h1>عروض النرجس</h1><p>العروض المتاحة من الأنشطة القريبة. الاتفاق والتواصل مباشرة مع صاحب النشاط.</p></div><span><Icon name="tag" size={26}/></span></section>
    {feed.state==='loading'?<div className="offers-grid" aria-label="جاري تحميل العروض">{[0,1,2].map(i=><div className="offer-skeleton" key={i}/>)}</div>:null}
    {feed.state==='error'?<section className="role-home-message" role="status"><b>تعذر تحميل العروض</b><p>تحقق من الاتصال وحاول مرة أخرى.</p><button type="button" className="btn secondary" onClick={()=>setRefresh(x=>x+1)}>إعادة المحاولة</button></section>:null}
    {feed.state==='ready'&&feed.offers.length?<><div className="offers-count">{feed.demo?'أمثلة توضيحية فقط':`${feed.offers.length}${feed.hasMore?'+':''} عروض متاحة`}</div><div className="offers-grid">{feed.offers.map((offer,index)=><article className="offer-card" key={`${feed.demo?'demo-':''}${offer.id}`}><ApprovedBusinessPhoto businessId={feed.demo?'':offer.businessId} index={index} className="offer-card-photo"/><div className="offer-card-content"><div className="offer-card-top"><span className="offer-tag">{feed.demo?'مثال توضيحي':'عرض متاح'}</span><Icon name="tag" size={22}/></div><h2>{offer.title}</h2><p>{offer.description}</p><div className="offer-card-business"><span><Icon name="shop" size={17}/></span><b>{offer.business}</b><small>{offer.area}</small></div><div className="offer-prices">{offer.oldPrice!=null?<del>{money(offer.oldPrice)}</del>:null}<strong>{money(offer.price)}</strong></div><div className="offer-card-actions"><a className="btn" href={offer.url}>عرض النشاط</a>{offer.report?<a className="offer-report" href={offer.report}>إبلاغ عن العرض</a>:null}</div></div></article>)}</div></>:null}
    {feed.state==='ready'&&!feed.offers.length?<section className="resident-empty"><b>مفيش عروض متاحة حاليًا</b><p>ارجع لاحقًا أو استكشف الأنشطة المنشورة في منطقتك.</p><a href="#directory-ui" className="btn secondary">استكشف الأنشطة</a></section>:null}
  </div>;
}
function ResidentStore({active,ready,routeHash,backTarget='#directory-ui'}) {
  const parts=routeHash.slice(1).split('/');
  const id=(()=>{try{return decodeURIComponent(parts[1]||'');}catch{return '__invalid__';}})();
  const itemPage=Number.isSafeInteger(Number(parts[2]))&&Number(parts[2])>=0?Math.min(Number(parts[2]),10000):0;
  const offerPage=Number.isSafeInteger(Number(parts[3]))&&Number(parts[3])>=0?Math.min(Number(parts[3]),10000):0;
  const itemIndex=parts.indexOf('item'),offerIndex=parts.indexOf('offer');
  const selectedItem=(()=>{try{return itemIndex>=0?decodeURIComponent(parts[itemIndex+1]||''):'';}catch{return '';}})();
  const selectedOffer=(()=>{try{return offerIndex>=0?decodeURIComponent(parts[offerIndex+1]||''):'';}catch{return '';}})();
  const [result,setResult]=useState({state:'loading'});
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    if(!active||!ready||typeof window.nargisResidentStoreData!=='function')return;
    let cancelled=false;setResult({state:'loading'});
    window.nargisResidentStoreData(id,itemPage,offerPage,selectedItem,selectedOffer).then(data=>{if(!cancelled){setResult(data);if(data.state==='ready'){window.nargisRecordStoreInteraction?.(id,'view');if(data.items.length||data.offers.length)window.nargisRecordStoreInteraction?.(id,'catalog');}}}).catch(()=>{if(!cancelled)setResult({state:'error'});});
    return()=>{cancelled=true;};
  },[active,ready,id,itemPage,offerPage,selectedItem,selectedOffer,retry]);
  useEffect(()=>{
    if(!active||result.state!=='ready'||!result.business?.id||result.business.id!==id)return;
    const key=selectedItem?`product-${selectedItem}`:selectedOffer?`offer-${selectedOffer}`:'';
    if(!key)return;
    const frame=requestAnimationFrame(()=>{const node=document.getElementById(key);if(node){node.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});node.focus({preventScroll:true});}});
    return()=>cancelAnimationFrame(frame);
  },[active,result.state,result.business?.id,selectedItem,selectedOffer,id]);
  if(!active)return null;
  const money=value=>value==null?'السعر عند التواصل':`${new Intl.NumberFormat('ar-EG',{maximumFractionDigits:2}).format(Number(value))} ج.م`;
  const pageLink=(items,offset)=>`#store/${encodeURIComponent(id)}/${items?offset:itemPage}/${items?offerPage:offset}`;
  const publicContact=window.nargisPublicContactLinks?.(result.business?.public_phone);
  const contact=()=>window.nargisRecordStoreInteraction?.(id,'contact');
  return <main className="resident-store">
    <a className="form-back" href={backTarget}>‹ رجوع</a>
    {result.state==='loading'?<div className="business-form-skeleton" aria-label="جاري تحميل النشاط"><i/><i/><i/></div>:null}
    {result.state==='error'?<section className="resident-empty" role="status"><b>تعذر تحميل النشاط</b><p>تحقق من الاتصال وحاول مرة أخرى.</p><button className="btn secondary" type="button" onClick={()=>setRetry(x=>x+1)}>إعادة المحاولة</button></section>:null}
    {result.state==='unavailable'?<section className="resident-empty"><b>النشاط غير متاح</b><p>قد يكون غير منشور حاليًا أو انتهت إتاحته.</p><a className="btn secondary" href="#directory-ui">العودة للاستكشاف</a></section>:null}
    {result.state==='ready'?<>
      <header className="resident-store-hero">
        {result.photo?<img className="resident-store-photo" src={`data:image/jpeg;base64,${result.photo}`} alt={`صورة ${result.business.name}`} width="720" height="420"/>:<div className="resident-store-photo-fallback"><Icon name="shop" size={42}/><span>نشاط محلي معتمد</span></div>}
        <div className="resident-store-copy"><small>{catName(result.business.category_id)} · {areaName(result.business.area_id)}</small><h1>{result.business.name}</h1><p>{result.business.description}</p><div className="resident-store-meta">{result.business.public_location?<span>{result.business.public_location}</span>:null}{result.business.hours_text?<span>{result.business.hours_text}</span>:null}</div>
          <div className="resident-store-actions">{publicContact?<><a className="btn" href={`tel:${publicContact.tel}`} onClick={contact}><Icon name="phone" size={18}/> اتصل</a><a className="btn resident-whatsapp" href={`https://wa.me/${publicContact.whatsapp}`} target="_blank" rel="noopener noreferrer" onClick={contact}>واتساب</a></>:null}<a className="resident-store-report" href={`#report/business_id/${encodeURIComponent(id)}`}>إبلاغ</a></div>
        </div>
      </header>
      <section className="resident-section"><div className="resident-section-head"><div><small>معلومات منشورة من صاحب النشاط</small><h2>المنتجات والمنيو والخدمات</h2></div><span>{result.items.length}{result.hasMoreItems?'+':''}</span></div>
        {result.items.length?<div className="resident-store-items">{result.items.map(item=><article id={`product-${item.id}`} tabIndex={-1} className={`resident-store-item${item.id===selectedItem?' is-ad-target':''}`} key={item.id}><span className="resident-store-item-icon"><Icon name={item.kind==='service'?'wrench':item.kind==='menu'?'cup':'tag'} size={21}/></span><div><small>{item.kind==='menu'?'منيو':item.kind==='service'?'خدمة':'منتج'}</small><h3>{item.name}</h3><p>{item.description}</p></div><strong>{money(item.price)}</strong></article>)}</div>:<div className="resident-empty"><b>لا توجد منتجات أو خدمات منشورة</b><p>يمكنك التواصل مع النشاط للاستفسار.</p></div>}
        {result.itemPage>0||result.hasMoreItems?<div className="directory-pagination">{result.itemPage>0?<a className="btn secondary" href={pageLink(true,result.itemPage-1)}>السابق</a>:<span/>}{result.hasMoreItems?<a className="btn" href={pageLink(true,result.itemPage+1)}>عرض المزيد</a>:null}</div>:null}
      </section>
      <section className="resident-section"><div className="resident-section-head"><div><small>عروض حالية من النشاط</small><h2>العروض</h2></div><span>{result.offers.length}{result.hasMoreOffers?'+':''}</span></div>
        {result.offers.length?<div className="offers-grid">{result.offers.map(offer=><article id={`offer-${offer.id}`} tabIndex={-1} className={`offer-card${offer.id===selectedOffer?' is-ad-target':''}`} key={offer.id}><div className="offer-card-top"><span className="offer-tag">عرض متاح</span><Icon name="tag" size={22}/></div><h3>{offer.title}</h3><p>{offer.description}</p><div className="offer-prices">{offer.old_price!=null?<del>{money(offer.old_price)}</del>:null}<strong>{money(offer.price)}</strong></div><small>حتى {new Date(offer.ends_at).toLocaleDateString('ar-EG')}</small><a className="offer-report" href={`#report/offer_id/${encodeURIComponent(offer.id)}`}>إبلاغ عن العرض</a></article>)}</div>:<div className="resident-empty"><b>لا توجد عروض متاحة حاليًا</b><p>تابع النشاط أو تواصل معه لمعرفة التفاصيل.</p></div>}
        {result.offerPage>0||result.hasMoreOffers?<div className="directory-pagination">{result.offerPage>0?<a className="btn secondary" href={pageLink(false,result.offerPage-1)}>السابق</a>:<span/>}{result.hasMoreOffers?<a className="btn" href={pageLink(false,result.offerPage+1)}>عرض المزيد</a>:null}</div>:null}
      </section>
    </>:null}
  </main>;
}
function BusinessForm({active,ready,routeHash}) {
  const editId=(()=>{try{return routeHash.startsWith('#edit/')?decodeURIComponent(routeHash.slice(6)):'';}catch{return '';}})();
  const [state,setState]=useState('loading');
  const [config,setConfig]=useState({categories:[],specialties:[],modes:{}});
  const [form,setForm]=useState({name:'',category_id:'shops',subcategory_id:'',area_id:'n1',description:'',public_location:'',hours_text:'',service_mode:'contact',public_phone:'',contact_consent:false});
  const [notice,setNotice]=useState('');
  const [saving,setSaving]=useState(false);
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    if(!active||!ready||typeof window.nargisBusinessFormData!=='function')return;
    let cancelled=false;setState('loading');setNotice('');
    window.nargisBusinessFormData(editId).then(data=>{if(cancelled)return;if(data.state==='signed-out'||data.state==='error'){setState(data.state);return;}setConfig({categories:data.categories,specialties:data.specialties,modes:data.modes});setForm(data.business);setState('ready');})
      .catch(()=>{if(!cancelled)setState('error');});
    return()=>{cancelled=true;};
  },[active,ready,editId,attempt]);
  if(!active)return null;
  const set=(key,value)=>setForm(current=>({...current,[key]:value}));
  const specialties=config.specialties.filter(x=>x.category_id===form.category_id);
  const submit=async e=>{e.preventDefault();if(saving)return;setSaving(true);setNotice('');try{await window.nargisSaveBusiness(editId,form);setNotice('تم إرسال النشاط للمراجعة.');setTimeout(()=>{location.hash='#mine';},650);}catch(error){setNotice(error?.message||'تعذر الحفظ. راجع البيانات وحاول مرة أخرى.');setSaving(false);}};
  return <div className="business-form-page">
    <a className="form-back" href="#mine">‹ رجوع لأنشطتي</a>
    <header className="business-form-heading"><small>النرجس بيزنس</small><h1>{editId?'تعديل النشاط':'أضف نشاطك'}</h1><p>املأ بيانات النشاط العامة. سيظهر للجيران بعد مراجعة الإدارة.</p></header>
    {state==='loading'?<div className="business-form-skeleton" aria-label="جاري تجهيز النموذج"><i/><i/><i/><i/></div>:null}
    {state==='signed-out'?<section className="role-home-message"><b>سجّل الدخول لإضافة نشاط</b><p>لازم تستخدم حسابك قبل إرسال البيانات للمراجعة.</p><a className="btn" href="#account">تسجيل الدخول</a></section>:null}
    {state==='error'?<section className="role-home-message" role="status"><b>تعذر تجهيز النموذج</b><p>قد يكون النشاط غير متاح للتعديل أو تعذر الاتصال.</p><button type="button" className="btn secondary" onClick={()=>setAttempt(x=>x+1)}>إعادة المحاولة</button></section>:null}
    {state==='ready'?<form className="business-form-card" onSubmit={submit}>
      <label className="field">اسم النشاط<input name="name" required minLength="2" maxLength="80" value={form.name} onChange={e=>set('name',e.target.value)}/></label>
      <div className="business-form-row"><label className="field">نوع النشاط<select name="category_id" value={form.category_id} onChange={e=>{set('category_id',e.target.value);set('subcategory_id','');}}>{config.categories.map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label><label className="field">التخصص <small>اختياري</small><select name="subcategory_id" value={form.subcategory_id||''} onChange={e=>set('subcategory_id',e.target.value)}><option value="">بدون تخصص</option>{specialties.map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label></div>
      <div className="business-form-row"><label className="field">المنطقة<select name="area_id" value={form.area_id} onChange={e=>set('area_id',e.target.value)}><option value="n1">النرجس 1 · 645 فدان</option><option value="n2">النرجس 2 · 309 فدان</option></select></label><label className="field">طريقة تقديم الخدمة<select name="service_mode" value={form.service_mode||'contact'} onChange={e=>set('service_mode',e.target.value)}>{Object.entries(config.modes).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label></div>
      <label className="field">وصف النشاط<textarea name="description" required minLength="5" maxLength="500" value={form.description} onChange={e=>set('description',e.target.value)} placeholder="اكتب وصفًا مختصرًا يساعد الجيران على معرفة نشاطك."/></label>
      <div className="business-form-row"><label className="field">عنوان أو معلم عام <small>اختياري</small><input name="public_location" maxLength="120" value={form.public_location||''} onChange={e=>set('public_location',e.target.value)} placeholder="مثال: بجوار ميدان معروف"/></label><label className="field">مواعيد العمل <small>اختياري</small><input name="hours_text" maxLength="120" value={form.hours_text||''} onChange={e=>set('hours_text',e.target.value)} placeholder="مثال: يوميًا من 10 ص إلى 8 م"/></label></div>
      <label className="field">رقم التواصل المعلن<input name="public_phone" type="tel" inputMode="numeric" pattern="01[0125][0-9]{8}" maxLength="11" required value={form.public_phone||''} onChange={e=>set('public_phone',e.target.value.replace(/[^0-9]/g,'').slice(0,11))} placeholder="01xxxxxxxxx"/><small>لن يظهر الرقم للجمهور إلا بعد اعتماد النشاط وموافقتك.</small></label>
      <label className="business-consent"><input type="checkbox" checked={form.contact_consent} onChange={e=>set('contact_consent',e.target.checked)} required/><span>أوافق على نشر رقم التواصل للجمهور بعد اعتماد النشاط. لن أضع عنوان منزلي أو بيانات خاصة بالآخرين.</span></label>
      <button className="btn business-submit" type="submit" disabled={saving}>{saving?'جارٍ الإرسال…':editId?'إعادة الإرسال للمراجعة':'إرسال للمراجعة'}</button><p className="business-form-status" role="status" aria-live="polite">{notice}</p>
    </form>:null}
  </div>;
}
function BusinessManage({active,ready,routeHash}) {
  const parts=routeHash.slice(1).split('/');
  const mode=parts[0]==='manage'?'manage':parts[0]==='item'?'item':'';
  const type=parts[1]==='offers'?'offers':'catalog_items';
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
    if(typeof load!=='object'&&typeof load!=='function'){setState('error');return;}
    Promise.resolve(load).then(result=>{if(cancelled)return;if(result.state!=='ready'){setState(result.state||'error');return;}if(mode==='manage'){setData(result);setState('ready');}else{setData({business:result.business,items:[],offers:[]});setItem(result.item);setState('ready');}}).catch(()=>{if(!cancelled)setState('error');});
    return()=>{cancelled=true;};
  },[active,ready,mode,type,businessId,itemId,attempt]);
  if(!active)return null;
  const money=value=>value==null||value===''?'السعر عند التواصل':`${new Intl.NumberFormat('ar-EG',{maximumFractionDigits:2}).format(Number(value))} ج.م`;
  const metricValue=event=>{const row=data.metrics?.find(item=>item.event===event);return row?new Intl.NumberFormat('ar-EG').format(Number(row.total)||0):'٠';};
  const dateValue=value=>{const date=new Date(value);return Number.isNaN(+date)?'':new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,16);};
  const set=(key,value)=>setItem(current=>({...current,[key]:value}));
  const submit=async e=>{e.preventDefault();if(saving)return;setSaving(true);setNotice('');try{await window.nargisSaveBusinessItem(type,businessId,itemId,item);location.hash='#manage/'+encodeURIComponent(businessId);}catch(error){setNotice(error?.message||'تعذر الحفظ. راجع البيانات وحاول مرة أخرى.');setSaving(false);}};
  return <div className="business-manage-page">
    <a className="form-back" href={mode==='item'?`#manage/${encodeURIComponent(businessId)}`:'#mine'}>‹ {mode==='item'?'إدارة النشاط':'أنشطتي'}</a>
    {state==='loading'?<div className="business-form-skeleton" aria-label="جاري تحميل النشاط"><i/><i/><i/></div>:null}
    {state==='signed-out'?<section className="role-home-message"><b>سجّل الدخول للمتابعة</b><p>إدارة المنتجات والعروض مرتبطة بحساب صاحب النشاط.</p><a className="btn" href="#account">تسجيل الدخول</a></section>:null}
    {state==='unavailable'?<section className="role-home-message"><b>النشاط غير متاح لهذه العملية</b><p>تأكد من ملكية النشاط أو حالة اعتماده.</p><a className="btn secondary" href="#mine">العودة لأنشطتي</a></section>:null}
    {state==='error'?<section className="role-home-message" role="status"><b>تعذر تحميل بيانات النشاط</b><p>تحقق من الاتصال وحاول مرة أخرى.</p><button className="btn secondary" type="button" onClick={()=>setAttempt(x=>x+1)}>إعادة المحاولة</button></section>:null}
    {state==='ready'&&mode==='manage'?<>
      <header className="business-manage-heading"><small>{data.business?.area_id==='n2'?'النرجس 2':'النرجس 1'} · {businessState[data.business?.status]||data.business?.status}</small><h1>{data.business?.name}</h1><p>{data.business?.description}</p><div className="business-manage-actions"><a className="btn secondary" href={`#edit/${encodeURIComponent(businessId)}`}>تعديل بيانات النشاط</a>{data.business?.status==='approved'?<><a className="btn" href={`#item/catalog_items/${encodeURIComponent(businessId)}`}>إضافة منتج أو منيو</a><a className="btn business-offer-cta" href={`#item/offers/${encodeURIComponent(businessId)}`}>إنشاء عرض</a></>:null}</div></header>
      {data.business?.status==='approved'?<section className="business-metrics" aria-label="تفاعلات النشاط المسجلة خلال آخر 30 يومًا"><div><small>آخر 30 يومًا · تفاعلات مسجلة</small><b>حضور نشاطك</b></div>{data.metrics===null?<p role="status">الإحصاءات غير متاحة حاليًا.</p>:<div className="business-metrics-grid">{[['view','مشاهدات'],['contact','نقرات التواصل'],['catalog','فتح المنتجات']].map(([key,label])=><article key={key}><strong>{metricValue(key)}</strong><span>{label}</span></article>)}</div>}</section>:null}
      {data.business?.status!=='approved'?<section className="role-home-message"><b>إضافة المنتجات والعروض متاحة بعد اعتماد النشاط</b><p>تقدر تعديل بيانات النشاط وإعادة تقديمه للمراجعة من هنا.</p></section>:null}
      <div className="role-home-section-title"><div><small>عناصر مرتبطة بهذا النشاط</small><h2>المنتجات والمنيو والخدمات</h2></div></div>
      {data.items?.length?<div className="managed-items">{data.items.map(row=><article className="managed-item" key={row.id}><span className="managed-item-icon"><Icon name="tag" size={20}/></span><div><b>{row.name}</b><small>{row.kind==='menu'?'منيو':row.kind==='service'?'خدمة':'منتج'} · {businessState[row.status]||row.status}{row.available===false?' · غير متاح':''}</small><p>{row.description}</p></div><div className="managed-item-side"><strong>{money(row.price)}</strong>{row.status!=='suspended'?<a href={`#item/catalog_items/${encodeURIComponent(businessId)}/${encodeURIComponent(row.id)}`}>تعديل</a>:null}</div></article>)}</div>:<section className="role-home-message"><b>لا توجد منتجات أو خدمات بعد</b><p>أضف عناصر منشورة بعد اعتماد النشاط.</p></section>}
      <div className="role-home-section-title"><div><small>بيانات العروض الفعلية</small><h2>العروض</h2></div></div>
      {data.offers?.length?<div className="managed-items">{data.offers.map(row=><article className="managed-item" key={row.id}><span className="managed-item-icon offer"><Icon name="tag" size={20}/></span><div><b>{row.title}</b><small>{businessState[row.status]||row.status} · حتى {row.ends_at?new Date(row.ends_at).toLocaleDateString('ar-EG'):''}</small><p>{row.description}</p></div><div className="managed-item-side"><strong>{money(row.price)}</strong>{row.status!=='suspended'?<a href={`#item/offers/${encodeURIComponent(businessId)}/${encodeURIComponent(row.id)}`}>تعديل</a>:null}</div></article>)}</div>:<section className="role-home-message"><b>لا توجد عروض بعد</b><p>أضف عرضًا بعد اعتماد النشاط.</p></section>}
    </>:null}
    {state==='ready'&&mode==='item'?<>
      <header className="business-form-heading"><small>{data.business?.name}</small><h1>{type==='offers'?(itemId?'تعديل العرض':'إنشاء عرض'):(itemId?'تعديل عنصر':'إضافة منتج أو خدمة')}</h1><p>التغييرات تُرسل للمراجعة قبل ظهورها للناس.</p></header>
      <form className="business-form-card" onSubmit={submit}>
        <label className="field">{type==='offers'?'اسم العرض':'اسم المنتج أو الخدمة'}<input required minLength="2" maxLength="100" value={item.title??item.name??''} onChange={e=>set(type==='offers'?'title':'name',e.target.value)}/></label>
        {type==='catalog_items'?<label className="field">نوع العنصر<select value={item.kind||'product'} onChange={e=>set('kind',e.target.value)}><option value="product">منتج</option><option value="menu">منيو</option><option value="service">خدمة</option></select></label>:null}
        <label className="field">الوصف {type==='offers'?null:<small>اختياري</small>}<textarea minLength={type==='offers'?5:undefined} required={type==='offers'} maxLength="500" value={item.description||''} onChange={e=>set('description',e.target.value)}/></label>
        <div className="business-form-row"><label className="field">السعر بالجنيه<input type="number" min="0" max="9999999999" step="0.01" required={type==='offers'} value={item.price??''} onChange={e=>set('price',e.target.value)}/></label>{type==='offers'?<label className="field">السعر السابق <small>اختياري</small><input type="number" min="0" max="9999999999" step="0.01" value={item.old_price??''} onChange={e=>set('old_price',e.target.value)}/></label>:null}</div>
        {type==='offers'?<div className="business-form-row"><label className="field">بداية العرض<input type="datetime-local" required value={dateValue(item.starts_at)} onChange={e=>set('starts_at',e.target.value)}/></label><label className="field">نهاية العرض<input type="datetime-local" required value={dateValue(item.ends_at)} onChange={e=>set('ends_at',e.target.value)}/></label></div>:<label className="business-consent"><input type="checkbox" checked={item.available!==false} onChange={e=>set('available',e.target.checked)}/><span>العنصر متاح للجمهور</span></label>}
        <button className="btn business-submit" type="submit" disabled={saving}>{saving?'جارٍ الإرسال…':itemId?'إرسال التعديل للمراجعة':'إرسال للمراجعة'}</button><p className="business-form-status" role="status" aria-live="polite">{notice}</p>
      </form>
    </>:null}
  </div>;
}
const controlLinks=[['#moderate/businesses/pending/0','الأنشطة','shop',['businesses']],['#moderate/catalog_items/pending/0','المنتجات والمنيو','tag',['catalog_items']],['#moderate/offers/pending/0','العروض','tag',['offers']],['#moderate/community_posts/pending/0','المنشورات','list',['community_posts']],['#moderate/request_replies/pending/0','ردود مين عنده؟','list',['request_replies']],['#review05/business_verifications','طلبات التوثيق','check',['business_verifications']],['#review05/reports','البلاغات','bell',['reports']],['#request-admin/moderation_appeals/pending/0','الاعتراضات','check',['moderation_appeals']],['#request-admin/account_requests/pending/0','طلبات الحسابات','user',['account_requests']],['#photo-review/0/pending','الصور','list',['entity_photos']],['#audit-log','سجل القرارات','list',[]],['#admin-accounts/0','حسابات الإدارة','user',[]]];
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
  const login=<section className="role-home-message"><b>{feed.state==='unauthorized'?'الحساب غير مخوّل للإدارة':'سجّل الدخول للمتابعة'}</b><p>{feed.state==='unauthorized'?'تحتاج صلاحية إدارة معتمدة لعرض قوائم المراجعة.':'استخدم حسابك للوصول إلى بياناتك المحفوظة.'}</p><a className="btn" href="#account">{feed.state==='unauthorized'?'العودة لتسجيل الدخول':'تسجيل الدخول'}</a></section>;
  return <div className={`role-home ${control?'control-home':'business-home'}`}>
    <section className="role-home-hero"><div className="role-home-brand"><img src={branding.icon} alt="" width="48" height="48"/><span><small>{branding.name}</small><b>{branding.tagline}</b></span></div><span className="role-home-kicker">{control?'مركز الإشراف':'مساحة صاحب النشاط'}</span><h1>{title}</h1><p>{control?'راجع الأنشطة والمحتوى والبلاغات من مكان واحد.':'تابع حالة نشاطك وأكمل تحديث بياناته بسرعة.'}</p>{!control?<a className="btn" href="#business/new"><Icon name="plus" size={18}/> إضافة نشاط</a>:null}</section>
    {feed.state==='loading'?<div className="role-home-skeletons" aria-label="جاري تحميل البيانات">{[0,1,2].map(i=><div key={i}/>)}</div>:null}
    {feed.state==='error'?<section className="role-home-message" role="status"><b>تعذر تحميل البيانات</b><p>تحقق من الاتصال وحاول مرة أخرى.</p><button className="btn secondary" type="button" onClick={()=>setReload(x=>x+1)}>إعادة المحاولة</button></section>:null}
    {feed.state==='signed-out'||feed.state==='unauthorized'?login:null}
    {feed.state==='ready'&&!control?<>
      <div className="role-home-section-title"><div><small>مرتبطة بحسابك</small><h2>أنشطتك</h2></div><a href="#business/new">إضافة نشاط</a></div>
      {feed.businesses.length?<div className="owned-businesses">{feed.businesses.map((b,i)=><article className="owned-business" key={b.id}><ApprovedBusinessPhoto businessId={b.id} index={i} className="owned-business-photo"/><div className="owned-business-copy"><small>{b.area} · {b.category}</small><b>{b.name}</b><span className={`business-state state-${b.status}`}>{businessState[b.status]||'الحالة قيد التحقق'}{b.paused?' · متوقف مؤقتًا':''}</span></div><a className="owned-business-action" href={`#manage/${encodeURIComponent(b.id)}`}>إدارة</a>{b.status==='rejected'?<a className="owned-business-edit" href={`#edit/${encodeURIComponent(b.id)}`}>تعديل وإعادة التقديم</a>:null}</article>)}</div>:<section className="role-home-message"><b>لسه ما أضفتش نشاطًا</b><p>أضف محلًا أو خدمة أو مشروعًا منزليًا لبدء المراجعة.</p><a className="btn" href="#business/new">إضافة أول نشاط</a></section>}
      <div className="role-home-shortcuts"><a href="#notices"><Icon name="bell" size={20}/> الإشعارات</a><a href="#business/new"><Icon name="plus" size={20}/> أضف نشاطًا آخر</a><a href="#account"><Icon name="user" size={20}/> الحساب والإعدادات</a></div>
    </>:null}
    {feed.state==='ready'&&control?<>
      <section className="control-live-total"><b>{new Intl.NumberFormat('ar-EG').format(feed.total||0)}</b><span>عنصر ينتظر المراجعة حسب قوائم الإدارة</span></section>
      <div className="role-home-section-title"><div><small>أعداد فعلية من قاعدة البيانات</small><h2>مراجعة وإشراف</h2></div><a href="#audit-log">سجل القرارات</a></div>
      <div className="control-queue-grid">{controlLinks.map(([href,label,icon,keys],i)=>{const count=keys.reduce((sum,key)=>sum+Number(feed.queue?.[key]||0),0);return <a href={href} key={href} className={`control-queue tone-${i%6+1}`}><span><Icon name={icon} size={22}/></span><b>{label}</b>{keys.length?<strong>{new Intl.NumberFormat('ar-EG').format(count)}</strong>:null}<small>{keys.length?'عنصر بانتظار الإجراء':'فتح القائمة'}</small></a>;})}</div>
      <HomeAdsAdmin active={feed.state==='ready'&&control}/>
      <div className="role-home-shortcuts"><a href="#admin-accounts/0"><Icon name="user" size={20}/> إدارة الحسابات</a><a href="#account"><Icon name="user" size={20}/> الحساب والإعدادات</a></div>
    </>:null}
  </div>;
}
const legacyScripts = ['backend.js','app.js','n02.js','n03.js','n04.js','n05.js','n06.js','n07.js','demo.js','n09.js','n12.js','n13.js','n14.js','n15.js','n16.js','reference-ui.js','video-ui05.js','n29-roles.js'];

function AppShell() {
  const installPrompt = useRef(null);
  const navRef = useRef(null);
  const residentOrigin = useRef(null);
  const [routeHash,setRouteHash]=useState(()=>location.hash||'#'+(applications[document.body.dataset.appRole]?.start||'home'));
  const [legacyReady,setLegacyReady]=useState(false);
  const role = document.body.dataset.appRole in applications ? document.body.dataset.appRole : 'resident';
  const app = applications[role];
  useEffect(()=>{const changed=()=>setRouteHash(location.hash||'#'+app.start);window.addEventListener('hashchange',changed);return()=>window.removeEventListener('hashchange',changed);},[app.start]);
  useEffect(()=>{
    if(role!=='resident')return;
    const rememberOrigin=()=>{residentOrigin.current={hash:location.hash||'#home',x:window.scrollX,y:window.scrollY};};
    window.nargisRememberResidentOrigin=rememberOrigin;
    const remember=e=>{
      if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      const link=e.target instanceof Element?e.target.closest('a[href^="#"]'):null;
      const href=link?.getAttribute('href');if(!href||href===(location.hash||'#home')||href===residentOrigin.current?.hash)return;
      rememberOrigin();
    };
    document.addEventListener('click',remember);
    return()=>{document.removeEventListener('click',remember);if(window.nargisRememberResidentOrigin===rememberOrigin)delete window.nargisRememberResidentOrigin;};
  },[role]);
  useEffect(()=>{
    const origin=residentOrigin.current;
    if(role!=='resident'||!origin||routeHash!==origin.hash)return;
    const frame=requestAnimationFrame(()=>{window.scrollTo(origin.x,origin.y);residentOrigin.current=null;});
    return()=>cancelAnimationFrame(frame);
  },[role,routeHash]);
  useEffect(() => {
    const button = document.getElementById('install-app');
    if (!button) return;
    const beforeInstall = event => { event.preventDefault(); installPrompt.current = event; button.hidden = false; };
    const installed = () => { installPrompt.current = null; button.hidden = true; };
    const install = async () => {
      const event = installPrompt.current;
      if (!event) return;
      button.disabled = true;
      try { await event.prompt(); await event.userChoice; }
      finally { installPrompt.current = null; button.hidden = true; button.disabled = false; }
    };
    button.addEventListener('click', install);
    window.addEventListener('beforeinstallprompt', beforeInstall);
    window.addEventListener('appinstalled', installed);
    return () => {
      button.removeEventListener('click', install);
      window.removeEventListener('beforeinstallprompt', beforeInstall);
      window.removeEventListener('appinstalled', installed);
    };
  }, []);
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
      for (const src of legacyScripts) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = new URL(src, document.baseURI).href;
          script.async = false;
          script.onload = resolve;
          script.onerror = () => reject(new Error('تعذر تحميل التطبيق. تحقق من الاتصال ثم أعد المحاولة.'));
          document.body.append(script);
        });
        if (stopped) return;
      }
      const root=document.getElementById('main');
      if(root)root.setAttribute('aria-busy','false');
      setLegacyReady(true);
      window.setTimeout(() => { if (!stopped) document.querySelector('.app-splash')?.remove(); }, 260);
    };
    load().catch(error => {
      if(stopped)return;
      document.getElementById('main')?.setAttribute('aria-busy','false');
      const splash=document.querySelector('.app-splash');
      const message=splash?.querySelector('span');
      if(message)message.textContent=error.message;
      if(splash&&!splash.querySelector('button')){const retry=document.createElement('button');retry.type='button';retry.className='btn';retry.textContent='إعادة المحاولة';retry.addEventListener('click',()=>location.reload());splash.append(retry);}
    });
    return () => { stopped = true; };
  }, []);
  return <>
    <button type="button" id="skip16" className="skip16">انتقل إلى المحتوى</button>
    <div className="shell">
      <header id="ref-header"><div className={`ref-header-inner app-header-${role}`}>
        <a className="brand" href={'#'+app.start} aria-label={app.name+' الرئيسية'}>
          <img className="video-header-mark app-full-logo" src={app.logo} alt={app.name} width="142" height="44" />
        </a>
        {role==='resident'&&<div className="ref-region-wrap"><label className="region"><Icon name="home" size={16}/><select id="region" aria-label="اختر المنطقة" defaultValue="all"><option value="all">النرجس 1 و2</option><option value="n1">النرجس 1</option><option value="n2">النرجس 2</option></select></label></div>}
        <div id="ref-head-actions"><button className="install-app" id="install-app" type="button" hidden>ثبّت</button>{role==='resident'?<><button className="video-circle" id="video-menu" type="button" aria-label="فتح القائمة"><Icon name="menu" size={20}/></button><a className="header-action icon-only" href="#notices" aria-label="الإشعارات"><Icon name="bell" size={21}/></a><a className="header-action icon-only" href="#account" aria-label="حسابي"><Icon name="user" size={21}/></a></>:<a className="switch-resident" href="index.html#home">تطبيق السكان</a>}</div>
      </div></header>
      {role==='resident'&&<ResidentHome active={(routeHash||'#home')==='#home'} ready={legacyReady}/>}
      {role==='resident'&&<ResidentDirectory active={routeHash==='#directory-ui'} ready={legacyReady}/>}
      {role==='resident'&&<ResidentOffers active={routeHash==='#offers-ui'||routeHash==='#category/offers'} ready={legacyReady}/>}
      {role==='resident'&&<ResidentStore active={routeHash.startsWith('#store/')} ready={legacyReady} routeHash={routeHash} backTarget={residentOrigin.current?.hash||'#directory-ui'}/>}
      {role==='business'&&<RoleHome role={role} active={(routeHash||'#mine')==='#mine'} ready={legacyReady}/>}
      {role==='business'&&<BusinessForm active={routeHash==='#business/new'||routeHash.startsWith('#edit/')} ready={legacyReady} routeHash={routeHash}/>}
      {role==='business'&&<BusinessManage active={routeHash.startsWith('#manage/')||routeHash.startsWith('#item/')} ready={legacyReady} routeHash={routeHash}/>}
      {role==='control'&&<RoleHome role={role} active={(routeHash||'#admin-center')==='#admin-center'} ready={legacyReady}/>}
      <nav aria-label="القائمة الرئيسية" id="nav" ref={navRef}>{app.nav.map(([href,label,ico])=><a key={href} href={href}><Icon name={ico}/><span>{label}</span></a>)}</nav>
    </div>
    <div className="app-splash" role="status" aria-live="polite"><img src={app.logo} alt=""/><span>{app.tagline}</span></div>
  </>;
}

window.nargisReactOwnsRoute=()=>{const role=document.body.dataset.appRole,hash=location.hash;return role==='resident'&&(!hash||hash==='#home'||hash==='#directory-ui'||hash==='#offers-ui'||hash==='#category/offers'||hash.startsWith('#store/'))||role==='business'&&(!hash||hash==='#mine'||hash==='#business/new'||hash.startsWith('#edit/')||hash.startsWith('#manage/')||hash.startsWith('#item/'))||role==='control'&&(!hash||hash==='#admin-center');};

createRoot(document.getElementById('root')).render(<AppShell/>);
