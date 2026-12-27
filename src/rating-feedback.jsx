import React,{useEffect,useState} from 'react';
import {RatingStars} from './ratings.jsx';

const ratingFeedbackCache=new Map(),ratingMetricsCache=new Map();
const RATING_FEEDBACK_CACHE_TTL_MS=20000,RATING_METRICS_CACHE_TTL_MS=60000;
function cachedRatingRead(cache,key,ttl){const entry=cache.get(key);return entry&&Date.now()-entry.at<ttl?entry.value:null;}
function saveRatingRead(cache,key,value){cache.set(key,{at:Date.now(),value});}
if(typeof window!=='undefined'){const clearRatingCaches=()=>{ratingFeedbackCache.clear();ratingMetricsCache.clear();};window.addEventListener('nargis-data-cache-invalidated',clearRatingCaches);window.addEventListener('nargis-auth-changed',clearRatingCaches);}

function Metric({label,value}){return <article className="quality-metric"><small>{label}</small><strong>{value??'—'}</strong></article>}
function reviewDate(value){if(!value)return '—';const date=new Date(value);return Number.isFinite(date.getTime())?date.toLocaleDateString('ar-EG'):'—'}
export function RatingFeedback({role,ready,routeHash}){
 const id=decodeURIComponent(routeHash.split('/')[1]||'')||null;
 const [page,setPage]=useState(0),[retry,setRetry]=useState(0),[result,setResult]=useState({state:'loading',rows:[]});
 const [metrics,setMetrics]=useState({state:'loading',rows:[]}),[drafts,setDrafts]=useState({}),[reportDrafts,setReportDrafts]=useState({}),[reports,setReports]=useState({state:'loading',rows:[]}),[reportPage,setReportPage]=useState(0),[busy,setBusy]=useState(''),[notice,setNotice]=useState(''),[signIn,setSignIn]=useState(false);
 const feedbackCacheKey=role+'|'+(id||'all')+'|'+page,metricsCacheKey=role+'|'+(id||'all');
 const load=()=>{ratingFeedbackCache.delete(feedbackCacheKey);ratingMetricsCache.delete(metricsCacheKey);setRetry(v=>v+1)};
 useEffect(()=>{setPage(0);setDrafts({});setReportDrafts({});setNotice('');setSignIn(false);setReports({state:'loading',rows:[]});setReportPage(0)},[id]);
 useEffect(()=>{
  if(!ready)return;
  const controller=new AbortController();
  const cachedFeedback=cachedRatingRead(ratingFeedbackCache,feedbackCacheKey,RATING_FEEDBACK_CACHE_TTL_MS);
  const cachedMetrics=cachedRatingRead(ratingMetricsCache,metricsCacheKey,RATING_METRICS_CACHE_TTL_MS);
  setResult(cachedFeedback||{state:'loading',rows:[]});setMetrics(cachedMetrics||{state:'loading',rows:[]});
  const settle=promise=>Promise.resolve(promise).then(value=>({value}),error=>({error}));
  settle(window.nargisRatingFeedback(id,page*25,{signal:controller.signal})).then(feedback=>{
   if(controller.signal.aborted)return;
   if(feedback.error){if(!cachedFeedback)setResult({state:'error',rows:[]});return;}
   saveRatingRead(ratingFeedbackCache,feedbackCacheKey,feedback.value);setResult(feedback.value);
  });
  settle(window.nargisRatingQualityMetrics(id,{signal:controller.signal})).then(quality=>{
   if(controller.signal.aborted)return;
   if(quality.error){if(!cachedMetrics)setMetrics({state:'error',rows:[]});return;}
   saveRatingRead(ratingMetricsCache,metricsCacheKey,quality.value);setMetrics(quality.value);
  });
  return()=>controller.abort();
 },[id,page,retry,ready,feedbackCacheKey,metricsCacheKey]);
 useEffect(()=>{
  if(!ready||role!=='control')return;
  const controller=new AbortController();
  setReports({state:'loading',rows:[]});
  settle(window.nargisRatingReports(id,reportPage*25,{signal:controller.signal})).then(value=>{
   if(controller.signal.aborted)return;
   if(value.error){setReports({state:'error',rows:[]});return;}
   setReports(value.value||{state:'ready',rows:[]});
  });
  return()=>controller.abort();
 },[id,reportPage,retry,ready,role]);
 const act=async(key,fn)=>{
  if(busy)return;setBusy(key);setNotice('');setSignIn(false);
  try{
   const response=await fn();
   if(response==='signed-out'){setSignIn(true);setNotice('انتهت جلسة الدخول أو لم تعد مسجلًا. سجّل الدخول ثم أعد المحاولة.');return}
   if(response!=='saved')throw Error('لم نتلقَّ تأكيدًا بحفظ الإجراء. لم نعرضه كإجراء ناجح. حاول مرة أخرى.');
   setNotice(key.startsWith('reply-')?'تم حفظ ردك بنجاح.':key.startsWith('report-')?'تم إرسال البلاغ للإدارة بنجاح.':'تم حفظ قرار البلاغ بنجاح.');
   if(key.startsWith('reply-'))setDrafts(value=>({...value,[key.slice(6)]:''}));
   if(key.startsWith('report-'))setReportDrafts(value=>({...value,[key.slice(7)]:''}));
   if(key.startsWith('resolve-'))setReportPage(0);
   ratingFeedbackCache.delete(feedbackCacheKey);ratingMetricsCache.delete(metricsCacheKey);
   setRetry(value=>value+1);
  }catch(error){setNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر تنفيذ الإجراء. حاول مرة أخرى.')||'تعذر تنفيذ الإجراء. حاول مرة أخرى.')}
  finally{setBusy('')}
 };
 const metricRows=metrics.rows||[];
 const totals=metricRows.reduce((a,r)=>({reviews:a.reviews+Number(r.total_reviews||0),low:a.low+Number(r.low_reviews||0),pending:a.pending+Number(r.pending_comments||0),approved:a.approved+Number(r.approved_comments||0)}),{reviews:0,low:0,pending:0,approved:0});
 return <main className="rating-feedback-page">
  <a className="form-back" href={role==='control'?'#ratings-admin':'#manage/'+encodeURIComponent(id||'')}>‹ رجوع</a>
  <header className="rating-feedback-heading"><h1>{role==='control'?'متابعة جودة الأنشطة':'تحسين جودة نشاطك'}</h1><p>{role==='control'?'راجع التقييمات الخاصة وبلاغات أصحاب الأنشطة.':'التقييمات والتعليقات خاصة بك وبإدارة النرجس. السكان يرون التقييم العددي فقط.'}</p></header>
  {metrics.state==='loading'&&<div className="quality-loading-skeleton" role="status" aria-label="جاري تحميل مؤشرات الجودة"><i/><i/><i/></div>}
  {metrics.state==='signed-out'&&<section className="panel"><p>سجّل الدخول لعرض مؤشرات الجودة.</p><a className="btn" href="#account">تسجيل الدخول</a></section>}
  {metrics.state==='error'&&<section className="panel"><p className="quality-note">تعذر تحميل مؤشرات الجودة أو لا تملك الصلاحية.</p><button className="btn secondary" type="button" onClick={load}>إعادة المحاولة</button></section>}
  {metrics.state==='ready'&&<section className="quality-dashboard" aria-label="مؤشرات الجودة">
   <Metric label="إجمالي التقييمات" value={role==='control'&&!id?totals.reviews:metricRows[0]?.total_reviews??0}/>
   <Metric label="متوسط النجوم" value={role==='control'&&!id?(metricRows.length?(metricRows.reduce((n,r)=>n+Number(r.average_stars||0)*Number(r.total_reviews||0),0)/(totals.reviews||1)).toFixed(1):'—'):(metricRows[0]?.average_stars??'—')}/>
   <Metric label="تقييمات منخفضة (1–2)" value={role==='control'&&!id?totals.low:metricRows[0]?.low_reviews??0}/>
   <Metric label="تعليقات مكتوبة خاصة" value={role==='control'&&!id?totals.pending+totals.approved:(Number(metricRows[0]?.pending_comments||0)+Number(metricRows[0]?.approved_comments||0))}/>
  </section>}
  {metrics.state==='ready'&&!metricRows.length&&<section className="panel">{role==='control'&&!id?'لا توجد مؤشرات تقييمات متاحة حاليًا.':'لا توجد تقييمات مسجلة لهذا النشاط حتى الآن.'}</section>}
  {role==='control'&&!id&&metrics.state==='ready'&&!!metricRows.length&&<section className="quality-business-list"><h2>مؤشرات الأنشطة</h2>{metricRows.map(r=><a key={r.business_id} href={'#ratings-admin/'+r.business_id}><b>{r.business_name}</b><span>{r.total_reviews} تقييم · {r.average_stars??'—'} ★ · {r.low_reviews} منخفض</span></a>)}</section>}
  {role==='control'&&<section className="quality-report-queue">
   <h2 className="quality-section-title">بلاغات التقييمات</h2>
   {reports.state==='loading'&&<p role="status">جاري تحميل البلاغات…</p>}
   {reports.state==='error'&&<section className="panel"><p>تعذر تحميل البلاغات.</p><button className="btn secondary" type="button" onClick={load}>إعادة المحاولة</button></section>}
   {reports.state==='ready'&&!reports.rows.length&&<section className="panel"><p>لا توجد بلاغات مسجلة حاليًا.</p></section>}
   {reports.state==='ready'&&reports.rows.map(report=><article className="rating-feedback-card" key={report.report_id}>
    <div className="quality-review-top"><b>{report.business_name||'نشاط'}</b><small>{reviewDate(report.created_at)}</small></div>
    <p><b>التقييم:</b> {report.stars?report.stars+' من 5':'التقييم محذوف'}</p>
    {report.rating_comment&&<p className="quality-review-reason">{report.rating_comment}</p>}
    <p><b>سبب البلاغ:</b> {report.report_reason}</p>
    <p className="quality-status">الحالة: {report.status==='pending'?'بانتظار المراجعة':report.status==='dismissed'?'تم رفض البلاغ':'تمت المعالجة'}{report.resolution_action?' · القرار: '+(report.resolution_action==='hide'?'إخفاء التقييم':report.resolution_action==='delete'?'حذف التقييم':'رفض البلاغ'):''}</p>
    {report.status==='pending'&&<div className="quality-moderation-actions">
     <button type="button" className="btn secondary" disabled={!!busy} onClick={()=>act('resolve-'+report.report_id,()=>window.nargisResolveRatingReport(report.report_id,'dismiss'))}>رفض البلاغ</button>
     <button type="button" className="btn" disabled={!!busy} onClick={()=>act('resolve-'+report.report_id,()=>window.nargisResolveRatingReport(report.report_id,'hide'))}>إخفاء التقييم</button>
     <button type="button" className="btn secondary" disabled={!!busy} onClick={()=>{if(window.confirm('تأكيد حذف التقييم نهائيًا؟ لا يمكن التراجع عن هذا الإجراء.'))act('resolve-'+report.report_id,()=>window.nargisResolveRatingReport(report.report_id,'delete'));}}>حذف التقييم</button>
    </div>}
   </article>)}
   {reports.state==='ready'&&(reportPage>0||reports.rows.length===25)&&<div className="directory-pagination">{reportPage>0&&<button className="btn secondary" type="button" onClick={()=>setReportPage(p=>p-1)}>بلاغات أحدث</button>}{reports.rows.length===25&&<button className="btn" type="button" onClick={()=>setReportPage(p=>p+1)}>بلاغات أقدم</button>}</div>}
  </section>}
  <h2 className="quality-section-title">{role==='control'?'التقييمات والتعليقات الخاصة':'تقييمات العملاء وردودك'}</h2>
  {result.state==='loading'&&<div className="rating-loading-skeleton" role="status" aria-label="جاري تحميل التقييمات"><i/><i/><i/></div>}
  {result.state==='signed-out'&&<section className="panel"><p>سجّل الدخول للوصول إلى التقييمات.</p><a className="btn" href="#account">تسجيل الدخول</a></section>}
  {result.state==='error'&&<section className="panel"><p>تعذر تحميل التقييمات أو لا تملك الصلاحية.</p><button className="btn secondary" type="button" onClick={load}>إعادة المحاولة</button></section>}
  {result.state==='ready'&&!result.rows.length&&<section className="panel">{page>0?'لا توجد تقييمات إضافية في هذه الصفحة.':'لا توجد تقييمات بعد.'}</section>}
  {result.state==='ready'&&result.rows.map((row,i)=><article className="rating-feedback-card" key={row.business_id+'-'+row.reviewer_id+'-'+i}>
   {role==='control'&&<h2>{row.business_name}</h2>}
   <div className="quality-review-top"><RatingStars rating={{average:row.stars,count:1}}/><small>{reviewDate(row.updated_at)}</small></div>
   <p className="quality-review-reason">{row.reason||'تقييم بالنجوم دون تعليق مكتوب.'}</p>
   {role==='control'&&<p className="quality-status">التعليق المكتوب خاص بصاحب النشاط وإدارة النرجس فقط.</p>}
   {row.owner_reply&&<div className="quality-owner-reply"><b>رد صاحب النشاط</b><p>{row.owner_reply}</p></div>}
   {role==='business'&&<form className="quality-reply-form" aria-busy={busy==='report-'+row.reviewer_id} onSubmit={e=>{e.preventDefault();act('report-'+row.reviewer_id,()=>window.nargisReportRating(row.business_id,row.reviewer_id,reportDrafts[row.reviewer_id]||''))}}>
    <label>الإبلاغ عن هذا التقييم<textarea maxLength={500} minLength={3} value={reportDrafts[row.reviewer_id]||''} onChange={e=>setReportDrafts(v=>({...v,[row.reviewer_id]:e.target.value}))} placeholder="اكتب سبب اعتقادك أن التقييم مسيء أو غير صحيح." required/></label>
    <button type="submit" className="btn secondary" disabled={!!busy||(reportDrafts[row.reviewer_id]||'').trim().length<3}>إرسال بلاغ للإدارة</button>
   </form>}
   {role==='business'&&!row.owner_reply&&<form className="quality-reply-form" aria-busy={busy==='reply-'+row.reviewer_id} onSubmit={e=>{e.preventDefault();act('reply-'+row.reviewer_id,()=>window.nargisReplyRating(row.business_id,row.reviewer_id,drafts[row.reviewer_id]||''))}}>
    <label>ردك على العميل<textarea maxLength={500} minLength={2} value={drafts[row.reviewer_id]||''} onChange={e=>setDrafts(v=>({...v,[row.reviewer_id]:e.target.value}))} placeholder="اشكره ووضح له كيف هتتعامل مع ملاحظته." required/></label>
    <button type="submit" className="btn" disabled={!!busy||(drafts[row.reviewer_id]||'').trim().length<2} aria-busy={busy==='reply-'+row.reviewer_id}>{busy==='reply-'+row.reviewer_id?'جاري الحفظ…':'إرسال الرد'}</button>
   </form>}
  </article>)}
  {notice&&<p className="quality-note" role="status" aria-live="polite">{notice}{signIn&&<a href="#account"> تسجيل الدخول</a>}</p>}
  {result.state==='ready'&&(page>0||result.rows.length===25)&&<div className="directory-pagination">{page>0&&<button className="btn secondary" onClick={()=>setPage(p=>p-1)}>السابق</button>}{result.rows.length===25&&<button className="btn" onClick={()=>setPage(p=>p+1)}>التالي</button>}</div>}
 </main>;
}
