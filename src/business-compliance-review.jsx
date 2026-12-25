import React,{useEffect,useMemo,useState} from 'react';
import './business-compliance-review.css';

const issueLabels={
  duplicate_name:'اسم نشاط مكرر',
  name_too_long:'اسم النشاط أطول من المسموح',
  specialty_missing_or_inactive:'التخصص غير متاح أو غير مطابق للقسم',
  category_inactive:'القسم غير متاح',
  description_length_invalid:'الوصف أقصر أو أطول من المسموح',
  phone_invalid:'رقم التواصل غير صالح',
  area_invalid:'المنطقة غير محددة أو غير معتمدة',
  directory_assignment_missing:'النشاط غير مربوط بقسم الدليل'
};
const statusLabels={pending:'قيد المراجعة',approved:'منشور',rejected:'مرفوض',suspended:'موقوف'};

export default function BusinessComplianceReview({active,ready,Icon}) {
  const [state,setState]=useState('loading');
  const [feed,setFeed]=useState({items:[],counts:{},total:0,checked_at:null,checked_activities:0});
  const [query,setQuery]=useState('');
  const [attempt,setAttempt]=useState(0);

  useEffect(()=>{
    if(!active||!ready)return;
    let cancelled=false;
    const controller=new AbortController();
    setState('loading');
    if(typeof window.nargisAdminBusinessComplianceFeed!=='function'){
      setState('error');
      return()=>controller.abort();
    }
    window.nargisAdminBusinessComplianceFeed({signal:controller.signal}).then(result=>{
      if(cancelled||controller.signal.aborted)return;
      if(result?.state==='unauthorized'){setState('unauthorized');return;}
      if(result?.state!=='ready'||!Array.isArray(result.items)){setState('error');return;}
      setFeed({items:result.items,counts:result.counts||{},total:Number(result.total)||0,checked_at:result.checked_at||null,checked_activities:Number(result.checked_activities)||0});
      setState('ready');
    }).catch(error=>{
      if(!cancelled&&!controller.signal.aborted&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED'){
        setState(error?.status===401||error?.status===403?'unauthorized':'error');
      }
    });
    return()=>{cancelled=true;controller.abort();};
  },[active,ready,attempt]);

  const rows=useMemo(()=>{
    const q=query.trim().toLocaleLowerCase('ar');
    if(!q)return feed.items;
    return feed.items.filter(item=>[
      item.business_name,item.area_name,item.category_name,
      ...(item.issue_codes||[]).map(code=>issueLabels[code]||code)
    ].join(' ').toLocaleLowerCase('ar').includes(q));
  },[feed.items,query]);
  const count=key=>new Intl.NumberFormat('ar-EG').format(Number(feed.counts?.[key]||0));
  const total=new Intl.NumberFormat('ar-EG').format(feed.total||0);
  const checkedAt=feed.checked_at?new Date(feed.checked_at).toLocaleString('ar-EG',{dateStyle:'medium',timeStyle:'short'}):'—';

  if(!active)return null;
  return <main className="business-compliance-page">
    <a className="form-back" href="#admin-center">‹ العودة إلى الإدارة</a>
    <header className="business-compliance-heading">
      <small>متابعة داخلية — لا تغيّر بيانات الأنشطة</small>
      <h1>فحص سلامة بيانات الأنشطة</h1>
      <p>فحص آلي لقواعد البيانات الأساسية يُحدّث كل 15 دقيقة. تظهر المشكلات هنا للإدارة فقط؛ لا يتم تعديل نشاط أو إيقافه تلقائيًا.</p>
    </header>
    {state==='loading'?<section className="business-compliance-state" role="status">جارٍ تحميل نتائج الفحص…</section>:null}
    {state==='unauthorized'?<section className="business-compliance-state" role="alert">هذه القائمة متاحة لأعضاء الإدارة المخوّلين فقط.</section>:null}
    {state==='error'?<section className="business-compliance-state" role="alert"><b>تعذر تحميل نتائج الفحص</b><p>لم تصل النتائج من الخادم. أعد تحميل النتائج.</p><button className="btn secondary" type="button" onClick={()=>setAttempt(value=>value+1)}>إعادة تحميل النتائج</button></section>:null}
    {state==='ready'?<>
      <section className="business-compliance-summary" aria-label="ملخص الفحص">
        <article><b>{total}</b><span>أنشطة تحتاج مراجعة</span></article>
        <article><b>{count('duplicate_name')}</b><span>أسماء مكررة</span></article>
        <article><b>{count('directory_assignment_missing')}</b><span>ربط دليل ناقص</span></article>
        <article><b>{new Intl.NumberFormat('ar-EG').format(Object.values(feed.counts||{}).reduce((sum,value)=>sum+Number(value||0),0))}</b><span>إجمالي الملاحظات</span></article>
      </section>
      <div className="business-compliance-toolbar">
        <label><span>بحث في الأنشطة والمشكلات</span><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="اسم النشاط أو المنطقة أو سبب المشكلة"/></label>
        <button type="button" className="btn secondary" onClick={()=>setAttempt(value=>value+1)}><Icon name="refresh-cw" size={17}/> تحديث النتائج</button>
      </div>
      <p className="business-compliance-meta">آخر فحص: {checkedAt} · تم فحص {new Intl.NumberFormat('ar-EG').format(feed.checked_activities)} نشاط · النتائج: {new Intl.NumberFormat('ar-EG').format(rows.length)}</p>
      {rows.length?<div className="business-compliance-list">
        {rows.map(item=><article className="business-compliance-row" key={item.business_id}>
          <div className="business-compliance-row-head">
            <div><h2>{window.nargisSafeUiText?.(item.business_name)||item.business_name}</h2><p>{item.category_name||'بدون قسم'} · {item.area_name||'المنطقة غير محددة'}</p></div>
            <span className={'business-compliance-status status-'+(item.status||'unknown')}>{statusLabels[item.status]||item.status||'غير محدد'}</span>
          </div>
          <ul>{(item.issue_codes||[]).map(code=><li key={code}>{issueLabels[code]||'ملاحظة بيانات غير مصنفة'}</li>)}</ul>
          <a href={`#moderate/businesses/all/0/${encodeURIComponent(item.business_name||"")}`}>فتح ملف النشاط في الإدارة <span aria-hidden="true">‹</span></a>
        </article>)}
      </div>:<section className="business-compliance-state"><b>{feed.items.length?'لا توجد نتائج مطابقة للبحث':'لا توجد مشكلات في بيانات الأنشطة حاليًا'}</b><p>{feed.items.length?'جرّب اسمًا أو سببًا مختلفًا.':'الفحص اكتمل دون العثور على مخالفات لقواعد البيانات الحالية.'}</p></section>}
    </>:null}
  </main>;
}
