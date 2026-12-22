import React,{useEffect,useMemo,useRef,useState} from 'react';
import {CampaignCreative} from './smart-ads-ui.jsx';
import './merchant-ads-v2.css';

const money=value=>new Intl.NumberFormat('ar-EG',{maximumFractionDigits:2}).format(Number(value||0))+' ج.م';
const names={A01:'أعلى الرئيسية',A02:'بعد الأقسام',A03:'قبل مجتمع النرجس',A04:'أعلى نتائج البحث',A05:'وسط نتائج البحث',A06:'صفحة العروض',A07:'داخل الأقسام',A08:'تفاصيل النشاط أو المنتج',A09:'مجتمع النرجس',A10:'مين عنده؟'};
const statusLabel={pending:'مستني المراجعة',approved:'الإعلان شغال',rejected:'مرفوض',expired:'انتهى'};
function errorText(error){
 const value=String(error?.message||'');
 if(/NARGIS_ADS_READ_TIMEOUT/i.test(value))return 'استغرق تحميل بيانات الإعلان أكثر من 12 ثانية. بياناتك لم تتغير؛ اضغط إعادة المحاولة.';
 if(/NARGIS_AD_PRICE_TIMEOUT/i.test(value))return 'تأخر حساب السعر من الخادم. اضغط إعادة حساب السعر.';
 if(/NARGIS_AD_SUBMIT_TIMEOUT/i.test(value))return 'انتهت مهلة إرسال الطلب. لم نمسح بياناتك؛ أعد الإرسال بنفس البيانات لتجنب تكرار الطلب.';
 if(/wallet not configured/i.test(value))return 'الإدارة لم تضف رقم محفظة التحويل بعد.';
 if(/pricing not configured|placement unavailable|invalid placements/i.test(value))return 'الموضع المختار غير متاح حاليًا أو لم يُحدد سعره. حدّث المواضع وحاول مرة أخرى.';
 if(/invalid title/i.test(value))return 'عنوان الإعلان يجب أن يكون من حرفين إلى 80 حرفًا.';
 if(/invalid duration/i.test(value))return 'مدة الإعلان يجب أن تكون من يوم إلى 90 يومًا.';
 if(/invalid creative/i.test(value))return 'صورة الإعلان غير صالحة أو حجمها بعد الضغط أكبر من الحد المسموح.';
 if(/invalid transfer proof/i.test(value))return 'صورة إثبات التحويل غير صالحة. ارفع صورة JPG أو PNG أو WebP.';
 if(/invalid transfer number/i.test(value))return 'راجع رقم الهاتف الذي تم التحويل منه.';
 if(/idempotency key reused/i.test(value))return 'تغيرت بيانات الطلب بعد محاولة إرسال غير مؤكدة. حدّث حالة الطلب أولًا قبل إنشاء طلب جديد.';
 if(/business unavailable/i.test(value))return 'النشاط لم يعد مؤهلًا للإعلان. حدّث الصفحة.';
 if(/authentication|required|unauthorized|admin required/i.test(value))return 'انتهت الجلسة أو لا تملك صلاحية تنفيذ العملية. سجّل الدخول وحاول مرة أخرى.';
 if(/timeout|network|fetch/i.test(value))return 'الاتصال بالخدمة لم يكتمل. بياناتك ما زالت موجودة؛ حاول مرة أخرى.';
 return window.nargisSafeUiErrorMessage?.(error,'تعذر إكمال العملية. راجع البيانات وحاول مرة أخرى.')||'تعذر إكمال العملية. راجع البيانات وحاول مرة أخرى.';
}
function canvasBlob(file,ratio,positionX=50,positionY=50){
 return createImageBitmap(file).then(bitmap=>new Promise((resolve,reject)=>{
  const width=1200,height=Math.round(1200/ratio),sourceRatio=bitmap.width/bitmap.height;
  let sw=bitmap.width,sh=bitmap.height,sx=0,sy=0;
  if(sourceRatio>ratio){sw=bitmap.height*ratio;sx=(bitmap.width-sw)*positionX/100;}
  else{sh=bitmap.width/ratio;sy=(bitmap.height-sh)*positionY/100;}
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
function PlacementCard({item,selected,onToggle,source,title}){
 return <article className={'merchant-ad-placement'+(selected?' selected':'')}>
  <label className="merchant-ad-placement-choice"><input type="checkbox" checked={selected} onChange={()=>onToggle(item.id)}/><span><b>{item.name||names[item.id]}</b><small>{money(item.price_per_day)} / يوم</small></span></label>
  <div className="merchant-ad-placement-preview"><small>شكل الإعلان في موضعه</small><div className="home-ad-frame"><CampaignCreative title={title||'عنوان إعلانك'} source={source} type="image/webp" preview/></div></div>
  {item.rotation_mode==='shared'?<p className="merchant-ad-rotation">⟳ {item.rotation_note||'هذا الموضع يتبادل الظهور مع إعلانات أخرى.'}</p>:<p className="merchant-ad-rotation">ظهور في هذا الموضع وفق شروط العرض.</p>}
 </article>;
}
function RequestCard({row}){
 return <article className="panel merchant-ad-request-card">
  <div className="merchant-ad-request-heading"><strong>{row.title}</strong><span className={'merchant-ad-status '+row.status}>{statusLabel[row.status]||row.status}</span></div>
  <p>{(row.placements||[]).map(id=>names[id]||id).join(' · ')}</p>
  <div className="merchant-ad-request-meta"><span>{row.duration_days} يوم</span><b>{money(row.total_amount)}</b><small>{new Date(row.created_at).toLocaleDateString('ar-EG')}</small></div>
  {row.status==='rejected'&&<p className="merchant-ad-reason">سبب الرفض: {row.rejection_reason||'لم يُذكر سبب.'}</p>}
  {row.status==='approved'&&<p className="merchant-ad-live">تم اعتماد الإعلان وتشغيله. الحملة: {row.campaign_id}</p>}
  {row.status==='expired'&&<p>انتهت مدة الإعلان.</p>}
 </article>;
}
export default function MerchantAdsV2({ready}){
 const [data,setData]=useState({state:'loading'}),[reload,setReload]=useState(0),[business,setBusiness]=useState(''),[title,setTitle]=useState(''),[placements,setPlacements]=useState([]),[days,setDays]=useState(7);
 const [creative,setCreative]=useState(null),[proof,setProof]=useState(null),[transfer,setTransfer]=useState(''),[cropX,setCropX]=useState(50),[cropY,setCropY]=useState(50);
 const [price,setPrice]=useState(null),[priceState,setPriceState]=useState('idle'),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[priceRevision,setPriceRevision]=useState(0);
 const keyRef=useRef('');
 const creativePreview=useCroppedPreview(creative,cropX,cropY);
 useEffect(()=>{if(!ready)return;let live=true;const controller=new AbortController();setData({state:'loading'});window.nargisMerchantAdsV2Read(false,{signal:controller.signal}).then(value=>{if(live){setData(value);if(!business&&value.businesses?.[0])setBusiness(value.businesses[0].id);}}).catch(error=>{if(live&&error?.name!=='AbortError')setData({state:'error',message:errorText(error)});});return()=>{live=false;controller.abort()}},[ready,reload]);
 useEffect(()=>{if(!placements.length){setPrice(null);setPriceState('idle');return;}let live=true;setPriceState('loading');window.nargisMerchantAdsV2Price(placements,days).then(value=>{if(live){setPrice(value);setPriceState('ready')}}).catch(error=>{if(live){setPrice(null);setPriceState('error');setMessage(errorText(error))}});return()=>{live=false}},[placements.join('|'),days,priceRevision]);
 const selectedItems=useMemo(()=>placements.map(id=>data.form?.placements?.find(item=>item.id===id)).filter(Boolean),[placements,data.form]);
 const toggle=id=>{keyRef.current='';setPlacements(current=>current.includes(id)?current.filter(x=>x!==id):[...current,id])};
 async function chooseImage(event,kind){const file=event.target.files?.[0]||null;keyRef.current='';setMessage('');if(file&&(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)){event.target.value='';setMessage('ارفع صورة JPG أو PNG أو WebP بحجم لا يتجاوز 8 ميجابايت.');return;}if(kind==='creative')setCreative(file);else setProof(file);}
 async function submit(event){
  event.preventDefault();if(busy)return;setMessage('');
  if(!business||title.trim().length<2||!placements.length||!creative||!proof||transfer.trim().length<6){setMessage('أكمل النشاط والعنوان والمواضع والصورتين ورقم التحويل.');return;}
  if(priceState!=='ready'||!price?.total_amount){setMessage('السعر غير جاهز من قاعدة البيانات. أعد حسابه قبل الإرسال.');return;}
  if(!keyRef.current)keyRef.current=crypto.randomUUID();
  setBusy(true);
  try{
   const [creativeBlob,proofBlob]=await Promise.all([canvasBlob(creative,2.5,cropX,cropY),canvasFitBlob(proof)]);
   const [creativeB64,proofB64]=await Promise.all([blobBase64(creativeBlob),blobBase64(proofBlob)]);
   await window.nargisMerchantAdsV2Create({business_id:business,idempotency_key:keyRef.current,title:title.trim(),placements,duration_days:Number(days),creative_type:'image/webp',creative_b64:creativeB64,transfer_number:transfer.trim(),proof_type:'image/webp',proof_b64:proofB64});
   keyRef.current='';setTitle('');setPlacements([]);setCreative(null);setProof(null);setTransfer('');setCropX(50);setCropY(50);setMessage('تم استلام طلب الإعلان وإرساله للمراجعة.');setReload(x=>x+1);
  }catch(error){setMessage(errorText(error));}finally{setBusy(false);}
 }
 if(data.state==='loading')return <main className="smart-page merchant-ads-v2"><section className="panel" role="status">جاري تحميل بيانات الإعلان…</section></main>;
 if(data.state==='error')return <main className="smart-page merchant-ads-v2"><section className="panel" role="alert"><h1>تعذر تحميل بيانات الإعلان</h1><p>{data.message}</p><button className="btn secondary" type="button" onClick={()=>setReload(x=>x+1)}>إعادة المحاولة</button></section></main>;
 const form=data.form||{},activePlacements=(form.placements||[]).filter(item=>item.enabled);
 return <main className="smart-page merchant-ads-v2" dir="rtl">
  <header className="merchant-ads-v2-head"><a className="form-back" href="#mine">‹ رجوع</a><small>إعلانات النرجس</small><h1>اعمل إعلان لنشاطك</h1><p>اختار مكان الظهور والمدة، ارفع إعلانك وإثبات التحويل، وتابع قرار الإدارة من نفس الصفحة.</p><button className="btn secondary merchant-ads-refresh" type="button" onClick={()=>setReload(x=>x+1)}>تحديث حالة الطلبات</button></header>
  <form className="panel merchant-ads-v2-form" onSubmit={submit}>
   <section><h2>1. بيانات الإعلان</h2>
    <label className="field">النشاط<select required value={business} onChange={e=>{keyRef.current='';setBusiness(e.target.value)}}><option value="">اختار نشاطك</option>{(data.businesses||[]).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <label className="field">عنوان الإعلان<input required minLength="2" maxLength="80" value={title} onChange={e=>{keyRef.current='';setTitle(e.target.value)}} placeholder="عنوان واضح يعبّر عن المنتج أو الخدمة"/></label>
   </section>
   <section><h2>2. مكان الظهور والمدة</h2><p className="merchant-ads-hint">السعر والمدة محسوبان من إعدادات الإدارة. بعض المواضع تتبادل الظهور بين الإعلانات. صفحة العروض تستقبل إعلان نشاط عادي أو عرضًا ترويجيًا منشورًا.</p>
    <div className="merchant-ad-placement-list">{activePlacements.length?activePlacements.map(item=><PlacementCard key={item.id} item={item} selected={placements.includes(item.id)} onToggle={toggle} source={creativePreview} title={title}/>):<p className="merchant-ads-hint">لا توجد أماكن إعلان متاحة حاليًا. راجع الإدارة لاحقًا.</p>}</div>
    <label className="field">مدة الإعلان بالأيام<input type="number" min="1" max="90" required value={days} onChange={e=>{keyRef.current='';setDays(Math.max(1,Math.min(90,Number(e.target.value)||1)))}}/></label>
    <div className="merchant-ads-total"><small>إجمالي الإعلان</small><strong>{priceState==='loading'?'جاري حساب السعر…':priceState==='ready'?money(price.total_amount):priceState==='error'?'تعذر حساب السعر':'اختار موضعًا لحساب السعر'}</strong><button type="button" className="btn secondary" onClick={()=>setPriceRevision(x=>x+1)} disabled={!placements.length||priceState==='loading'}>إعادة حساب السعر</button></div>
   </section>
   <section><h2>3. صورة الإعلان ومعاينتها</h2>
    <label className="field">ارفع صورة الإعلان<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>chooseImage(e,'creative')}/><small>تُقص الصورة تلقائيًا إلى مقاس موحد يناسب مواضع الإعلانات.</small></label>
    {creative&&<div className="merchant-ad-crop"><div className="home-ad-frame">{creativePreview?<CampaignCreative title={title||'عنوان إعلانك'} source={creativePreview} type="image/webp" preview/>:<span>جاري تجهيز المعاينة…</span>}</div><label className="field">تحريك الصورة أفقيًا<input type="range" min="0" max="100" value={cropX} onChange={e=>{keyRef.current='';setCropX(Number(e.target.value))}}/></label><label className="field">تحريك الصورة رأسيًا<input type="range" min="0" max="100" value={cropY} onChange={e=>{keyRef.current='';setCropY(Number(e.target.value))}}/></label></div>}
   </section>
   <section><h2>4. التحويل وإثبات الدفع</h2>
    <div className="merchant-wallet"><div><small>حوّل المبلغ إلى Vodafone Cash</small><strong dir="ltr">{form.wallet_number||'رقم المحفظة غير متاح حاليًا'}</strong></div><button type="button" className="btn secondary" disabled={!form.wallet_number} onClick={()=>navigator.clipboard?.writeText(form.wallet_number).then(()=>setMessage('تم نسخ رقم المحفظة.')).catch(()=>setMessage('تعذر النسخ تلقائيًا؛ انسخ الرقم يدويًا.'))}>نسخ الرقم</button></div>
    <label className="field">رقم المحوّل<input required inputMode="tel" maxLength="30" value={transfer} onChange={e=>{keyRef.current='';setTransfer(e.target.value)}} placeholder="رقم الهاتف الذي تم التحويل منه"/></label>
    <label className="field">صورة إثبات التحويل<input required type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>chooseImage(e,'proof')}/><small>الصورة خاصة بك وبالإدارة فقط، ولا تظهر للزوار.</small></label>
    {proof&&<p className="merchant-proof-selected">تم اختيار إثبات التحويل: {proof.name}</p>}
   </section>
   <button className="btn merchant-ad-submit" disabled={busy||!form.wallet_number||!business||!placements.length||priceState!=='ready'||!creative||!proof||transfer.trim().length<6}>{busy?'جاري إرسال الطلب…':'إرسال طلب الإعلان'}</button>
   {message&&<p className="merchant-ads-message" role="status">{message}</p>}
  </form>
  <section className="merchant-ads-history"><h2>طلباتك وحالة الإعلانات</h2>{(data.requests||[]).length?data.requests.map(row=><RequestCard key={row.id} row={row}/>):<section className="panel">لسه مفيش طلبات إعلانية جديدة.</section>}
   {(data.legacyRequests||[]).length>0&&<><h3>طلبات سابقة بالنظام القديم</h3>{data.legacyRequests.map(row=><article className="panel merchant-ad-request-card" key={'legacy-'+row.id}><div className="merchant-ad-request-heading"><strong>{row.title}</strong><span className="merchant-ad-status">{({pending:'قيد المراجعة',quoted:'تم إرسال سعر',accepted:'تم قبول السعر',linked:'مرتبط بحملة',rejected:'مرفوض',cancelled:'ملغي'}[row.status]||row.status)}</span></div><p>المدة: {row.preferred_days} يوم · {row.package_id||'طلب سابق'}</p>{row.admin_message&&<p>{row.admin_message}</p>}<small>طلب محفوظ من النظام السابق؛ لا يؤثر على الطلبات الجديدة.</small></article>)}</>}
  </section>
 </main>;
}
