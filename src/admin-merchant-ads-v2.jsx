import React,{useEffect,useState} from 'react';
import {CampaignCreative} from './smart-ads-ui.jsx';
import {SmartAdsStudio} from './smart-ads-studio.jsx';
import './merchant-ads-v2.css';
import './admin-merchant-ads-v2.css';
const money=n=>new Intl.NumberFormat('ar-EG',{maximumFractionDigits:2}).format(Number(n||0))+' ج.م';
const adKindNames={brand:'تعريف بالبراند',product:'منتج معين',offer:'عرض أو خصم',service:'خدمة'};
const placementNames={A01:'أعلى الرئيسية',A02:'بعد الأقسام',A03:'قبل مجتمع النرجس',A04:'أعلى نتائج البحث',A05:'وسط نتائج البحث',A06:'صفحة العروض',A07:'داخل الأقسام',A08:'تفاصيل النشاط أو المنتج',A09:'مجتمع النرجس',A10:'مين عنده؟'};
function errorText(error){const value=String(error?.message||'');if(/NARGIS_ADS_READ_TIMEOUT/i.test(value))return 'استغرق تحميل مركز الإعلانات أكثر من 12 ثانية. اضغط إعادة المحاولة.';if(/NARGIS_AD_DECISION_TIMEOUT/i.test(value))return 'لم يصلنا تأكيد القرار. حدّث القائمة أولًا؛ إذا ظل الطلب قيد المراجعة أعد المحاولة.';if(/NARGIS_AD_SETTINGS_TIMEOUT/i.test(value))return 'لم يصلنا تأكيد الحفظ. القيم ما زالت في الشاشة؛ حدّث الإعدادات للتحقق قبل إعادة المحاولة.';if(/request already decided/i.test(value))return 'تم اتخاذ قرار على هذا الطلب بالفعل. حدّث القائمة لمعرفة حالته.';if(/request not found/i.test(value))return 'الطلب لم يعد متاحًا. حدّث القائمة.';if(/admin required|غير مصرح/i.test(value))return 'حسابك لا يملك صلاحية إدارة الإعلانات.';if(/rejection reason required/i.test(value))return 'سبب الرفض إلزامي. اكتب السبب ثم أعد المحاولة.';if(/exclusive placement unavailable/i.test(value))return 'لا يمكن نشر الإعلان: أحد الأماكن الحصرية أصبح محجوزًا لإعلان آخر أو لطلب أسبق. حدّث الطلبات وتواصل مع التاجر لاختيار مكان أو مدة بديلة.';if(/business unavailable/i.test(value))return 'النشاط المرتبط بالطلب لم يعد مؤهلًا للإعلان.';if(/invalid placement configuration|invalid wallet number/i.test(value))return 'راجع رقم المحفظة وأسعار مواضع الإعلان؛ توجد قيمة غير صحيحة.';return window.nargisSafeUiErrorMessage?.(error,'تعذر تنفيذ العملية. تحقق من الصلاحيات والاتصال وحاول مرة أخرى.')||'تعذر تنفيذ العملية. تحقق من الصلاحيات والاتصال وحاول مرة أخرى.';}
function mediaSource(type,b64){return type&&b64?'data:'+type+';base64,'+b64:'';}
function RequestReview({row,onRefresh}){
 const [reason,setReason]=useState(''),[rejecting,setRejecting]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const decide=async approve=>{
  if(busy)return;
  if(!approve&&!rejecting){setRejecting(true);setMessage('اكتب سبب الرفض، ثم اضغط زر رفض الطلب مرة أخرى.');return;}
  if(!approve&&reason.trim().length<2){setMessage('سبب الرفض إلزامي، واكتب سببًا واضحًا للتاجر.');return;}
  setBusy(true);setMessage('');
  try{await window.nargisMerchantAdsV2Decide(row.id,approve,reason.trim());setMessage(approve?'تم قبول الطلب ونشر الإعلان وبدء مدته.':'تم رفض الطلب وإرسال السبب للتاجر.');onRefresh();}
  catch(error){setMessage(errorText(error));}
  finally{setBusy(false);}
 };
 return <article className="panel admin-merchant-ad-card">
  <div className="admin-merchant-ad-heading"><div><small>{row.business_name||'نشاط غير معروف'}</small><h3>{row.title}</h3></div><span className={'merchant-ad-status '+row.status}>{row.campaign_status==='cancelled'?'ملغاة نهائيًا':row.campaign_status==='paused'?'موقوفة مؤقتًا':row.status==='pending'?'مستني المراجعة':row.status==='approved'?'شغال':row.status==='rejected'?'مرفوض':row.status==='cancelled'?'ملغي':'انتهى'}</span></div>
  <div className="admin-merchant-ad-summary"><span>المبلغ المطلوب</span><strong>{money(row.total_amount)}</strong><span>المدة: {row.duration_days} يوم</span><span>رقم المحوّل: <b dir="ltr">{row.transfer_number}</b></span></div>
  <p className="admin-merchant-ad-placements">نوع الإعلان: <b>{adKindNames[row.ad_kind]||'غير محدد'}</b><br/>أماكن الظهور: {(row.placements||[]).map(id=>placementNames[id]||id).join(' · ')}</p>
  {row.status==='pending'&&row.reservation_expires_at&&<p role="status">{new Date(row.reservation_expires_at).getTime()<=Date.now()?'انتهى الحجز المؤقت لهذا الطلب؛ المكان قد يكون متاحًا لطلب آخر. يجب التأكد من التعارض قبل الموافقة.':'هذا الطلب يحجز المواضع الحصرية مؤقتًا حتى '+new Date(row.reservation_expires_at).toLocaleString('ar-EG')+'.'}</p>}
  <div className="admin-merchant-ad-media"><div><small>معاينة الإعلان</small>{row.creative_b64?<div className="home-ad-frame"><CampaignCreative title={row.title} source={mediaSource(row.creative_type,row.creative_b64)} type={row.creative_type} preview/></div>:<p>المعاينة متاحة أثناء مراجعة الطلب فقط.</p>}</div><div><small>إثبات التحويل · خاص</small>{row.proof_b64?<img className="admin-transfer-proof" src={mediaSource(row.proof_type,row.proof_b64)} alt="إثبات التحويل المرفوع من التاجر"/>:<p>الإثبات محفوظ، ولا يُحمّل ضمن سجل القرارات.</p>}</div></div>
  {row.status==='pending'?<>
   {rejecting&&<label className="field admin-rejection-reason">سبب الرفض (سيظهر للتاجر)<textarea value={reason} maxLength={500} onChange={e=>setReason(e.target.value)} placeholder="اكتب السبب بوضوح…"/></label>}
   <div className="admin-merchant-ad-actions"><button className="btn" type="button" disabled={busy} onClick={()=>decide(true)}>{busy?'جارٍ الحفظ…':'قبول ونشر الإعلان'}</button><button className="btn secondary" type="button" disabled={busy} onClick={()=>decide(false)}>{rejecting?'تأكيد رفض الطلب':'رفض الطلب'}</button></div>
  </>:<p className="admin-merchant-ad-decision">{row.status==='approved'?'تم نشر الإعلان.':''}{row.status==='rejected'?'سبب الرفض: '+(row.rejection_reason||'—'):''}</p>}
  {message&&<p role="status" className="admin-merchant-ad-message">{message}</p>}
 </article>;
}
function Settings({form}){
 const [wallet,setWallet]=useState(form.wallet_number||''),[placements,setPlacements]=useState((form.placements||[]).map(item=>({...item,price_per_day:String(item.price_per_day??0)}))),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{setWallet(form.wallet_number||'');setPlacements((form.placements||[]).map(item=>({...item,price_per_day:String(item.price_per_day??0)})))},[form]);
 const update=(id,key,value)=>setPlacements(rows=>rows.map(row=>row.id===id?{...row,[key]:value}:row));
 async function submit(event){event.preventDefault();if(busy)return;setBusy(true);setMessage('');try{await window.nargisMerchantAdsV2Settings(wallet,placements.map(row=>({...row,price_per_day:Number(row.price_per_day)})));setMessage('تم حفظ رقم المحفظة وأسعار المواضع.');}catch(error){setMessage(errorText(error));}finally{setBusy(false)}}
 return <form className="panel admin-merchant-ad-settings" onSubmit={submit}>
  <h2>إعدادات الإعلانات</h2><label className="field">رقم محفظة Vodafone Cash<input required minLength="6" maxLength="30" value={wallet} onChange={e=>setWallet(e.target.value)} dir="ltr"/></label>
  <h3>أسعار أماكن الإعلان</h3><p>السعر بالجنيه لكل يوم. السعر النهائي يحسب على الخادم عند اختيار المواضع والمدة. صفحة العروض A06 تقبل إعلان النشاط العادي أو الحملة المرتبطة بعرض ترويجي؛ اضبط سعرها وإتاحتها هنا.</p>
  {placements.map(row=><section className="admin-ad-price-row" key={row.id}><div><b>{row.name||placementNames[row.id]||row.id}</b><label><input type="checkbox" checked={row.enabled} onChange={e=>update(row.id,'enabled',e.target.checked)}/> متاح للتجار</label></div><label className="field">السعر اليومي (ج.م)<input type="number" min="0" max="999999" step=".01" required value={row.price_per_day} onChange={e=>update(row.id,'price_per_day',e.target.value)}/></label><div className="admin-ad-rotation-state"><small>طريقة الظهور الحالية</small><b>{row.rotation_mode==='shared'?'يتبادل الظهور':'ظهور مستقل'}</b></div><label className="field">توضيح للتاجر<input maxLength="250" value={row.rotation_note||''} onChange={e=>update(row.id,'rotation_note',e.target.value)}/></label></section>)}
  <button className="btn" disabled={busy}>{busy?'جارٍ الحفظ…':'حفظ الإعدادات'}</button>{message&&<p role="status">{message}</p>}
 </form>;
}
export default function AdminMerchantAdsV2({ready}){
 const [data,setData]=useState({state:'loading'}),[reload,setReload]=useState(0),[tab,setTab]=useState('requests');
 useEffect(()=>{if(!ready)return;let live=true;const controller=new AbortController();setData({state:'loading'});window.nargisMerchantAdsV2Read(true,{signal:controller.signal}).then(value=>{if(live)setData(value)}).catch(error=>{if(live&&error?.name!=='AbortError')setData({state:'error',message:errorText(error)})});return()=>{live=false;controller.abort()}},[ready,reload]);
 const refresh=()=>setReload(x=>x+1);
 if(data.state==='loading')return <main className="smart-page admin-merchant-ads-v2"><section className="panel" role="status">جاري تحميل مركز الإعلانات…</section></main>;
 if(data.state==='error'||data.state==='unauthorized'||data.state==='signed-out')return <main className="smart-page admin-merchant-ads-v2"><section className="panel" role="alert"><h1>مركز الإعلانات</h1><p>{data.state==='unauthorized'?'هذه الصفحة متاحة للإدارة فقط.':data.state==='signed-out'?'سجّل الدخول بحساب الإدارة.':data.message}</p><button className="btn secondary" type="button" onClick={refresh}>إعادة المحاولة</button></section></main>;
 const pending=data.requests.filter(row=>row.status==='pending'),others=data.requests.filter(row=>row.status!=='pending');
 return <main className="smart-page admin-merchant-ads-v2" dir="rtl">
  <header className="admin-merchant-ads-head"><a className="form-back" href="#admin-center">‹ رجوع للإدارة</a><small>إدارة النرجس</small><h1>مركز الإعلانات</h1><p>مراجعة طلبات التجار، إعداد الأسعار والمحفظة، ومتابعة الحملات المنشورة من مكان واحد.</p>{tab==='requests'&&<button className="btn secondary admin-ads-refresh" type="button" onClick={refresh}>تحديث بيانات المركز</button>}</header>
  <nav className="admin-merchant-ads-tabs" aria-label="أقسام مركز الإعلانات"><button type="button" aria-pressed={tab==='requests'} onClick={()=>setTab('requests')}>طلبات المراجعة <b>{pending.length}</b></button><button type="button" aria-pressed={tab==='settings'} onClick={()=>setTab('settings')}>الإعدادات</button><button type="button" aria-pressed={tab==='campaigns'} onClick={()=>setTab('campaigns')}>الحملات الحالية</button></nav>
  {tab==='requests'&&<section className="admin-merchant-ads-queue"><h2>طلبات جديدة ({pending.length})</h2>{pending.length?pending.map(row=><RequestReview key={row.id} row={row} onRefresh={refresh}/>):<section className="panel">لا توجد طلبات تنتظر المراجعة.</section>}<h2>سجل القرارات</h2>{others.length?others.map(row=><RequestReview key={row.id} row={row} onRefresh={refresh}/>):<section className="panel">لا توجد قرارات سابقة.</section>}
  {(data.legacyRequests||[]).length>0&&<><h2>طلبات محفوظة من النظام السابق · للرجوع فقط</h2>{data.legacyRequests.map(row=><article className="panel admin-legacy-ad-row" key={'legacy-'+row.id}><b>{row.title}</b><span>{({pending:'قيد المراجعة',quoted:'تم إرسال السعر',accepted:'وافق التاجر',linked:'مرتبط بحملة',rejected:'مرفوض',cancelled:'ملغي'}[row.status]||row.status)}</span><small>{row.preferred_days} يوم · {row.business_id}</small><p>{row.admin_message||'لا توجد ملاحظات محفوظة.'}</p></article>)}</>}
 </section>}
  {tab==='settings'&&<Settings form={data.form||{}}/>}
  {tab==='campaigns'&&<SmartAdsStudio ready={ready} onLegacy={()=>setTab('requests')}/>}
 </main>;
}
