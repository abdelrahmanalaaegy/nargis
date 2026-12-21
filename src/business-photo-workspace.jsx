import React, {useEffect, useRef, useState} from 'react';
import './business-photo-workspace.css';

const PHOTO_LIMIT=128000;
const LIMITS={card:{width:800,height:800,label:'صورة الكارت',ratio:'1:1',hint:'تظهر في الرئيسية والاستكشاف والمفضلة ونتائج البحث.'},cover:{width:1200,height:900,label:'صورة الغلاف',ratio:'4:3',hint:'تظهر داخل صفحة النشاط.'}};
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
function useObjectUrl(file){
 const [url,setUrl]=useState('');
 useEffect(()=>{if(!file){setUrl('');return;}const next=URL.createObjectURL(file);setUrl(next);return()=>URL.revokeObjectURL(next);},[file]);
 return url;
}
function CropEditor({kind,file,value,onChange}){
 const spec=LIMITS[kind],url=useObjectUrl(file),stage=useRef(null),drag=useRef(null);
 const crop=value||{zoom:1,panX:0,panY:0,full:false};
 const patch=next=>onChange({...crop,...next});
 const pointerDown=e=>{if(crop.full)return;drag.current={x:e.clientX,y:e.clientY,panX:crop.panX,panY:crop.panY};e.currentTarget.setPointerCapture(e.pointerId);};
 const pointerMove=e=>{if(!drag.current||!stage.current)return;const rect=stage.current.getBoundingClientRect();patch({panX:clamp(drag.current.panX+(e.clientX-drag.current.x)/Math.max(1,rect.width)*2,-1,1),panY:clamp(drag.current.panY+(e.clientY-drag.current.y)/Math.max(1,rect.height)*2,-1,1)});};
 const pointerUp=()=>{drag.current=null;};
 const imageStyle=crop.full?{objectFit:'contain'}:{objectFit:'cover',transform:'scale('+crop.zoom+') translate('+(-crop.panX*18)+'%, '+(-crop.panY*18)+'%)'};
 return <section className="activity-photo-slot">
  <header><div><b>{spec.label}</b><small>{spec.hint}</small></div><span>{spec.ratio}</span></header>
  {file&&url?<div className={'activity-photo-stage '+(crop.full?'is-full':'')} ref={stage} style={{aspectRatio:kind==='card'?'1 / 1':'4 / 3'}} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}>
   {crop.full?<img className="activity-photo-blur" src={url} alt="" aria-hidden="true"/>:null}
   <img className="activity-photo-source" src={url} alt={'معاينة '+spec.label} style={imageStyle} draggable="false"/>
   {!crop.full?<span className="activity-photo-crop-hint">اسحب الصورة لتحريكها</span>:null}
  </div>:<div className="activity-photo-empty">اختَر صورة لعرض المعاينة</div>}
  {file?<div className="activity-photo-controls">
   <label>تكبير الصورة <input type="range" min="1" max="3" step=".05" value={crop.zoom} disabled={crop.full} onChange={e=>patch({zoom:Number(e.target.value)})}/></label>
   <button type="button" className={'btn secondary '+(crop.full?'active':'')} onClick={()=>patch({full:!crop.full,zoom:1,panX:0,panY:0})}>{crop.full?'العودة للقص':'إظهار الصورة كاملة'}</button>
  </div>:null}
 </section>;
}
async function encodePhoto(file,kind,crop){
 if(!file||!String(file.type||'').startsWith('image/')||file.size>8*1024*1024)throw Error('اختر صورة بصيغة مدعومة ولا يزيد حجمها على 8 ميجابايت.');
 const spec=LIMITS[kind],url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>40000000)throw Error('أبعاد الصورة كبيرة جدًا.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('تعذر تجهيز الصورة.');
  const w=spec.width,h=spec.height;canvas.width=w;canvas.height=h;
  if(crop.full){
   ctx.save();ctx.filter='blur(24px)';
   const scale=Math.max(w/image.naturalWidth,h/image.naturalHeight);
   const bw=image.naturalWidth*scale,bh=image.naturalHeight*scale;
   ctx.drawImage(image,(w-bw)/2,(h-bh)/2,bw,bh);ctx.restore();
   const fit=Math.min(w/image.naturalWidth,h/image.naturalHeight);
   const dw=image.naturalWidth*fit,dh=image.naturalHeight*fit;
   ctx.drawImage(image,(w-dw)/2,(h-dh)/2,dw,dh);
  }else{
   const scale=Math.max(w/image.naturalWidth,h/image.naturalHeight)*crop.zoom;
   const dw=image.naturalWidth*scale,dh=image.naturalHeight*scale;
   const maxX=Math.max(0,(dw-w)/2),maxY=Math.max(0,(dh-h)/2);
   const dx=(w-dw)/2-crop.panX*maxX,dy=(h-dh)/2-crop.panY*maxY;
   ctx.drawImage(image,dx,dy,dw,dh);
  }
  for(const quality of [.84,.76,.68,.58,.48,.38,.28,.2]){
   const encoded=canvas.toDataURL('image/webp',quality);
   if(!encoded.startsWith('data:image/webp;base64,'))throw Error('جهازك لا يدعم WebP. حدّث المتصفح وحاول مرة أخرى.');
   const data=encoded.slice('data:image/webp;base64,'.length);
   if(data.length>=16&&data.length<=PHOTO_LIMIT&&data.length%4===0)return data;
  }
  throw Error('تعذر ضغط الصورة إلى أقل من 128 كيلوبايت. اختر صورة أبسط.');
 }finally{URL.revokeObjectURL(url);}
}
export function BusinessPhotoWorkspace({active,ready,routeHash}){
 const id=(()=>{try{return decodeURIComponent(routeHash.split('/')[2]||'')}catch{return ''}})();
 const [data,setData]=useState({state:'loading'}),[attempt,setAttempt]=useState(0);
 const [files,setFiles]=useState({card:null,cover:null}),[crops,setCrops]=useState({card:{zoom:1,panX:0,panY:0,full:false},cover:{zoom:1,panX:0,panY:0,full:false}});
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState([]);
 const inputCard=useRef(null),inputCover=useRef(null),inputBoth=useRef(null);
 const load=async()=>{setData({state:'loading'});try{const result=await window.nargisBusinessPhotoData(id);setData(result);}catch{setData({state:'error'});}};
 useEffect(()=>{if(active&&ready&&id)load();},[active,ready,id,attempt]);
 const validFile=file=>!!file&&String(file.type||'').startsWith('image/')&&file.size<=8*1024*1024;
 const setFile=(kind,file)=>{if(!file)return;if(!validFile(file)){if(kind==='card'&&inputCard.current)inputCard.current.value='';if(kind==='cover'&&inputCover.current)inputCover.current.value='';setFiles(current=>({...current,[kind]:null}));setMessage('اختر صورة بصيغة مدعومة ولا يزيد حجمها على 8 ميجابايت.');return;}setFiles(current=>({...current,[kind]:file}));setMessage('');};
 const useBoth=file=>{if(!file)return;if(!validFile(file)){if(inputBoth.current)inputBoth.current.value='';setFiles({card:null,cover:null});setMessage('اختر صورة بصيغة مدعومة ولا يزيد حجمها على 8 ميجابايت.');return;}setFiles({card:file,cover:file});setCrops({card:{zoom:1,panX:0,panY:0,full:false},cover:{zoom:1,panX:0,panY:0,full:false}});setMessage('تم اختيار الصورة للمكانين. اضبط قص كل صورة بشكل مستقل.');};
 const save=async()=>{if(busy||(!files.card&&!files.cover))return;setBusy(true);setMessage('');setFailed([]);const errors=[],succeeded=[];
  for(const kind of ['card','cover']){const file=files[kind];if(!file)continue;try{const image_b64=await encodePhoto(file,kind,crops[kind]);await window.nargisSaveBusinessPhoto(id,kind,image_b64);succeeded.push(kind);}catch(error){errors.push(kind);setMessage(error?.message||'تعذر رفع الصورة.');}}
  setFailed(errors);if(succeeded.length){setFiles(current=>({...current,...Object.fromEntries(succeeded.map(kind=>[kind,null]))}));if(succeeded.includes('card')&&inputCard.current)inputCard.current.value='';if(succeeded.includes('cover')&&inputCover.current)inputCover.current.value='';if(succeeded.length===2&&inputBoth.current)inputBoth.current.value='';}if(!errors.length){setFiles({card:null,cover:null});setMessage('تم إرسال الصور للمراجعة. ستظل الصور المعتمدة ظاهرة حتى اعتماد الصور الجديدة.');}if(succeeded.length)await load();
  setBusy(false);
 };
 if(!active)return null;
 return <main className="business-photo-page">
  <a className="form-back" href={'#manage/'+encodeURIComponent(id)}>‹ رجوع للنشاط</a>
  <header className="business-form-heading"><small>النرجس بيزنس</small><h1>صور النشاط</h1><p>صورتان منفصلتان لتحسين ظهور نشاطك في الدليل وصفحته.</p></header>
  {data.state==='loading'?<div className="business-form-skeleton"><i/><i/><i/></div>:data.state==='error'?<section className="role-home-message"><b>تعذر تحميل الصور</b><button type="button" className="btn secondary" onClick={()=>setAttempt(x=>x+1)}>إعادة المحاولة</button></section>:data.state==='unavailable'?<section className="role-home-message"><b>النشاط غير متاح أو لا تملك صلاحية تعديله.</b></section>:data.state==='signed-out'?<section className="role-home-message"><b>سجّل الدخول لإدارة صور نشاطك.</b><a className="btn" href="#account">تسجيل الدخول</a></section>:<>
   <section className="activity-photo-current"><h2>الصور المنشورة حاليًا</h2><div className="activity-photo-current-grid">
    {['card','cover'].map(kind=>{const photo=data.approved?.[kind]||data.approved?.legacy;return <article key={kind}><b>{LIMITS[kind].label}</b>{photo?.src?<img src={photo.src} alt={LIMITS[kind].label}/>:<div className="activity-photo-empty">الصورة الافتراضية</div>}<small>{photo?.legacy?'الصورة القديمة — معروضة كاملة دون قص':photo?'معتمدة ومنشورة':'لا توجد صورة معتمدة'}</small>{(data.pending?.[kind]||data.pending?.legacy)?<em>هناك صورة جديدة قيد المراجعة</em>:null}</article>})}
   </div></section>
   <section className="activity-photo-upload"><h2>رفع صور جديدة</h2><p>الصور حتى 8 ميجابايت. تُجهّز داخل جهازك بصيغة WebP أقل من 128 كيلوبايت، ولا نستخدم خدمة صور مدفوعة.</p>
    <label className="activity-photo-single activity-photo-file-picker"><span>استخدم صورة واحدة للمكانين</span><small>{files.card?.name||'لم يتم اختيار صورة'}</small><input ref={inputBoth} type="file" accept="image/*" aria-label="اختيار صورة واحدة للكارت والغلاف" onChange={e=>useBoth(e.target.files?.[0])}/></label>
    <div className="activity-photo-separate"><label className="activity-photo-file-picker"><span>أو اختر صورة مختلفة للكارت</span><small>{files.card?.name||'لم يتم اختيار صورة للكارت'}</small><input ref={inputCard} type="file" accept="image/*" aria-label="اختيار صورة الكارت" onChange={e=>setFile('card',e.target.files?.[0])}/></label><label className="activity-photo-file-picker"><span>وصورة مختلفة للغلاف</span><small>{files.cover?.name||'لم يتم اختيار صورة للغلاف'}</small><input ref={inputCover} type="file" accept="image/*" aria-label="اختيار صورة الغلاف" onChange={e=>setFile('cover',e.target.files?.[0])}/></label></div>
    <div className="activity-photo-editors">{files.card?<CropEditor kind="card" file={files.card} value={crops.card} onChange={value=>setCrops(x=>({...x,card:value}))}/>:null}{files.cover?<CropEditor kind="cover" file={files.cover} value={crops.cover} onChange={value=>setCrops(x=>({...x,cover:value}))}/>:null}</div>
    <button type="button" className="btn business-submit" disabled={busy||(!files.card&&!files.cover)} onClick={save}>{busy?'جارٍ تجهيز وإرسال الصور…':failed.length?'إعادة محاولة رفع الصور المتعثرة':'حفظ وإرسال للمراجعة'}</button>
    <p role="status" aria-live="polite">{message}</p>
   </section>
  </>}
 </main>;
}
