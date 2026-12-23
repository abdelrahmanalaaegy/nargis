import React,{useEffect,useRef,useState} from 'react';
import {CampaignCreative} from './smart-ads-ui.jsx';
import './merchant-ads-v2.css';

const money=value=>new Intl.NumberFormat('ar-EG',{maximumFractionDigits:2}).format(Number(value||0))+' ج.م';
const names={A01:'أعلى الرئيسية',A02:'بعد الأقسام',A03:'قبل مجتمع النرجس',A04:'أعلى نتائج البحث',A05:'وسط نتائج البحث',A06:'صفحة العروض',A07:'داخل الأقسام',A08:'تفاصيل النشاط أو المنتج',A09:'مجتمع النرجس',A10:'مين عنده؟'};
const contexts={
 A01:{page:'الرئيسية',section:'أعلى الصفحة',note:'بعد شريط البحث وقبل الأقسام'},
 A02:{page:'الرئيسية',section:'الأقسام',note:'بعد شبكة الأقسام'},
 A03:{page:'الرئيسية',section:'محلات قريبة منك',note:'قبل مجتمع النرجس'},
 A04:{page:'استكشف النرجس',section:'نتائج البحث',note:'أعلى نتائج البحث'},
 A05:{page:'استكشف النرجس',section:'نتائج البحث',note:'وسط نتائج البحث'},
 A06:{page:'العروض',section:'صفحة العروض',note:'داخل صفحة العروض'},
 A07:{page:'استكشف النرجس',section:'القسم المختار',note:'داخل صفحة القسم'},
 A08:{page:'تفاصيل النشاط أو المنتج',section:'التفاصيل',note:'داخل صفحة التفاصيل'},
 A09:{page:'مجتمع النرجس',section:'منشورات المجتمع',note:'داخل المجتمع'},
 A10:{page:'مين عنده؟',section:'طلبات الجيران',note:'داخل صفحة الطلبات'}
};
const statusLabel={pending:'مستني المراجعة',approved:'الإعلان شغال',rejected:'مرفوض',expired:'انتهى'};
const legacyPackage={plus:'باقة بلس',reach:'باقة الوصول',target:'باقة الاستهداف'};
const legacyGoal={reach:'زيادة الوصول',target:'استهداف الجمهور',awareness:'التعريف بالنشاط',visits:'زيادة الزيارات',sales:'زيادة الطلبات'};
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
function errorText(error){
 const value=String(error?.message||'');
 if(/NARGIS_ADS_READ_TIMEOUT/i.test(value))return 'استغرق تحميل بيانات الإعلان أكثر من 12 ثانية. بياناتك لم تتغير؛ اضغط إعادة المحاولة.';
 if(/NARGIS_AD_PRICE_TIMEOUT/i.test(value))return 'تأخر الخادم في حساب السعر. بياناتك محفوظة؛ أعد المحاولة.';
 if(/NARGIS_AD_SUBMIT_TIMEOUT/i.test(value))return 'انتهت مهلة إرسال الطلب. لم نمسح بياناتك؛ أعد المحاولة بنفس البيانات.';
 if(/wallet not configured/i.test(value))return 'رقم Vodafone Cash غير مضبوط من الإدارة؛ لا يمكن إرسال طلب مدفوع الآن.';
 if(/pricing not configured|placement unavailable|invalid placements/i.test(value))return 'سعر موضع واحد أو أكثر غير مضبوط من الإدارة؛ لا يمكن إرسال الطلب قبل تحديد الأسعار.';
 if(/invalid title/i.test(value))return 'اكتب عنوانًا من حرفين إلى 80 حرفًا.';
 if(/invalid duration/i.test(value))return 'مدة الإعلان يجب أن تكون من يوم إلى 90 يومًا.';
 if(/invalid creative/i.test(value))return 'صورة الإعلان غير صالحة أو حجمها بعد الضغط أكبر من الحد المسموح.';
 if(/invalid transfer proof/i.test(value))return 'ارفع صورة إثبات تحويل JPG أو PNG أو WebP.';
 if(/invalid transfer number/i.test(value))return 'راجع رقم الهاتف الذي تم التحويل منه.';
 if(/idempotency key reused/i.test(value))return 'توجد محاولة إرسال سابقة ببيانات مختلفة. حدّث حالة الطلب قبل إنشاء طلب جديد.';
 if(/business unavailable/i.test(value))return 'النشاط لم يعد مؤهلًا للإعلان. حدّث البيانات وحاول مرة أخرى.';
 if(/authentication|required|unauthorized|admin required/i.test(value))return 'انتهت الجلسة أو لا تملك صلاحية تنفيذ العملية. سجّل الدخول وحاول مرة أخرى.';
 if(/timeout|network|fetch/i.test(value))return 'الاتصال بالخدمة لم يكتمل. بياناتك ما زالت محفوظة؛ حاول مرة أخرى.';
 return window.nargisSafeUiErrorMessage?.(error,'تعذر إكمال العملية. راجع الحقول المحددة وحاول مرة أخرى.')||'تعذر إكمال العملية. راجع الحقول المحددة وحاول مرة أخرى.';
}
function errorField(error){
 const value=String(error?.message||'').toLowerCase();
 if(/invalid title/.test(value))return 'title';
 if(/business unavailable/.test(value))return 'business';
 if(/invalid duration/.test(value))return 'days';
 if(/invalid creative/.test(value))return 'creative';
 if(/invalid transfer proof/.test(value))return 'proof';
 if(/invalid transfer number/.test(value))return 'transfer';
 if(/placement|pricing/.test(value))return 'placements';
 if(/wallet/.test(value))return 'wallet';
 return 'general';
}
function canvasBlob(file,ratio,positionX=50,positionY=50,zoom=1){
 return createImageBitmap(file).then(bitmap=>new Promise((resolve,reject)=>{
  const width=1200,height=Math.round(1200/ratio),sourceRatio=bitmap.width/bitmap.height;
  let sw=bitmap.width,sh=bitmap.height;
  if(sourceRatio>ratio)sw=bitmap.height*ratio;else sh=bitmap.width/ratio;
  sw=Math.max(1,sw/clamp(zoom,1,3));sh=Math.max(1,sh/clamp(zoom,1,3));
  const sx=clamp((bitmap.width-sw)*positionX/100,0,bitmap.width-sw);
  const sy=clamp((bitmap.height-sh)*positionY/100,0,bitmap.height-sh);
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');if(!ctx){bitmap.close();reject(new Error('تعذر تجهيز الصورة'));return;}
  ctx.drawImage(bitmap,sx,sy,sw,sh,0,0,width,height);bitmap.close();
  canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('تعذر ضغط الصورة')),'image/webp',.86);
 }));
}
function canvasFitBlob(file){
 return createImageBitmap(file).then(bitmap=>new Promise((resolve,reject)=>{
  const scale=Math.min(1200/bitmap.width,1600/bitmap.height,1),width=Math.max(1,Math.round(bitmap.width*scale)),height=Math.max(1,Math.round(bitmap.height*scale));
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');if(!ctx){bitmap.close();reject(new Error('تعذر تجهيز إثبات التحويل'));return;}
  ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);ctx.drawImage(bitmap,0,0,width,height);bitmap.close();
  canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('تعذر ضغط إثبات التحويل')),'image/webp',.85);
 }));
}
function blobBase64(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.onerror=()=>reject(new Error('تعذر قراءة الصورة'));reader.readAsDataURL(blob);});}
function useCroppedPreview(file,x,y,zoom){
 const [preview,setPreview]=useState('');
 useEffect(()=>{let live=true,url='';if(!file){setPreview('');return()=>{};}canvasBlob(file,2.5,x,y,zoom).then(blob=>{if(!live)return;url=URL.createObjectURL(blob);setPreview(url)}).catch(()=>{if(live)setPreview('')});return()=>{live=false;if(url)URL.revokeObjectURL(url)}},[file,x,y,zoom]);
 return preview;
}
function FieldError({children,id}){return children?<small id={id} className="merchant-field-error" role="alert">{children}</small>:null;}
function FilePicker({id,label,accept,onChange,file,hint,error}) {
 return <div className="merchant-file-field">
  <span className="merchant-file-label">{label}</span>
  <label className="merchant-file-picker" htmlFor={id}><span className="merchant-file-icon" aria-hidden="true">＋</span><span><b>{file?.name||'اختيار صورة'}</b><small>{file?'تم اختيار الملف':hint}</small></span><span className="merchant-file-action">تصفح الملفات</span></label>
  <input id={id} className="merchant-file-native" type="file" accept={accept} onChange={onChange} aria-invalid={Boolean(error)} aria-describedby={error?id+'-error':undefined}/>
  <FieldError id={id+'-error'}>{error}</FieldError>
 </div>;
}
function PlacementPreview({placement,title,source}) {
 const context=contexts[placement]||contexts.A01;
 return <section className="merchant-ad-preview-wrap" aria-label="معاينة الإعلان في تطبيق السكان">
  <div className="merchant-ad-preview-heading"><div><small>معاينة مباشرة</small><b>{names[placement]||'موضع الإعلان'}</b><span>{context.note}</span></div><span className="merchant-ad-preview-chip">تطبيق السكان</span></div>
  <div className="merchant-ad-device">
   <div className="merchant-ad-device-screen" dir="rtl">
    <div className="merchant-ad-device-top"><span className="merchant-device-brand">النرجس</span><span>{context.page}</span><span aria-hidden="true">⋮</span></div>
    <div className="merchant-ad-device-context"><b>{context.section}</b><small>{context.note}</small></div>
    <section className="home-ad-section smart-ad-placement" data-placement={placement} aria-label="إعلان ممول">
     <div className="resident-section-head"><small>إعلان ممول</small></div>
     <div className="home-ad-frame"><CampaignCreative title={title||'عنوان إعلانك'} source={source||null} type="image/webp" preview emptyLabel={source?'جاري تجهيز المعاينة…':'ارفع صورة الإعلان لعرضها هنا'}/></div>
    </section>
    <div className="merchant-ad-device-foot"><span/><span/><span/></div>
   </div>
  </div>
  <small className="merchant-ad-preview-footnote">إطار الإعلان ومقاسه مأخوذان من مكوّن الإعلان الفعلي في تطبيق السكان. المعاينة لا تمثل إعلانًا منشورًا.</small>
 </section>;
}
function RequestCard({row}) {
 const status=statusLabel[row.status]||'طلب سابق';
 return <article className="panel merchant-ad-request-card">
  <div className="merchant-ad-request-heading"><strong>{row.title||'طلب إعلاني سابق'}</strong><span className={'merchant-ad-status '+row.status}>{status}</span></div>
  <p>{(row.placements||[]).map(id=>names[id]||'موضع إعلاني').join(' · ')}</p>
  <div className="merchant-ad-request-meta"><span>{row.duration_days} يوم</span><b>{money(row.total_amount)}</b><small>{new Date(row.created_at).toLocaleDateString('ar-EG')}</small></div>
  {row.status==='rejected'&&<p className="merchant-ad-reason">سبب الرفض: {row.rejection_reason||'لم يُذكر سبب.'}</p>}
  {row.status==='approved'&&<p className="merchant-ad-live">تم اعتماد الإعلان وتشغيله.</p>}
  {row.status==='expired'&&<p>انتهت مدة الإعلان.</p>}
 </article>;
}
function LegacyRequestCard({row}) {
 const packageLabel=legacyPackage[row.package_id]||'باقة سابقة';
 const goalLabel=legacyGoal[row.goal]||'هدف إعلاني سابق';
 const state=({pending:'قيد المراجعة',quoted:'تم إرسال عرض سعر',accepted:'تم قبول عرض السعر',linked:'مرتبط بحملة',rejected:'مرفوض',cancelled:'ملغي'}[row.status]||'طلب محفوظ');
 return <article className="panel merchant-ad-request-card merchant-ad-legacy-card">
  <div className="merchant-ad-request-heading"><strong>{row.title||'طلب إعلاني سابق'}</strong><span className="merchant-ad-status">{state}</span></div>
  <p>{packageLabel} · {goalLabel}</p>
  <div className="merchant-ad-request-meta"><span>{Number(row.preferred_days)||0} يوم</span><b>{row.quoted_price!=null?money(row.quoted_price):row.budget!=null?money(row.budget):'السعر غير محفوظ'}</b><small>{new Date(row.created_at).toLocaleDateString('ar-EG')}</small></div>
  {row.admin_message&&<p>{row.admin_message}</p>}
  <small className="merchant-ad-legacy-note">طلب محفوظ من النظام السابق؛ لا يؤثر على الطلبات الجديدة.</small>
 </article>;
}
const steps=[['بيانات الإعلان','النشاط والعنوان'],['الصورة والقص','ارفع واضبط الصورة'],['المواضع والمدة','اختر أماكن الظهور'],['المراجعة والدفع','راجع وأرسل الطلب']];
export default function MerchantAdsV2({ready}) {
 const [data,setData]=useState({state:'loading'}),[reload,setReload]=useState(0),[step,setStep]=useState(0);
 const [business,setBusiness]=useState(''),[title,setTitle]=useState(''),[placements,setPlacements]=useState([]),[days,setDays]=useState(7);
 const [creative,setCreative]=useState(null),[proof,setProof]=useState(null),[transfer,setTransfer]=useState('');
 const [cropX,setCropX]=useState(50),[cropY,setCropY]=useState(50),[zoom,setZoom]=useState(1);
 const [price,setPrice]=useState(null),[priceState,setPriceState]=useState('idle'),[busy,setBusy]=useState(false);
 const [errors,setErrors]=useState({}),[notice,setNotice]=useState(''),[priceRevision,setPriceRevision]=useState(0);
 const keyRef=useRef(''),dragRef=useRef(null);
 const creativePreview=useCroppedPreview(creative,cropX,cropY,zoom);
 const form=data.form||{},activePlacements=(form.placements||[]).filter(item=>item.enabled);
 const previewPlacement=placements[0]||activePlacements[0]?.id||'A01';
 const walletReady=typeof form.wallet_number==='string'&&form.wallet_number.trim().length>=6;
 const priceReady=priceState==='ready'&&Number(price?.total_amount)>0&&Array.isArray(price?.items)&&price.items.length===placements.length&&price.items.every(item=>Number(item.price_per_day)>0);
 const paymentReady=walletReady&&priceReady;
 const setFieldError=(field,message)=>setErrors(current=>({...current,[field]:message}));
 const clearFieldError=field=>setErrors(current=>{const next={...current};delete next[field];return next;});
 const touch=()=>{keyRef.current='';setNotice('');};
 useEffect(()=>{
  if(!ready)return;let live=true;const controller=new AbortController();setData({state:'loading'});
  window.nargisMerchantAdsV2Read(false,{signal:controller.signal}).then(value=>{if(live){setData(value);if(value.businesses?.[0])setBusiness(current=>current||value.businesses[0].id);}})
   .catch(error=>{if(live&&error?.name!=='AbortError')setData({state:'error',message:errorText(error)});});
  return()=>{live=false;controller.abort()};
 },[ready,reload]);
 useEffect(()=>{
  if(!placements.length){setPrice(null);setPriceState('idle');clearFieldError('placements');clearFieldError('price');return;}
  let live=true;setPriceState('loading');setPrice(null);clearFieldError('price');
  window.nargisMerchantAdsV2Price(placements,days).then(value=>{
   if(!live)return;setPrice(value);
   const valid=Number(value?.total_amount)>0&&Array.isArray(value?.items)&&value.items.length===placements.length&&value.items.every(item=>Number(item.price_per_day)>0);
   setPriceState(valid?'ready':'unconfigured');
   if(!valid)setFieldError('placements','الإدارة لم تحدد سعرًا يوميًا لكل المواضع المختارة؛ لن نسمح بإرسال طلب مدفوع.');
   else clearFieldError('placements');clearFieldError('price');
  }).catch(error=>{if(live){setPrice(null);setPriceState('error');setFieldError('price',errorText(error));}});
  return()=>{live=false};
 },[placements.join('|'),days,priceRevision,reload]);
 const toggle=id=>{touch();clearFieldError('placements');setPlacements(current=>current.includes(id)?current.filter(x=>x!==id):[...current,id]);};
 function chooseImage(event,kind) {
  const file=event.target.files?.[0]||null;touch();clearFieldError(kind);
  if(file&&(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)){
   event.target.value='';setFieldError(kind,'ارفع صورة JPG أو PNG أو WebP بحجم لا يتجاوز 8 ميجابايت.');return;
  }
  if(kind==='creative'){setCreative(file);setCropX(50);setCropY(50);setZoom(1);}else setProof(file);
 }
 function validate(target) {
  const next={};
  if(target>=0){if(!business)next.business='اختار النشاط الذي سيظهر إعلانه.';if(title.trim().length<2||title.trim().length>80)next.title='اكتب عنوانًا من حرفين إلى 80 حرفًا.';}
  if(target>=1&&!creative)next.creative='ارفع صورة الإعلان أولًا.';
  if(target>=2){if(!placements.length)next.placements='اختار موضعًا واحدًا على الأقل.';if(!Number.isInteger(Number(days))||Number(days)<1||Number(days)>90)next.days='المدة من يوم إلى 90 يومًا.';}
  if(target>=3){
   if(!walletReady)next.wallet='رقم Vodafone Cash غير متاح؛ اطلب من الإدارة ضبطه قبل الدفع.';
   if(!priceReady)next.price='السعر اليومي غير مكتمل؛ لا يمكن تأكيد إجمالي الطلب.';
   if(!transfer.trim()||transfer.trim().length<6)next.transfer='اكتب رقم الهاتف الذي حوّلت منه (6 أرقام على الأقل).';
   if(!proof)next.proof='ارفع صورة إثبات التحويل.';
  }
  setErrors(next);
  return Object.keys(next)[0]||'';
 }
 function nextStep(){const invalid=validate(step);if(!invalid){setStep(current=>Math.min(3,current+1));setNotice('');}}
 function previousStep(){setStep(current=>Math.max(0,current-1));setNotice('');}
 function updateCropFromPointer(event) {
  if(!dragRef.current)return;const bounds=event.currentTarget.querySelector('.home-ad-frame')?.getBoundingClientRect()||event.currentTarget.getBoundingClientRect(),drag=dragRef.current;
  const dx=event.clientX-drag.clientX,dy=event.clientY-drag.clientY;
  if(dx||dy)touch();setCropX(clamp(drag.x-dx/bounds.width*100,0,100));setCropY(clamp(drag.y-dy/bounds.height*100,0,100));
 }
 async function submit(event) {
  event.preventDefault();if(busy)return;
  const invalid=validate(3);if(invalid){if(invalid==='business'||invalid==='title')setStep(0);else if(invalid==='creative')setStep(1);else if(invalid==='placements'||invalid==='days')setStep(2);else setStep(3);return;}
  if(!paymentReady){setFieldError('wallet',!walletReady?'رقم Vodafone Cash غير متاح؛ لا يمكن الدفع.':'الأسعار اليومية غير مكتملة؛ لا يمكن الدفع.');return;}
  if(!keyRef.current)keyRef.current=crypto.randomUUID();
  setBusy(true);setNotice('');
  try {
   const [creativeBlob,proofBlob]=await Promise.all([canvasBlob(creative,2.5,cropX,cropY,zoom),canvasFitBlob(proof)]);
   const [creativeB64,proofB64]=await Promise.all([blobBase64(creativeBlob),blobBase64(proofBlob)]);
   await window.nargisMerchantAdsV2Create({business_id:business,idempotency_key:keyRef.current,title:title.trim(),placements,duration_days:Number(days),creative_type:'image/webp',creative_b64:creativeB64,transfer_number:transfer.trim(),proof_type:'image/webp',proof_b64:proofB64});
   keyRef.current='';setTitle('');setPlacements([]);setCreative(null);setProof(null);setTransfer('');setCropX(50);setCropY(50);setZoom(1);setErrors({});setStep(0);setNotice('تم استلام طلب الإعلان وإرساله للمراجعة.');setReload(value=>value+1);
  } catch(error) {
   const field=errorField(error),message=errorText(error);
   if(field==='general')setErrors(current=>({...current,general:message}));
   else setFieldError(field,message);
   if(field==='business'||field==='title')setStep(0);
   else if(field==='creative')setStep(1);
   else if(field==='placements'||field==='days'||field==='price')setStep(2);
   else setStep(3);
  } finally {setBusy(false);}
 }
 if(data.state==='loading')return <main className="smart-page merchant-ads-v2"><section className="panel" role="status">جاري تحميل بيانات الترويج…</section></main>;
 if(data.state==='error')return <main className="smart-page merchant-ads-v2"><section className="panel" role="alert"><h1>تعذر تحميل بيانات الترويج</h1><p>{data.message}</p><button className="btn secondary" type="button" onClick={()=>setReload(x=>x+1)}>إعادة المحاولة</button></section></main>;
 if(data.state==='signed-out')return <main className="smart-page merchant-ads-v2"><section className="panel" role="alert"><h1>سجّل الدخول أولًا</h1><p>سجّل الدخول إلى حساب النشاط حتى نعرض بياناته وطلبات الترويج.</p><a className="btn" href="#account">تسجيل الدخول</a></section></main>;
 return <main className="smart-page merchant-ads-v2" dir="rtl">
  <header className="merchant-ads-v2-head"><a className="form-back" href="#mine">‹ رجوع</a><small>إعلانات النرجس</small><h1>روّج لنشاطك</h1><p>خطوات واضحة من تجهيز الإعلان إلى مراجعة الطلب وإثبات التحويل.</p><button className="btn secondary merchant-ads-refresh" type="button" onClick={()=>setReload(x=>x+1)}>تحديث الطلبات</button></header>
  <nav className="merchant-ads-stepper" aria-label="خطوات طلب الإعلان">
   {steps.map((item,index)=><button type="button" key={item[0]} className={'merchant-ads-step'+(step===index?' active':step>index?' done':'')} onClick={()=>{if(index<step)setStep(index);else if(index===step+1)nextStep();}} aria-current={step===index?'step':undefined}><span>{step>index?'✓':index+1}</span><b>{item[0]}</b></button>)}
  </nav>
  <form className="panel merchant-ads-v2-form" onSubmit={submit} noValidate>
   {step===0&&<section className="merchant-wizard-panel">
    <div className="merchant-wizard-title"><small>الخطوة 1 من 4</small><h2>النشاط والعنوان</h2><p>حدد النشاط واكتب عنوانًا قصيرًا يظهر مع صورتك داخل تطبيق السكان.</p></div>
    <label className="field">النشاط<select required aria-invalid={Boolean(errors.business)} value={business} onChange={event=>{touch();setBusiness(event.target.value);clearFieldError('business')}}><option value="">اختار نشاطك</option>{(data.businesses||[]).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select><FieldError>{errors.business}</FieldError></label>
    <label className="field">عنوان الإعلان<input required aria-invalid={Boolean(errors.title)} minLength="2" maxLength="80" value={title} onChange={event=>{touch();setTitle(event.target.value);clearFieldError('title')}} placeholder="عنوان واضح يعبّر عن المنتج أو الخدمة"/><FieldError>{errors.title}</FieldError><small>من حرفين إلى 80 حرفًا.</small></label>
   </section>}
   {step===1&&<section className="merchant-wizard-panel">
    <div className="merchant-wizard-title"><small>الخطوة 2 من 4</small><h2>الصورة والقص</h2><p>ارفع الصورة أولًا، ثم اسحبها داخل الإطار أو استخدم التكبير لضبط الجزء الظاهر.</p></div>
    <FilePicker id="merchant-ad-creative" label="صورة الإعلان" accept="image/jpeg,image/png,image/webp" file={creative} hint="JPG أو PNG أو WebP — حتى 8 ميجابايت" error={errors.creative} onChange={event=>chooseImage(event,'creative')}/>
    {creative&&<div className="merchant-ad-crop-tools">
     <div className="merchant-ad-crop-stage" onPointerDown={event=>{dragRef.current={clientX:event.clientX,clientY:event.clientY,x:cropX,y:cropY};event.currentTarget.setPointerCapture?.(event.pointerId)}} onPointerMove={updateCropFromPointer} onPointerUp={()=>{dragRef.current=null}} onPointerCancel={()=>{dragRef.current=null}}><PlacementPreview placement={previewPlacement} title={title} source={creativePreview}/></div>
     <label className="field merchant-zoom-control"><span>تكبير الصورة <b>{zoom.toFixed(1)}×</b></span><input type="range" min="1" max="3" step=".1" value={zoom} onChange={event=>{touch();setZoom(Number(event.target.value))}}/></label>
     <div className="merchant-crop-hint">اسحب المعاينة لتحريك الصورة. التكبير لا يغيّر إطار الإعلان.</div>
    </div>}
   </section>}
   {step===2&&<section className="merchant-wizard-panel">
    <div className="merchant-wizard-title"><small>الخطوة 3 من 4</small><h2>المواضع والمدة</h2><p>اختار المواضع المطلوبة. السعر اليومي ظاهر بجوار كل موضع، والمعاينة واحدة وتتغير مع اختيارك.</p></div>
    <div className="merchant-ad-placement-list">{activePlacements.length?activePlacements.map(item=><label key={item.id} className={'merchant-ad-placement'+(placements.includes(item.id)?' selected':'')}><input type="checkbox" checked={placements.includes(item.id)} onChange={()=>toggle(item.id)}/><span className="merchant-placement-copy"><b>{item.name||names[item.id]}</b><small>{Number(item.price_per_day)>0?money(item.price_per_day)+' / يوم':'السعر اليومي غير محدد من الإدارة'}</small></span>{placements.includes(item.id)&&<span className="merchant-placement-check" aria-hidden="true">✓</span>}</label>):<p className="merchant-ads-hint">لا توجد مواضع مفعّلة حاليًا.</p>}</div>
    <FieldError>{errors.placements}</FieldError>
    <label className="field merchant-duration-field">مدة الإعلان بالأيام<input type="number" min="1" max="90" required value={days} onChange={event=>{touch();setDays(clamp(Number(event.target.value)||1,1,90));clearFieldError('days')}}/><small>من يوم إلى 90 يومًا.</small><FieldError>{errors.days}</FieldError></label>
    {placements.length>0&&<div className="merchant-ad-price-status" role="status">{priceState==='loading'?'بنحسب الإجمالي من أسعار الإدارة…':priceState==='ready'?'تم تأكيد الأسعار من الخادم.':priceState==='unconfigured'?'لا يمكن حساب إجمالي صحيح: سعر يومي واحد أو أكثر غير محدد من الإدارة.':priceState==='error'?(errors.price||'تعذر الاتصال بخدمة التسعير.'):'اختر موضعًا لحساب الإجمالي.'}<button type="button" className="btn secondary" onClick={()=>setPriceRevision(value=>value+1)} disabled={priceState==='loading'}>إعادة الحساب</button></div>}
    {errors.price&&<FieldError>{errors.price}</FieldError>}
    {placements.length>0&&<PlacementPreview placement={previewPlacement} title={title} source={creativePreview}/>}
   </section>}
   {step===3&&<section className="merchant-wizard-panel">
    <div className="merchant-wizard-title"><small>الخطوة 4 من 4</small><h2>المراجعة والدفع</h2><p>راجع بيانات الإعلان، ثم حوّل المبلغ إلى محفظة النرجس وارفع إثبات التحويل.</p></div>
    <div className="merchant-ad-review"><div><small>النشاط</small><b>{(data.businesses||[]).find(item=>item.id===business)?.name||'—'}</b></div><div><small>العنوان</small><b>{title||'—'}</b></div><div><small>المواضع</small><b>{placements.map(id=>names[id]).join('، ')||'—'}</b></div><div><small>المدة</small><b>{days} أيام</b></div></div>
    <div className={'merchant-wallet'+(!walletReady?' unavailable':'')}><div><small>Vodafone Cash — رقم التحويل</small><strong dir="ltr">{walletReady?form.wallet_number:'رقم المحفظة غير متاح'}</strong>{!walletReady&&<small className="merchant-wallet-error">الإدارة لم تضف رقم المحفظة بعد. لا تحوّل أي مبلغ ولا يمكن إرسال الطلب.</small>}</div><button type="button" className="btn secondary" disabled={!walletReady} onClick={()=>navigator.clipboard?.writeText(form.wallet_number).then(()=>setNotice('تم نسخ رقم المحفظة.')).catch(()=>setNotice('تعذر النسخ تلقائيًا؛ انسخ الرقم يدويًا.'))}>نسخ الرقم</button></div>
    <FieldError>{errors.wallet}</FieldError><FieldError>{errors.price}</FieldError>
    <label className="field">رقم المحوّل<input required aria-invalid={Boolean(errors.transfer)} inputMode="tel" maxLength="30" value={transfer} onChange={event=>{touch();setTransfer(event.target.value);clearFieldError('transfer')}} placeholder="رقم الهاتف الذي تم التحويل منه"/><FieldError>{errors.transfer}</FieldError></label>
    <FilePicker id="merchant-ad-proof" label="صورة إثبات التحويل" accept="image/jpeg,image/png,image/webp" file={proof} hint="JPG أو PNG أو WebP — الصورة لا تظهر للزوار" error={errors.proof} onChange={event=>chooseImage(event,'proof')}/>
    {proof&&<p className="merchant-proof-selected">تم اختيار الإثبات: {proof.name}</p>}
    {!priceReady&&<p className="merchant-payment-block" role="alert">لن يمكن إرسال الطلب قبل أن تضبط الإدارة سعرًا يوميًا لكل موضع مختار.</p>}
    {!walletReady&&<p className="merchant-payment-block" role="alert">لن يمكن إرسال الطلب قبل إضافة رقم Vodafone Cash من الإدارة.</p>}
    {errors.general&&<p className="merchant-ads-message" role="alert">{errors.general}</p>}
   </section>}
   <div className="merchant-wizard-actions">
    {step>0&&<button type="button" className="btn secondary" onClick={previousStep} disabled={busy}>السابق</button>}
    {step<3?<button type="button" className="btn" onClick={nextStep}>التالي</button>:<button className="btn merchant-ad-submit" type="submit" disabled={busy||!paymentReady||!proof||transfer.trim().length<6}>{busy?'جاري إرسال الطلب…':'إرسال طلب الإعلان'}</button>}
   </div>
  </form>
  <div className="merchant-ads-sticky-total" aria-live="polite"><div><small>الإجمالي · {days} أيام</small><strong>{priceReady?money(price.total_amount):priceState==='loading'?'جاري الحساب…':priceState==='unconfigured'?'السعر غير مكتمل':placements.length?'غير متاح حاليًا':'اختار موضعًا'}</strong></div><span>{placements.length} مواضع مختارة</span></div>
  {notice&&<p className="merchant-ads-message" role="status">{notice}</p>}
  <section className="merchant-ads-history"><h2>طلباتك السابقة</h2>{(data.requests||[]).length?data.requests.map(row=><RequestCard key={row.id} row={row}/>):<section className="panel">لسه مفيش طلبات إعلانية جديدة.</section>}{(data.legacyRequests||[]).length>0&&<><h3>طلبات محفوظة من النظام السابق</h3>{data.legacyRequests.map(row=><LegacyRequestCard key={'legacy-'+row.id} row={row}/>)}</>}</section>
 </main>;
}
