import React,{useEffect,useState} from 'react';

export function useRatingSummaries(rows,enabled,revision=0){
 const ids=[...new Set((rows||[]).filter(r=>!r.demo).map(r=>r.id))].sort().join(',');
 const [result,setResult]=useState({key:'',values:{}});
 useEffect(()=>{
  if(!enabled||!ids||typeof window.nargisRatingSummaries!=='function')return;
  let active=true;
  window.nargisRatingSummaries(ids.split(',')).then(values=>{if(active)setResult({key:ids,values});}).catch(()=>{if(active)setResult({key:ids,values:{}});});
  return()=>{active=false};
 },[enabled,ids,revision]);
 return enabled&&result.key===ids?result.values:{};
}
export function RatingStars({rating}){
 if(!rating)return null;
 const count=Number(rating.count)||0,average=Math.max(0,Math.min(5,Number(rating.average)||0));
 return <span className="rating-summary" aria-label={count?average+' من 5، '+count+' تقييم':'لا توجد تقييمات بعد'}><span className="rating-stars" aria-hidden="true">{[1,2,3,4,5].map(n=><span key={n} className={n<=Math.round(average)?'filled':''}>★</span>)}</span><b>{count?average.toFixed(1):'جديد'}</b>{count>0&&<small>({count})</small>}</span>;
}
export function RatingPanel({business,ready}){
 const [stars,setStars]=useState(0),[reason,setReason]=useState(''),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[revision,setRevision]=useState(0),[signIn,setSignIn]=useState(false);
 const summary=useRatingSummaries([business],ready,revision)[business.id];
 const submit=async e=>{
  e.preventDefault();if(busy||!stars||reason.trim().length<3)return;
  setBusy(true);setMessage('');setSignIn(false);
  try{
   const result=await window.nargisSubmitRating(business.id,stars,reason);
   if(result==='signed-out'){setSignIn(true);setMessage('سجّل الدخول لتتمكن من إرسال تقييمك.');return}
   setReason('');setStars(0);setOpen(false);setRevision(n=>n+1);setMessage('تم إرسال تقييمك. السبب متاح لصاحب النشاط والإدارة فقط.');window.nargisSuccessV51?.('تم إرسال تقييمك');
  }catch{setMessage('تعذر إرسال التقييم. سجّل الدخول بحساب Google وتأكد أن النشاط ليس نشاطك.')}
  finally{setBusy(false)}
 };
 return <section className="store-rating-panel">
  <div className="store-rating-heading"><div><h2>تقييم النشاط</h2>{summary?<RatingStars rating={summary}/>:<small>التقييمات غير متاحة حاليًا</small>}</div><button className="rating-action" type="button" onClick={()=>{setOpen(v=>!v);setMessage('')}} aria-expanded={open}>قيّم تجربتك</button></div>
  {open&&<form className="rating-form" onSubmit={submit}>
   <fieldset disabled={busy}><legend>اختار عدد النجوم</legend><div className="rating-picker" role="radiogroup" aria-label="عدد النجوم">{[1,2,3,4,5].map(n=><label key={n} className={n<=stars?'selected':''}><input type="radio" name="stars" value={n} checked={stars===n} onChange={()=>setStars(n)} required aria-label={n+' من 5'}/><span aria-hidden="true">★</span></label>)}</div></fieldset>
   <label className="field">سبب التقييم<textarea required minLength={3} maxLength={500} value={reason} disabled={busy} onChange={e=>setReason(e.target.value)} placeholder="إيه اللي عجبك أو محتاج يتحسن؟"/></label>
   <p className="rating-privacy">🔒 سبب التقييم خاص بصاحب النشاط وإدارة النرجس. الجمهور يرى متوسط النجوم وعدد التقييمات فقط.</p>
   <button className="btn" disabled={busy||!stars||reason.trim().length<3}>{busy?'جاري الإرسال…':'إرسال التقييم'}</button>
  </form>}
  {message&&<p className="rating-message" role="status">{message}{signIn&&<a href="#account"> تسجيل الدخول</a>}</p>}
 </section>;
}
export function RatingFeedback({role,ready,routeHash}){
 const id=role==='control'?null:routeHash.split('/')[1]||'';
 const [page,setPage]=useState(0),[retry,setRetry]=useState(0),[result,setResult]=useState({state:'loading',rows:[]});
 useEffect(()=>{
  if(!ready)return;let active=true;setResult({state:'loading',rows:[]});
  window.nargisRatingFeedback(id,page*24).then(data=>{if(active)setResult(data)}).catch(()=>{if(active)setResult({state:'error',rows:[]})});
  return()=>{active=false};
 },[id,page,retry,ready]);
 return <main className="rating-feedback-page">
  <a className="form-back" href={role==='control'?'#admin-center':'#manage/'+encodeURIComponent(id)}>‹ رجوع</a>
  <header className="rating-feedback-heading"><h1>{role==='control'?'تقييمات الأنشطة':'تقييمات نشاطك'}</h1><p>ملاحظات خاصة لتحسين الخدمة. لا تظهر أسباب التقييم للجمهور.</p></header>
  {result.state==='loading'&&<p role="status">جاري تحميل التقييمات…</p>}
  {result.state==='signed-out'&&<section className="panel"><p>سجّل الدخول للوصول إلى التقييمات.</p><a className="btn" href="#account">تسجيل الدخول</a></section>}
  {result.state==='error'&&<section className="panel"><p>تعذر تحميل التقييمات أو لا تملك الصلاحية.</p><button className="btn secondary" type="button" onClick={()=>setRetry(v=>v+1)}>إعادة المحاولة</button></section>}
  {result.state==='ready'&&!result.rows.length&&<section className="panel">لا توجد تقييمات بعد.</section>}
  {result.state==='ready'&&result.rows.slice(0,24).map((row,i)=><article className="rating-feedback-card" key={row.business_id+'-'+row.updated_at+'-'+i}>{role==='control'&&<h2>{row.business_name}</h2>}<RatingStars rating={{average:row.stars,count:1}}/><p>{row.reason}</p><small>{new Date(row.updated_at).toLocaleDateString('ar-EG')}</small></article>)}
  {result.state==='ready'&&(page>0||result.rows.length>24)&&<div className="directory-pagination">{page>0&&<button className="btn secondary" onClick={()=>setPage(p=>p-1)}>السابق</button>}{result.rows.length>24&&<button className="btn" onClick={()=>setPage(p=>p+1)}>التالي</button>}</div>}
 </main>;
}
