import React,{useEffect,useMemo,useState} from 'react';
import {prepareSquareListingPhoto} from './listing-photo-v5.jsx';
function imageSrc(value){
 if(!value)return '';
 const raw=String(value).replace(/^data:image\/(?:png|jpeg|webp);base64,/,'');
 if(!/^[A-Za-z0-9+/]+={0,2}$/.test(raw))return '';
 return 'data:'+(raw.startsWith('UklGR')?'image/webp':raw.startsWith('iVBOR')?'image/png':'image/jpeg')+';base64,'+raw;
}
const entityNames={catalog_items:'منتج أو خدمة',offers:'عرض'};
function dateInput(value){const date=new Date(value);return Number.isNaN(+date)?'':new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,16);}
export function MerchantSubmissionForm({active,ready,routeHash}){
 const submissionId=(()=>{try{return decodeURIComponent(routeHash.split('/')[1]||'')}catch{return ''}})();
 const [state,setState]=useState('loading'),[row,setRow]=useState(null),[history,setHistory]=useState([]),[form,setForm]=useState({}),[file,setFile]=useState(null),[saving,setSaving]=useState(false),[notice,setNotice]=useState('');
 useEffect(()=>{
  if(!active||!ready||!submissionId)return;
  let cancelled=false;const controller=new AbortController();setState('loading');
  window.nargisMerchantSubmissionData(submissionId,{signal:controller.signal}).then(result=>{
   if(cancelled||controller.signal.aborted)return;
   if(result.state!=='ready'){setState(result.state||'error');return;}
   if(result.row.entity_type==='businesses'){location.replace('#edit-submission/'+encodeURIComponent(submissionId));return;}
   if(!['catalog_items','offers'].includes(result.row.entity_type)||!['pending','rejected'].includes(result.row.status)){setState('unavailable');return;}
   setRow(result.row);setHistory(result.history||[]);
   const data={...result.row.proposed_data};if(result.row.entity_type==='offers'){data.starts_at=dateInput(data.starts_at);data.ends_at=dateInput(data.ends_at);}
   setForm(data);setState('ready');
  }).catch(error=>{if(!cancelled&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED')setState('error');});
  return()=>{cancelled=true;controller.abort();};
 },[active,ready,submissionId]);
 const offer=row?.entity_type==='offers';
 const currentImage=useMemo(()=>imageSrc(row?.proposed_photos?.image),[row]);
 const set=(key,value)=>setForm(current=>({...current,[key]:value}));
 const submit=async event=>{
  event.preventDefault();if(saving||!row||row.status!=='rejected')return;
  setSaving(true);setNotice('');
  try{
   const payload={...form};
   if(offer){payload.price=Number(payload.price);payload.old_price=payload.old_price===''||payload.old_price==null?null:Number(payload.old_price);payload.until_sold_out=Boolean(payload.until_sold_out);payload.starts_at=new Date(payload.starts_at).toISOString();payload.ends_at=payload.until_sold_out?null:new Date(payload.ends_at).toISOString();}
   else{payload.price=payload.price===''||payload.price==null?null:Number(payload.price);payload.available=Boolean(payload.available);}
   const photos={...(row.proposed_photos||{})};if(file)photos.image=await prepareSquareListingPhoto(file);
   await window.nargisResubmitModerationV1(submissionId,payload,photos);
   window.nargisSuccessV51?.('تمت إعادة إرسال الطلب للمراجعة');location.hash='#mine';
  }catch(error){setNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر إعادة إرسال الطلب. راجع البيانات وحاول مرة أخرى.')||'تعذر إعادة إرسال الطلب. راجع البيانات وحاول مرة أخرى.');setSaving(false);}
 };
 if(!active)return null;
 if(state==='loading')return <main className="business-form-page"><p role="status">جاري تحميل طلبك…</p></main>;
 if(state==='signed-out')return <main className="business-form-page"><section className="role-home-message"><b>سجّل الدخول للمتابعة</b><a className="btn" href="#account">تسجيل الدخول</a></section></main>;
 if(state==='unavailable')return <main className="business-form-page"><section className="role-home-message"><b>الطلب غير متاح أو لا تملك صلاحية تعديله.</b><a href="#mine">العودة لأنشطتي</a></section></main>;
 if(state==='error')return <main className="business-form-page"><section className="role-home-message"><b>تعذر تحميل الطلب</b><button className="btn secondary" onClick={()=>location.reload()}>إعادة المحاولة</button></section></main>;
 return <main className="business-form-page">
  <a className="form-back" href="#mine">‹ رجوع لأنشطتي</a>
  <header className="business-form-heading"><small>النرجس بيزنس</small><h1>{entityNames[row.entity_type]}</h1><p>راجع سبب الرفض، صحّح البيانات، ثم أعد إرسال نفس الطلب مع الاحتفاظ بسجل المحاولات.</p></header>
  {row.rejection_reason?<section className="business-form-status" role="status"><b>سبب الرفض:</b> {row.rejection_reason}</section>:null}
  {history.length>1?<details className="panel"><summary>سجل المحاولات السابقة ({history.length})</summary><ol>{history.map(item=><li key={item.id}>المحاولة {item.attempt_no}: {item.status==='approved'?'معتمدة':item.status==='rejected'?'مرفوضة':'قيد المراجعة'} {item.rejection_reason||''}</li>)}</ol></details>:null}
  {row.status==='pending'?<section className="panel"><p>الطلب قيد المراجعة حاليًا. انتظر قرار الإدارة قبل إجراء تعديل جديد.</p></section>:<form className="business-form-card" onSubmit={submit}>
   {offer?<label className="field">اسم العرض<input required minLength="2" maxLength="50" value={form.title||''} onChange={e=>set('title',e.target.value)}/></label>:<label className="field">اسم المنتج أو الخدمة<input required minLength="2" maxLength="100" value={form.name||''} onChange={e=>set('name',e.target.value)}/></label>}
   {!offer?<label className="field">نوع العنصر<select value={form.kind||'product'} onChange={e=>set('kind',e.target.value)}><option value="product">منتج</option><option value="menu">منيو</option><option value="service">خدمة</option></select></label>:null}
   <label className="field">الوصف<textarea required={offer} minLength={offer?5:0} maxLength={offer?140:500} value={form.description||''} onChange={e=>set('description',e.target.value)}/></label>
   <label className="field">السعر بالجنيه<input type="number" min="0" step="0.01" required={offer} value={form.price??''} onChange={e=>set('price',e.target.value)}/></label>
   {offer?<><label className="field">السعر السابق<input type="number" min="0" step="0.01" value={form.old_price??''} onChange={e=>set('old_price',e.target.value)}/></label><label className="field">بداية العرض<input type="datetime-local" required value={form.starts_at||''} onChange={e=>set('starts_at',e.target.value)}/></label><label className="field">نهاية العرض<input type="datetime-local" disabled={form.until_sold_out===true} required={!form.until_sold_out} value={form.ends_at||''} onChange={e=>set('ends_at',e.target.value)}/></label><label className="consent"><input type="checkbox" checked={form.until_sold_out===true} onChange={e=>set('until_sold_out',e.target.checked)}/> العرض مستمر حتى نفاد الكمية</label></>:<label className="consent"><input type="checkbox" checked={form.available!==false} onChange={e=>set('available',e.target.checked)}/> متاح</label>}
   <section className="field"><b>الصورة</b>{currentImage?<div className="business-activity-photo-preview"><img src={currentImage} alt="الصورة المقترحة الحالية"/></div>:<small>لا توجد صورة مرفقة حاليًا.</small>}<input type="file" accept="image/*" onChange={e=>setFile(e.target.files?.[0]||null)}/><small>اختيار صورة جديدة يستبدل الصورة المقترحة في نفس الطلب.</small></section>
   {notice?<p role="alert">{notice}</p>:null}<button className="btn" disabled={saving}>{saving?'جارٍ إعادة الإرسال…':'إعادة الإرسال للمراجعة'}</button>
  </form>}
 </main>;
}
