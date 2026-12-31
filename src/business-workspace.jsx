import React, { useEffect, useMemo, useRef, useState } from 'react';
import './business-activity-photos.css';
import {ListingPhoto,ListingPhotoEditor,prepareSquareListingPhoto} from './listing-photo-v5.jsx';
import SpecialtyPicker, {BusinessCategoryGuide} from './business-specialty-picker.jsx';
import {ListingPhoto,ListingPhotoEditor,prepareSquareListingPhoto} from './listing-photo-v5.jsx';
import SpecialtyPicker, {BusinessCategoryGuide} from './business-specialty-picker.jsx';
async function encodeActivityPhoto(file,kind){
 if(!file||!String(file.type||'').startsWith('image/')||file.size>8*1024*1024)throw Error('اختر صورة مدعومة لا يزيد حجمها عن 8 ميجابايت.');
 const spec=kind==='cover'?{width:1200,height:1200}:{width:800,height:800},url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>40000000)throw Error('أبعاد الصورة كبيرة جدًا.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('تعذر تجهيز الصورة.');
  canvas.width=spec.width;canvas.height=spec.height;
  const scale=Math.min(spec.width/image.naturalWidth,spec.height/image.naturalHeight),width=image.naturalWidth*scale,height=image.naturalHeight*scale;
  ctx.fillStyle='#f8fafc';ctx.fillRect(0,0,spec.width,spec.height);
  ctx.fillStyle='#f8fafc';ctx.fillRect(0,0,spec.width,spec.height);
  ctx.drawImage(image,(spec.width-width)/2,(spec.height-height)/2,width,height);
  for(const quality of [.84,.76,.68,.58,.48,.38,.28,.2]){
   const blob=await new Promise((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(Error('تعذر تجهيز الصورة.')),'image/webp',quality));
   if(blob.type!=='image/webp')throw Error('المتصفح لا يدعم صيغة WebP.');
   if(blob.size>=12&&blob.size<=96000){
    const bytes=new Uint8Array(await blob.arrayBuffer());
    let binary='';
    for(let offset=0;offset<bytes.length;offset+=0x8000)binary+=String.fromCharCode(...bytes.subarray(offset,offset+0x8000));
    return btoa(binary);
   }
  }
  throw Error('حجم الصورة كبير. اختر صورة أبسط.');
 }finally{URL.revokeObjectURL(url);}
}

function useActivityPhotoPreview(file){
 const [url,setUrl]=useState('');
 useEffect(()=>{if(!file){setUrl('');return;}const next=URL.createObjectURL(file);setUrl(next);return()=>URL.revokeObjectURL(next);},[file]);
 return url;
}
function ActivityPhotoField({kind,label,file,saved,onFile,onReset}){
 const preview=useActivityPhotoPreview(file),inputRef=useRef(null),src=preview||saved?.src||'';
 return <div className="business-activity-photo-field">
  <span><b>{label}</b><small>مقاس مربع 1:1 · WebP تلقائيًا</small></span>
  <input ref={inputRef} type="file" data-review-photo={kind} accept="image/*" aria-label={label} onChange={event=>{if(onFile(event.target.files?.[0]||null)===false)event.currentTarget.value='';}}/>
  <small>{file?.name||(saved?.src?'توجد صورة محفوظة — اختر صورة جديدة للتعديل':'لم يتم اختيار صورة')}</small>
  {src?<div className="business-activity-photo-preview"><img src={src} alt={'معاينة '+label}/></div>:<div className="business-activity-photo-empty">لا توجد صورة</div>}
  {file?<button type="button" className="btn secondary business-activity-photo-reset" onClick={()=>{if(inputRef.current)inputRef.current.value='';onReset();}}>إلغاء اختيار الصورة</button>:null}
 </div>;
}
 useEffect(()=>{if(!file){setUrl('');return;}const next=URL.createObjectURL(file);setUrl(next);return()=>URL.revokeObjectURL(next);},[file]);
 return url;
}
function ActivityPhotoField({kind,label,file,saved,onFile,onReset}){
 const preview=useActivityPhotoPreview(file),inputRef=useRef(null),src=preview||saved?.src||'';
 return <div className="business-activity-photo-field">
  <span><b>{label}</b><small>مقاس مربع 1:1 · WebP تلقائيًا</small></span>
  <input ref={inputRef} type="file" accept="image/*" aria-label={label} onChange={event=>{if(onFile(event.target.files?.[0]||null)===false)event.currentTarget.value='';}}/>
  <small>{file?.name||(saved?.src?'توجد صورة محفوظة — اختر صورة جديدة للتعديل':'لم يتم اختيار صورة')}</small>
  {src?<div className="business-activity-photo-preview"><img src={src} alt={'معاينة '+label}/></div>:<div className="business-activity-photo-empty">لا توجد صورة</div>}
  {file?<button type="button" className="btn secondary business-activity-photo-reset" onClick={()=>{if(inputRef.current)inputRef.current.value='';onReset();}}>إلغاء اختيار الصورة</button>:null}
 </div>;
}

export function BusinessForm({active,ready,routeHash,shared}) {
  const {Icon}=shared;
  const editParts=routeHash.slice(1).split('/');
  const focusField=editParts[2]||'';
  const editParts=routeHash.slice(1).split('/');
  const focusField=editParts[2]||'';
  const editId=(()=>{try{return routeHash.startsWith('#edit/')?(decodeURIComponent(routeHash.slice(6))||'__invalid__'):'';}catch{return '__invalid__';}})();
  const [state,setState]=useState('loading');
  const [config,setConfig]=useState({categories:[],specialties:[],directorySections:[],directoryMap:[],modes:{},mallOptions:[]});
  const [mallSuggestion,setMallSuggestion]=useState('');
  const [mallSuggestionBusy,setMallSuggestionBusy]=useState(false);
  const [mallSuggestionNotice,setMallSuggestionNotice]=useState('');
  const [form,setForm]=useState({name:'',category_id:'shops',subcategory_id:'',area_id:'n1',description:'',public_location:'',hours_text:'',service_mode:'contact',public_phone:window.nargisMerchantContactPhone||'',social_links:{facebook:'',instagram:'',tiktok:'',youtube:'',website:'',whatsapp_group:'',whatsapp_phone:''},contact_consent:false,directory_section_ids:['shops'],mall_place_id:null});
  const [notice,setNotice]=useState('');
  const [errors,setErrors]=useState({});
  const [photoFiles,setPhotoFiles]=useState({cover:null,card:null});
  const [saving,setSaving]=useState(false);
  const [partialSaved,setPartialSaved]=useState(false);
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{if(active&&ready&&state==='profile-required'&&location.hash!=='#profile')location.replace('#profile');},[active,ready,state]);
  const [originalName,setOriginalName]=useState('');
  const [nameIssue,setNameIssue]=useState([]);
  const [nameCheck,setNameCheck]=useState({status:'idle'});
  const formRef=useRef(null);
  useEffect(()=>{
    if(!active||!ready||typeof window.nargisBusinessFormData!=='function')return;
    let cancelled=false;const controller=new AbortController();setState('loading');setNotice('');setPartialSaved(false);
    window.nargisBusinessFormData(editId,{signal:controller.signal}).then(data=>{if(cancelled||controller.signal.aborted)return;if(data.state!=='ready'){setState(data.state||'error');return;}setConfig({categories:data.categories,specialties:data.specialties,directorySections:data.directorySections||[],directoryMap:data.directoryMap||[],modes:data.modes,mallOptions:data.mallOptions||[]});setForm({...data.business,public_phone:data.business.public_phone||window.nargisMerchantContactPhone||'',contact_consent:data.business.contact_consent===true,original_name:data.business.name||'',original_category_id:data.business.category_id||'',original_subcategory_id:data.business.subcategory_id||'',original_area_id:data.business.area_id||'',original_mall_place_id:data.business.mall_place_id||null});setOriginalName(data.business.name||'');setPhotoFiles({cover:null,card:null});setMallSuggestion('');setMallSuggestionNotice('');setNameIssue(data.business.complianceIssues||[]);setState('ready');})
      .catch(error=>{if(!cancelled&&!controller.signal.aborted&&error?.code!=='NARGIS_ABORTED'&&error?.name!=='AbortError')setState('error');});
    return()=>{cancelled=true;controller.abort();};
  },[active,ready,editId,attempt]);
  useEffect(()=>{if(state!=='ready'||!focusField||!['name','category_id','subcategory_id','description','public_location','hours_text','service_mode','public_phone','image'].includes(focusField))return;if(focusField==='image'){const details=formRef.current?.querySelector('.business-optional-details');if(details)details.open=true;requestAnimationFrame(()=>requestAnimationFrame(()=>{const target=formRef.current?.querySelector('[data-review-photo="cover"]');target?.focus();target?.scrollIntoView({block:'center',behavior:'smooth'});}));return;}const target=formRef.current?.querySelector('[name="'+focusField+'"]');if(target){const details=target.closest('details:not([open])');if(details)details.open=true;target.focus();target.scrollIntoView({block:'center',behavior:'smooth'});}},[state,focusField]);
  useEffect(()=>{if(state!=='ready'||!focusField||!['name','category_id','subcategory_id','description','public_location','hours_text','service_mode','public_phone','image'].includes(focusField))return;if(focusField==='image'){const details=formRef.current?.querySelector('.business-optional-details');if(details)details.open=true;requestAnimationFrame(()=>requestAnimationFrame(()=>{const target=formRef.current?.querySelector('[data-review-photo="cover"]');target?.focus();target?.scrollIntoView({block:'center',behavior:'smooth'});}));return;}const target=formRef.current?.querySelector('[name="'+focusField+'"]');if(target){const details=target.closest('details:not([open])');if(details)details.open=true;target.focus();target.scrollIntoView({block:'center',behavior:'smooth'});}},[state,focusField]);
  const normalizeBusinessName=value=>String(value||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ؤ/g,'و').replace(/[ئىي]/g,'ي').replace(/ة/g,'ه').replace(/ـ/g,'').replace(/[\s\p{P}\p{Cc}]+/gu,'').toLowerCase();
  useEffect(()=>{
    const name=String(form.name||'').trim();
    if(name.length<2){setNameCheck({status:'idle'});return;}
    if(editId&&normalizeBusinessName(name)===normalizeBusinessName(originalName)&&!nameIssue.includes('duplicate_name')){setNameCheck({status:'unchanged'});return;}
    let cancelled=false;
    setNameCheck({status:'checking'});
    const timer=setTimeout(()=>{
      if(typeof window.nargisBusinessNameAvailable!=='function'){setNameCheck({status:'unknown'});return;}
      window.nargisBusinessNameAvailable(name,editId).then(available=>{if(!cancelled)setNameCheck({status:available===true?'available':available===false?'duplicate':'unknown'});}).catch(()=>{if(!cancelled)setNameCheck({status:'unknown'});});
    },400);
    return()=>{cancelled=true;clearTimeout(timer);};
  },[form.name,editId,originalName,nameIssue]);
  const specialties=useMemo(()=>config.specialties.filter(x=>x.category_id===form.category_id),[config.specialties,form.category_id]);
  if(!active)return null;
  const set=(key,value)=>setForm(current=>({...current,[key]:value}));
  const selectActivityPhoto=(kind,file)=>{if(!file)return true;if(!String(file.type||'').startsWith('image/')||file.size>8*1024*1024){setNotice('اختر صورة مدعومة لا يزيد حجمها عن 8 ميجابايت.');return false;}setPhotoFiles(current=>({...current,[kind]:file}));setNotice('');return true;};
  const selectActivityPhoto=(kind,file)=>{if(!file)return true;if(!String(file.type||'').startsWith('image/')||file.size>8*1024*1024){setNotice('اختر صورة مدعومة لا يزيد حجمها عن 8 ميجابايت.');return false;}setPhotoFiles(current=>({...current,[kind]:file}));setNotice('');return true;};
  const chooseCategory=id=>{setForm(current=>({...current,category_id:id,subcategory_id:'',directory_section_ids:[id]}));setErrors(current=>({...current,subcategory_id:''}));};
  const chooseSpecialty=id=>{setForm(current=>{const mapped=config.directoryMap.filter(x=>x.subcategory_id===id).map(x=>x.section_id).filter(sectionId=>sectionId!==current.category_id&&config.directorySections.some(section=>section.id===sectionId));return {...current,subcategory_id:id,directory_section_ids:[current.category_id,...mapped].slice(0,3)};});setErrors(current=>({...current,subcategory_id:''}));};
  const fieldError=key=>errors[key]?<small className="business-field-error" id={`business-error-${key}`} role="alert">{errors[key]}</small>:null;
  const collectStepErrors=stepNumber=>{
    const next={},node=formRef.current?.querySelector(`[data-step="${stepNumber}"]`);
    if(!node)return next;
    for(const field of node.querySelectorAll('input,select,textarea')){
      if(field.disabled)continue;
      const shouldValidate=field.required||(field.type==='url'&&String(field.value||'').trim());
      if(!shouldValidate||field.checkValidity())continue;
      const key=field.name||field.id||'field';
      next[key]=field.validity.valueMissing?'الحقل ده مطلوب.':field.validity.typeMismatch?'اكتب رابطًا صحيحًا يبدأ بـ https:// أو http://.':field.validity.patternMismatch?'راجع صيغة البيانات المدخلة.':field.validity.tooShort?'اكتب بيانات أطول شوية.':'راجع القيمة المدخلة.';
    }
    if(stepNumber===2&&form.mall_place_id==='__suggest__')next.mall_place_id='أرسل اقتراح المول أو اختر مولًا معتمدًا من القائمة.';
    if(stepNumber===1){
      if(!form.subcategory_id)next.subcategory_id='اختار التخصص الدقيق عشان نقدر نحدد دليل نشاطك.';
      if(['duplicate','checking','unknown'].includes(nameCheck.status))
        next.name=nameCheck.status==='duplicate'?'اسم النشاط مسجل بالفعل. اختار اسمًا مختلفًا.':nameCheck.status==='checking'?'استنى لحد ما نخلص التحقق من اسم النشاط.':'تعذر التأكد من عدم تكرار الاسم. حاول مرة أخرى قبل المتابعة.';
    }
    return next;
  };
  const focusValidationError=nextErrors=>{
    const firstKey=Object.keys(nextErrors).find(key=>nextErrors[key]);
    if(!firstKey)return;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const target=firstKey==='subcategory_id'?formRef.current?.querySelector('.ux-specialty-trigger'):formRef.current?.querySelector(`[name="${firstKey}"]`);
      const collapsedDetails=target?.closest('details:not([open])');if(collapsedDetails)collapsedDetails.open=true;
      target?.scrollIntoView?.({behavior:'smooth',block:'center'});
      target?.focus?.({preventScroll:true});
    }));
  };
  const errorLabels={name:'اسم النشاط',subcategory_id:'التخصص الدقيق',mall_place_id:'موقع النشاط داخل مول',description:'وصف النشاط',public_phone:'رقم التواصل',contact_consent:'الموافقة على ظهور رقم التواصل',facebook:'رابط Facebook',instagram:'رابط Instagram',tiktok:'رابط TikTok',youtube:'رابط YouTube',website:'الموقع الإلكتروني',whatsapp_group:'رابط جروب واتساب'};

  const submit=async e=>{
    e.preventDefault();
    if(saving||partialSaved)return;
    const allErrors=[1,2,3,4].reduce((all,stepNumber)=>({...all,...collectStepErrors(stepNumber)}),{});
    setErrors(allErrors);
    for(let stepNumber=1;stepNumber<=4;stepNumber++){const stepErrors=collectStepErrors(stepNumber);if(Object.keys(stepErrors).length){focusValidationError(stepErrors);return;}}
    setSaving(true);setNotice('');
    try{
      const photos={};for(const kind of ['cover','card'])if(photoFiles[kind])photos[kind]=await encodeActivityPhoto(photoFiles[kind],kind);const saved=await window.nargisSaveBusiness(editId,{...form,original_name:originalName,compliance_issues:nameIssue,photos});if(location.hash===routeHash){
        window.nargisSuccessV51?.(saved?.status==='approved'?'تم حفظ النشاط ونشر التعديلات':'تم حفظ النشاط. تابع حالته');
        setNotice('تم حفظ النشاط. تابع حالة النشر من أنشطتي.');
        location.hash='#mine';
      }
    }catch(error){
      if(error?.code==='NARGIS_DUPLICATE_BUSINESS_NAME'){
        setNameCheck({status:'duplicate'});
        setNotice(window.nargisSafeUiErrorMessage?.(error,'اسم النشاط مسجل بالفعل. اختر اسمًا مختلفًا.')||'اسم النشاط مسجل بالفعل. اختر اسمًا مختلفًا.');
      }else if(error?.code==='NARGIS_NAME_GUARD_NOT_READY'){
        setNameCheck({status:'unknown'});
        setNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر التحقق من عدم تكرار الاسم. حاول مرة أخرى لاحقًا.')||'تعذر التحقق من عدم تكرار الاسم. حاول مرة أخرى لاحقًا.');
      }else if(error?.code==='NARGIS_BUSINESS_SAVED_DIRECTORY_SECTIONS_FAILED'){
        setPartialSaved(true);
        setNotice(window.nargisSafeUiErrorMessage?.(error,'تم حفظ بيانات النشاط، لكن تعذر تحديث الأدلة. لا تعِد الإرسال.')||'تم حفظ بيانات النشاط، لكن تعذر تحديث الأدلة. لا تعِد الإرسال.');
      }else if(error?.code==='NARGIS_BUSINESS_SAVED_PHOTOS_FAILED'){
        setPartialSaved(true);setNotice('تم حفظ بيانات النشاط، لكن تعذر حفظ الصور. لا تعِد إرسال النشاط؛ افتح تعديل النشاط وارفع الصور مرة أخرى.');
        if(error.businessId&&location.hash===routeHash)location.hash='#edit/'+encodeURIComponent(error.businessId);
      }else setNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر الحفظ. راجع البيانات وحاول مرة أخرى.')||'تعذر الحفظ. راجع البيانات وحاول مرة أخرى.');
      setSaving(false);
    }
  };
  return <div className="business-form-page">
    <a className="form-back" href="#mine">‹ رجوع لأنشطتي</a>
    <header className="business-form-heading"><small>النرجس بيزنس</small><h1>{editId?'تعديل النشاط':'أضف نشاطك'}</h1><p>{editId?'التعديلات العادية تظهر فورًا للنشاط المعتمد. تغييرات هوية النشاط تحتاج مراجعة.':'اعتماد النشاط لأول مرة فقط، ثم يمكنك النشر مباشرة.'}</p></header>{form.review_reason?<p className="business-form-status" role="status">سبب قرار الإدارة: {form.review_reason}</p>:null}
    {state==='loading'?<div className="business-form-skeleton" aria-label="جاري تجهيز النموذج"><i/><i/><i/><i/></div>:null}
    
    {state==='signed-out'?<section className="role-home-message"><b>سجّل الدخول لإضافة نشاط</b><p>لازم تستخدم حسابك قبل إرسال البيانات للمراجعة.</p><a className="btn" href="#account">تسجيل الدخول</a></section>:null}
    {state==='error'?<section className="role-home-message" role="status"><b>تعذر تجهيز النموذج</b><p>قد يكون النشاط غير متاح للتعديل أو تعذر الاتصال.</p><button type="button" className="btn secondary" onClick={()=>setAttempt(x=>x+1)}>حاول مرة تانية</button></section>:null}
    {state==='ready'?<form ref={formRef} className="business-form-card" onSubmit={submit} noValidate>
            {Object.keys(errors).some(key=>errors[key])?<section className="business-validation-summary" role="alert" aria-live="assertive"><b>راجع البيانات التالية قبل المتابعة</b><ul>{Object.entries(errors).filter(([,message])=>message).map(([key,message])=><li key={key}><strong>{errorLabels[key]||'حقل مطلوب'}:</strong> {message}</li>)}</ul></section>:null}
      <div className="business-form-step" data-step="1">
        <div className="lock-form-section"><Icon name="shop" size={20}/><h2>بيانات النشاط</h2></div>
              <label className={`field ${errors.name?'has-error':''}`}>اسم النشاط<input name="name" required minLength="2" maxLength="40" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name?'business-error-name':undefined} value={form.name} onChange={e=>{set('name',e.target.value.slice(0,40));setNotice('');setErrors(current=>({...current,name:''}));}}/>{fieldError('name')}<small className={`business-name-check business-name-${nameCheck.status}`} role="status" aria-live="polite">{nameIssue.includes('name_too_long')&&form.name===originalName?'اسم النشاط الحالي أطول من 40 حرف؛ اختصره قبل الحفظ. ':''}{nameCheck.status==='checking'?'بنتأكد إن الاسم مش مسجل…':nameCheck.status==='duplicate'?'الاسم ده مسجل بالفعل. اختار اسمًا مختلفًا قبل الحفظ.':nameCheck.status==='available'?'الاسم متاح مبدئيًا. هنعمل فحص نهائي وقت الحفظ.':nameCheck.status==='unknown'?'فحص الأسماء غير متاح حاليًا؛ لن نرسل النشاط قبل التأكد من عدم تكراره.':'اكتب الاسم الحقيقي للنشاط كما يعرفه الجيران. الحد الأقصى 40 حرف.'}</small></label>
              <BusinessCategoryGuide items={config.categories} value={form.category_id} onChange={chooseCategory}/>
              <div className={`business-specialty-guide ${errors.subcategory_id?'has-error':''}`}><SpecialtyPicker Icon={Icon} items={specialties} value={form.subcategory_id||''} label="التخصص الدقيق" placeholder="اختار التخصص الأقرب لشغلك" emptyLabel="مسح الاختيار" onChange={chooseSpecialty}/>{fieldError('subcategory_id')}<small>التخصص مطلوب عشان نشاطك يظهر في الدليل الصحيح، مش في أقسام عشوائية.</small></div>
      </div>
      <div className="business-form-step" data-step="2">
        <div className="lock-form-section"><Icon name="pin" size={20}/><h2>المنطقة وطريقة تقديم الخدمة</h2></div>
              <div className="business-form-row"><label className="field">المنطقة<select name="area_id" value={form.area_id} onChange={e=>set('area_id',e.target.value)}><option value="n1">النرجس 1</option><option value="n2">النرجس 2</option></select></label><label className="field">طريقة تقديم الخدمة<select name="service_mode" value={form.service_mode||'contact'} onChange={e=>set('service_mode',e.target.value)}>{Object.entries(config.modes).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label></div>
              <section className="business-mall-location">
                <label className="field">موقع النشاط داخل مول <small>اختياري — اختار المول لو نشاطك موجود بداخله فعلًا</small>
                  <select name="mall_place_id" value={form.mall_place_id||''} onChange={e=>set('mall_place_id',e.target.value||null)}>
                    <option value="">النشاط مش داخل مول</option>
                    {config.mallOptions.map(mall=><option key={mall.id} value={mall.id}>{mall.name}{mall.operational_status==='under_construction'?' — تحت الإنشاء':mall.operational_status==='opening_soon'?' — قريب الافتتاح':''}</option>)}
                    <option value="__suggest__">المول مش موجود؟ اقترح إضافته</option>
                  </select>
                </label>
                {form.mall_place_id==='__suggest__'?<div className="business-mall-suggestion">
                  <label className="field">اسم المول<input value={mallSuggestion} maxLength="120" onChange={e=>setMallSuggestion(e.target.value)} placeholder="اكتب اسم المول"/></label>
                  <button type="button" className="btn secondary" disabled={mallSuggestionBusy||mallSuggestion.trim().length<2} onClick={async()=>{setMallSuggestionBusy(true);setMallSuggestionNotice('');try{const result=await window.nargisMallSuggestionSubmit(mallSuggestion.trim(),'','اقتراح من نموذج إضافة نشاط');setMallSuggestionNotice(result.state==='already_exists'?'المول موجود بالفعل في القائمة. اختاره من القائمة.':'وصل اقتراحك للإدارة للمراجعة.');setMallSuggestion('');set('mall_place_id',null);}catch(error){setMallSuggestionNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر إرسال الاقتراح.')||'تعذر إرسال الاقتراح.')}finally{setMallSuggestionBusy(false)}}}>{mallSuggestionBusy?'جارٍ الإرسال…':'إرسال الاقتراح للإدارة'}</button>
                  {mallSuggestionNotice?<small role="status">{mallSuggestionNotice}</small>:null}
                </div>:null}
              </section>
              <label className={`field ${errors.description?'has-error':''}`}>وصف النشاط<textarea name="description" aria-invalid={Boolean(errors.description)} aria-describedby={errors.description?'business-error-description':undefined} required minLength="5" maxLength="500" value={form.description} onChange={e=>set('description',e.target.value)} placeholder="اكتب وصفًا مختصرًا يساعد الجيران على معرفة نشاطك."/>{fieldError('description')}</label>
      </div>
      <details className="ux-fold business-optional-details"><summary><span className="lock-form-section"><Icon name="image" size={20}/><span>إضافات اختيارية: الصور والعنوان ومواعيد العمل</span></span><small>تقدر تضيفها الآن أو بعدين</small></summary><div className="business-form-step" data-step="3">
        <div className="lock-form-section"><Icon name="image" size={20}/><h2>صور النشاط والعنوان</h2></div>
              <section className="business-activity-photos" aria-label="صور النشاط"><h3>صور النشاط</h3><p>أرسل صور النشاط للمراجعة؛ لن تظهر الصورة الجديدة للسكان إلا بعد اعتماد الإدارة.</p><ActivityPhotoField kind="cover" label="صورة الكوفر" file={photoFiles.cover} saved={form.activity_photos?.cover} onFile={file=>selectActivityPhoto('cover',file)} onReset={()=>setPhotoFiles(current=>({...current,cover:null}))}/><ActivityPhotoField kind="card" label="صورة النشاط في البحث" file={photoFiles.card} saved={form.activity_photos?.card} onFile={file=>selectActivityPhoto('card',file)} onReset={()=>setPhotoFiles(current=>({...current,card:null}))}/></section>
              <section className="business-form-address"><div className="lock-form-section"><Icon name="home" size={20}/><h3>العنوان ومواعيد العمل</h3></div><div className="business-form-row"><label className="field">عنوان أو معلم عام <small>اختياري</small><input name="public_location" maxLength="120" value={form.public_location||''} onChange={e=>set('public_location',e.target.value)} placeholder="مثال: بجوار ميدان معروف"/></label><label className="field">مواعيد العمل <small>اختياري</small><input name="hours_text" maxLength="120" value={form.hours_text||''} onChange={e=>set('hours_text',e.target.value)} placeholder="مثال: يوميًا من 10 ص إلى 8 م"/></label></div></section>
      </div></details>
      <div className="business-form-step" data-step="4">
        <div className="lock-form-section"><Icon name="phone" size={20}/><h2>بيانات التواصل</h2></div>
              <label className={`field ${errors.public_phone?'has-error':''}`}>رقم التواصل المعلن<input name="public_phone" type="tel" inputMode="numeric" pattern="01[0125][0-9]{8}" maxLength="11" required aria-invalid={Boolean(errors.public_phone)} aria-describedby={errors.public_phone?'business-error-public_phone':undefined} value={form.public_phone||''} onChange={e=>set('public_phone',e.target.value.replace(/[^0-9]/g,'').slice(0,11))} placeholder="01xxxxxxxxx"/>{fieldError('public_phone')}<small>رقم النشاط الأساسي هيظهر للجيران بعد اعتماد النشاط. تقدر تعدّله لو مختلف عن رقم حسابك.</small></label>
              <label className="business-consent"><input type="checkbox" name="contact_consent" required checked={form.contact_consent===true} onChange={e=>set('contact_consent',e.target.checked)}/><span>أوافق على ظهور رقم التواصل ده للجمهور بعد اعتماد النشاط.</span></label>{fieldError('contact_consent')}
              <details className="ux-fold business-contact-optional"><summary><span>وسائل تواصل إضافية</span><small>اختياري</small></summary>
              <label className="field">رقم واتساب إضافي <small>اختياري — لو مختلف عن الرقم الأساسي</small><input name="whatsapp_phone" type="tel" inputMode="numeric" pattern="01[0125][0-9]{8}" maxLength="11" value={form.social_links?.whatsapp_phone||''} onChange={e=>set('social_links',{...form.social_links,whatsapp_phone:e.target.value.replace(/[^0-9]/g,'').slice(0,11)})} placeholder="01xxxxxxxxx"/><small>سيظهر كوسيلة تواصل إضافية بجانب رقم النشاط.</small></label>
              <details className="ux-fold business-social-fields business-form-accordion"><summary><span className="lock-form-section"><Icon name="user" size={20}/><span>حسابات التواصل الاجتماعي</span></span><small>اختياري</small></summary>
                <div className="business-form-row"><label className="field">Facebook<input name="facebook" type="url" inputMode="url" dir="ltr" className="business-url-input" aria-invalid={Boolean(errors.facebook)} aria-describedby={errors.facebook?'business-error-facebook':undefined} maxLength="300" placeholder="https://facebook.com/..." value={form.social_links?.facebook||''} onChange={e=>{set('social_links',{...form.social_links,facebook:e.target.value});setErrors(current=>({...current,facebook:''}));}}/>{fieldError('facebook')}</label><label className="field">Instagram<input name="instagram" type="url" inputMode="url" dir="ltr" className="business-url-input" aria-invalid={Boolean(errors.instagram)} aria-describedby={errors.instagram?'business-error-instagram':undefined} maxLength="300" placeholder="https://instagram.com/..." value={form.social_links?.instagram||''} onChange={e=>{set('social_links',{...form.social_links,instagram:e.target.value});setErrors(current=>({...current,instagram:''}));}}/>{fieldError('instagram')}</label></div>
                <div className="business-form-row"><label className="field">TikTok<input name="tiktok" type="url" inputMode="url" dir="ltr" className="business-url-input" aria-invalid={Boolean(errors.tiktok)} aria-describedby={errors.tiktok?'business-error-tiktok':undefined} maxLength="300" placeholder="https://tiktok.com/@..." value={form.social_links?.tiktok||''} onChange={e=>{set('social_links',{...form.social_links,tiktok:e.target.value});setErrors(current=>({...current,tiktok:''}));}}/>{fieldError('tiktok')}</label><label className="field">YouTube<input name="youtube" type="url" inputMode="url" dir="ltr" className="business-url-input" aria-invalid={Boolean(errors.youtube)} aria-describedby={errors.youtube?'business-error-youtube':undefined} maxLength="300" placeholder="https://youtube.com/..." value={form.social_links?.youtube||''} onChange={e=>{set('social_links',{...form.social_links,youtube:e.target.value});setErrors(current=>({...current,youtube:''}));}}/>{fieldError('youtube')}</label></div>
                <label className="field">الموقع الإلكتروني <small>اختياري</small><input name="website" type="url" inputMode="url" dir="ltr" className="business-url-input" aria-invalid={Boolean(errors.website)} aria-describedby={errors.website?'business-error-website':undefined} maxLength="300" placeholder="https://example.com" value={form.social_links?.website||''} onChange={e=>{set('social_links',{...form.social_links,website:e.target.value});setErrors(current=>({...current,website:''}));}}/>{fieldError('website')}</label>
                <label className="field">رابط جروب واتساب <small>اختياري</small><input name="whatsapp_group" type="url" inputMode="url" dir="ltr" className="business-url-input" aria-invalid={Boolean(errors.whatsapp_group)} aria-describedby={errors.whatsapp_group?'business-error-whatsapp_group':undefined} maxLength="300" placeholder="https://chat.whatsapp.com/..." value={form.social_links?.whatsapp_group||''} onChange={e=>{set('social_links',{...form.social_links,whatsapp_group:e.target.value});setErrors(current=>({...current,whatsapp_group:''}));}}/>{fieldError('whatsapp_group')}<small>ضع رابط دعوة الجروب من واتساب؛ سيظهر للزوار كرابط انضمام مستقل.</small></label>
              </details></details>
        <div className="business-form-step-actions"><button className="btn business-submit" type="submit" disabled={saving||partialSaved||['duplicate','checking','unknown'].includes(nameCheck.status)}>{saving?(editId?'جارٍ حفظ التعديلات…':'جارٍ إرسال النشاط…'):partialSaved?'تم حفظ بيانات النشاط':editId?'حفظ التعديلات':'إرسال النشاط للمراجعة'}</button></div>
        <p className="business-form-status" role="status" aria-live="polite">{notice}</p>{partialSaved?<a className="form-back" href="#mine">العودة لأنشطتي دون إعادة الإرسال</a>:null}
      </div>
    </form>:null}
  </div>;
}
function merchantRepairFocusV1(reason,type){
 const value=String(reason||'');
 if(!value)return '';
 if(/صورة/.test(value))return 'image';
 if(/اسم|مكرر/.test(value))return type==='offers'?'title':'name';
 if(/وصف/.test(value))return 'description';
 if(/سعر/.test(value))return 'price';
 if(/تصنيف/.test(value))return 'kind';
 return '';
}
function merchantRepairFocusV1(reason,type){
 const value=String(reason||'');
 if(!value)return '';
 if(/صورة/.test(value))return 'image';
 if(/اسم|مكرر/.test(value))return type==='offers'?'title':'name';
 if(/وصف/.test(value))return 'description';
 if(/سعر/.test(value))return 'price';
 if(/تصنيف/.test(value))return 'kind';
 return '';
}
export function BusinessManage({active,ready,routeHash,shared}) {
  const {Icon,ReferenceCategoryArt,businessState}=shared;
  const parts=routeHash.slice(1).split('/');
  const focusField=parts[4]||'';
  const focusField=parts[4]||'';
  const mode=parts[0]==='manage'?'manage':parts[0]==='item'?'item':'';
  const type=mode==='item'?(parts[1]==='offers'||parts[1]==='catalog_items'?parts[1]:'__invalid__'):'catalog_items';
  const businessId=(()=>{try{return decodeURIComponent(mode==='manage'?parts[1]||'':parts[2]||'');}catch{return '__invalid__';}})();
  const itemId=(()=>{try{return mode==='item'?decodeURIComponent(parts[3]||''):'';}catch{return '__invalid__';}})();
  const [state,setState]=useState('loading');
  const [data,setData]=useState({business:null,items:[],offers:[]});
  const deleted=Boolean(data.business?.deleted_at);
  const [metrics,setMetrics]=useState({state:'idle',items:[]});
  const [item,setItem]=useState({name:'',title:'',kind:'product',description:'',price:'',old_price:'',available:true,starts_at:'',ends_at:'',until_sold_out:false,merchant_enabled:true,merchant_deleted_at:null});
  const [notice,setNotice]=useState('');
  const [saving,setSaving]=useState(false);
  const [deletingItem,setDeletingItem]=useState(false);
  const [offerActionId,setOfferActionId]=useState('');
  const [offerActionNotice,setOfferActionNotice]=useState('');
  const [itemDeleteNotice,setItemDeleteNotice]=useState('');
  const [savedItemId,setSavedItemId]=useState('');
  const [savedItemStatus,setSavedItemStatus]=useState('');
  const [productPhotoFile,setProductPhotoFile]=useState(null);
  const productPhotoInputRef=useRef(null);
  const [offerPhotoFile,setOfferPhotoFile]=useState(null);
  const [offerPhotoPreview,setOfferPhotoPreview]=useState('');
  const offerPhotoInputRef=useRef(null);
  const [attempt,setAttempt]=useState(0);
  const [metricsAttempt,setMetricsAttempt]=useState(0);
  const [deleteBusy,setDeleteBusy]=useState(false);
  const [deleteNotice,setDeleteNotice]=useState('');
  const [deleteConfirmOpen,setDeleteConfirmOpen]=useState(false);
  const [activeTab,setActiveTab]=useState('overview');
  const [settingsView,setSettingsView]=useState('main');
  const [permanentDeleteName,setPermanentDeleteName]=useState('');
  const [permanentDeleteBusy,setPermanentDeleteBusy]=useState(false);
  const [permanentDeleteNotice,setPermanentDeleteNotice]=useState('');
  const deleteConfirmRef=useRef(null);
  const deleteTriggerRef=useRef(null);
  const deleteWasOpen=useRef(false);
  useEffect(()=>{if(state!=='ready'||mode!=='item'||!focusField||focusField==='image'&&type==='catalog_items')return;const target=document.querySelector('[data-review-field="'+focusField+'"]');if(target){target.focus();target.scrollIntoView({block:'center',behavior:'smooth'});}},[state,mode,focusField,type,itemId]);
  useEffect(()=>{if(state!=='ready'||mode!=='item'||!focusField||focusField==='image'&&type==='catalog_items')return;const target=document.querySelector('[data-review-field="'+focusField+'"]');if(target){target.focus();target.scrollIntoView({block:'center',behavior:'smooth'});}},[state,mode,focusField,type,itemId]);
  useEffect(()=>{
    setActiveTab('overview');
    setSettingsView('main');
    setPermanentDeleteName('');
    setPermanentDeleteNotice('');
    setDeleteNotice('');
    setDeleteConfirmOpen(false);
  },[businessId,mode]);
  useEffect(()=>{
    if(deleteConfirmOpen)deleteConfirmRef.current?.querySelector('button')?.focus();
    else if(deleteWasOpen.current)deleteTriggerRef.current?.focus();
    deleteWasOpen.current=deleteConfirmOpen;
  },[deleteConfirmOpen]);
  useEffect(()=>{
    if(!deleteConfirmOpen)return;
    const handleKeyDown=event=>{
      if(event.key==='Escape'&&!deleteBusy){setDeleteConfirmOpen(false);return;}
      if(event.key!=='Tab')return;
      const focusable=Array.from(deleteConfirmRef.current?.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')||[]);
      if(!focusable.length){event.preventDefault();deleteConfirmRef.current?.focus();return;}
      const first=focusable[0],last=focusable[focusable.length-1];
      if(!deleteConfirmRef.current?.contains(document.activeElement)){event.preventDefault();first.focus();}
      else if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    };
    window.addEventListener('keydown',handleKeyDown);
    return ()=>window.removeEventListener('keydown',handleKeyDown);
  },[deleteConfirmOpen,deleteBusy]);
  useEffect(()=>{
    if(!active||!ready||!mode)return;
    let cancelled=false;const controller=new AbortController();setState('loading');setNotice('');
    const load=mode==='manage'?window.nargisBusinessManageFeed?.(businessId,{signal:controller.signal}):window.nargisBusinessItemFormData?.(type,businessId,itemId,{signal:controller.signal});
    if(!load||typeof load.then!=='function'){setState('error');return()=>controller.abort();}
    Promise.resolve(load).then(result=>{if(cancelled||controller.signal.aborted)return;if(result.state!=='ready'){setState(result.state||'error');return;}if(mode==='manage'){setData(result);setState('ready');}else{setData({business:result.business,items:[],offers:[]});setItem(result.item);setState('ready');}}).catch(error=>{if(!cancelled&&!controller.signal.aborted&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED')setState('error');});
    return()=>{cancelled=true;controller.abort();};
  },[active,ready,mode,type,businessId,itemId,attempt]);
  useEffect(()=>{
    if(!active||!ready||mode!=='manage'||deleted)return;
    let cancelled=false;const controller=new AbortController();setMetrics({state:'loading',items:[]});
    if(typeof window.nargisBusinessMetrics!=='function'){setMetrics({state:'error',items:[]});return()=>controller.abort();}
    window.nargisBusinessMetrics(businessId,{signal:controller.signal}).then(result=>{if(!cancelled&&!controller.signal.aborted)setMetrics({state:'ready',items:Array.isArray(result)?result:[]});}).catch(error=>{if(!cancelled&&!controller.signal.aborted&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED')setMetrics({state:'error',items:[]});});
    return()=>{cancelled=true;controller.abort();};
  },[active,ready,mode,businessId,metricsAttempt,deleted]);
  useEffect(()=>{
    if(!offerPhotoFile){setOfferPhotoPreview('');return;}
    const url=URL.createObjectURL(offerPhotoFile);
    setOfferPhotoPreview(url);
    return()=>URL.revokeObjectURL(url);
  },[offerPhotoFile]);
  useEffect(()=>{setOfferPhotoFile(null);setSavedItemId('');setSavedItemStatus('');},[businessId,mode,type,itemId]);
  if(!active)return null;
  const money=value=>value==null||value===''?'السعر عند التواصل':`${new Intl.NumberFormat('ar-EG',{maximumFractionDigits:2}).format(Number(value))} ج.م`;
  const itemStatusLabel=status=>({pending:'قيد التقييم الآلي',approved:'مقبول ويظهر للسكان',rejected:'مرفوض — يحتاج تعديلًا',suspended:'موقوف'}[status]||status||'بانتظار التقييم');
  const dateValue=value=>{const date=new Date(value);return Number.isNaN(+date)?'':new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,16);};
  const set=(key,value)=>setItem(current=>({...current,[key]:value}));
  const toggleBusinessVisibility=async()=>{
    if(deleteBusy)return;
    const restore=deleted;
    setDeleteConfirmOpen(false);setDeleteBusy(true);setDeleteNotice('');
    try{
      if(restore)await window.nargisRestoreBusiness(businessId);else await window.nargisSoftDeleteBusiness(businessId);
      window.nargisSuccessV51?.(restore?'تمت إعادة النشاط':'تم إخفاء النشاط');
      location.hash='#mine';
    }catch(error){setDeleteNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر تنفيذ العملية. حاول مرة أخرى.')||'تعذر تنفيذ العملية. حاول مرة أخرى.');}
    finally{setDeleteBusy(false);}
  };
  const retryOfferPhoto=async()=>{
    if(type!=='offers'||!savedItemId||!offerPhotoFile||saving)return;
    setSaving(true);setNotice('');
    try{
      const prepared=await prepareSquareListingPhoto(offerPhotoFile);
      await window.nargisSaveListingPhotoV5('offer',savedItemId,prepared);
      window.nargisSuccessV51?.('تم حفظ صورة العرض');
      setOfferPhotoFile(null);if(offerPhotoInputRef.current)offerPhotoInputRef.current.value='';
      setSavedItemId('');setNotice('تم حفظ صورة العرض بنجاح.');
      if(location.hash===routeHash)location.hash='#manage/'+encodeURIComponent(businessId);
    }catch(error){setNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر حفظ الصورة. جرّب مرة أخرى دون إعادة إرسال العرض.')||'تعذر حفظ الصورة. جرّب مرة أخرى دون إعادة إرسال العرض.');}
    finally{setSaving(false);}
  };
  const submit=async e=>{
    e.preventDefault();if(saving||(type==='offers'&&savedItemId))return;
    setSaving(true);setNotice('');
    try{
      const preparedPhoto=type==='catalog_items'&&productPhotoFile?await prepareSquareListingPhoto(productPhotoFile):type==='offers'&&offerPhotoFile?await prepareSquareListingPhoto(offerPhotoFile):'';
      const saved=await window.nargisSaveBusinessItem(type,businessId,itemId,item);
      if(preparedPhoto){
        if(!saved?.id)throw Error('تم حفظ البيانات لكن تعذر تأكيد رقم السجل لحفظ الصورة. افتح السجل من القائمة للتحقق.');
        try{if(type==='offers')await window.nargisSaveListingPhotoV5('offer',saved.id,preparedPhoto);else await window.nargisSaveListingPhotoV5('product',saved.id,preparedPhoto);}
        catch(photoError){
          setSavedItemId(saved.id);setSavedItemStatus(saved.status||'');
          setNotice(type==='offers'?'تم حفظ بيانات العرض، لكن الصورة لم تُحفظ. العرض لن يُرسل مرة ثانية؛ اضغط «إعادة حفظ الصورة فقط».':'تم حفظ بيانات المنتج، لكن تعذر حفظ الصورة. المنتج محفوظ ولن نكرر إرساله. افتح تعديل المنتج وأعد اختيار الصورة فقط.');
          setSaving(false);return;
        }
      }
      if(location.hash===routeHash){
        if(!itemId&&type==='catalog_items'){
          setSavedItemId(saved?.id||'');setSavedItemStatus(saved?.status||'');
          setItem({name:'',title:'',kind:'product',description:'',price:'',old_price:'',available:true,starts_at:'',ends_at:''});
          setProductPhotoFile(null);if(productPhotoInputRef.current)productPhotoInputRef.current.value='';
          setNotice(saved?.status==='approved'?'تم حفظ المنتج وصورته بنجاح. أضف المنتج التالي مباشرة.':'تم حفظ المنتج وصورته وإرسالهما للمراجعة. يمكنك إضافة منتج آخر الآن.');
          setSaving(false);return;
        }
        window.nargisSuccessV51?.(saved?.status==='approved'?'تم النشر بنجاح':type==='offers'?'تم حفظ العرض وصورته':'تم حفظ المنتج أو الخدمة. تابع حالته');
        location.hash='#manage/'+encodeURIComponent(businessId);
      }
    }catch(error){setNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر الحفظ. راجع البيانات وحاول مرة أخرى.')||'تعذر الحفظ. راجع البيانات وحاول مرة أخرى.');setSaving(false);}
  };
  const changeOfferState=async(row,action)=>{
    if(!row?.id||offerActionId)return;
    if(action==='delete'&&!window.confirm('حذف العرض من قائمة نشاطك؟ سيختفي عن السكان مع الاحتفاظ بسجله لأغراض المراجعة.'))return;
    setOfferActionId(row.id);setOfferActionNotice('');
    try{
      await window.nargisSetBusinessOfferState(businessId,row.id,action==='delete'?{deleted:true}:{enabled:action==='enable'});
      window.nargisSuccessV51?.(action==='delete'?'تم حذف العرض':action==='enable'?'تم تشغيل العرض':'تم إيقاف العرض');
      setAttempt(value=>value+1);
    }catch(error){setOfferActionNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر تحديث العرض. حاول مرة أخرى.')||'تعذر تحديث العرض. حاول مرة أخرى.');}
    finally{setOfferActionId('');}
  };
  const permanentlyDeleteBusiness=async()=>{if(permanentDeleteBusy||permanentDeleteName.trim()!==String(data.business?.name||''))return;setPermanentDeleteBusy(true);setPermanentDeleteNotice('');try{const result=await window.nargisDeleteBusinessPermanentlyV1?.({businessId,confirmationName:permanentDeleteName.trim()});if(result?.state==='deleted'){window.nargisSuccessV51?.('تم حذف النشاط نهائيًا');location.hash='#mine';return;}const messages={not_found:'النشاط لم يعد موجودًا.',unauthorized:'لا تملك صلاحية حذف هذا النشاط.',name_mismatch:'اسم النشاط غير مطابق.',stale:'تغيرت بيانات النشاط. حدّث الصفحة وحاول مرة أخرى.',protected_owner:'هذا النشاط تابع لحساب محمي ولا يمكن حذفه.',blocked_trial_award:'النشاط مرتبط بمكافأة قائمة؛ راجعها أولًا.',blocked_pending_ads:'هناك طلب إعلان قيد المراجعة.',blocked_pending_payment:'هناك دفعة إعلان غير محسومة.',blocked_linked_ad_request:'هناك طلب إعلاني مرتبط بحملة نشطة.',blocked_pending_booking:'هناك حجز إعلاني لم يُحسم.',blocked_dependency:'هناك ارتباط محفوظ يمنع الحذف الآمن.'};setPermanentDeleteNotice(messages[result?.state]||'لم يؤكد النظام حذف النشاط. حدّث الصفحة وحاول مرة أخرى.');}catch(error){setPermanentDeleteNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر حذف النشاط. تحقق من الاتصال والصلاحية.')||'تعذر حذف النشاط.');}finally{setPermanentDeleteBusy(false);}};
  const deleteCurrentItem=async()=>{
    if(type!=='catalog_items'||!itemId||deletingItem)return;
    if(!window.confirm('حذف المنتج من قائمة نشاطك؟ سيختفي من دليل السكان، مع الاحتفاظ بسجلات البلاغات لأغراض المراجعة.'))return;
    setDeletingItem(true);setItemDeleteNotice('');
    try{await window.nargisDeleteBusinessItem(type,businessId,itemId);window.nargisSuccessV51?.('تم حذف المنتج');location.hash='#manage/'+encodeURIComponent(businessId);}
    catch(error){setItemDeleteNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر حذف المنتج. حاول مرة أخرى.')||'تعذر حذف المنتج. حاول مرة أخرى.');}
    finally{setDeletingItem(false);}
  };
  return <div className="business-manage-page">
    <a className="form-back" href={mode==='item'?`#manage/${encodeURIComponent(businessId)}`:'#mine'}>‹ {mode==='item'?'النشاط':'أنشطتي'}</a>
    {state==='loading'?<div className="business-form-skeleton" aria-label="جاري تحميل النشاط"><i/><i/><i/></div>:null}
    {state==='signed-out'?<section className="role-home-message"><b>سجّل الدخول للمتابعة</b><p>المنتجات والعروض متاحة من حساب صاحب النشاط.</p><a className="btn" href="#account">تسجيل الدخول</a></section>:null}
    {state==='unavailable'?<section className="role-home-message"><b>النشاط غير متاح لهذه العملية</b><p>تأكد من ملكية النشاط أو حالة اعتماده.</p><a className="btn secondary" href="#mine">العودة لأنشطتي</a></section>:null}
    {state==='error'?<section className="role-home-message" role="status"><b>تعذر تحميل بيانات النشاط</b><p>تحقق من الاتصال وحاول مرة أخرى.</p><button className="btn secondary" type="button" onClick={()=>setAttempt(x=>x+1)}>حاول مرة تانية</button></section>:null}
    {state==='ready'&&mode==='manage'?<>
      <header className="business-manage-heading"><small>{data.business?.area_id==='n2'?'النرجس 2':'النرجس 1'} · {deleted?'محذوف من دليل السكان':businessState[data.business?.status]||data.business?.status}</small><h1>{window.nargisSafeUiText?.(data.business?.name)||data.business?.name}</h1><p>{window.nargisSafeUiText?.(data.business?.description)||data.business?.description}</p>{data.business?.review_reason?<p className="business-form-status" role="status">سبب قرار الإدارة: {data.business.review_reason} <a href={'#edit/'+encodeURIComponent(businessId)+'/'+(/صورة/.test(data.business.review_reason)?'image':/اسم/.test(data.business.review_reason)?'name':/وصف/.test(data.business.review_reason)?'description':/تصنيف/.test(data.business.review_reason)?'category_id':/تواصل/.test(data.business.review_reason)?'public_phone':'name')}>تعديل النشاط ومعالجة السبب</a></p>:null}{deleted?<p className="notice">النشاط مخفي عن السكان. بياناته ومنتجاته محفوظة ويمكنك استعادته.</p>:null}<div className="business-manage-actions">{!deleted&&data.business?.status==='approved'?<><a className="btn" href={`#item/catalog_items/${encodeURIComponent(businessId)}`}>إضافة منتج</a><a className="btn business-offer-cta" href={`#item/offers/${encodeURIComponent(businessId)}`}>إنشاء عرض</a></>:null}</div></header>
      <nav className="business-activity-tabs" aria-label="أقسام النشاط">{[['overview','نظرة عامة'],['products','المنتجات'],['offers','العروض'],['settings','الإعدادات']].map(([key,label])=><button type="button" key={key} className={activeTab===key?'is-active':''} aria-pressed={activeTab===key} onClick={()=>{setActiveTab(key);if(key==='settings')setSettingsView('main');}}>{label}</button>)}</nav>
      {activeTab==='overview'&&!deleted&&<section className="lock-tools" aria-label="أدوات النشاط"><h2>أدوات النشاط</h2><div className="lock-tools-grid">
        {data.business?.status==='approved'?<><a href={`#merchant-inbox/${encodeURIComponent(businessId)}/0`}><Icon name="list" size={21}/><span>طلبات الجيران</span></a><a href={`#merchant05/${encodeURIComponent(businessId)}`}><Icon name="check" size={21}/><span>التوثيق والولاء</span></a></>:null}
        </div></section>}
      {activeTab==='overview'&&!deleted&&data.business?.status==='approved'&&<section className="business-metrics" aria-label="إحصائيات النشاط خلال آخر 30 يومًا"><div className="business-metrics-heading"><div><small>آخر 30 يومًا</small><b>إحصائيات نشاطك</b></div>{metrics.state==='loading'?<span role="status">جارٍ التحميل…</span>:null}</div>{metrics.state==='ready'?<div className="business-metrics-grid">{[{event:'view',label:'مشاهدات النشاط'},{event:'catalog',label:'فتح المنتجات'},{event:'contact',label:'ضغطات التواصل'}].map(metric=><article key={metric.event}><b>{Number(metrics.items.find(item=>item.event===metric.event)?.total||0).toLocaleString('ar-EG')}</b><span>{metric.label}</span></article>)}</div>:null}{metrics.state==='error'?<div className="business-metrics-error" role="status">تعذر تحميل الإحصائيات الآن. <button type="button" onClick={()=>setMetricsAttempt(value=>value+1)}>إعادة المحاولة</button></div>:null}</section>}
      {activeTab==='overview'&&!deleted&&data.business?.status==='approved'&&<a className="rating-feedback-link" href={`#rating-feedback/${encodeURIComponent(businessId)}`}><span>★ التقييمات والجودة</span><small>آراء العملاء وجودة النشاط ‹</small></a>}
      {activeTab==='overview'&&!deleted&&data.business?.status!=='approved'?<section className="role-home-message"><b>إضافة المنتجات والعروض متاحة بعد اعتماد النشاط</b><p>تقدر تعديل بيانات النشاط وإعادة تقديمه للمراجعة من هنا.</p></section>:null}
      {activeTab==='settings'&&<section className="business-settings-panel">
        {settingsView==='main'?<>
          <h2>إعدادات النشاط</h2>
          <div className="business-settings-links">
            <a href={`#edit/${encodeURIComponent(businessId)}`}><b>بيانات النشاط</b><span>الاسم والوصف والموقع ووسائل التواصل</span><Icon name="chevron-left" size={19}/></a>
            <button type="button" onClick={()=>setSettingsView('visibility')}><b>ظهور النشاط</b><span>{deleted?'النشاط مخفي حاليًا — خيارات الاستعادة':'التحكم في ظهور نشاطك داخل دليل السكان'}</span><Icon name="chevron-left" size={19}/></button>
            <button type="button" onClick={()=>setSettingsView('delete')}><b>حذف النشاط</b><span>مراجعة خيارات الحذف وشروطه قبل المتابعة</span><Icon name="chevron-left" size={19}/></button>
          </div>
        </>:null}
        {settingsView==='visibility'?<section className="business-settings-detail">
          <button type="button" className="business-settings-back" onClick={()=>setSettingsView('main')}><Icon name="chevron-left" size={18}/> الإعدادات</button>
          <h2>ظهور النشاط</h2>
          <p>{deleted?'النشاط غير ظاهر حاليًا في دليل السكان. يمكنك استعادته ليظهر وفق حالة النشر الحالية.':'عند إخفاء النشاط، لن يظهر في دليل السكان وستتوقف حملاته المرتبطة. بياناتك ومنتجاتك وعروضك تظل محفوظة ويمكنك استعادته لاحقًا.'}</p>
          <button type="button" className={deleted?'btn merchant-restore-button':'btn merchant-danger-button'} ref={deleteTriggerRef} disabled={deleteBusy} onClick={()=>setDeleteConfirmOpen(true)}>{deleteBusy?'جارٍ التنفيذ…':deleted?'استعادة النشاط':'إخفاء النشاط'}</button>
          {deleteNotice&&<p className="merchant-danger-message" role="status">{deleteNotice}</p>}
        </section>:null}
        {settingsView==='delete'?<section className="business-settings-detail">
          <button type="button" className="business-settings-back" onClick={()=>setSettingsView('main')}><Icon name="chevron-left" size={18}/> الإعدادات</button>
          <h2>حذف النشاط نهائيًا</h2>
          <p>الحذف نهائي ولا يمكن التراجع عنه. قبل السماح به، يفحص النظام الارتباطات والحجوزات والطلبات المالية والسجلات المحمية. قد يمنعك النظام من الحذف إذا كان هناك ارتباط يحتاج إلى تسوية.</p>
          <label className="field">اكتب اسم النشاط للتأكيد<input value={permanentDeleteName} onChange={event=>setPermanentDeleteName(event.target.value)} autoComplete="off"/></label>
          <button type="button" className="btn merchant-danger-button" disabled={permanentDeleteBusy||permanentDeleteName.trim()!==String(data.business?.name||'')} onClick={permanentlyDeleteBusiness}>{permanentDeleteBusy?'جارٍ التحقق والحذف…':'تأكيد حذف النشاط نهائيًا'}</button>
          {permanentDeleteNotice&&<p role="status">{permanentDeleteNotice}</p>}
        </section>:null}
        {deleteConfirmOpen?<div className="merchant-confirm-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&!deleteBusy)setDeleteConfirmOpen(false)}}><section className="merchant-confirm-sheet" ref={deleteConfirmRef} tabIndex="-1" role="dialog" aria-modal="true" aria-labelledby="merchant-confirm-title" aria-describedby="merchant-confirm-description"><span className="merchant-confirm-icon">!</span><h2 id="merchant-confirm-title">{deleted?'تأكيد استعادة النشاط':'تأكيد إخفاء النشاط'}</h2><p id="merchant-confirm-description">{deleted?'سيعود النشاط للظهور وفق حالته الحالية وسيظل خاضعًا لقواعد النشر المعتادة.':'سيختفي النشاط من دليل السكان وتتوقف حملاته المرتبطة. لن تُحذف المنتجات أو العروض أو السجلات، ويمكنك استعادته لاحقًا.'}</p><div className="merchant-confirm-actions"><button type="button" className="btn secondary" disabled={deleteBusy} onClick={()=>setDeleteConfirmOpen(false)}>إلغاء</button><button type="button" className={deleted?'btn merchant-restore-button':'btn merchant-danger-button'} disabled={deleteBusy} onClick={toggleBusinessVisibility}>{deleteBusy?'جارٍ التنفيذ…':deleted?'تأكيد الاستعادة':'تأكيد الإخفاء'}</button></div></section></div>:null}
      </section>}
      {activeTab==='products'&&!deleted&&<><div className="role-home-section-title"><div><small>محتوى مرتبط بهذا النشاط</small><h2>المنتجات والمنيو والخدمات</h2></div></div>
      {data.items?.length?<div className="managed-items">{data.items.map(row=><article className="managed-item" key={row.id}><ListingPhoto className="managed-item-icon" kind="product" id={row.id} owner fallback={<ReferenceCategoryArt name={row.kind==='service'?'tools':row.kind==='menu'?'bowl':'store'}/>}/><div><b>{window.nargisSafeUiText?.(row.name)||row.name}</b><div className="managed-item-meta"><span className="managed-item-kind">{row.kind==='menu'?'منيو':row.kind==='service'?'خدمة':'منتج'}</span><span className={`business-state state-${row.status||'unknown'}`}>{itemStatusLabel(row.status)}</span>{row.available===false?<span className="business-state state-unavailable">غير متاح</span>:null}</div><p>{row.description}</p>{row.review_reason?<p className="business-form-status" role="status">سبب القرار: {row.review_reason}</p>:null}</div><div className="managed-item-side"><strong>{money(row.price)}</strong>{row.status!=='suspended'?<a href={`#item/catalog_items/${encodeURIComponent(businessId)}/${encodeURIComponent(row.id)}/${merchantRepairFocusV1(row.review_reason,'catalog_items')}`}>تعديل</a>:null}</div></article>)}</div>:<section className="role-home-message"><b>لا توجد منتجات أو خدمات بعد</b><p>أضف منتجات أو خدمات بعد اعتماد النشاط.</p></section>}
      </>}{activeTab==='offers'&&!deleted&&<><div className="role-home-section-title"><div><small>بيانات العروض الفعلية</small><h2>العروض</h2></div></div>
      {data.offers?.length?<div className="managed-items">{data.offers.map(row=><article className="managed-item managed-offer-item" key={row.id}><ListingPhoto className="managed-item-icon offer" kind="offer" id={row.id} owner fallback={<ReferenceCategoryArt name="offer"/>}/><div><b>{window.nargisSafeUiText?.(row.title)||row.title}</b><div className="managed-item-meta"><span className={`business-state state-${row.status||'unknown'}`}>{businessState[row.status]||row.status}</span>{row.merchant_deleted_at?<span className="business-state state-unavailable">محذوف من نشاطك</span>:row.merchant_enabled===false?<span className="business-state state-unavailable">موقوف بواسطة النشاط</span>:null}{row.until_sold_out?<span className="managed-item-kind">حتى نفاد الكمية</span>:row.ends_at?<span className="managed-item-kind">حتى {new Date(row.ends_at).toLocaleDateString('ar-EG')}</span>:null}</div><p>{row.description}</p>{row.review_reason?<p className="business-form-status" role="status">سبب قرار الإدارة: {row.review_reason}</p>:null}</div><div className="managed-item-side"><strong>{money(row.price)}</strong>{!row.merchant_deleted_at&&row.status!=='suspended'?<><a href={`#item/offers/${encodeURIComponent(businessId)}/${encodeURIComponent(row.id)}/${merchantRepairFocusV1(row.review_reason,'offers')}`}>تعديل</a><button type="button" className="btn secondary" disabled={Boolean(offerActionId)} onClick={()=>changeOfferState(row,row.merchant_enabled===false?'enable':'pause')}>{offerActionId===row.id?'جارٍ التنفيذ…':row.merchant_enabled===false?'تشغيل العرض':'إيقاف العرض'}</button><button type="button" className="btn merchant-danger-button" disabled={Boolean(offerActionId)} onClick={()=>changeOfferState(row,'delete')}>حذف العرض</button></>:null}</div></article>)}</div>:<section className="role-home-message"><b>لا توجد عروض بعد</b><p>أضف عرضًا بعد اعتماد النشاط.</p></section>}{offerActionNotice?<p className="business-form-status" role="status">{offerActionNotice}</p>:null}</>}
    </>:null}
    {state==='ready'&&mode==='item'?<>
      <header className="business-form-heading"><small>{data.business?.name}</small><h1>{type==='offers'?(itemId?'تعديل العرض':'إنشاء عرض'):(itemId?'تعديل المنتج أو الخدمة':'إضافة منتج أو خدمة')}</h1><p>{type==='catalog_items'?'سيقيّم النظام المنتج تلقائيًا قبل ظهوره للسكان. الحالات غير المحسومة فقط تُحال للإدارة.':'ينشر العرض وفق قواعد النشر المعتادة.'}</p></header>{type==='catalog_items'&&itemId&&item.status?<section className="role-home-message" role="status"><b>{itemStatusLabel(item.status)}</b>{item.review_reason?<p>{item.review_reason}</p>:item.status==='pending'?<p>لن يظهر المنتج للسكان قبل اكتمال التقييم.</p>:null}</section>:null}
      {item.review_reason?<p className="business-form-status" role="status">سبب قرار الإدارة: {item.review_reason}</p>:null}<form className="business-form-card" onSubmit={submit} onInvalid={e=>{e.preventDefault();setNotice(e.target.validationMessage||'راجع البيانات المطلوبة.');e.target.focus();}}>
        <label className="field">{type==='offers'?'اسم العرض':'اسم المنتج أو الخدمة'}<input data-review-field={type==='offers'?'title':'name'} required minLength="2" maxLength={type==='offers'?50:100} value={(type==='offers'?item.title:item.name)??''} onChange={e=>set(type==='offers'?'title':'name',e.target.value.slice(0,type==='offers'?50:100))}/>{type==='offers'?<small className="offer-field-counter-v1" aria-live="polite">اكتب اسمًا واضحًا ومختصرًا · {(item.title||'').length}/50 حرف</small>:null}</label>
        {type==='catalog_items'?<label className="field">نوع المنتج أو الخدمة<select data-review-field="kind" value={item.kind||'product'} onChange={e=>set('kind',e.target.value)}><option value="product">منتج</option><option value="menu">منيو</option><option value="service">خدمة</option></select></label>:null}
        <label className="field">الوصف {type==='offers'?null:<small>اختياري</small>}<textarea data-review-field="description" minLength={type==='offers'?5:undefined} required={type==='offers'} maxLength={type==='offers'?140:500} value={item.description||''} onChange={e=>set('description',e.target.value.slice(0,type==='offers'?140:500))}/>{type==='offers'?<small className="offer-field-counter-v1" aria-live="polite">وصف مختصر يوضح أهم ميزة · {(item.description||'').length}/140 حرف</small>:null}</label>
        <div className="business-form-row"><label className="field">السعر بالجنيه<input data-review-field="price" type="number" min="0" max="9999999999" step="0.01" required={type==='offers'} value={item.price??''} onChange={e=>set('price',e.target.value)}/></label>{type==='offers'?<label className="field">السعر السابق <small>اختياري</small><input type="number" min="0" max="9999999999" step="0.01" value={item.old_price??''} onChange={e=>set('old_price',e.target.value)}/></label>:null}</div>
        {type==='offers'?<>
          <section className="offer-photo-inline-v1" aria-label="صورة العرض">
            <b>صورة العرض <small>اختياري · JPG أو PNG أو WebP أو HEIC · حتى 20 ميجابايت</small></b>
            <div className="offer-photo-inline-preview-v1">{offerPhotoPreview?<img src={offerPhotoPreview} alt="معاينة صورة العرض"/>:itemId?<ListingPhoto className="offer-photo-saved-v1" kind="offer" id={itemId} owner fallback={<ReferenceCategoryArt name="offer"/>}/>:<ReferenceCategoryArt name="offer"/>}</div>
            <label className="field">اختيار صورة<input ref={offerPhotoInputRef} data-review-field="image" type="file" accept="image/*,.heic,.heif" onChange={e=>setOfferPhotoFile(e.target.files?.[0]||null)} disabled={saving}/></label>
            <small>{offerPhotoFile?.name||'يمكنك معاينة الصورة قبل حفظ العرض.'}</small>
          </section>
          <div className="v5-offer-period"><b>مدة العرض</b><div className="actions">{[1,3,7].map(days=><button key={days} type="button" className="btn secondary" onClick={()=>setItem(current=>{const start=new Date(current.starts_at);const valid=Number.isFinite(+start)?start:new Date();return {...current,until_sold_out:false,starts_at:valid.toISOString(),ends_at:new Date(+valid+days*86400000).toISOString()}})}>{days===1?'يوم':days===3?'3 أيام':'أسبوع'}</button>)}</div>{Number(item.old_price)>Number(item.price)&&Number(item.old_price)>0&&item.price!==''?<p role="status">خصم {Math.round((1-Number(item.price)/Number(item.old_price))*100)}٪</p>:null}</div><label className="business-consent"><input type="checkbox" checked={item.until_sold_out===true} onChange={e=>setItem(current=>({...current,until_sold_out:e.target.checked,ends_at:e.target.checked?'':current.ends_at}))}/><span>العرض مستمر حتى نفاد الكمية</span></label><div className="business-form-row"><label className="field">بداية العرض<input type="datetime-local" required value={dateValue(item.starts_at)} onChange={e=>set('starts_at',e.target.value)}/></label><label className="field">نهاية العرض<input type="datetime-local" required={!item.until_sold_out} disabled={item.until_sold_out} value={item.until_sold_out?'':dateValue(item.ends_at)} onChange={e=>set('ends_at',e.target.value)}/></label></div>{item.until_sold_out?<p className="business-form-status">سيظل العرض ظاهرًا حتى توقفه أو تحذفه من قائمة عروضك.</p>:null}</>:<>{itemId?null:<><label className="field">صورة المنتج <small>اختياري · JPG أو PNG أو WebP أو HEIC · حتى 20 ميجابايت</small><input ref={productPhotoInputRef} type="file" accept="image/*,.heic,.heif" onChange={e=>setProductPhotoFile(e.target.files?.[0]||null)} disabled={saving}/></label>{productPhotoFile?<p className="business-form-status" role="status">الصورة المختارة: {productPhotoFile.name} — هتتحفظ مع بيانات المنتج بنفس الضغطة.</p>:null}</>}<label className="business-consent"><input type="checkbox" checked={item.available!==false} onChange={e=>set('available',e.target.checked)}/><span>المنتج أو الخدمة متاح للجمهور</span></label></>}
        <button className="btn business-submit" type="submit" disabled={saving||deletingItem||(type==='offers'&&Boolean(savedItemId))}>{saving?'جارٍ الحفظ…':type==='offers'?(itemId?'حفظ العرض':'حفظ العرض'):(itemId?'حفظ التعديلات':'حفظ المنتج')}</button>
        {type==='offers'&&savedItemId&&offerPhotoFile?<button className="btn secondary" type="button" disabled={saving} onClick={retryOfferPhoto}>{saving?'جارٍ حفظ الصورة…':'إعادة حفظ الصورة فقط'}</button>:null}
        {itemId&&type==='catalog_items'?<button className="btn merchant-danger-button" type="button" disabled={saving||deletingItem} onClick={deleteCurrentItem}>{deletingItem?'جارٍ حذف المنتج…':'حذف المنتج'}</button>:null}<p className="business-form-status" role="status" aria-live="polite">{notice||itemDeleteNotice}</p>
      </form>
      {type==='catalog_items'&&!itemId&&savedItemId?<section className="business-saved-product-next"><b>المنتج السابق محفوظ {savedItemStatus==='approved'?'وصورته محفوظة':'وصورته مرفقة بطلب المراجعة'}</b><a className="btn secondary" href={'#item/catalog_items/'+encodeURIComponent(businessId)+'/'+encodeURIComponent(savedItemId)}>تعديل المنتج السابق</a></section>:null}
      {type==='catalog_items'&&itemId?<ListingPhotoEditor key={type+itemId} kind="product" id={itemId} focusField={focusField}/>:null}
    </>:null}
  </div>;
}
