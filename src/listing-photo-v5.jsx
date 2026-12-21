import React,{useEffect,useRef,useState} from 'react';

const listingPhotoCache=new Map(),listingPhotoCacheTtlMs=30000,listingPhotoCacheMax=40;let listingPhotoCacheEpoch=0;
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
export function ListingPhoto({kind,id,className='',fallback=null,alt=''}) {
 const ref=useRef(null),[photo,setPhoto]=useState(null);
 const key=kind+':'+id;
 useEffect(()=>{
  if(!id||!ref.current||typeof window.nargisListingPhotoV5!=='function')return;
  const cached=listingPhotoCache.get(key);
  if(cached&&Date.now()-cached.at<listingPhotoCacheTtlMs){listingPhotoCache.delete(key);listingPhotoCache.set(key,cached);setPhoto({key,src:cached.value});return;}
  if(cached)listingPhotoCache.delete(key);
  const controller=new AbortController();
  const load=()=>{const requestEpoch=listingPhotoCacheEpoch;window.nargisListingPhotoV5(kind,id,false,{signal:controller.signal}).then(row=>{if(!controller.signal.aborted&&requestEpoch===listingPhotoCacheEpoch){const value=row?.src||'';if(value){rememberListingPhoto(key,value);setPhoto({key,src:value});}else setPhoto(null);}}).catch(error=>{if(!controller.signal.aborted&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED')setPhoto(null)});};
  if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();load()}},{rootMargin:'120px'});observer.observe(ref.current);return()=>{controller.abort();observer.disconnect()}}
  load();return()=>controller.abort();
 },[kind,id,key]);
 return <span ref={ref} className={className+' listing-photo-v5'}>{photo?.key===key?<img src={photo.src} alt={alt} loading="lazy" decoding="async"/>:<>{fallback}<small className="listing-photo-label">صورة توضيحية</small></>}</span>;
}
async function prepareSquareListingPhoto(file){
 if(!file||!String(file.type||'').startsWith('image/')||file.size>8*1024*1024)throw Error('اختر صورة مدعومة لا يزيد حجمها على 8 ميجابايت.');
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>40000000)throw Error('أبعاد الصورة كبيرة جدًا.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)throw Error('تعذر تجهيز الصورة.');
  canvas.width=1200;canvas.height=1200;
  const scale=Math.max(1200/image.naturalWidth,1200/image.naturalHeight);
  const cropWidth=1200/scale,cropHeight=1200/scale;
  const sx=(image.naturalWidth-cropWidth)/2,sy=(image.naturalHeight-cropHeight)/2;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,1200,1200);
  ctx.drawImage(image,sx,sy,cropWidth,cropHeight,0,0,1200,1200);
  for(const quality of [.82,.7,.58,.46,.34,.25]){
   const encoded=canvas.toDataURL('image/webp',quality);
   if(!encoded.startsWith('data:image/webp;base64,'))throw Error('متصفحك لا يدعم تجهيز الصور بصيغة WebP.');
   const data=encoded.slice('data:image/webp;base64,'.length);
   if(data.length>=16&&data.length<=128000&&data.length%4===0)return data;
  }
  throw Error('تعذر ضغط الصورة إلى أقل من 128 كيلوبايت. جرّب صورة أبسط.');
 }finally{URL.revokeObjectURL(url)}
}
export function ListingPhotoEditor({kind,id}) {
 const [state,setState]=useState('loading'),[photo,setPhoto]=useState(null),[draft,setDraft]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const generation=useRef(0),fileRef=useRef(null);
 useEffect(()=>{const controller=new AbortController();generation.current++;setBusy(false);setState('loading');setDraft(null);setPhoto(null);setMessage('');window.nargisListingPhotoV5(kind,id,true,{signal:controller.signal}).then(row=>{if(!controller.signal.aborted){setPhoto(row);setState('ready')}}).catch(error=>{if(!controller.signal.aborted&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED')setState('error')});return()=>{controller.abort();generation.current++}},[kind,id]);
 const choose=async e=>{const file=e.target.files?.[0],token=++generation.current;setDraft(null);setMessage('');if(!file){setBusy(false);return;}setBusy(true);try{const src=await prepareSquareListingPhoto(file);if(token===generation.current){if(!src)throw Error('تعذر تجهيز الصورة.');setDraft(src);setMessage('الصورة جاهزة للحفظ.')}}catch(error){if(token===generation.current)setMessage(window.nargisSafeUiErrorMessage?.(error,'تعذر تجهيز الصورة.')||'تعذر تجهيز الصورة.')}finally{if(token===generation.current)setBusy(false)}};
 const save=async()=>{if(!draft||busy)return;const token=++generation.current;setBusy(true);setMessage('');try{await window.nargisSaveListingPhotoV5(kind,id,draft);if(token===generation.current){window.nargisSuccessV51?.('تم حفظ الصورة');setPhoto({src:draft,status:'approved'});setDraft(null);if(fileRef.current)fileRef.current.value='';setMessage('تم حفظ الصورة.')}}catch(error){if(token===generation.current)setMessage(window.nargisSafeUiErrorMessage?.(error,'تعذر حفظ الصورة.')||'تعذر حفظ الصورة.')}finally{if(token===generation.current)setBusy(false)}};
 return <section className="panel listing-photo-editor-v5"><h2>{kind==='offer'?'صورة العرض':'صورة المنتج أو الخدمة'}</h2><p>استخدم صورة حقيقية تملك حق نشرها. يقبل التطبيق الصور المدعومة حتى 8 ميجابايت، ويقصها إلى مربع 1200×1200 بكسل ثم يحولها إلى WebP مضغوط أقل من 128 كيلوبايت.</p>
 {state==='loading'?<p role="status">جاري تحميل الصورة…</p>:state==='error'?<p role="status">تعذر تحميل الصورة. أعد فتح الصفحة.</p>:<>{(draft||photo?.src)&&<img src={draft||photo.src} alt="معاينة الصورة" className="listing-photo-preview-v5"/>}{photo?.status==='suspended'?<p role="status">الصورة موقوفة من الإدارة.</p>:<><label className="field">اختيار صورة<input ref={fileRef} type="file" accept="image/*" onChange={choose} disabled={busy}/></label><button type="button" className="btn" disabled={!draft||busy} onClick={save}>حفظ الصورة</button></>}</>}
 <p role="status" aria-live="polite">{message}</p></section>;
}
