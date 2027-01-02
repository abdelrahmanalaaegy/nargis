import './unified-moderation-admin.css';
import React,{useCallback,useEffect,useMemo,useState} from 'react';

function photoSrc(value){
 if(!value)return '';
 const raw=String(value).replace(/^data:image\/(?:png|jpeg|webp);base64,/,'');
 if(!/^[A-Za-z0-9+/]+={0,2}$/.test(raw))return '';
 return 'data:'+(raw.startsWith('UklGR')?'image/webp':raw.startsWith('iVBOR')?'image/png':'image/jpeg')+';base64,'+raw;
}
function photosFor(row){
 const proposed=row.proposed_photos||{},previous=Array.isArray(row.previous_photos)?row.previous_photos:[];
 const items=[];
 for(const [kind,value] of Object.entries(proposed))if(value)items.push({label:kind==='cover'?'صورة الغلاف':kind==='card'?'صورة البحث':'صورة المنتج أو العرض',src:photoSrc(value)});
 return {before:previous.map(p=>({label:p.photo_kind==='cover'?'صورة الغلاف':p.photo_kind==='card'?'صورة البحث':'الصورة السابقة',src:photoSrc(p.image_b64)})).filter(p=>p.src),after:items.filter(p=>p.src)};
}
const labels={businesses:'نشاط',catalog_items:'منتج أو خدمة',offers:'عرض'};
const fieldLabels={name:'الاسم',title:'الاسم',description:'الوصف',category_id:'التصنيف',area_id:'المنطقة',public_phone:'رقم التواصل',public_location:'الموقع',hours_text:'مواعيد العمل',service_mode:'طريقة تقديم الخدمة',kind:'النوع',price:'السعر',old_price:'السعر السابق',available:'متاح',starts_at:'بداية العرض',ends_at:'نهاية العرض',until_sold_out:'حتى نفاد الكمية',subcategory_id:'التخصص'};
function displayValue(value){if(value==null||value==='')return 'غير محدد';if(typeof value==='boolean')return value?'نعم':'لا';if(typeof value==='object')return JSON.stringify(value);return String(value);}
function diffRows(before,after){
 const keys=[...new Set([...Object.keys(before||{}),...Object.keys(after||{})])].filter(k=>!['status','deleted_at','merchant_deleted_at','admin_deleted_at'].includes(k));
 return keys.filter(k=>JSON.stringify(before?.[k]??null)!==JSON.stringify(after?.[k]??null)).map(k=>({key:k,label:fieldLabels[k]||k,before:displayValue(before?.[k]),after:displayValue(after?.[k])}));
}
export default function UnifiedModerationAdmin({ready=true}){
 const [state,setState]=useState('loading'),[rows,setRows]=useState([]),[reasons,setReasons]=useState({}),[busy,setBusy]=useState(''),[notice,setNotice]=useState(''),[page,setPage]=useState(0),[hasMore,setHasMore]=useState(false),[histories,setHistories]=useState({}),[historyBusy,setHistoryBusy]=useState('');
 const load=useCallback(async(nextPage=0)=>{
  if(!ready||typeof window.nargisAdminModerationQueueV1!=='function')return false;
  setState('loading');
  try{const result=await window.nargisAdminModerationQueueV1({offset:nextPage*50});if(result.state!=='ready'){setState(result.state);return false;}setRows(result.rows||[]);setPage(nextPage);setHasMore(result.hasMore===true);setState('ready');return true;}
  catch{setState('error');return false;}
 },[ready]);
 useEffect(()=>{load(0);},[load]);
 const pending=useMemo(()=>rows,[rows]);
 const loadHistory=async row=>{
  if(histories[row.group_id]||historyBusy)return;
  setHistoryBusy(row.group_id);
  try{const history=await window.nargisAdminModerationHistoryV1(row.group_id);setHistories(current=>({...current,[row.group_id]:history||[]}));}
  catch{setNotice('تعذر تحميل سجل المحاولات. حاول مرة أخرى.');}
  finally{setHistoryBusy('');}
 };
 const decide=async(row,decision)=>{
  if(busy)return;
  const reason=String(reasons[row.id]||'').trim();
  if(decision==='reject'&&!reason){setNotice('سبب الرفض مطلوب قبل تنفيذ القرار.');return;}
  setBusy(row.id);setNotice('');
  try{await window.nargisDecideModerationV1(row.id,decision,reason);const refreshed=await load(0);setNotice(refreshed?(decision==='approve'?'تم اعتماد الطلب وبياناته وصوره معًا.':'تم رفض الطلب مع حفظ سبب الرفض.'):'تم تنفيذ القرار، لكن تعذر تحديث القائمة. استخدم تحديث القائمة قبل متابعة الصفحات.');}
  catch(error){setNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر تنفيذ القرار. حدّث القائمة وحاول مرة أخرى.')||'تعذر تنفيذ القرار. حدّث القائمة وحاول مرة أخرى.');}
  finally{setBusy('');}
 };
 if(state==='loading')return <main className="smart-page"><p role="status">جاري تحميل طلبات المراجعة…</p></main>;
 if(state==='signed-out'||state==='unauthorized')return <main className="smart-page"><section className="panel"><h1>المراجعة الموحدة</h1><p>يلزم تسجيل الدخول بحساب إدارة مخوّل.</p></section></main>;
 if(state==='error')return <main className="smart-page"><section className="panel"><h1>المراجعة الموحدة</h1><p role="alert">تعذر تحميل الطلبات.</p><button className="btn" onClick={load}>إعادة المحاولة</button></section></main>;
 return <main className="smart-page unified-moderation-admin" dir="rtl">
  <header className="panel"><h1>المراجعة الموحدة</h1><p>كل طلب يجمع بيانات العنصر وصوره. الاعتماد أو الرفض يطبق على الطلب بالكامل.</p><b>{pending.length} طلب يحتاج قرارًا</b><button className="btn secondary" onClick={load}>تحديث القائمة</button></header>
  {notice?<p role="status" aria-live="polite">{notice}</p>:null}
  {!pending.length?<section className="panel"><h2>لا توجد طلبات تحتاج إجراء</h2><p>ستظهر الطلبات الجديدة هنا بعد إرسالها من التاجر.</p></section>:pending.map(row=>{
   const changes=diffRows(row.previous_data,row.proposed_data),photos=photosFor(row);
   return <article className="panel unified-moderation-card" key={row.id}>
    <div className="row"><span className="tag">{labels[row.entity_type]||row.entity_type}</span><span>محاولة {row.attempt_no}</span><span>{new Date(row.submitted_at).toLocaleString('ar-EG')}</span></div>
    <h2>{row.proposed_data?.name||row.proposed_data?.title||'طلب جديد'}</h2>
    {row.auto_review_status?<p>التقييم الآلي: {row.auto_review_status==='approved'?'اجتاز التقييم':row.auto_review_status==='pending'?'يحتاج فحصًا إضافيًا':'مرفوض آليًا'} {row.auto_review_reason||''}</p>:null}
    <h3>مقارنة البيانات</h3>
    {changes.length?<div className="unified-moderation-diff">{changes.map(x=><div key={x.key}><b>{x.label}</b><span><small>قبل</small>{x.before}</span><span><small>بعد</small>{x.after}</span></div>)}</div>:<p>طلب جديد دون نسخة منشورة سابقة.</p>}
    {(photos.before.length||photos.after.length)?<section><h3>الصور</h3><div className="unified-moderation-photos">{photos.before.map((p,i)=><figure key={'b'+i}><figcaption>{p.label} — قبل</figcaption><img src={p.src} alt={p.label}/></figure>)}{photos.after.map((p,i)=><figure key={'a'+i}><figcaption>{p.label} — مقترحة</figcaption><img src={p.src} alt={p.label}/></figure>)}</div></section>:null}
    <div className="actions"><button className="btn secondary" disabled={historyBusy===row.group_id} onClick={()=>loadHistory(row)}>{historyBusy===row.group_id?'جارٍ تحميل السجل…':'سجل المحاولات السابقة'}</button></div>
    {histories[row.group_id]?.length>1?<details open><summary>سجل المحاولات السابقة ({histories[row.group_id].length})</summary><ol>{histories[row.group_id].map(h=><li key={h.id}>المحاولة {h.attempt_no}: {h.status==='approved'?'معتمدة':h.status==='rejected'?'مرفوضة':'قيد المراجعة'} {h.rejection_reason||''}</li>)}</ol></details>:null}
    <label className="field">سبب الرفض (إلزامي عند الرفض)<textarea rows="2" maxLength="500" value={reasons[row.id]||''} onChange={e=>setReasons(v=>({...v,[row.id]:e.target.value}))} placeholder="اكتب سببًا واضحًا يساعد التاجر على التصحيح"/></label>
    <div className="actions"><button className="btn" disabled={busy===row.id} onClick={()=>decide(row,'approve')}>اعتماد البيانات والصور معًا</button><button className="btn secondary" disabled={busy===row.id||!String(reasons[row.id]||'').trim()} onClick={()=>decide(row,'reject')}>رفض الطلب بالكامل</button></div>
   </article>;
  })}
  <div className="actions" aria-label="صفحات طلبات المراجعة"><button className="btn secondary" disabled={page===0||state==='loading'} onClick={()=>load(page-1)}>السابق</button><span>صفحة {page+1}</span><button className="btn secondary" disabled={!hasMore||state==='loading'} onClick={()=>load(page+1)}>التالي</button></div>
 </main>;
}
