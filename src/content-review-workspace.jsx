import React,{useEffect,useMemo,useState} from 'react';
import './content-review-workspace.css';

const labels={
 name:'اسم النشاط',description:'الوصف',category_id:'القسم',subcategory_id:'التخصص',area_id:'المنطقة',
 public_phone:'رقم التواصل',contact_consent:'موافقة إظهار رقم التواصل',public_location:'الموقع',hours_text:'مواعيد العمل',
 service_mode:'طريقة تقديم الخدمة',social_links:'روابط التواصل',mall_place_id:'المول',directory_section_ids:'أقسام الدليل',
 title:'عنوان العرض',price:'السعر',old_price:'السعر السابق',starts_at:'بداية العرض',ends_at:'نهاية العرض',until_sold_out:'حتى نفاد الكمية'
};
const states={pending:'قيد المراجعة',approved:'تم الاعتماد',rejected:'مرفوض',superseded:'استُبدل',suspended:'موقوف'};
const text=(value,key='')=>{
 if(value===null||value===undefined||value==='')return '—';
 if(key==='service_mode'){
  const modes={contact:'بالتواصل والاتفاق',visit:'داخل النشاط',delivery:'توصيل',home_visit:'خدمة منزلية',appointment:'بموعد مسبق'};
  return modes[value]||String(value);
 }
 if(key==='social_links'&&typeof value==='object'&&!Array.isArray(value)){
  const names={facebook:'فيسبوك',instagram:'إنستجرام',whatsapp:'واتساب',website:'الموقع الإلكتروني',tiktok:'تيك توك',x:'إكس'};
  return Object.entries(value).map(([k,v])=>(names[k]||k)+': '+v).join(' · ')||'—';
 }
 if(key==='subcategory_id'&&/^[0-9a-f-]{36}$/i.test(String(value)))return 'تخصص محدد';
 if(key==='mall_place_id'&&/^[0-9a-f-]{36}$/i.test(String(value)))return 'مول محدد';
 if(typeof value==='boolean')return value?'نعم':'لا';
 if(Array.isArray(value))return value.join('، ');
 if(typeof value==='object')return Object.entries(value).map(([k,v])=>k+': '+String(v??'')).join(' · ');
 if(key==='starts_at'||key==='ends_at')return date(value);
 return String(value);
};
const date=value=>value?new Date(value).toLocaleString('ar-EG',{dateStyle:'medium',timeStyle:'short'}):'';
const imageUrl=value=>{
 if(typeof value!=='string'||value.length<16)return '';
 if(value.startsWith('/9j/'))return 'data:image/jpeg;base64,'+value;
 if(value.startsWith('UklGR'))return 'data:image/webp;base64,'+value;
 return '';
};
const imageLabel=(type,key)=>type==='business'?(key==='cover'?'صورة الغلاف':'صورة الكارت'):'صورة العرض';
const editableFields=(row)=>{
 const current=row.current||{},proposed=row.payload||{};
 return Object.keys(proposed).filter(key=>key!=='directory_section_ids'||proposed[key]).map(key=>({
  key,label:labels[key]||key,oldValue:current[key],newValue:proposed[key],
  changed:JSON.stringify(key==='directory_section_ids'?[...(current[key]||[])].sort():(current[key]??null))!==JSON.stringify(key==='directory_section_ids'?[...(proposed[key]||[])].sort():(proposed[key]??null))
 })).filter(item=>item.changed);
};
function MediaComparison({row}){
 const proposed=row.assets||{},current=row.current_assets||{};
 const keys=row.entity_type==='business'?['cover','card']:['image_b64'];
 const values=keys.map(key=>({key,before:imageUrl(current[key]||(key==='image_b64'?current.image_b64:'')),after:imageUrl(proposed[key]||(key==='image_b64'?proposed.image_b64:''))})).filter(item=>item.before||item.after);
 if(!values.length)return null;
 return <div className="content-review-media">{values.map(item=><section key={item.key}>
  <b>{imageLabel(row.entity_type,item.key)}</b>
  <div className="content-review-media-grid">
   <figure>{item.before?<img src={item.before} alt="الصورة المنشورة الحالية"/>:<div className="content-review-media-empty">لا توجد صورة منشورة</div>}<figcaption>الحالية</figcaption></figure>
   <figure>{item.after?<img src={item.after} alt="الصورة المقترحة للمراجعة"/>:<div className="content-review-media-empty">لا يوجد تغيير</div>}<figcaption>المقترحة</figcaption></figure>
  </div>
 </section>)}</div>;
}
function FieldComparison({row}){
 const fields=editableFields(row).map(field=>({...field,oldValue:row.current_labels?.[field.key]??field.oldValue,newValue:row.payload_labels?.[field.key]??field.newValue}));
 if(!fields.length)return <p className="content-review-muted">لا توجد تغييرات نصية؛ الطلب خاص بالصور.</p>;
 return <div className="content-review-fields">{fields.map(field=><section key={field.key}>
  <b>{field.label}</b><div className="content-review-values">
   <div><small>الحالي</small><p>{text(field.oldValue,field.key)}</p></div>
   <div><small>المقترح</small><p>{text(field.newValue,field.key)}</p></div>
  </div>
 </section>)}</div>;
}
function RequestCard({row,admin=false,onDecision,busy,reason,onReason}){
 const typeName=row.entity_type==='business'?(row.operation==='create'?'إضافة نشاط':'تعديلات النشاط'):row.entity_type==='offer'?(row.operation==='create'?'إضافة عرض':'تعديلات العرض'):'تقييم آلي للمنتج أو الخدمة';
 return <article className="content-review-card">
  <header><div><h2>{row.current?.name||row.payload?.name||row.current?.title||row.payload?.title||typeName}</h2>
   <p>{typeName} · المحاولة رقم {row.attempt_no||1} · {date(row.submitted_at)}</p>
   {admin&&<p>مقدم الطلب: {row.owner_name||'تاجر'}</p>}
  </div><span className={'content-review-status status-'+row.status}>{states[row.status]||row.status}</span></header>
  {row.entity_type==='catalog_auto'?<p className="content-review-muted">هذا القرار صادر من نظام التقييم الآلي، ويمكن تعديل المحتوى وإعادة تقييمه دون موافقة إدارية يدوية.</p>:<><FieldComparison row={row}/><MediaComparison row={row}/></>}
  {admin&&row.previous_attempts?.length?<details className="content-review-history"><summary>محاولات المراجعة السابقة ({row.previous_attempts.length})</summary>{row.previous_attempts.map(item=><p key={item.attempt_no}>المحاولة {item.attempt_no} · {states[item.status]||item.status}{item.rejection_reason?' — '+item.rejection_reason:''}</p>)}</details>:null}
  {row.rejection_reason?<p className="content-review-reason"><b>سبب الرفض:</b> {row.rejection_reason}</p>:null}
  {admin&&<div className="content-review-decision">
   <label>سبب الرفض (اذكر العنصر وسبب عدم قبوله)<textarea value={reason||''} onChange={e=>onReason(row.request_id,e.target.value)} minLength={5} maxLength={500} rows={2} placeholder="اكتب سببًا محددًا يساعد التاجر على تصحيح التعديل."/></label>
   <div className="content-review-actions">
    <button type="button" className="btn" disabled={busy} onClick={()=>onDecision(row,'approved')}>{busy?'جارٍ التنفيذ…':'اعتماد كل التغييرات'}</button>
    <button type="button" className="btn secondary" disabled={busy||String(reason||'').trim().length<5} onClick={()=>onDecision(row,'rejected')}>رفض الطلب</button>
   </div>
  </div>}
 </article>;
}
export function AdminContentReview({active,ready}){
 const [state,setState]=useState('loading'),[items,setItems]=useState([]),[attempt,setAttempt]=useState(0);
 const [busy,setBusy]=useState(''),[reasons,setReasons]=useState({}),[notice,setNotice]=useState('');
 const [offset,setOffset]=useState(0),[hasMore,setHasMore]=useState(false),[loadingMore,setLoadingMore]=useState(false);
 useEffect(()=>{
  if(!active||!ready)return;
  const controller=new AbortController();let cancelled=false;setState('loading');setOffset(0);setHasMore(false);
  window.nargisAdminContentReviewFeed({signal:controller.signal,offset:0}).then(result=>{
   if(cancelled||controller.signal.aborted)return;
   if(result?.state!=='ready'){setState(result?.state||'error');return;}
   const rows=Array.isArray(result.items)?result.items:[];setItems(rows);setOffset(rows.length);setHasMore(rows.length===25);setState('ready');
  }).catch(error=>{if(!cancelled&&!controller.signal.aborted&&error?.name!=='AbortError')setState('error');});
  return()=>{cancelled=true;controller.abort();};
 },[active,ready,attempt]);
 const loadMore=async()=>{
  if(loadingMore||!hasMore)return;
  setLoadingMore(true);
  try{
   const result=await window.nargisAdminContentReviewFeed({offset});
   if(result?.state!=='ready')throw Error('تعذر تحميل الطلبات الأقدم.');
   const rows=Array.isArray(result.items)?result.items:[];
   setItems(old=>[...old,...rows]);setOffset(old=>old+rows.length);setHasMore(rows.length===25);
  }catch(error){setNotice(error?.message||'تعذر تحميل الطلبات الأقدم.');}
  finally{setLoadingMore(false);}
 };
 const decide=async(row,decision)=>{
  if(busy)return;
  const reason=String(reasons[row.request_id]||'').trim();
  if(decision==='rejected'&&reason.length<10){setNotice('اكتب سببًا واضحًا للرفض (10 أحرف على الأقل).');return;}
  setBusy(row.request_id);setNotice('');
  try{
   const result=await window.nargisAdminDecideContentReview({request_id:row.request_id,decision,reason,expected_revision:Number(row.base_revision)});
   if(result.state==='stale'){setNotice('تغير المحتوى منذ إرسال الطلب. أعد تحميل القائمة قبل اتخاذ القرار.');setAttempt(v=>v+1);return;}
   if(result.state==='already_decided'){setNotice('سبق اتخاذ قرار في هذا الطلب. تم تحديث القائمة.');setAttempt(v=>v+1);return;}
   if(result.state==='unavailable'){setNotice('المحتوى موقوف أو لم يعد متاحًا للمراجعة. تم تحديث القائمة.');setAttempt(v=>v+1);return;}
   if(result.state==='not_found'){setNotice('لم يعد المحتوى موجودًا أو لم تعد صلاحية المراجعة متاحة.');setAttempt(v=>v+1);return;}
   if(result.state!=='saved')throw Error('تعذر العثور على طلب المراجعة.');
   setNotice(decision==='approved'?'تم اعتماد الطلب بالكامل.':'تم رفض الطلب مع حفظ السبب.');
   setAttempt(v=>v+1);
  }catch(error){setNotice(error?.message||'تعذر تنفيذ القرار. حدّث القائمة وحاول مرة أخرى.');}
  finally{setBusy('');}
 };
 const queue=useMemo(()=>items.filter(row=>row.status==='pending'&&['business','offer'].includes(row.entity_type)),[items]);
 if(!active)return null;
 return <main className="content-review-page">
  <a className="form-back" href="#admin-center">‹ العودة إلى الإدارة</a>
  <header><small>إدارة النرجس</small><h1>مراجعة المحتوى الموحدة</h1><p>كل طلب يُعتمد أو يُرفض كوحدة واحدة. تظل النسخة المنشورة كما هي أثناء المراجعة.</p></header>
  {notice?<p role="status" className="content-review-notice">{notice}</p>:null}
  {state==='loading'?<p>جارٍ تحميل طلبات المراجعة…</p>:state==='unauthorized'?<p>حسابك لا يملك صلاحية مراجعة المحتوى.</p>:state!=='ready'?<button className="btn secondary" onClick={()=>setAttempt(v=>v+1)}>تعذر تحميل الطلبات — إعادة المحاولة</button>:<>
   <div className="content-review-toolbar"><b>{queue.length.toLocaleString('ar-EG')} طلبات معروضة</b><button className="btn secondary" onClick={()=>setAttempt(v=>v+1)}>تحديث القائمة</button></div>
   {queue.length?queue.map(row=><RequestCard key={row.request_id} row={row} admin busy={busy===row.request_id} reason={reasons[row.request_id]} onReason={(id,value)=>setReasons(old=>({...old,[id]:value}))} onDecision={decide}/>):<section className="content-review-empty">لا توجد طلبات محتوى تنتظر المراجعة حاليًا.</section>}{hasMore?<button className="btn secondary content-review-more" disabled={loadingMore} onClick={loadMore}>{loadingMore?'جارٍ تحميل الطلبات…':'عرض طلبات أقدم'}</button>:null}
  </>}
  <p className="content-review-footnote">تقييم المنتجات والمنيو والخدمات يظل آليًا وفق محرك التقييم الحالي، ولا يمكن اعتماد هذه العناصر يدويًا من هذه الشاشة.</p>
 </main>;
}
export function MerchantContentReview({active,ready}){
 const [state,setState]=useState('loading'),[items,setItems]=useState([]),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  if(!active||!ready)return;
  const controller=new AbortController();let cancelled=false;setState('loading');
  window.nargisMerchantContentReviewFeed({signal:controller.signal}).then(result=>{
   if(cancelled||controller.signal.aborted)return;
   if(result?.state!=='ready'){setState(result?.state||'error');return;}
   setItems(Array.isArray(result.items)?result.items:[]);setState('ready');
  }).catch(error=>{if(!cancelled&&!controller.signal.aborted&&error?.name!=='AbortError')setState('error');});
  return()=>{cancelled=true;controller.abort();};
 },[active,ready,attempt]);
 if(!active)return null;
 return <main className="content-review-page merchant-content-review">
  <a className="form-back" href="#mine">‹ العودة لأنشطتي</a>
  <header><small>النرجس بيزنس</small><h1>طلبات المراجعة</h1><p>تابع كل طلب وقرار وأسباب الرفض. يمكنك تعديل الطلب المرفوض وإرساله من جديد.</p></header>
  {state==='loading'?<p>جارٍ تحميل سجل الطلبات…</p>:state==='signed-out'?<p>سجّل الدخول لمتابعة طلباتك.</p>:state!=='ready'?<button className="btn secondary" onClick={()=>setAttempt(v=>v+1)}>تعذر تحميل السجل — إعادة المحاولة</button>:items.length?items.map(row=>{
   const isAuto=row.entity_type==='catalog_auto',status=row.status;
   const target=row.entity_type==='business'?'#edit/'+encodeURIComponent(row.entity_id):row.entity_type==='offer'?'#item/offers/'+encodeURIComponent(row.business_id)+'/'+encodeURIComponent(row.entity_id):'#item/catalog_items/'+encodeURIComponent(row.business_id)+'/'+encodeURIComponent(row.entity_id);
   return <article className="content-review-card" key={row.request_id}>
    <header><div><h2>{row.current?.name||row.payload?.name||row.current?.title||row.payload?.title||(isAuto?'منتج أو خدمة':'طلب مراجعة')}</h2>
     <p>{isAuto?'تقييم آلي للمنتج أو الخدمة':row.entity_type==='business'?'تعديل بيانات النشاط أو صوره':'تعديل عرض أو صورته'} · {date(row.submitted_at)}</p>
     {!isAuto?<p>المحاولة رقم {row.attempt_no||1}</p>:<p>محرك التقييم: {row.payload?.engine_version||'التقييم الآلي'}</p>}
    </div><span className={'content-review-status status-'+status}>{states[status]||status}</span></header>
    {!isAuto?<><FieldComparison row={row}/><MediaComparison row={row}/></>:null}
    {row.rejection_reason||row.payload?.reason?<p className="content-review-reason"><b>{isAuto?'ملاحظة التقييم الآلي':'سبب الرفض'}:</b> {row.rejection_reason||row.payload?.reason}</p>:null}
    {status==='rejected'?<a className="btn secondary" href={target}>{isAuto?'تعديل وإعادة التقييم آليًا':'تعديل وإعادة الإرسال'}</a>:null}
   </article>;
  }):<section className="content-review-empty">لا توجد طلبات مراجعة مسجلة حتى الآن.</section>}
 </main>;
}
