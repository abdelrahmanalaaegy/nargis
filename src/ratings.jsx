import React,{useEffect,useState} from 'react';
const ratingSummaryCache=new Map(),ratingSummaryCacheTtl=60000,ratingSummaryCacheMax=500;
function readRatingSummaryCache(id){
 const entry=ratingSummaryCache.get(String(id));
 if(!entry)return null;
 if(Date.now()-entry.at>=ratingSummaryCacheTtl){ratingSummaryCache.delete(String(id));return null;}
 ratingSummaryCache.delete(String(id));ratingSummaryCache.set(String(id),entry);
 return entry.value;
}
function writeRatingSummaryCache(values){
 for(const [id,value] of Object.entries(values||{})){
  ratingSummaryCache.delete(String(id));ratingSummaryCache.set(String(id),{value,at:Date.now()});
 }
 while(ratingSummaryCache.size>ratingSummaryCacheMax)ratingSummaryCache.delete(ratingSummaryCache.keys().next().value);
}
export function useRatingSummaries(rows,enabled,revision=0){
 const ids=[...new Set((rows||[]).filter(r=>!r.demo).map(r=>String(r.id)).filter(Boolean))].sort();
 const [result,setResult]=useState({values:{},loadingIds:[],errorIds:[]});
 const [reload,setReload]=useState(0);
 useEffect(()=>{
  const invalidate=()=>{ratingSummaryCache.clear();setReload(value=>value+1);};
  window.addEventListener('nargis-rating-summaries-invalidated',invalidate);
  window.addEventListener('nargis-data-cache-invalidated',invalidate);
  return()=>{window.removeEventListener('nargis-rating-summaries-invalidated',invalidate);window.removeEventListener('nargis-data-cache-invalidated',invalidate);};
 },[]);
 useEffect(()=>{
  if(!enabled||!ids.length)return;
  if(typeof window.nargisRatingSummaries!=='function'){setResult(old=>({...old,errorIds:ids,loadingIds:[]}));return;}
  const force=reload>0;
  const cachedValues={};
  for(const id of ids){const value=readRatingSummaryCache(id);if(value!==null)cachedValues[id]=value;}
  const missing=force?ids:ids.filter(id=>!Object.prototype.hasOwnProperty.call(cachedValues,id)&&!Object.prototype.hasOwnProperty.call(result.values,id));
  if(!missing.length){
   setResult(old=>({...old,values:{...old.values,...cachedValues},loadingIds:[],errorIds:[]}));
   return;
  }
  const controller=new AbortController(),refreshTask=window.nargisRefreshTaskStarted?.();
  setResult(old=>({...old,values:{...old.values,...cachedValues},loadingIds:missing,errorIds:old.errorIds.filter(id=>!missing.includes(id))}));
  window.nargisRatingSummaries(missing,{signal:controller.signal}).then(values=>{
   if(controller.signal.aborted)return;
   const received=values&&typeof values==='object'&&!Array.isArray(values)?values:{};
   writeRatingSummaryCache(received);
   window.nargisStageRefresh?.(()=>setResult(old=>({...old,values:{...old.values,...received},loadingIds:old.loadingIds.filter(id=>!missing.includes(id)),errorIds:old.errorIds.filter(id=>!missing.includes(id))})));
  }).catch(error=>{
   if(!controller.signal.aborted&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED'){
    window.nargisStageRefresh?.(()=>setResult(old=>({...old,loadingIds:old.loadingIds.filter(id=>!missing.includes(id)),errorIds:[...new Set([...old.errorIds,...missing])]})));
    window.nargisRefreshError?.();
   }
  }).finally(()=>{if(refreshTask)window.nargisRefreshTaskDone?.(refreshTask);});
  return()=>controller.abort();
 },[enabled,ids.join(','),revision,reload]);
 const visibleValues={};
 for(const id of ids){if(Object.prototype.hasOwnProperty.call(result.values,id))visibleValues[id]=result.values[id];}
 return {values:visibleValues,loadingIds:result.loadingIds,errorIds:result.errorIds,loading:ids.some(id=>result.loadingIds.includes(id)),error:ids.some(id=>result.errorIds.includes(id)),retry:()=>setReload(value=>value+1)};
}
export function RatingStars({rating,reserve=false,state='ready'}){
 if(!rating){if(!reserve)return null;const label=state==='loading'?'جاري التحميل':state==='error'?'غير متاح':'جديد';const description=state==='loading'?'جاري تحميل التقييمات':state==='error'?'تعذر تحميل التقييمات':'لا توجد تقييمات بعد';return <span className={'rating-summary rating-summary-placeholder rating-summary-placeholder-'+state} aria-label={description}>{state==='ready'&&<span className="rating-stars" aria-hidden="true">★★★★★</span>}<b>{label}</b></span>;}
 const count=Number(rating.count)||0,average=Math.max(0,Math.min(5,Number(rating.average)||0));
 return <span className="rating-summary" aria-label={count?average+' من 5، '+count+' تقييم':'لا توجد تقييمات بعد'}><span className="rating-stars" aria-hidden="true">{[1,2,3,4,5].map(n=><span key={n} className={n<=Math.round(average)?'filled':''}>★</span>)}</span><b>{count?average.toFixed(1):'جديد'}</b>{count>0&&<small>({count} تقييم)</small>}</span>;
}
function PublicRatingComments(){return null;}
export function RatingPanel({business,ready}){
 const [stars,setStars]=useState(0),[reason,setReason]=useState(''),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[signIn,setSignIn]=useState(false);
 const ratingFeed=useRatingSummaries([business],ready),summary=ratingFeed.values[business.id];
 const submit=async e=>{
  e.preventDefault();const commentLength=reason.trim().length;if(busy||!stars||commentLength>500||(commentLength>0&&commentLength<3)){setMessage('التعليق اختياري، ولو هتكتب تعليق اكتب من 3 إلى 500 حرف.');return;}
  setBusy(true);setMessage('');setSignIn(false);
  try{
   const result=await window.nargisSubmitRating(business.id,stars,reason.trim());
   if(result==='signed-out'){setSignIn(true);setMessage('سجّل الدخول لتتمكن من إرسال تقييمك.');return}
   if(result!=='saved')throw Error('لم نتلقَّ تأكيدًا بحفظ التقييم. حاول مرة أخرى.');
   setReason('');setStars(0);setOpen(false);setMessage('تم حفظ تقييمك بنجاح. يمكنك إرسال تقييم واحد لكل نشاط، والسكان يرون التقييم العددي فقط، والتعليقات خاصة بصاحب النشاط وإدارة النرجس.');window.nargisSuccessV51?.('تم حفظ تقييمك');
  }catch(error){setMessage(window.nargisSafeUiErrorMessage?.(error,'تعذر حفظ التقييم. تأكد من توثيق حسابك وأن النشاط متاح للتقييم، ثم حاول مرة أخرى.')||'تعذر حفظ التقييم. تأكد من توثيق حسابك وأن النشاط متاح للتقييم، ثم حاول مرة أخرى.') }
  finally{setBusy(false)}
 };
 return <section className="store-rating-panel">
  <div className="store-rating-heading"><div><h2>تقييم النشاط</h2>{summary?<RatingStars rating={summary}/>:ratingFeed.error?<small role="status">تعذر تحميل التقييمات. <button type="button" onClick={ratingFeed.retry}>إعادة المحاولة</button></small>:ratingFeed.loading?<small role="status">جاري تحميل التقييمات…</small>:<small role="status">{ready?'لا توجد تقييمات بعد.':'تحميل بيانات النشاط…'}</small>}</div><button className="rating-action" type="button" onClick={()=>{setOpen(v=>!v);setMessage('')}} aria-expanded={open} disabled={busy}>قيّم تجربتك</button></div>
  {open&&<form className="rating-form" onSubmit={submit} aria-busy={busy}>
   <p>تقييمك بيساعد صاحب النشاط وإدارة النرجس على تحسين الخدمة.</p>
   <fieldset disabled={busy}><legend>اختار عدد النجوم</legend><div className="rating-picker" role="radiogroup" aria-label="عدد النجوم">{[1,2,3,4,5].map(n=><label key={n} className={n<=stars?'selected':''}><input type="radio" name="stars" value={n} checked={stars===n} onChange={()=>setStars(n)} required aria-label={n+' من 5'}/><span aria-hidden="true">★</span></label>)}</div></fieldset>
   <label className="field">احكيلنا عن تجربتك<textarea maxLength={500} value={reason} disabled={busy} onChange={e=>setReason(e.target.value)} placeholder="التعليق اختياري، 3 أحرف على الأقل إذا كتبت تعليقًا…"/></label>
   <p className="rating-privacy">🔒 صاحب النشاط وإدارة النرجس فقط يقدروا يشوفوا تعليقك. السكان يرون التقييم العددي فقط. التقييم مرتبط بحساب موثّق، ويمكنك إرسال تقييم واحد لكل نشاط.</p>
   <button className="btn" disabled={busy||!stars||(reason.trim().length>0&&reason.trim().length<3)} aria-busy={busy}>{busy?'جاري الإرسال…':'إرسال التقييم'}</button>
  </form>}
  {message&&<p className="rating-message" role="status" aria-live="polite">{message}{signIn&&<a href="#account"> تسجيل الدخول</a>}</p>}
  <PublicRatingComments businessId={business.id}/>
 </section>;
}
