import React,{useEffect,useRef,useState} from 'react';
import {ResidentSquareMedia} from './resident-square-media.jsx';

const listingPhotoCache=new Map(),listingPhotoCacheTtlMs=30000,listingPhotoCacheMax=40;let listingPhotoCacheEpoch=0;
function readListingPhotoCache(key){const cached=listingPhotoCache.get(key);if(!cached)return null;if(Date.now()-cached.at<listingPhotoCacheTtlMs){listingPhotoCache.delete(key);listingPhotoCache.set(key,cached);return cached;}listingPhotoCache.delete(key);return null;}
function clearListingPhotoCache(event){const endpoint=String(event?.detail?.endpoint||'').split('?')[0];if(endpoint&&endpoint!=='/rest/v1/listing_photos_v5')return;listingPhotoCacheEpoch++;listingPhotoCache.clear();}
if(typeof window!=='undefined'){
 window.addEventListener('nargis-data-cache-invalidated',clearListingPhotoCache);
 window.addEventListener('nargis-auth-changed',clearListingPhotoCache);
 window.addEventListener('nargis-demo-change',clearListingPhotoCache);
}
function rememberListingPhoto(key,value){
 listingPhotoCache.delete(key);listingPhotoCache.set(key,{value,at:Date.now()});
 while(listingPhotoCache.size>listingPhotoCacheMax)listingPhotoCache.delete(listingPhotoCache.keys().next().value);
}
export function ListingPhoto({kind,id,owner=false,className='',fallback=null,alt='',onOpen,loading='lazy'}) {
 const ref=useRef(null),[photo,setPhoto]=useState(()=>{const cached=readListingPhotoCache(kind+':'+id+':'+(owner?'owner':'public'));return cached?{key:kind+':'+id+':'+(owner?'owner':'public'),src:cached.value}:null;}),[resolved,setResolved]=useState(()=>!!readListingPhotoCache(kind+':'+id+':'+(owner?'owner':'public'))),[cacheRevision,setCacheRevision]=useState(0);
 const key=kind+':'+id+':'+(owner?'owner':'public');
 useEffect(()=>{
  const invalidate=event=>{const endpoint=String(event?.detail?.endpoint||'').split('?')[0];if(endpoint&&endpoint!=='/rest/v1/listing_photos_v5')return;setPhoto(null);setResolved(false);setCacheRevision(value=>value+1);};
  window.addEventListener('nargis-data-cache-invalidated',invalidate);window.addEventListener('nargis-auth-changed',invalidate);window.addEventListener('nargis-demo-change',invalidate);
  return()=>{window.removeEventListener('nargis-data-cache-invalidated',invalidate);window.removeEventListener('nargis-auth-changed',invalidate);window.removeEventListener('nargis-demo-change',invalidate);};
 },[key]);
 useEffect(()=>{
  const cached=readListingPhotoCache(key);
  if(cached){setPhoto({key,src:cached.value});setResolved(true);return;}
  setPhoto(null);setResolved(false);
  if(!id||!ref.current||typeof window.nargisListingPhotoV5!=='function'){setPhoto({key,src:''});setResolved(true);return;}
  const controller=new AbortController();
  const load=()=>{const requestEpoch=listingPhotoCacheEpoch;window.nargisListingPhotoV5(kind,id,owner,{signal:controller.signal}).then(async row=>{
   const value=row?.src||'';if(value){const image=new Image();image.src=value;try{await image.decode();}catch{}}
   if(!controller.signal.aborted&&requestEpoch===listingPhotoCacheEpoch){rememberListingPhoto(key,value);setPhoto({key,src:value});setResolved(true);}
  }).catch(error=>{if(!controller.signal.aborted&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED'){setPhoto({key,src:''});setResolved(true);}});};
  if(loading==='eager'){load();return()=>controller.abort();}
  if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();load()}},{rootMargin:'600px'});observer.observe(ref.current);return()=>{controller.abort();observer.disconnect()};}
  load();return()=>controller.abort();
 },[kind,id,owner,key,cacheRevision,loading]);
 const open=()=>{if(!onOpen||photo?.key!==key||!photo.src)return;const image=ref.current?.querySelector('img');const src=image?.currentSrc||image?.src;if(src)onOpen(src);};
 const keydown=event=>{if(onOpen&&(event.key==='Enter'||event.key===' ')){event.preventDefault();open();}};
 return <ResidentSquareMedia ref={ref} className={className+' listing-photo-v5'} role={onOpen?'button':undefined} tabIndex={onOpen?0:undefined} aria-label={onOpen?'فتح '+(alt||'الصورة'):undefined} aria-busy={!resolved} onClick={onOpen?open:undefined} onKeyDown={onOpen?keydown:undefined}>{photo?.key===key&&photo.src?<img src={photo.src} alt={alt} loading={loading==='lazy'?'eager':loading} fetchPriority={loading==='eager'?'high':'auto'} decoding="async" onError={()=>{listingPhotoCache.delete(key);setPhoto(null)}}/>:resolved?<>{fallback}<small className="listing-photo-label">صورة توضيحية</small></>:<span className="listing-photo-pending" aria-hidden="true"/>}</ResidentSquareMedia>;
}
export async function prepareSquareListingPhoto(file){
 const imageType=String(file?.type||''),fileName=String(file?.name||'');
 if(!file||(!imageType.startsWith('image/')&&!/\.(jpe?g|png|webp|heic|heif)$/i.test(fileName))||file.size>20*1024*1024)throw Error('اختار صورة JPG أو PNG أو WebP أو HEIC، وحجمها لا يزيد عن 20 ميجابايت.');
 let bitmap=null,url='',source=null,width=0,height=0;
 try{
  if(typeof createImageBitmap==='function'){
   try{bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});source=bitmap;width=bitmap.width;height=bitmap.height;}catch{}
  }
  if(!source){
   url=URL.createObjectURL(file);
   const image=new Image();image.decoding='async';image.src=url;
   try{await image.decode();}catch{throw Error('الصورة دي مش مدعومة على الجهاز. جرّب حفظها بصيغة JPG أو PNG ثم اختيارها مرة تانية.');}
   source=image;width=image.naturalWidth;height=image.naturalHeight;
  }
  if(!width||!height||width*height>40000000)throw Error('أبعاد الصورة أكبر من الحد الآمن. اختار صورة عادية من المعرض.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw Error('الجهاز مش قادر يجهز الصورة حاليًا. اقفل التطبيقات المفتوحة وجرب مرة تانية.');
  const sizes=[1200,960,800,640];
  const qualities=[.84,.68,.52,.36];
  for(const size of sizes){
   canvas.width=size;canvas.height=size;
   ctx.fillStyle='#fff';ctx.fillRect(0,0,size,size);
   const padding=Math.round(size*.045),scale=Math.min((size-padding*2)/width,(size-padding*2)/height);
   const drawWidth=Math.max(1,width*scale),drawHeight=Math.max(1,height*scale);
   ctx.drawImage(source,(size-drawWidth)/2,(size-drawHeight)/2,drawWidth,drawHeight);
   for(const mime of ['image/webp','image/jpeg']){
    for(const quality of qualities){
     const blob=await new Promise((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(Error('تعذر تحويل الصورة على الجهاز.')) ,mime,quality));
     if(!blob.size||!['image/webp','image/jpeg'].includes(blob.type))continue;
     if(blob.size>96000)continue;
     const bytes=new Uint8Array(await blob.arrayBuffer());let binary='';
     for(let offset=0;offset<bytes.length;offset+=0x8000)binary+=String.fromCharCode(...bytes.subarray(offset,offset+0x8000));
     return 'data:'+blob.type+';base64,'+btoa(binary);
    }
   }
  }
  throw Error('الصورة تفاصيلها كتير وحجمها النهائي كبير. جرّب صورة أوضح بخلفية أبسط.');
 }finally{if(bitmap)bitmap.close?.();if(url)URL.revokeObjectURL(url);}
}
export function ListingPhotoEditor({kind,id,focusField=''}) {
 const [state,setState]=useState('loading'),[photo,setPhoto]=useState(null),[draft,setDraft]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[deleting,setDeleting]=useState(false);
 const generation=useRef(0),fileRef=useRef(null);
 useEffect(()=>{const controller=new AbortController();generation.current++;setBusy(false);setState('loading');setDraft(null);setPhoto(null);setMessage('');window.nargisListingPhotoV5(kind,id,true,{signal:controller.signal}).then(row=>{if(!controller.signal.aborted){setPhoto(row);setState('ready')}}).catch(error=>{if(!controller.signal.aborted&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED')setState('error')});return()=>{controller.abort();generation.current++}},[kind,id]);
 useEffect(()=>{if(state==='ready'&&focusField==='image'){fileRef.current?.focus();fileRef.current?.scrollIntoView({block:'center',behavior:'smooth'});}},[state,focusField]);
 const choose=async e=>{const file=e.target.files?.[0],token=++generation.current;setDraft(null);setMessage('');if(!file){setBusy(false);return;}setBusy(true);try{const src=await prepareSquareListingPhoto(file);if(token===generation.current){if(!src)throw Error('تعذر تجهيز الصورة.');setDraft(src);setMessage('الصورة جاهزة للحفظ.')}}catch(error){if(token===generation.current)setMessage(window.nargisSafeUiErrorMessage?.(error,'تعذر تجهيز الصورة.')||'تعذر تجهيز الصورة.')}finally{if(token===generation.current)setBusy(false)}};
 const save=async()=>{if(!draft||busy)return;const token=++generation.current;setBusy(true);setMessage('');try{const saved=await window.nargisSaveListingPhotoV5(kind,id,draft);if(token===generation.current){window.nargisSuccessV51?.('تم حفظ الصورة');setPhoto(saved);setDraft(null);if(fileRef.current)fileRef.current.value='';setMessage('تم حفظ الصورة.')}}catch(error){if(token===generation.current)setMessage(window.nargisSafeUiErrorMessage?.(error,'تعذر حفظ الصورة.')||'تعذر حفظ الصورة.')}finally{if(token===generation.current)setBusy(false)}};
 const remove=async()=>{
  if(!photo?.id||busy||deleting)return;
  if(!window.confirm('حذف صورة المنتج؟ المنتج نفسه سيظل موجودًا، ويمكنك إضافة صورة جديدة في أي وقت.'))return;
  setDeleting(true);setMessage('');
  try{await window.nargisDeleteListingPhotoV5(kind,id);setPhoto(null);setDraft(null);if(fileRef.current)fileRef.current.value='';setMessage('تم حذف الصورة. المنتج ما زال منشورًا.');}
  catch(error){setMessage(window.nargisSafeUiErrorMessage?.(error,'تعذر حذف الصورة. حاول مرة أخرى.')||'تعذر حذف الصورة. حاول مرة أخرى.');}
  finally{setDeleting(false);}
 };
 return <section className="panel listing-photo-editor-v5"><h2>{kind==='offer'?'صورة العرض':'صورة المنتج أو الخدمة'}</h2>
 {state==='loading'?<p role="status">جاري تحميل الصورة…</p>:state==='error'?<p role="status">تعذر تحميل الصورة. أعد فتح الصفحة.</p>:<>{(draft||photo?.src)&&<div className="listing-photo-preview-frame-v5"><img src={draft||photo.src} alt="معاينة الصورة" className="listing-photo-preview-v5"/></div>}{photo?.status==='suspended'?<p role="status">الصورة موقوفة من الإدارة.</p>:<>{photo?.status==='rejected'&&photo?.review_reason?<p className="business-form-status" role="status">سبب رفض الصورة: {photo.review_reason}</p>:photo?.status==='pending'?<p className="business-form-status" role="status">الصورة قيد مراجعة الإدارة ولن تظهر للسكان قبل اعتمادها.</p>:null}<label className="field">اختيار صورة<input data-review-field="image" ref={fileRef} type="file" accept="image/*,.heic,.heif" onChange={choose} disabled={busy}/></label><button type="button" className="btn" disabled={!draft||busy||deleting} onClick={save}>حفظ الصورة</button>{photo?.src?<button type="button" className="btn secondary" disabled={busy||deleting} onClick={remove}>{deleting?'جارٍ حذف الصورة…':'حذف الصورة'}</button>:null}</>}</>}
 <p role="status" aria-live="polite">{message}</p></section>;
}
