'use strict';
// Preview only: keep all transient intent/draft data in memory; persist no entered values.
const previewMemory=new Map();
const previewGet=storage.get.bind(storage),previewSet=storage.set.bind(storage);
storage.get=(key,fallback)=>key==='nargis-demo'?true:key==='nargis-region'?previewGet(key,fallback):previewMemory.has(key)?previewMemory.get(key):fallback;
storage.set=(key,value)=>{if(key==='nargis-demo')return false;if(key==='nargis-region'&&['all','n1','n2'].includes(value))return previewSet(key,value);if(key==='nargis-region')return false;previewMemory.set(key,value);return true;};
const previewAuthForms='#auth-form,#resend-confirmation,#recover-form,#reset-form';
// Block sensitive form events before original submit handlers, even if triggered programmatically.
document.addEventListener('submit',e=>{if(e.target.matches(previewAuthForms)){e.preventDefault();e.stopImmediatePropagation();}},true);
function previewMark(){
 for(const el of document.querySelectorAll('#switch-demo,#video-toggle-demo')){if(el.dataset.previewGuard)continue;el.dataset.previewGuard='true';el.disabled=true;el.textContent='معاينة فقط';}
 for(const f of document.querySelectorAll(previewAuthForms)){
  if(f.dataset.previewGuard)continue;f.dataset.previewGuard='true';f.setAttribute('autocomplete','off');f.onsubmit=e=>{e.preventDefault();e.stopImmediatePropagation();return false;};
  for(const el of f.querySelectorAll('input,button')){if(el.matches('input')){el.value='';el.setAttribute('autocomplete','off');}el.disabled=true;}
  const p=document.createElement('p');p.className='notice';p.textContent='معاينة للتصميم فقط؛ التسجيل وإرسال البيانات غير متاحين.';f.prepend(p);
 }
}
new MutationObserver(previewMark).observe(document.body,{childList:true,subtree:true});previewMark();
