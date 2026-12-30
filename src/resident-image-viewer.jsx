import React,{useEffect} from 'react';
import './resident-image-viewer.css';

export function ResidentImageViewer({src,alt='الصورة',onClose}) {
  useEffect(()=>{
    const body=document.body,html=document.documentElement;
    const previous={bodyOverflow:body.style.overflow,htmlOverflow:html.style.overflow};
    body.style.overflow='hidden';
    html.style.overflow='hidden';
    const keydown=event=>{if(event.key==='Escape')onClose?.();};
    window.addEventListener('keydown',keydown);
    return ()=>{
      body.style.overflow=previous.bodyOverflow;
      html.style.overflow=previous.htmlOverflow;
      window.removeEventListener('keydown',keydown);
    };
  },[onClose]);
  if(!src)return null;
  return <div className="resident-image-viewer" role="dialog" aria-modal="true" aria-label={alt||'عرض الصورة'} onClick={event=>{if(event.target===event.currentTarget)onClose?.();}}>
    <button className="resident-image-viewer-close" type="button" onClick={onClose} aria-label="إغلاق الصورة" title="إغلاق الصورة">×</button>
    <img className="resident-image-viewer-image" src={src} alt={alt||'الصورة'} draggable="false"/>
  </div>;
}
