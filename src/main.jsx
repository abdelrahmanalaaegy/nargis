import React, { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import '../style.css';
import '../reference-ui.css';
import '../video-ui02.css';
import '../video-ui03.css';
import '../video-ui05.css';
import './vibrant-v2.css';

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
  menu: <path d="M4 6h16M4 12h16M4 18h16"/>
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
const legacyScripts = ['backend.js','app.js','n02.js','n03.js','n04.js','n05.js','n06.js','n07.js','demo.js','n09.js','n12.js','n13.js','n14.js','n15.js','n16.js','reference-ui.js','video-ui05.js','n29-roles.js'];

function AppShell() {
  const installPrompt = useRef(null);
  const navRef = useRef(null);
  const role = document.body.dataset.appRole in applications ? document.body.dataset.appRole : 'resident';
  const app = applications[role];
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
      <header id="ref-header"><div className="ref-header-inner">
        <a className="brand" href={'#'+app.start} aria-label={app.name+' الرئيسية'}>
          <img className="video-header-mark" src={app.icon} alt="" width="42" height="42" />
          <span className="video-brand-copy"><b>{app.name}</b><small>{app.tagline}</small></span>
        </a>
        <div id="ref-head-actions"><button className="install-app" id="install-app" type="button" hidden>ثبّت التطبيق</button>{role==='resident'?<><button className="video-circle" id="video-menu" type="button" aria-label="فتح القائمة"><Icon name="menu" size={24}/></button><a className="header-action" href="#notices"><Icon name="bell" size={20}/><span>الإشعارات</span></a><a className="header-action" href="#account"><Icon name="user" size={20}/><span>حسابي</span></a></>:<a className="switch-resident" href="index.html#home">تطبيق السكان</a>}</div>
      </div></header>
      <div className="ref-region-wrap" hidden={role!=='resident'}><label className="region"><span aria-hidden="true">⌖</span><select id="region" aria-label="اختر المنطقة" defaultValue="all"><option value="all">النرجس 1 و2</option><option value="n1">النرجس 1 · 645 فدان</option><option value="n2">النرجس 2 · 309 فدان</option></select></label></div>
      <main id="main" tabIndex="-1" aria-label="محتوى التطبيق" aria-busy="true"><section className="boot-fallback" role="status">جاري تجهيز مساحتك…</section></main>
      <nav aria-label="القائمة الرئيسية" id="nav" ref={navRef}>{app.nav.map(([href,label,ico])=><a key={href} href={href}><Icon name={ico}/><span>{label}</span></a>)}</nav>
    </div>
    <div className="app-splash" role="status" aria-live="polite"><img src={app.logo} alt=""/><span>{app.tagline}</span></div>
  </>;
}

createRoot(document.getElementById('root')).render(<AppShell/>);
