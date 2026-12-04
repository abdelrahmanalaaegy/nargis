'use strict';
// Loaded before final route startup on the isolated design preview only.
const previewGet=storage.get.bind(storage),previewSet=storage.set.bind(storage);
storage.get=(key,fallback)=>key==='nargis-demo'?true:previewGet(key,fallback);
storage.set=(key,value)=>key==='nargis-demo'?false:previewSet(key,value);
function previewMark(){
 for(const el of document.querySelectorAll('#switch-demo,#video-toggle-demo')){if(el.dataset.previewGuard)continue;el.dataset.previewGuard='true';el.disabled=true;el.textContent='معاينة فقط';}
 for(const f of document.querySelectorAll('#auth-form,#resend-confirmation,#recover-form,#reset-form')){
  if(f.dataset.previewGuard)continue;f.dataset.previewGuard='true';
  for(const el of f.querySelectorAll('input,button')){el.disabled=true;}
  const p=document.createElement('p');p.className='notice';p.textContent='معاينة للتصميم فقط؛ التسجيل وإرسال البيانات غير متاحين.';f.prepend(p);
 }
}
new MutationObserver(previewMark).observe(document.body,{childList:true,subtree:true});previewMark();
