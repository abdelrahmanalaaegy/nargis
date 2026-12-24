import React,{useEffect,useRef,useState} from 'react';
import {PlacementPreview as ResidentPlacementPreview} from './ads-preview.jsx';
import {CampaignCreative} from './smart-ads-ui.jsx';
import './merchant-ads-v2.css';

const money=value=>new Intl.NumberFormat('ar-EG',{maximumFractionDigits:2}).format(Number(value||0))+' ج.م';
const names={A01:'أعلى الرئيسية',A02:'بعد الأقسام',A03:'قبل مجتمع النرجس',A04:'أعلى نتائج البحث',A05:'وسط نتائج البحث',A06:'صفحة العروض',A07:'داخل الأقسام',A08:'تفاصيل النشاط أو المنتج',A09:'مجتمع النرجس',A10:'مين عنده؟'};
const statusLabel={pending:'مستني المراجعة',approved:'الإعلان شغال',rejected:'مرفوض',expired:'انتهى',cancelled:'ملغي'};
const placementDetails={A01:'ظهور بارز في أعلى الصفحة الرئيسية للوصول الواسع.',A02:'ظهور بعد أقسام التطبيق أثناء تصفح السكان.',A03:'ظهور قبل مجتمع النرجس لجذب الانتباه أثناء التصفح.',A04:'ظهور أعلى نتائج البحث عندما يبحث السكان عن نشاط أو منتج مناسب.',A05:'ظهور داخل نتائج البحث للوصول لمن يكمل التصفح والمقارنة.',A06:'ظهور داخل صفحة العروض؛ الاختيار الأساسي للعروض والخصومات.',A07:'ظهور داخل تصفح الأقسام للوصول لجمهور مهتم بالفئة.',A08:'ظهور داخل تفاصيل النشاط أو المنتج لمن يريد معلومات أكثر.',A09:'ظهور داخل مجتمع النرجس لبناء الوعي والتفاعل المحلي.',A10:'ظهور في مساحة مين عنده؟ للوصول لمن لديه احتياج أو طلب مرتبط بخدمتك.'};
const adKinds=[{id:'brand',label:'تعريف بالبراند',description:'عرّف السكان بنشاطك واسمك وخدماتك.'},{id:'product',label:'منتج معين',description:'وجّه المهتمين لمنتج أو مجموعة منتجات.'},{id:'offer',label:'عرض أو خصم',description:'خلّي العرض ظاهر في الأماكن المخصصة للعروض.'},{id:'service',label:'خدمة',description:'وصل خدمتك للناس وقت البحث أو الاحتياج.'}];
const placementAdvice={brand:{primary:['A01','A02','A03','A09'],secondary:['A04','A05'],reason:'الهدف هو زيادة معرفة السكان بنشاطك وبناء حضور مستمر.'},product:{primary:['A04','A05','A07','A08'],secondary:['A01'],reason:'المنتج يحتاج الظهور عند البحث والتصفح وداخل تفاصيل النشاط أو المنتج.'},offer:{primary:['A06'],secondary:['A01','A04','A05'],reason:'العروض مكانها الأساسي صفحة العروض، ويمكن دعمها بظهور إضافي في الرئيسية أو البحث.'},service:{primary:['A04','A05','A07','A08','A10'],secondary:['A01','A09'],reason:'الخدمات تظهر أفضل عندما يبحث السكان عنها أو يطلبون خدمة مرتبطة بها.'}};
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
function errorText(error){
 const value=String(error?.message||'');
 if(/NARGIS_ADS_READ_TIMEOUT/i.test(value))return 'استغرق تحميل بيانات الإعلان أكثر من 12 ثانية. بياناتك لم تتغير؛ اضغط إعادة المحاولة.';
 if(/NARGIS_AD_PRICE_TIMEOUT/i.test(value))return 'تأخر الخادم في حساب السعر. اختياراتك محفوظة؛ غيّر اختيارًا أو المدة لإعادة الحساب تلقائيًا.';
 if(/NARGIS_AD_SUBMIT_TIMEOUT/i.test(value))return 'انتهت مهلة إرسال الطلب. لم نمسح بياناتك؛ أعد المحاولة بنفس البيانات.';
 if(/wallet not configured/i.test(value))return 'رقم Vodafone Cash غير مضبوط من الإدارة؛ لا يمكن إرسال طلب مدفوع الآن.';
 if(/invalid quote request/i.test(value))return 'راجع مدة الإعلان وعدد المواضع المختارة؛ يجب اختيار موضع واحد على الأقل ومدة من يوم إلى 90 يومًا.';
 if(/duplicate placement/i.test(value))return 'تم إرسال موضع مكرر للحساب. أزل التكرار وحاول مرة أخرى.';
 if(/exclusive placement unavailable/i.test(value))return 'الموضع الحصري لم يعد متاحًا في المدة المختارة. اختار موضعًا آخر أو غيّر المدة؛ لم يتم إرسال طلب جديد.';
 if(/pricing not configured|placement unavailable|invalid placements/i.test(value))return 'سعر موضع واحد أو أكثر غير مضبوط أو أن الموضع لم يعد متاحًا. حدّث المواضع وحاول مرة أخرى.';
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
function canvasBlob(file,ratio,positionX=50,positionY=50){
 return createImageBitmap(file).then(bitmap=>new Promise((resolve,reject)=>{
  const width=1200,height=Math.round(1200/ratio),sourceRatio=bitmap.width/bitmap.height;
  let sw=bitmap.width,sh=bitmap.height;
  if(sourceRatio>ratio)sw=bitmap.height*ratio;else sh=bitmap.width/ratio;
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
function useCroppedPreview(file,x,y){
 const [preview,setPreview]=useState('');
 useEffect(()=>{let live=true,url='';if(!file){setPreview('');return()=>{};}canvasBlob(file,2.5,x,y).then(blob=>{if(!live)return;url=URL.createObjectURL(blob);setPreview(url)}).catch(()=>{if(live)setPreview('')});return()=>{live=false;if(url)URL.revokeObjectURL(url)}},[file,x,y]);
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
function MerchantPlacementPreview({placement,title,source,businessName,businessId}) {
 return <div className="merchant-live-preview">
  <ResidentPlacementPreview placement={placement} row={{title:title||'عنوان إعلانك',target_kind:'business',business_id:businessId}} source={source||null} type="image/webp" target={businessName||'صفحة النشاط'} showContextInput={false}/>
 </div>;
}
function RequestCard({row,onChanged}) {
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const status=row.campaign_status==='cancelled'?'ملغي نهائيًا':row.campaign_status==='paused'?'موقوف مؤقتًا':statusLabel[row.status]||'طلب سابق';
 const reservationExpired=row.reservation_expires_at&&new Date(row.reservation_expires_at).getTime()<=Date.now();
 const canCancelRequest=row.status==='pending';
 const canCancelCampaign=row.status==='approved'&&row.campaign_id&&['active','paused'].includes(row.campaign_status);
 async function cancel(){
  if(busy)return;
  const campaign=!!canCancelCampaign;
  if(!window.confirm(campaign?'إلغاء الحملة نهائيًا؟ ستختفي من التطبيق ولن يمكن تشغيلها مرة أخرى.':'إلغاء طلب الإعلان قبل المراجعة؟'))return;
  const reason=window.prompt('سبب الإلغاء (اختياري):','');
  if(reason===null)return;
  setBusy(true);setMessage('');
  try{
   if(campaign)await window.nargisMerchantAdsV2CancelCampaign(row.campaign_id,reason);
   else await window.nargisMerchantAdsV2CancelRequest(row.id,reason);
   setMessage(campaign?'تم إلغاء الحملة نهائيًا.':'تم إلغاء طلب الإعلان.');
   onChanged?.();
  }catch(error){setMessage(errorText(error));}
  finally{setBusy(false);}
 }
 return <article className="panel merchant-ad-request-card">
  <div className="merchant-ad-request-heading"><strong>{row.title||'طلب إعلاني سابق'}</strong><span className={'merchant-ad-status '+row.status}>{status}</span></div>
  <p>نوع الإعلان: {adKinds.find(item=>item.id===row.ad_kind)?.label||'غير محدد'} · {(row.placements||[]).map(id=>names[id]||'موضع إعلاني').join(' · ')}</p>
  <div className="merchant-ad-request-meta"><span>{row.duration_days} يوم</span><b>{money(row.total_amount)}</b><small>{new Date(row.created_at).toLocaleDateString('ar-EG')}</small></div>
  {row.status==='pending'&&row.reservation_expires_at&&<p role="status">{reservationExpired?'انتهى الحجز المؤقت للمكان؛ طلبك ما زال قيد المراجعة، لكن المكان لم يعد محجوزًا لك.':'المكان محجوز مؤقتًا لطلبك حتى '+new Date(row.reservation_expires_at).toLocaleString('ar-EG')+'.'}</p>}
  {row.status==='rejected'&&<p className="merchant-ad-reason">سبب الرفض: {row.rejection_reason||'لم يُذكر سبب.'}</p>}
  {row.status==='approved'&&row.campaign_status==='active'&&<p className="merchant-ad-live">تم اعتماد الإعلان وتشغيله.</p>}
  {row.campaign_status==='paused'&&<p className="merchant-ad-reason">الحملة موقوفة مؤقتًا من الإدارة. {row.campaign_pause_reason?'السبب: '+row.campaign_pause_reason:''}</p>}
  {(row.status==='cancelled'||row.campaign_status==='cancelled')&&<p className="merchant-ad-reason">تم الإلغاء نهائيًا. {row.cancellation_reason||row.campaign_cancellation_reason?'السبب: '+(row.cancellation_reason||row.campaign_cancellation_reason):''}</p>}
  {row.status==='expired'&&<p>انتهت مدة الإعلان.</p>}
  {(canCancelRequest||canCancelCampaign)&&<button type="button" className="btn secondary" disabled={busy} onClick={cancel}>{busy?'جارٍ الإلغاء…':canCancelCampaign?'إلغاء الحملة نهائيًا':'إلغاء طلب الإعلان'}</button>}
  {message&&<p className="merchant-ads-message" role="status">{message}</p>}
 </article>;
}
const steps=[['بيانات الإعلان','النشاط والعنوان'],['الصورة والقص','ارفع واضبط الصورة'],['أماكن الترويج','اختر موضعًا مناسبًا'],['المراجعة والدفع','راجع وأرسل الطلب']];
export default function MerchantAdsV2({ready}) {
 const [data,setData]=useState({state:'loading'}),[reload,setReload]=useState(0),[step,setStep]=useState(0),[previewPlacement,setPreviewPlacement]=useState('A01'),[showSecondaryPlacements,setShowSecondaryPlacements]=useState(false);
 const [adKind,setAdKind]=useState('brand');
 const [business,setBusiness]=useState(''),[title,setTitle]=useState(''),[placements,setPlacements]=useState([]),[days,setDays]=useState(7);
 const [creative,setCreative]=useState(null),[proof,setProof]=useState(null),[transfer,setTransfer]=useState('');
 const [cropX,setCropX]=useState(50),[cropY,setCropY]=useState(50);
 const [price,setPrice]=useState(null),[priceState,setPriceState]=useState('idle'),[busy,setBusy]=useState(false);
 const [errors,setErrors]=useState({}),[notice,setNotice]=useState('');
 const keyRef=useRef(''),dragRef=useRef(null),priceRequestRef=useRef(0);
 const creativePreview=useCroppedPreview(creative,cropX,cropY);
 const form=data.form||{},activePlacements=(form.placements||[]).filter(item=>item.enabled);
 const advice=placementAdvice[adKind]||placementAdvice.brand;
 const placementOrder=[...advice.primary,...advice.secondary];
 const relevantPlacements=placementOrder.map(id=>activePlacements.find(item=>item.id===id)).filter(Boolean);
 const primaryPlacements=relevantPlacements.filter(item=>advice.primary.includes(item.id));
 const secondaryPlacements=relevantPlacements.filter(item=>advice.secondary.includes(item.id));
 const visiblePreviewPlacement=relevantPlacements.some(item=>item.id===previewPlacement)?previewPlacement:placements.find(id=>relevantPlacements.some(item=>item.id===id))||relevantPlacements[0]?.id||'A01';
 const previewPlacementConfig=activePlacements.find(item=>item.id===visiblePreviewPlacement);
 const walletReady=typeof form.wallet_number==='string'&&form.wallet_number.trim().length>=6;
 const priceReady=priceState==='ready'&&price?.available!==false&&Number(price?.total_amount)>0&&Array.isArray(price?.items)&&price.items.length===placements.length&&price.items.every(item=>Number(item.price_per_day)>0);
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
  const requestId=++priceRequestRef.current;
  if(!placements.length){setPrice(null);setPriceState('idle');clearFieldError('placements');clearFieldError('price');return;}
  let live=true;setPriceState('loading');setPrice(null);clearFieldError('price');
  const timer=setTimeout(()=>{
   window.nargisMerchantAdsV2Price(placements,days).then(value=>{
    if(!live||requestId!==priceRequestRef.current)return;setPrice(value);
    const valid=value?.available!==false&&Number(value?.total_amount)>0&&Array.isArray(value?.items)&&value.items.length===placements.length&&value.items.every(item=>Number(item.price_per_day)>0);
    setPriceState(value?.available===false?'conflict':valid?'ready':'unconfigured');
    if(!valid)setFieldError('placements','تعذر تكوين سعر كامل للمواضع المختارة. راجع إتاحة المواضع وأسعارها في الإدارة.');
    else clearFieldError('placements');clearFieldError('price');
   }).catch(error=>{if(live&&requestId===priceRequestRef.current){setPrice(null);setPriceState('error');setFieldError('price',errorText(error));}});
  },180);
  return()=>{live=false;clearTimeout(timer)};
 },[placements.join('|'),days,reload]);
 const toggle=id=>{touch();clearFieldError('placements');const next=placements.includes(id)?placements.filter(x=>x!==id):[...placements,id];setPlacements(next);setPreviewPlacement(id);};
 const changeAdKind=id=>{if(!placementAdvice[id])return;touch();setAdKind(id);setPlacements([]);setPreviewPlacement(placementAdvice[id].primary[0]);setShowSecondaryPlacements(false);clearFieldError('placements');clearFieldError('price');};
 function chooseImage(event,kind) {
  const file=event.target.files?.[0]||null;touch();clearFieldError(kind);
  if(file&&(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)){
   event.target.value='';setFieldError(kind,'ارفع صورة JPG أو PNG أو WebP بحجم لا يتجاوز 8 ميجابايت.');return;
  }
  if(kind==='creative'){setCreative(file);setCropX(50);setCropY(50);}else setProof(file);
 }
 function validate(target) {
  const next={};
  if(target>=0){if(!business)next.business='اختار النشاط الذي سيظهر إعلانه.';if(title.trim().length<2||title.trim().length>80)next.title='اكتب عنوانًا من حرفين إلى 80 حرفًا.';}
  if(target>=1&&!creative)next.creative='ارفع صورة الإعلان أولًا.';
  if(target>=2){if(!placements.length)next.placements='اختار موضعًا واحدًا على الأقل.';if(placements.some(id=>!relevantPlacements.some(item=>item.id===id)))next.placements='يوجد موضع لا يناسب نوع الإعلان الحالي؛ أعد اختياره من المواضع المقترحة.';if(!Number.isInteger(Number(days))||Number(days)<1||Number(days)>90)next.days='المدة من يوم إلى 90 يومًا.';}
  if(target>=3){
   if(!walletReady)next.wallet='رقم Vodafone Cash غير متاح؛ اطلب من الإدارة ضبطه قبل الدفع.';
   if(!priceReady)next.price=priceState==='conflict'?'الموضع الحصري لم يعد متاحًا في المدة المختارة. ارجع واختر موضعًا آخر أو مدة مختلفة.':'السعر اليومي غير مكتمل؛ لا يمكن تأكيد إجمالي الطلب.';
   if(!transfer.trim()||transfer.trim().length<6)next.transfer='اكتب رقم الهاتف الذي حوّلت منه (6 أرقام على الأقل).';
   if(!proof)next.proof='ارفع صورة إثبات التحويل.';
  }
  setErrors(next);
  return Object.keys(next)[0]||'';
 }
 function nextStep(){const invalid=validate(step);if(!invalid){setStep(current=>Math.min(3,current+1));setNotice('');}}
 function previousStep(){setStep(current=>Math.max(0,current-1));setNotice('');}
 function updateCropFromPointer(event) {
  if(!dragRef.current)return;const bounds=dragRef.current.frameBounds,drag=dragRef.current;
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
   const [creativeBlob,proofBlob]=await Promise.all([canvasBlob(creative,2.5,cropX,cropY),canvasFitBlob(proof)]);
   const [creativeB64,proofB64]=await Promise.all([blobBase64(creativeBlob),blobBase64(proofBlob)]);
   await window.nargisMerchantAdsV2Create({business_id:business,idempotency_key:keyRef.current,title:title.trim(),ad_kind:adKind,placements,duration_days:Number(days),creative_type:'image/webp',creative_b64:creativeB64,transfer_number:transfer.trim(),proof_type:'image/webp',proof_b64:proofB64});
   keyRef.current='';setTitle('');setAdKind('brand');setPlacements([]);setCreative(null);setProof(null);setTransfer('');setCropX(50);setCropY(50);setErrors({});setStep(0);setNotice('تم استلام طلب الإعلان وإرساله للمراجعة.');setReload(value=>value+1);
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
  <header className="merchant-ads-v2-head"><a className="form-back" href="#mine">‹ رجوع</a><small>إعلانات النرجس</small><h1>إنشاء إعلان ممول</h1><p>جهّز صورة إعلانك، وحدد أماكن ظهوره، وراجع التكلفة قبل الدفع.</p><button className="btn secondary merchant-ads-refresh" type="button" onClick={()=>setReload(x=>x+1)}>تحديث الطلبات</button></header>
  <nav className="merchant-ads-stepper" aria-label="خطوات طلب الإعلان">
   {steps.map((item,index)=><button type="button" key={item[0]} className={'merchant-ads-step'+(step===index?' active':step>index?' done':'')} onClick={()=>{if(index<step)setStep(index);else if(index===step+1)nextStep();}} aria-current={step===index?'step':undefined}><span>{step>index?'✓':index+1}</span><b>{item[0]}</b></button>)}
  </nav>
  <form className="panel merchant-ads-v2-form" onSubmit={submit} noValidate>
   {step===0&&<section className="merchant-wizard-panel">
    <div className="merchant-wizard-title"><small>الخطوة 1 من 4</small><h2>النشاط والعنوان</h2><p>حدد النشاط واكتب عنوانًا قصيرًا يظهر مع صورتك داخل تطبيق السكان.</p></div>
    <label className="field">النشاط<select required aria-invalid={Boolean(errors.business)} value={business} onChange={event=>{touch();setBusiness(event.target.value);clearFieldError('business')}}><option value="">اختار نشاطك</option>{(data.businesses||[]).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select><FieldError>{errors.business}</FieldError></label>
    <div className="merchant-ad-kind-picker"><b>إيه نوع الإعلان اللي بتعمله؟</b><p>اختيارك بيساعدنا نرشح لك أماكن ظهور مناسبة بدل ما تختار عشوائيًا.</p><div>{adKinds.map(item=><button type="button" key={item.id} className={adKind===item.id?'active':''} aria-pressed={adKind===item.id} onClick={()=>changeAdKind(item.id)}><strong>{item.label}</strong><small>{item.description}</small></button>)}</div></div>
    <label className="field">عنوان الإعلان الممول<input required aria-invalid={Boolean(errors.title)} minLength="2" maxLength="80" value={title} onChange={event=>{touch();setTitle(event.target.value);clearFieldError('title')}} placeholder="عنوان واضح يعبّر عن المنتج أو الخدمة"/><FieldError>{errors.title}</FieldError><small>من حرفين إلى 80 حرفًا.</small></label>
   </section>}
   {step===1&&<section className="merchant-wizard-panel">
    <div className="merchant-wizard-title"><small>الخطوة 2 من 4</small><h2>صورة الإعلان الممول</h2><p>ارفع صورة مناسبة، ثم اسحبها داخل الإطار لضبط الجزء الظاهر فقط.</p></div>
    <FilePicker id="merchant-ad-creative" label="صورة الإعلان الممول" accept="image/jpeg,image/png,image/webp" file={creative} hint="JPG أو PNG أو WebP — حتى 8 ميجابايت" error={errors.creative} onChange={event=>chooseImage(event,'creative')}/>
    {creative&&<div className="merchant-ad-crop-tools">
     <div className="merchant-image-preview merchant-ad-crop-stage" onPointerDown={event=>{const frame=event.target.closest('.home-ad-frame');if(!frame)return;const rect=frame.getBoundingClientRect();dragRef.current={clientX:event.clientX,clientY:event.clientY,x:cropX,y:cropY,frameBounds:rect};event.currentTarget.setPointerCapture?.(event.pointerId);event.preventDefault();}} onPointerMove={updateCropFromPointer} onPointerUp={()=>{dragRef.current=null}} onPointerCancel={()=>{dragRef.current=null}}><b>معاينة صورتك</b><div className="home-ad-frame"><CampaignCreative title={title||'عنوان إعلانك'} source={creativePreview} type="image/webp" preview/></div></div>
     <p className="merchant-crop-dimensions">المقاس المناسب للصورة: <strong>1200 × 480 بكسل</strong> (نسبة 5:2). ارفع صورة أفقية واضحة، بحد أقصى 8 ميجابايت.</p>
     <div className="merchant-crop-hint">اسحب الصورة من داخل المعاينة لتحريكها وضبط الجزء الظاهر. الصورة تظهر مرة واحدة فقط.</div>
    </div>}
   </section>}
   {step===2&&<section className="merchant-wizard-panel">
    <div className="merchant-wizard-title"><small>الخطوة 3 من 4</small><h2>اختيار أماكن الترويج</h2><p>حدد نوع إعلانك أولًا، ثم اضغط على المكان المناسب لتشوف شكله داخل تطبيق السكان وتضيفه لطلبك.</p></div>
    <div className="merchant-ad-advisor"><b>ترشيح ذكي لنوع إعلانك: {adKinds.find(item=>item.id===adKind)?.label}</b><p>{advice.reason}</p><small>المواضع المقترحة تعتمد على نوع الإعلان، والاختيار النهائي ليك.</small></div>
    {adKind==='offer'&&!activePlacements.some(item=>item.id==='A06')&&<p className="merchant-ad-offer-unavailable" role="status">صفحة العروض هي المكان الأساسي لنوع إعلانك، لكنها غير مفعّلة حاليًا من الإدارة. تقدر تختار الأماكن الإضافية المتاحة مؤقتًا.</p>}
    <div id="merchant-ad-placement-options" className="merchant-placement-picker">
     <div className="merchant-placement-picker-heading"><b>اختار مكان ظهور إعلانك</b><small>اضغط على اسم المكان، والمعاينة هتتغير تحته مباشرة.</small></div>
     <div className="merchant-placement-tabs" role="group" aria-label="المواضع الأنسب للإعلان">{primaryPlacements.map(item=><button type="button" key={item.id} className={'merchant-placement-tab'+(previewPlacement===item.id?' active':'')+(placements.includes(item.id)?' added':'')} aria-pressed={previewPlacement===item.id} onClick={()=>setPreviewPlacement(item.id)}><b>{item.name||names[item.id]}</b><small>{placements.includes(item.id)?'مضاف ✓':Number(item.price_per_day)>0?money(item.price_per_day)+' / يوم':'السعر غير محدد'} · {item.rotation_mode==='shared'?'مشترك':'حصري'}</small></button>)}</div>
     {secondaryPlacements.length>0&&<><button type="button" className="merchant-secondary-toggle" aria-expanded={showSecondaryPlacements} onClick={()=>setShowSecondaryPlacements(value=>!value)}>{showSecondaryPlacements?'إخفاء المواضع الإضافية':'عرض مواضع إضافية مقترحة'} <span>{showSecondaryPlacements?'−':'＋'}</span></button>{showSecondaryPlacements&&<div className="merchant-placement-tabs secondary" role="group" aria-label="مواضع إضافية">{secondaryPlacements.map(item=><button type="button" key={item.id} className={'merchant-placement-tab'+(previewPlacement===item.id?' active':'')+(placements.includes(item.id)?' added':'')} aria-pressed={previewPlacement===item.id} onClick={()=>setPreviewPlacement(item.id)}><b>{item.name||names[item.id]}</b><small>{placements.includes(item.id)?'مضاف ✓':Number(item.price_per_day)>0?money(item.price_per_day)+' / يوم':'السعر غير محدد'} · {item.rotation_mode==='shared'?'مشترك':'حصري'}</small></button>)}</div>}</>}
     {!relevantPlacements.length&&<p className="merchant-ads-hint">لا توجد أماكن مفعّلة ومناسبة لهذا النوع حاليًا. تواصل مع الإدارة لتفعيل مواضع مناسبة.</p>}
    </div>
    {relevantPlacements.length>0&&<div className="merchant-placement-selected-details">
     <div className="merchant-preview-focus-heading"><b>معاينة مباشرة: {names[visiblePreviewPlacement]||visiblePreviewPlacement}</b><small>{previewPlacementConfig?.rotation_mode==='shared'?'مكان مشترك: ممكن تظهر فيه إعلانات لأنشطة أخرى، والنظام يوزّع فرص الظهور بينها بعدالة.':'مكان حصري: لا يقبل إعلانًا آخر في نفس الفترة بعد تأكيد الحجز.'}</small><small>{placementDetails[visiblePreviewPlacement]} ستشاهد الإعلان في مكانه الحقيقي داخل واجهة السكان.</small></div>
     <MerchantPlacementPreview placement={visiblePreviewPlacement} title={title} source={creativePreview} businessName={(data.businesses||[]).find(item=>item.id===business)?.name} businessId={business}/>
     <div className="merchant-selected-placement-summary"><b>الأماكن اللي اخترتها</b><span>{placements.length?placements.map(id=>names[id]||id).join(' · '):'لم تضف أي موضع بعد؛ اضغط إضافة هذا الموضع للترويج.'}</span></div>
     <label className="field merchant-duration-field">مدة الترويج<input type="number" min="1" max="90" required value={days} onChange={event=>{touch();setDays(clamp(Number(event.target.value)||1,1,90));clearFieldError('days')}}/><small>المدة موحدة لكل المواضع التي ستضيفها لهذا الطلب، من يوم إلى 90 يومًا.</small><FieldError>{errors.days}</FieldError></label>
     <button type="button" className="merchant-add-placement-cta primary" onClick={()=>toggle(visiblePreviewPlacement)}>{placements.includes(visiblePreviewPlacement)?'إزالة هذا الموضع من الترويج':'＋ أضف هذا الموضع للترويج'}</button>
     {placements.length>0&&<button type="button" className="merchant-add-placement-cta" onClick={()=>document.getElementById('merchant-ad-placement-options')?.scrollIntoView({behavior:'smooth',block:'start'})}>＋ أضف موضعًا ترويجيًا آخر</button>}
    </div>}
    <FieldError>{errors.placements}</FieldError>
    {placements.length>0&&<div className="merchant-ad-price-status" role="status">{priceState==='loading'?'بنحسب التكلفة ونتأكد إن الأماكن متاحة…':priceState==='ready'?'تم تحديث التكلفة، والأماكن المختارة متاحة حاليًا.':priceState==='conflict'?'فيه مكان حصري مشغول خلال المدة دي. مش هنطلب منك الدفع عليه؛ شوف التفاصيل واختار مكانًا آخر أو مدة مختلفة.':priceState==='unconfigured'?'لا يمكن حساب إجمالي صحيح: سعر موضع واحد أو أكثر غير متاح.':priceState==='error'?(errors.price||'تعذر حساب التكلفة؛ احتفظنا باختياراتك.'):'جاري تجهيز التكلفة.'}</div>}
    {priceState==='conflict'&&<p role="alert">{(price?.conflicts||[]).map(item=>(names[item.placement_id]||item.placement_id)+' ('+(item.reason==='active'?'عليه إعلان شغال':'عليه طلب آخر محجوز مؤقتًا')).join('، ')}. اختار موضعًا مشغولًا أقل أو غيّر مدة الإعلان.</p>}
    {errors.price&&<FieldError>{errors.price}</FieldError>}
   </section>}
   {step===3&&<section className="merchant-wizard-panel">
    <div className="merchant-wizard-title"><small>الخطوة 4 من 4</small><h2>المراجعة والدفع</h2><p>راجع بيانات الإعلان، ثم حوّل المبلغ إلى محفظة النرجس وارفع إثبات التحويل.</p></div>
    <div className="merchant-ad-review"><div><small>النشاط</small><b>{(data.businesses||[]).find(item=>item.id===business)?.name||'—'}</b></div><div><small>نوع الإعلان</small><b>{adKinds.find(item=>item.id===adKind)?.label||'—'}</b></div><div><small>العنوان</small><b>{title||'—'}</b></div><div><small>المواضع</small><b>{placements.map(id=>names[id]).join('، ')||'—'}</b></div><div><small>المدة</small><b>{days} أيام</b></div></div>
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
    {step<3?<button type="button" className="btn" onClick={nextStep}>التالي</button>:<button className="btn merchant-ad-submit" type="submit" disabled={busy||!paymentReady||!proof||transfer.trim().length<6}>{busy?'جاري إرسال الطلب…':'إرسال طلب الإعلان الممول'}</button>}
   </div>
  </form>
  {placements.length>0&&<div className="merchant-ads-sticky-total" aria-live="polite"><div><small>إجمالي الإعلان الممول · {days} أيام</small><strong>{priceReady?money(price.total_amount):priceState==='loading'?'جاري الحساب…':priceState==='unconfigured'?'السعر غير مكتمل':'غير متاح حاليًا'}</strong></div><span>{placements.length} مواضع مختارة</span></div>}
   {notice&&<p className="merchant-ads-message" role="status">{notice}</p>}
  <section className="merchant-ads-history"><h2>طلبات الإعلانات الممولة</h2>{(data.requests||[]).length?data.requests.map(row=><RequestCard key={row.id} row={row} onChanged={()=>setReload(value=>value+1)}/>):<section className="panel">لسه مفيش طلبات إعلانات ممولة.</section>}</section>
 </main>;
}
