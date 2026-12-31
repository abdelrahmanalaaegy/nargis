import React, {useEffect, useRef, useState} from 'react';
import './business-photo-workspace.css';

const PHOTO_LIMIT=128000;
const LIMITS={
 card:{width:800,height:800,label:'صورة النشاط في البحث',ratio:'1:1'},
 cover:{width:1200,height:1200,label:'صورة الكوفر',ratio:'1:1'}
};
function useObjectUrl(file){
 const [url,setUrl]=useState('');
 useEffect(()=>{if(!file){setUrl('');return;}const next=URL.createObjectURL(file);setUrl(next);return()=>URL.revokeObjectURL(next);},[file]);
 return url;
}
async function encodePhoto(file,kind){
 if(!file||!String(file.type||'').startsWith('image/')||file.size>8*1024*1024)throw Error('اختر صورة مدعومة لا يزيد حجمها عن 8 ميجابايت.');
 const spec=LIMITS[kind],url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>40000000)throw Error('أبعاد الصورة كبيرة جدًا.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('تعذر تجهيز الصورة.');
  canvas.width=spec.width;canvas.height=spec.height;
  const scale=Math.min(spec.width/image.naturalWidth,spec.height/image.naturalHeight);
  const width=image.naturalWidth*scale,height=image.naturalHeight*scale;
  ctx.fillStyle='#f8fafc';ctx.fillRect(0,0,spec.width,spec.height);
  ctx.fillStyle='#f8fafc';ctx.fillRect(0,0,spec.width,spec.height);
  ctx.drawImage(image,(spec.width-width)/2,(spec.height-height)/2,width,height);
  for(const quality of [.84,.76,.68,.58,.48,.38,.28,.2]){
   const encoded=canvas.toDataURL('image/webp',quality);
   if(!encoded.startsWith('data:image/webp;base64,'))throw Error('المتصفح لا يدعم صيغة WebP.');
   const data=encoded.slice('data:image/webp;base64,'.length);
   if(data.length>=16&&data.length<=PHOTO_LIMIT&&data.length%4===0)return data;
  }
  throw Error('حجم الصورة كبير. اختر صورة أبسط.');
 }finally{URL.revokeObjectURL(url);}
}
function PhotoSlot({kind,data,file,onFile,onSave,onReset,busy,message}){
 const spec=LIMITS[kind],url=useObjectUrl(file),inputRef=useRef(null);
 const current=data.pending?.[kind]||data.rejected?.[kind]||data.approved?.[kind]||data.approved?.legacy||null;
 const reviewReason=data.rejected?.[kind]?.review_reason||data.pending?.[kind]?.review_reason||current?.review_reason||'';
 const reviewReason=data.rejected?.[kind]?.review_reason||data.pending?.[kind]?.review_reason||current?.review_reason||'';
 const exists=!!current;
 return <section className="activity-photo-slot">
  <header><div><b>{spec.label}</b><small>المقاس المناسب: {spec.ratio}</small></div></header>
  <label className="activity-photo-file-picker"><span>اختيار الصورة</span><small>{file?.name||'لم يتم اختيار صورة'}</small><input ref={inputRef} type="file" data-review-photo={kind} accept="image/*" aria-label={spec.label} onChange={e=>{if(onFile(e.target.files?.[0]||null)===false)e.currentTarget.value='';}}/></label>
  {url?<div className="activity-photo-stage"><img className="activity-photo-source" src={url} alt={'معاينة '+spec.label}/></div>:current?.src?<div className="activity-photo-stage"><img className="activity-photo-source" src={current.src} alt={spec.label}/></div>:<div className="activity-photo-empty">لا توجد صورة</div>}
  {reviewReason?<p className="business-form-status" role="status">سبب رفض الصورة: {reviewReason}</p>:data.pending?.[kind]?<p className="business-form-status" role="status">الصورة قيد مراجعة الإدارة ولن تظهر للسكان قبل اعتمادها.</p>:null}
  <div className="activity-photo-actions"><button type="button" className="btn business-submit" disabled={busy||!file} onClick={()=>onSave(kind)}>{busy?'جارٍ الإرسال…':exists?'إعادة إرسال الصورة':'إرسال الصورة للمراجعة'}</button>{file?<button type="button" className="btn secondary" disabled={busy} onClick={()=>{if(inputRef.current)inputRef.current.value='';onReset(kind);}}>إلغاء اختيار الصورة</button>:null}</div>
  {message?<p role="status" aria-live="polite">{message}</p>:null}
 </section>;
}
export function BusinessPhotoWorkspace({active,ready,routeHash}){
 const id=(()=>{try{return decodeURIComponent(routeHash.split('/')[2]||'')}catch{return ''}})();
 const focusKind=routeHash.split('/')[3]||'';
 const focusKind=routeHash.split('/')[3]||'';
 const [data,setData]=useState({state:'loading'}),[attempt,setAttempt]=useState(0);
 const [files,setFiles]=useState({card:null,cover:null}),[busy,setBusy]=useState({card:false,cover:false}),[messages,setMessages]=useState({card:'',cover:''});
 const load=async()=>{setData({state:'loading'});try{setData(await window.nargisBusinessPhotoData(id));}catch{setData({state:'error'});}};
 useEffect(()=>{if(active&&ready&&id)load();},[active,ready,id,attempt]);
 useEffect(()=>{if(data.state!=='ready'||!['card','cover'].includes(focusKind))return;const target=document.querySelector('[data-review-photo="'+focusKind+'"]');if(target){target.focus();target.scrollIntoView({block:'center',behavior:'smooth'});}},[data.state,focusKind]);
 useEffect(()=>{if(data.state!=='ready'||!['card','cover'].includes(focusKind))return;const target=document.querySelector('[data-review-photo="'+focusKind+'"]');if(target){target.focus();target.scrollIntoView({block:'center',behavior:'smooth'});}},[data.state,focusKind]);
 const save=async kind=>{
  const file=files[kind];if(!file||busy[kind])return;
  setBusy(current=>({...current,[kind]:true}));setMessages(current=>({...current,[kind]:''}));
  try{
   const image_b64=await encodePhoto(file,kind);
   await window.nargisSaveBusinessPhoto(id,kind,image_b64);
   setFiles(current=>({...current,[kind]:null}));
   setMessages(current=>({...current,[kind]:'تم إرسال الصورة للمراجعة. ستظهر للسكان بعد اعتماد الإدارة.'}));
   await load();
  }catch(error){setMessages(current=>({...current,[kind]:error?.message||'تعذر حفظ الصورة. حاول مرة أخرى.'}));}
  finally{setBusy(current=>({...current,[kind]:false}));}
 };
 const setFile=(kind,file)=>{
  if(!file)return true;
  if(!String(file.type||'').startsWith('image/')||file.size>8*1024*1024){setFiles(current=>({...current,[kind]:null}));setMessages(current=>({...current,[kind]:'اختر صورة مدعومة لا يزيد حجمها عن 8 ميجابايت.'}));return false;}
  setFiles(current=>({...current,[kind]:file}));setMessages(current=>({...current,[kind]:''}));return true;
 };
 if(!active)return null;
 return <main className="business-photo-page">
  <a className="form-back" href={'#manage/'+encodeURIComponent(id)}>‹ رجوع للنشاط</a>
  <header className="business-form-heading"><small>النرجس بيزنس</small><h1>صور النشاط</h1></header>
  {data.state==='loading'?<div className="business-form-skeleton"><i/><i/></div>:data.state==='error'?<section className="role-home-message"><b>تعذر تحميل الصور</b><button type="button" className="btn secondary" onClick={()=>setAttempt(x=>x+1)}>إعادة المحاولة</button></section>:data.state==='unavailable'?<section className="role-home-message"><b>النشاط غير متاح أو لا تملك صلاحية تعديله.</b></section>:data.state==='signed-out'?<section className="role-home-message"><b>سجّل الدخول لإدارة صور نشاطك.</b><a className="btn" href="#account">تسجيل الدخول</a></section>:<>
   <PhotoSlot kind="cover" data={data} file={files.cover} onFile={file=>setFile('cover',file)} onSave={save} onReset={kind=>setFiles(current=>({...current,[kind]:null}))} busy={busy.cover} message={messages.cover}/>
   <PhotoSlot kind="card" data={data} file={files.card} onFile={file=>setFile('card',file)} onSave={save} onReset={kind=>setFiles(current=>({...current,[kind]:null}))} busy={busy.card} message={messages.card}/>
  </>}
 </main>;
}
