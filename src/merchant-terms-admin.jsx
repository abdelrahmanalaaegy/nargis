import React,{useEffect,useMemo,useState} from 'react';
import './merchant-terms-admin.css';

function dateText(value){
  if(!value)return 'لم يوافق بعد';
  const date=new Date(value);return Number.isNaN(date.getTime())?'—':date.toLocaleString('ar-EG',{dateStyle:'medium',timeStyle:'short'});
}
export default function MerchantTermsAdmin({ready}){
  const [feed,setFeed]=useState(null);
  const [state,setState]=useState('loading');
  const [filter,setFilter]=useState('all');
  const [query,setQuery]=useState('');
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    if(!ready)return;
    let active=true;
    setState('loading');
    window.nargisAdminMerchantTermsFeed?.().then(value=>{if(active){setFeed(value);setState('ready');}}).catch(()=>{if(active)setState('error');});
    return()=>{active=false;};
  },[ready,revision]);
  const items=feed?.items||[];
  const accepted=items.filter(item=>item.accepted);
  const pending=items.filter(item=>!item.accepted);
  const visible=useMemo(()=>{
    const needle=query.trim().toLocaleLowerCase('ar');
    return items.filter(item=>(filter==='all'||(filter==='accepted'?item.accepted:!item.accepted))&&(!needle||[item.owner_name,item.email,...(item.business_names||[])].filter(Boolean).join(' ').toLocaleLowerCase('ar').includes(needle)));
  },[items,filter,query]);
  if(state==='loading')return <main className="merchant-terms-admin"><p role="status">جاري تحميل موافقات التجار…</p></main>;
  if(state==='error')return <main className="merchant-terms-admin"><section className="panel"><h1>موافقات التجار</h1><p role="alert">تعذر تحميل القائمة. لم يتم تعديل أي بيانات.</p><button className="btn secondary" type="button" onClick={()=>setRevision(x=>x+1)}>إعادة المحاولة</button></section></main>;
  return <main className="merchant-terms-admin">
    <a className="back" href="#admin-center">‹ لوحة الإدارة</a>
    <h1>موافقات التجار</h1>
    <p className="muted">قائمة أصحاب الأنشطة المسجلة وحالة موافقتهم على النسخة الحالية.</p>
    <section className="merchant-terms-admin-stats">
      <div><strong>{items.length}</strong><span>إجمالي التجار</span></div>
      <div><strong>{accepted.length}</strong><span>وافقوا</span></div>
      <div><strong>{pending.length}</strong><span>لم يوافقوا</span></div>
    </section>
    <p className="merchant-terms-admin-deadline">نسخة الشروط: <bdi dir="ltr">{feed?.version||'—'}</bdi> · آخر موعد للمهلة: {dateText(feed?.grace_deadline)}</p>
    <label className="field">بحث باسم التاجر أو النشاط أو البريد<input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="اكتب اسمًا للبحث"/></label>
    <div className="chips merchant-terms-admin-filters" aria-label="تصفية التجار">
      {['all','accepted','pending'].map(key=><button type="button" className={'chip '+(filter===key?'is-active':'')} aria-pressed={filter===key} onClick={()=>setFilter(key)} key={key}>{key==='all'?'الكل':key==='accepted'?'وافقوا':'لم يوافقوا'}</button>)}
    </div>
    <div className="merchant-terms-admin-list">
      {visible.map(item=><article className="panel merchant-terms-admin-card" key={item.owner_id}>
        <div className="merchant-terms-admin-card-head"><h2>{item.owner_name||'حساب تاجر'}</h2><span className={item.accepted?'merchant-terms-admin-status is-accepted':'merchant-terms-admin-status'}>{item.accepted?'وافق':'لم يوافق'}</span></div>
        {item.email&&<p className="merchant-terms-admin-email" dir="ltr">{item.email}</p>}
        <p>عدد الأنشطة: <b>{item.business_count||0}</b></p>
        {Array.isArray(item.business_names)&&item.business_names.length>0&&<p className="merchant-terms-admin-businesses">الأنشطة: {item.business_names.join('، ')}</p>}
        <p>{item.accepted?'تاريخ الموافقة: '+dateText(item.accepted_at):'لم تُسجل موافقة على النسخة الحالية.'}</p>
        <small>آخر نشاط مسجل: {dateText(item.last_activity_at)}</small>
      </article>)}
      {!visible.length&&<section className="panel"><p>لا توجد نتائج مطابقة.</p></section>}
    </div>
  </main>;
}
