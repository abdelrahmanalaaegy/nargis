import React,{useEffect,useMemo,useState} from 'react';
import './business-compliance-review.css';

const issueLabels={duplicate_name:'اسم نشاط مكرر',name_too_long:'اسم النشاط أطول من المسموح',specialty_missing_or_inactive:'التخصص غير متاح أو غير مطابق للقسم',category_inactive:'القسم غير متاح',description_length_invalid:'الوصف أقصر أو أطول من المسموح',phone_invalid:'رقم التواصل غير صالح',area_invalid:'المنطقة غير محددة أو غير معتمدة',directory_assignment_missing:'النشاط غير مربوط بقسم الدليل'};
const statusLabels={pending:'قيد المراجعة',approved:'منشور',rejected:'مرفوض',suspended:'موقوف'};
const statusForItem=item=>item.status==='approved'&&item.paused?'suspended':item.status;
const statusFilters=[{key:'approved',label:'منشورة بها ملاحظات'},{key:'pending',label:'قيد المراجعة'},{key:'rejected',label:'مرفوضة'},{key:'suspended',label:'موقوفة مؤقتًا'},{key:'all',label:'كل الحالات'}];
const number=value=>new Intl.NumberFormat('ar-EG').format(Number(value)||0);

export default function BusinessComplianceReview({active,ready,Icon}) {
 const [state,setState]=useState('loading');
 const [feed,setFeed]=useState({items:[],counts:{},total:0,checked_at:null,checked_activities:0});
 const [query,setQuery]=useState('');
 const [statusFilter,setStatusFilter]=useState('approved');
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  if(!active||!ready)return;
  let cancelled=false;const controller=new AbortController();setState('loading');
  if(typeof window.nargisAdminBusinessComplianceFeed!=='function'){setState('error');return()=>controller.abort();}
  window.nargisAdminBusinessComplianceFeed({signal:controller.signal}).then(result=>{
   if(cancelled||controller.signal.aborted)return;
   if(result?.state==='unauthorized'){setState('unauthorized');return;}
   if(result?.state!=='ready'||!Array.isArray(result.items)){setState('error');return;}
   setFeed({items:result.items,counts:result.counts||{},total:Number(result.total)||0,checked_at:result.checked_at||null,checked_activities:Number(result.checked_activities)||0});setState('ready');
  }).catch(error=>{if(!cancelled&&!controller.signal.aborted&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED')setState(error?.status===401||error?.status===403?'unauthorized':'error');});
  return()=>{cancelled=true;controller.abort();};
 },[active,ready,attempt]);
 const statusCounts=useMemo(()=>feed.items.reduce((counts,item)=>{const key=statusLabels[statusForItem(item)]?statusForItem(item):'unknown';counts[key]=(counts[key]||0)+1;return counts;},{}),[feed.items]);
 const rows=useMemo(()=>{const q=query.trim().toLocaleLowerCase('ar');return feed.items.filter(item=>{if(statusFilter!=='all'&&statusForItem(item)!==statusFilter)return false;if(!q)return true;return [item.business_name,item.area_name,item.category_name,statusLabels[statusForItem(item)]||item.status||'',...(item.issue_codes||[]).map(code=>issueLabels[code]||code)].join(' ').toLocaleLowerCase('ar').includes(q);});},[feed.items,query,statusFilter]);
 const issueCount=Object.values(feed.counts||{}).reduce((sum,value)=>sum+Number(value||0),0);
 const checkedAt=feed.checked_at?new Date(feed.checked_at).toLocaleString('ar-EG',{dateStyle:'medium',timeStyle:'short'}):'—';
 if(!active)return null;
 return <main className="business-compliance-page">
  <a className="form-back" href="#admin-center">‹ العودة إلى الإدارة</a>
  <header className="business-compliance-heading"><small>متابعة داخلية — لا تغيّر بيانات الأنشطة</small><h1>فحص سلامة بيانات الأنشطة</h1><p>فحص آلي لقواعد البيانات الأساسية يُحدّث كل 15 دقيقة. تظهر المشكلات هنا للإدارة فقط؛ لا يتم تعديل نشاط أو إيقافه تلقائيًا.</p></header>
  {state==='loading'?<section className="business-compliance-state" role="status">جارٍ تحميل نتائج الفحص…</section>:null}
  {state==='unauthorized'?<section className="business-compliance-state" role="alert">هذه القائمة متاحة لأعضاء الإدارة المخوّلين فقط.</section>:null}
  {state==='error'?<section className="business-compliance-state" role="alert"><b>تعذر تحميل نتائج الفحص</b><p>لم تصل النتائج من الخادم. أعد تحميل النتائج.</p><button className="btn secondary" type="button" onClick={()=>setAttempt(value=>value+1)}>إعادة تحميل النتائج</button></section>:null}
  {state==='ready'?<>
   <section className="business-compliance-status-summary" aria-label="أعداد الأنشطة حسب الحالة">{statusFilters.filter(item=>item.key!=='all').map(item=><button type="button" key={item.key} className={'business-compliance-status-card'+(statusFilter===item.key?' is-active':'')} aria-pressed={statusFilter===item.key} onClick={()=>setStatusFilter(item.key)}><b>{number(statusCounts[item.key])}</b><span>{item.label}</span></button>)}</section>
   <section className="business-compliance-summary" aria-label="ملخص ملاحظات البيانات"><article><b>{number(feed.counts?.duplicate_name)}</b><span>أسماء مكررة</span></article><article><b>{number(feed.counts?.directory_assignment_missing)}</b><span>ربط دليل ناقص</span></article><article><b>{number(issueCount)}</b><span>إجمالي الملاحظات</span></article></section>
   <div className="business-compliance-toolbar"><label><span>بحث في الأنشطة والمشكلات</span><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="اسم النشاط أو المنطقة أو سبب المشكلة"/></label><button type="button" className="btn secondary" onClick={()=>setAttempt(value=>value+1)}><Icon name="refresh-cw" size={17}/> تحديث النتائج</button></div>
   <nav className="business-compliance-filters" aria-label="تصفية الأنشطة حسب الحالة">{statusFilters.map(item=><button type="button" key={item.key} className={statusFilter===item.key?'is-active':''} aria-pressed={statusFilter===item.key} onClick={()=>setStatusFilter(item.key)}>{item.label} ({item.key==='all'?number(feed.total):number(statusCounts[item.key])})</button>)}</nav>
   <p className="business-compliance-meta">آخر فحص: {checkedAt} · تم فحص {number(feed.checked_activities)} نشاط · الأنشطة المعروضة: {number(rows.length)} من {number(feed.total)} نشاط لديه ملاحظات</p>
   {rows.length?<div className="business-compliance-list">{rows.map(item=><article className="business-compliance-row" key={item.business_id}><div className="business-compliance-row-head"><div><h2>{window.nargisSafeUiText?.(item.business_name)||item.business_name}</h2><p>{item.category_name||'بدون قسم'} · {item.area_name||'المنطقة غير محددة'}</p></div><span className={'business-compliance-status status-'+(statusForItem(item)||'unknown')}>{item.paused?'متوقف مؤقتًا':statusLabels[item.status]||item.status||'غير محدد'}</span></div><ul>{(item.issue_codes||[]).map(code=><li key={code}>{issueLabels[code]||'ملاحظة بيانات غير مصنفة'}</li>)}</ul><a href={'#moderate/businesses/all/0/'+encodeURIComponent(item.business_name||'')}>فتح ملف النشاط في الإدارة واتخاذ الإجراء <span aria-hidden="true">‹</span></a></article>)}</div>:<section className="business-compliance-state"><b>{feed.items.length?'لا توجد أنشطة '+(statusFilter==='approved'?'منشورة':statusFilter==='pending'?'قيد المراجعة':statusFilter==='rejected'?'مرفوضة':'موقوفة مؤقتًا')+' بهذه الملاحظات':'لا توجد مشكلات في بيانات الأنشطة حاليًا'}</b><p>{feed.items.length?'يمكنك اختيار حالة أخرى أو تغيير البحث لعرض نتائج مختلفة.':'الفحص اكتمل دون العثور على مخالفات لقواعد البيانات الحالية.'}</p></section>}
  </>:null}
 </main>;
}