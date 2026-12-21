import React,{useEffect,useRef,useState} from 'react';
import {PlacementPreview} from './ads-preview.jsx';
import {inferTopics} from './ads-engine-v1.js';
import {recommendPackage} from './growth-v2-logic.js';
import {status,goals,packageCopy,mediaTypes,fmt,day,useLoad,Gate,Frame} from './growth-common.jsx';
function RequestForm({data,onSaved}){
 const formRef=useRef(null);
 const [step,setStep]=useState(1),[business,setBusiness]=useState(data.businesses[0]?.id||''),[goal,setGoal]=useState('awareness'),[packageId,setPackage]=useState(''),[title,setTitle]=useState(''),[notes,setNotes]=useState(''),[days,setDays]=useState(7),[budget,setBudget]=useState(''),[design,setDesign]=useState(false),[file,setFile]=useState(null),[src,setSrc]=useState(''),[query,setQuery]=useState(''),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false),[trial,setTrial]=useState(false),[searchDemand,setSearchDemand]=useState(null),[demand,setDemand]=useState(null);
 const enabledPackages=data.packages.filter(x=>x.enabled),pkg=enabledPackages.find(x=>x.id===packageId),recommendation=recommendPackage(goal,enabledPackages,budget);
 useEffect(()=>{let live=true;setSearchDemand(null);if(business)window.nargisMerchantSearchInterest(business).then(d=>{if(live)setSearchDemand(d)}).catch(()=>{});return()=>{live=false}},[business]);
 useEffect(()=>{const controller=new AbortController();let live=true;setDemand(null);if(business)window.nargisMerchantDemand(business,{signal:controller.signal}).then(d=>{if(live)setDemand(d)}).catch(error=>{if(live&&error?.code!=='NARGIS_ABORTED'&&error?.name!=='AbortError')setDemand({error:true})});return()=>{live=false;controller.abort()}},[business]);
 useEffect(()=>{if(!file){setSrc('');return}const u=URL.createObjectURL(file);setSrc(u);return()=>URL.revokeObjectURL(u)},[file]);
 const selectedBusinessName=data.businesses.find(b=>b.id===business)?.name||'نشاطك';
 const catalogNames=[...new Set((searchDemand?.catalog_names||[]).map(value=>String(value||'').trim()).filter(Boolean))].slice(0,3);
 const titleSuggestions=catalogNames.length
  ?catalogNames.map(item=>(`بتدور على ${item}؟ شوفه عند ${selectedBusinessName}`).slice(0,80))
  :['اكتشفوا '+selectedBusinessName,'كل جديد من '+selectedBusinessName,'تواصلوا مع '+selectedBusinessName];
 const relatedTopics=inferTopics([selectedBusinessName,...(searchDemand?.catalog_names||[])].join(' '));
 const relatedSearches=(searchDemand?.topics||[]).filter(x=>relatedTopics.includes(x.topic));
 function chooseFile(e){const f=e.target.files?.[0]||null;setMsg('');if(f&&((f.type.startsWith('image/')&&f.size>8*1024*1024)||(f.type==='video/mp4'&&f.size>1500000)||(!f.type.startsWith('image/')&&f.type!=='video/mp4'))){e.target.value='';setFile(null);setMsg('الصور حتى 8 ميجابايت (وتتحول تلقائيًا إلى WebP)، والفيديو MP4 حتى 1.5 ميجابايت.');return;}setFile(f)}
 function next(){setMsg('');if(step===1){if(!business){setMsg('اختار النشاط اللي هتعلن عنه.');return;}setStep(2);return;}if(step===2){if(!pkg){setMsg(enabledPackages.length?'اختار باقة قبل المتابعة.':'خدمة الترويج غير متاحة حاليًا؛ لا توجد باقات مفعّلة.');return;}const fields=[...(formRef.current?.querySelectorAll('[data-step="2"] input[type="number"]')||[])];if(!fields.every(field=>field.reportValidity()))return;setStep(3);}}
 async function submit(e){
  e.preventDefault();if(busy)return;setMsg('');
  if(!pkg||!business||title.trim().length<2||(!file&&!design)){setMsg('كمّل عنوان الإعلان وارفع صورة أو فيديو، أو اطلب مساعدة في التصميم.');return;}
  setBusy(true);
  try{
   let encoded=null,creativeType=file?.type||null;
   if(file?.type.startsWith('image/')){
    const prepared=await window.nargisPrepareListingPhotoV5(file),match=/^data:image\/webp;base64,([A-Za-z0-9+/]+={0,2})$/.exec(prepared||'');
    if(!match)throw Error('تعذر تجهيز الصورة بصيغة WebP. جرّب صورة أخرى.');
    encoded=match[1];creativeType='image/webp';
   }else if(file){
    if(file.type!=='video/mp4'||file.size>1500000)throw Error('الفيديو يجب أن يكون MP4 وأقل من 1.5 ميجابايت.');
    encoded=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(file)});
   }
   await window.nargisGrowthRequest({business_id:business,package_id:pkg.id,goal,title:title.trim(),notes,preferred_days:Number(trial?data.trialPolicy.duration_days:days),trial_requested:trial,budget:trial||budget===''?null:Number(budget),needs_design:design,creative_type:creativeType,creative_b64:encoded});
   onSaved();
  }catch(error){setMsg(window.nargisSafeUiErrorMessage?.(error,'تعذر إرسال الطلب. راجع البيانات وحاول مرة أخرى.')||'تعذر إرسال الطلب. راجع البيانات وحاول مرة أخرى.')}finally{setBusy(false)}
 }
 return <form ref={formRef} className="panel smart-campaign-editor merchant-ad-wizard" onSubmit={submit}>
  <div className="merchant-ad-wizard-head"><div><small>إعلان داخل النرجس</small><h2>إعلانك يوصل فكرته من غير كلام كتير</h2></div><span>{step===1?'النشاط والهدف':step===2?'الباقة والمدة':'المحتوى والمعاينة'} · {step} من 3</span></div>
  <div className="merchant-ad-wizard-progress" aria-label={'الخطوة '+step+' من 3'}><i data-active={step>=1}/><i data-active={step>=2}/><i data-active={step>=3}/></div>
  {step===1&&<section className="merchant-ad-step">
   <h3>1. حدد النشاط والهدف</h3><p className="merchant-ad-copy-help">هنعرض لك مؤشرات الطلب المتاحة قبل اختيار الباقة. الأرقام للمساعدة في القرار، وليست وعدًا بمبيعات أو عدد مشاهدات.</p>
   <label className="field">النشاط<select aria-label="النشاط المعلن" required value={business} onChange={e=>setBusiness(e.target.value)}>{data.businesses.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
   <label className="field">عايز تحقق إيه من الإعلان؟<select value={goal} onChange={e=>setGoal(e.target.value)}>{goals.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
   {demand&&!demand.error&&<section className="ad-placement"><h4>الطلب في منطقتك · آخر 30 يوم</h4><p>طلبات السكان المنشورة: {demand.area_requests}</p><p>طلبات مرتبطة بمنتجاتك المنشورة: {demand.matching_requests}</p><small>{demand.catalog_items?'أرقام فعلية من الطلبات المنشورة، وليست ضمانًا للمبيعات.':'أضف منتجاتك وخدماتك المعتمدة لتحسين قياس الطلب المرتبط.'}</small></section>}
   {searchDemand&&<section className="ad-placement"><h4>اهتمام البحث بنشاطك · آخر 30 يوم</h4>{relatedSearches.length?<p>جلسات بحث مرتبطة بتخصصاتك: {relatedSearches.reduce((sum,x)=>sum+Number(x.searches||0),0)}</p>:<p>لسه مفيش بيانات كافية عن تخصص نشاطك.</p>}<small>مؤشرات مجمعة حسب التخصص والمنطقة، دون تخزين كلمات البحث أو هوية الباحث.</small></section>}
   <button type="button" className="btn" onClick={next}>التالي: اختار الباقة</button>
  </section>}
  {step===2&&<section className="merchant-ad-step" data-step="2">
   <h3>2. اختار الظهور والمدة</h3><p className="merchant-ad-copy-help">شوف سعر الباقة ومدة الظهور، واختار اللي يناسب ميزانيتك. الإدارة هتأكد السعر النهائي قبل أي تحصيل، وإرسال الطلب مش بيشغّل الإعلان تلقائيًا.</p>
   {recommendation&&<section className="ad-placement"><b>الباقة المقترحة: {recommendation.title}</b><small>{packageCopy[recommendation.id]} · {fmt(recommendation.price)}</small><button type="button" className="btn secondary" onClick={()=>{setPackage(recommendation.id);setDays(recommendation.duration_days)}}>اختيار الباقة المقترحة</button></section>}
   {enabledPackages.length?<div className="studio-slot-options">{enabledPackages.map(p=><label key={p.id} className={p.id===packageId?'chosen':''}><input type="radio" name="package" value={p.id} checked={p.id===packageId} onChange={()=>{setPackage(p.id);setDays(p.duration_days)}}/><span><b>{p.title} · {fmt(p.price)}</b><small>{packageCopy[p.id]} · {p.duration_days} أيام مبدئيًا</small></span></label>)}</div>:<section className="role-home-message"><b>الترويج غير متاح حاليًا</b><p>لا توجد باقات إعلانية مفعّلة من الإدارة حتى الآن.</p></section>}
   {data.trialPolicy?.enabled&&<label className="ad-enable"><span><b>طلب تجربة إعلانية مجانية</b><small>لمدة {data.trialPolicy.duration_days} أيام، وفق الأهلية والسعة ومراجعة الإدارة.</small></span><input type="checkbox" checked={trial} onChange={e=>setTrial(e.target.checked)}/></label>}
   <div className="studio-two-fields"><label className="field">مدة الإعلان بالأيام<input required type="number" min="1" max="90" value={trial?data.trialPolicy.duration_days:days} disabled={trial} onChange={e=>setDays(e.target.value)}/></label><label className="field">ميزانيتك (اختياري)<input type="number" min=".01" step=".01" max="9999999999.99" value={trial?'':budget} disabled={trial} onChange={e=>setBudget(e.target.value)}/></label></div>
   <div className="merchant-ad-step-actions"><button type="button" className="btn secondary" onClick={()=>{setMsg('');setStep(1)}}>رجوع</button><button type="button" className="btn" disabled={!pkg} onClick={next}>التالي: جهّز الإعلان</button></div>
  </section>}
  {step===3&&<section className="merchant-ad-step">
   <h3>3. اكتب الفكرة وراجع الإعلان</h3><p className="merchant-ad-copy-help">عنوان واضح وصورة مناسبة كفاية لبدء المراجعة. بلاش وعود أو أرقام مش مؤكدة.</p>
   <label className="field">عنوان الإعلان<input required maxLength={80} value={title} onChange={e=>setTitle(e.target.value)} placeholder="مثال: منتج أو خدمة مميزة عندك"/><small className="merchant-ad-copy-help">اختار عنوانًا حقيقيًا يوضح المنتج أو الخدمة أو العرض.</small></label><div className="merchant-ad-copy-suggestions" aria-label="اقتراحات لعناوين الإعلان">{titleSuggestions.map(suggestion=><button type="button" key={suggestion} onClick={()=>setTitle(suggestion)}>{suggestion}</button>)}</div>
   <label className="field ad-upload-field">صورة أو فيديو الإعلان<input type="file" accept="image/*,video/mp4" onChange={chooseFile}/><small>{file?file.name:'صورة بأي صيغة يدعمها جهازك حتى 8 ميجابايت · تتحول إلى WebP · فيديو MP4 حتى 1.5 ميجابايت'}</small></label>
   <label className="ad-enable"><span><b>محتاج مساعدة في تصميم الإعلان</b><small>الإدارة تراجع طلب التصميم قبل بدء الحملة.</small></span><input type="checkbox" checked={design} onChange={e=>setDesign(e.target.checked)}/></label>
   <label className="field">تفصيلة مهمة (اختياري)<textarea maxLength={180} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="مثلاً: السعر، ميزة حقيقية، أو طريقة الطلب."/></label><span className="merchant-ad-note-count">{notes.length.toLocaleString("ar-EG")} / 180</span>
   <section className="merchant-ad-summary" aria-label="ملخص طلب الإعلان"><div><small>النشاط</small><b>{selectedBusinessName}</b></div><div><small>الهدف</small><b>{goals.find(([key])=>key===goal)?.[1]||goal}</b></div><div><small>الباقة</small><b>{pkg.title} · {fmt(pkg.price)}</b></div><div><small>المدة</small><b>{Number(trial?data.trialPolicy.duration_days:days)} يوم</b></div>{budget&&!trial?<div><small>ميزانيتك</small><b>{fmt(Number(budget))}</b></div>:null}</section><PlacementPreview placement={pkg.placements[0]} row={{title,topics:inferTopics(title),placements:pkg.placements,target_kind:'business',target_value:business,areas:['all'],keywords:[],priority:50,quality:50}} source={src} type={file?.type} target={data.businesses.find(b=>b.id===business)?.name} query={query} setQuery={setQuery}/>
   <p className="studio-report-note">طلبك لا ينشر الإعلان تلقائيًا ولا يخصم أموالًا. الإدارة تراجع المحتوى وتحدد السعر النهائي، ولن يبدأ العرض قبل الموافقة والتحصيل.</p>
   <div className="merchant-ad-step-actions"><button type="button" className="btn secondary" onClick={()=>{setMsg('');setStep(2)}} disabled={busy}>رجوع</button><button className="btn" disabled={busy||!pkg}>{busy?'جاري إرسال الطلب…':'إرسال طلب الإعلان'}</button></div>
  </section>}
  {msg&&<p role="alert" className="studio-error">{msg}</p>}
 </form>;
}
export function MerchantGrowth({ready}){
 const [version,setVersion]=useState(0);
 const [view,setView]=useState('overview');
 const [activeTab,setActiveTab]=useState('campaigns');
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState('');
 const data=useLoad(ready,signal=>window.nargisGrowthRead(false,{signal}),version);
 const refresh=()=>setVersion(value=>value+1);
 const canRequest=data.state==='ready'&&!data.errors?.includes('businesses')&&!data.errors?.includes('packages')&&data.businesses.length>0&&data.packages.some(item=>item.enabled);
 const startRequest=()=>{setMessage('');setView('request');};
 const finishRequest=()=>{setView('overview');setActiveTab('requests');setMessage('تم إرسال طلبك للإدارة بنجاح.');refresh();};
 if(data.state!=='ready')return <Frame back="#mine" title="الترويج" description="تابع طلباتك وحملاتك ونتائجها."><Gate data={data} retry={refresh}/></Frame>;
 if(view==='request')return <div className="smart-page growth-page merchant-ad-fullscreen">
   <div className="merchant-ad-fullscreen-inner">
    <button type="button" className="merchant-ad-back" onClick={()=>setView('overview')}>‹ رجوع للترويج</button>
    <div className="merchant-ad-intro"><small>إعلان محلي واضح</small><h1>جهّز إعلان نشاطك</h1><p>اختار الهدف والميزانية، شوف بيانات الطلب المتاحة، وراجع شكل إعلانك قبل الإرسال.</p></div>
    <RequestForm data={data} onSaved={finishRequest}/>
   </div>
  </div>;
 return <Frame back="#mine" title="الترويج" description="تابع طلبات الإعلان والحملات التي وصلت للجيران.">
  {data.errors?.length>0&&<section className="panel" role="status"><b>بعض بيانات الترويج لم تكتمل</b><p>تعذر تحميل: {data.errors.map(key=>({packages:'الباقات',requests:'طلبات الإعلان',businesses:'أنشطتك',campaigns:'الحملات',trialPolicy:'سياسة التجربة'}[key]||key)).join('، ')}. الأقسام الأخرى ما زالت متاحة.</p><button type="button" className="btn secondary" onClick={refresh}>إعادة تحميل البيانات</button></section>}
  <section className="panel growth-pitch">
   <div><small>مساحة إعلانية محلية</small><h2>قدّم منتجك أو خدمتك لسكان النرجس بإعلان واضح</h2><p>اختار الهدف والمدة والميزانية، اعرض منتجًا أو خدمة حقيقية، وشوف شكل الإعلان قبل المراجعة. وبعد تشغيل الحملة تابع المشاهدات والضغطات.</p><div className="merchant-growth-benefits"><span>ظهور محلي داخل النرجس</span><span>ميزانية ومدة واضحتان</span><span>معاينة قبل الإرسال</span><span>متابعة النتائج الفعلية</span></div></div>
   {canRequest?<button className="btn" type="button" onClick={startRequest}>ابدأ إعلانك</button>:data.errors?.includes('businesses')?<p role="status">تعذر تحميل أنشطتك؛ باقي بيانات الترويج متاحة.</p>:data.businesses.length===0?<a className="btn" href="#business/new">أضف نشاطك أولًا</a>:data.errors?.includes('packages')?<p role="status">تعذر تحميل الباقات. أعد المحاولة قبل بدء طلب جديد.</p>:<p role="status">لا توجد باقات مفعّلة حاليًا. تقدر ترجع لاحقًا لبدء إعلانك.</p>}
  </section>
  {message&&<div className="merchant-growth-toast" role="status" aria-live="polite">{message}</div>}
  <div className="merchant-growth-tabs" role="tablist" aria-label="أقسام الترويج">
   <button type="button" role="tab" aria-selected={activeTab==='campaigns'} className={activeTab==='campaigns'?'active':''} onClick={()=>setActiveTab('campaigns')}>حملاتك ونتائجها <span>{data.campaigns.length.toLocaleString('ar-EG')}</span></button>
   <button type="button" role="tab" aria-selected={activeTab==='requests'} className={activeTab==='requests'?'active':''} onClick={()=>setActiveTab('requests')}>طلبات الإعلان <span>{data.requests.length.toLocaleString('ar-EG')}</span></button>
  </div>
  {activeTab==='campaigns'&&<section className="merchant-growth-list" role="tabpanel">
   {data.errors?.includes('campaigns')?<section className="panel" role="status">تعذر تحميل الحملات ونتائجها. باقي بيانات الترويج ما زالت متاحة.</section>:data.campaigns.length?data.campaigns.map(c=><article className="panel studio-campaign-card merchant-growth-card" key={c.campaign_id}>
    <div className="merchant-growth-card-heading"><div><small>حملة إعلانية</small><h3>{c.title}</h3></div><span className={c.enabled&&c.approval_status==='approved'&&c.payment_status==='confirmed'&&Date.parse(c.starts_at)<=Date.now()&&Date.parse(c.ends_at)>Date.now()?'merchant-campaign-active':''}>{c.enabled&&c.approval_status==='approved'&&c.payment_status==='confirmed'&&Date.parse(c.starts_at)<=Date.now()&&Date.parse(c.ends_at)>Date.now()?'نشطة':Date.parse(c.ends_at)<=Date.now()?'منتهية':'غير نشطة أو مجدولة'}</span></div>
    <small className="merchant-growth-dates">{day(c.starts_at)} — {day(c.ends_at)}</small>
    <div className="studio-card-metrics"><span>مشاهدات <b className="merchant-number">{Number(c.impressions||0).toLocaleString('ar-EG')}</b></span><span>ضغطات <b className="merchant-number">{Number(c.clicks||0).toLocaleString('ar-EG')}</b></span></div>
   </article>):<section className="panel merchant-growth-empty"><span aria-hidden="true">↗</span><h3>لسه مفيش حملات إعلانية</h3><p>ابدأ أول حملة، وتابع المشاهدات والضغطات بعد اعتمادها وتشغيلها.</p><button className="btn" type="button" disabled={!canRequest} onClick={startRequest}>طلب إعلان جديد</button></section>}
  </section>}
  {activeTab==='requests'&&<section className="merchant-growth-list" role="tabpanel">
   {data.errors?.includes('requests')?<section className="panel" role="status">تعذر تحميل طلبات الإعلان. باقي بيانات الترويج ما زالت متاحة.</section>:data.requests.length?data.requests.map(r=><article className="panel studio-campaign-card merchant-growth-card" key={r.id}>
    <div className="merchant-growth-card-heading"><div><small>طلب إعلان</small><h3>{r.title}</h3></div><span className={'merchant-request-status merchant-request-'+r.status}>{status[r.status]||'قيد المتابعة'}</span></div>
    {r.admin_message&&<p className="merchant-admin-message">{r.admin_message}</p>}
    {r.quoted_price!=null&&<p className="merchant-quoted-price">السعر المقترح: <b className="merchant-number">{fmt(r.quoted_price)}</b></p>}
    {r.status==='quoted'&&<button className="btn" disabled={busy===r.id} onClick={async()=>{if(!confirm('توافق على سعر الحملة '+fmt(r.quoted_price)+'؟ لا يتم الدفع إلكترونيًا.'))return;setBusy(r.id);try{await window.nargisGrowthAccept(r.id,Number(r.quoted_price));setMessage('تم قبول السعر. الإدارة تتواصل معك للتحصيل.');refresh()}catch(e){setMessage(window.nargisSafeUiErrorMessage?.(e,'تعذر قبول السعر. حاول مرة أخرى.')||'تعذر قبول السعر. حاول مرة أخرى.')}finally{setBusy('')}}}>{busy===r.id?'جارٍ تأكيد الموافقة…':'موافقة على السعر'}</button>}
   </article>):<section className="panel merchant-growth-empty"><span aria-hidden="true">✦</span><h3>مفيش طلبات إعلان لسه</h3><p>لما ترسل طلب إعلان جديد، هتتابع حالته ورسائل الإدارة من هنا.</p><button className="btn" type="button" disabled={!canRequest} onClick={startRequest}>إنشاء أول طلب إعلان</button></section>}
  </section>}
 </Frame>;
}
