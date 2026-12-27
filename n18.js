'use strict';
// N18: super-admin controls. Database functions remain the authorization boundary.
function controlUntil18(value){
 const durations={hour:3600000,day:86400000,week:604800000,month:2592000000};
 return value&&durations[value]?new Date(Date.now()+durations[value]).toISOString():null;
}
function controlDuration18(){
 return '<option value="hour">ساعة واحدة</option><option value="day">24 ساعة</option><option value="week">7 أيام</option><option value="month">30 يومًا</option><option value="forever">حتى إعادة التفعيل يدويًا</option>';
}
function controlPager18(base,page,more){
 return '<div class="actions">'+(page?'<a class="btn secondary" href="#'+base+'/'+(page-1)+'">السابق</a>':'')+(more?'<a class="btn secondary" href="#'+base+'/'+(page+1)+'">التالي</a>':'')+'</div>';
}
function controlAuditStateLabel18(value){
 if(value==null||value==='')return '';
 const roleLabels={admin:'مدير',administrator:'مدير',super_admin:'مدير عام',user:'مستخدم عادي',resident:'مستخدم عادي',business:'صاحب نشاط',owner:'مالك'};
 const statusLabels={pending:'قيد المراجعة',approved:'معتمد',rejected:'مرفوض',suspended:'موقوف',active:'نشط',archived:'مؤرشف',deleted:'محذوف',paused:'متوقف'};
 if(typeof value==='string'){
  const raw=value.trim();if(!raw)return '';
  if((raw.startsWith('{')&&raw.endsWith('}'))||(raw.startsWith('[')&&raw.endsWith(']'))){try{return controlAuditStateLabel18(JSON.parse(raw));}catch{return '';}}
  const key=raw.toLowerCase();
  if(roleLabels[key])return roleLabels[key];
  if(statusLabels[key])return statusLabels[key];
  if(['true','false'].includes(key))return key==='true'?'مفعّل':'غير مفعّل';
  if(/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(raw)||/^(before|after|legacy_action|admin_role)$/i.test(raw))return '';
  return '';
 }
 if(typeof value==='boolean')return value?'مفعّل':'غير مفعّل';
 if(typeof value==='object'){
  if(typeof value.is_admin==='boolean')return value.is_admin?'مدير':'مستخدم عادي';
  if(typeof value.is_super_admin==='boolean')return value.is_super_admin?'مدير عام':'مستخدم عادي';
  if(typeof value.role==='string')return controlAuditStateLabel18(value.role);
  if(typeof value.admin_role==='string')return controlAuditStateLabel18(value.admin_role);
  if(typeof value.status==='string')return controlAuditStateLabel18(value.status);
  if(typeof value.suspended==='boolean')return value.suspended?'موقوف':'نشط';
  if(typeof value.deleted_at==='string'||value.deleted_at===null)return value.deleted_at?'مؤرشف':'غير مؤرشف';
 }
 return '';
}
function controlAuditValue18(value){
 const label=controlAuditStateLabel18(value);
 return label&&label!=='تفاصيل'?label:'';
}
async function adminAccountsControl18(v,raw='0',query=''){
 if(!await needAdmin(v))return;
 const page=page12(raw);
 try{query=decodeURIComponent(query).slice(0,254)}catch{query=''}
 const rows=await api.rpc('admin_accounts_control_v2',{p_query:query,p_offset:page*25});
 if(!Array.isArray(rows))throw Error('تعذر تحميل الحسابات');
 const html='<a class="back" href="#admin-center">‹ الإدارة</a><h1>التحكم في الحسابات</h1>'+
 '<form id="account-search18" class="panel"><label class="field">البريد أو الاسم<input name="q" maxlength="254" value="'+esc(query)+'"></label><button class="btn">بحث</button></form>'+
 '<p class="notice">الإيقاف المؤقت ينتهي تلقائيًا. الأرشفة قابلة للاستعادة ولا تحذف حساب تسجيل الدخول نهائيًا أو تمحو محتواه. لا يمكن تعديل حساب المالك أو استهدافه.</p><p class="muted account-scope-note18">هذه الصفحة لإدارة حسابات المستخدمين وصلاحيات المديرين. بيانات حسابك الشخصي وإعداداته في قسم «حسابي».</p>'+
 rows.slice(0,25).map(r=>{
  const state=r.auth_sync_pending?'مزامنة الحظر والجلسات قيد التنفيذ · الوصول مغلق احتياطيًا':r.is_super_admin?'السوبر أدمن · محمي':r.deleted_at?'مؤرشف':r.suspended?'موقوف':'نشط';
  const until=r.suspended_until?' · حتى <bdi dir="ltr">'+esc(new Date(r.suspended_until).toLocaleString('ar-EG'))+'</bdi>':'';
  const controlLocked=r.protected||r.is_super_admin||r.is_admin;
  const suspensionForm=r.deleted_at||controlLocked||r.auth_sync_pending?'':(
   '<form class="account-action18 panel" data-action="suspension" data-user="'+r.user_id+'" data-suspended="'+(!r.suspended)+'" data-revision="'+r.revision+'">'+
   '<label class="field">مدة الإيقاف<select name="duration">'+controlDuration18()+'</select></label>'+
   '<label class="field">سبب القرار<textarea name="reason" minlength="5" maxlength="500" required></textarea></label>'+
   '<button class="btn '+(r.suspended?'secondary':'')+'">'+(r.suspended?'فك الإيقاف':'إيقاف الحساب')+'</button><p role="status"></p></form>');
  const deleteForm=controlLocked||r.auth_sync_pending?'':(
   '<form class="account-action18 panel" data-action="archive" data-user="'+r.user_id+'" data-deleted="'+(!r.deleted_at)+'" data-revision="'+r.revision+'">'+
   '<label class="field">سبب '+(r.deleted_at?'الاستعادة':'الأرشفة')+'<textarea name="reason" minlength="5" maxlength="500" required></textarea></label>'+
   '<button class="btn secondary">'+(r.deleted_at?'استعادة الحساب':'أرشفة الحساب')+'</button><p role="status"></p></form>');
  const roleForm=r.protected||r.is_super_admin||r.auth_sync_pending?'':(
   '<form class="account-action18 panel" data-action="role" data-user="'+r.user_id+'" data-granted="'+(!r.is_admin)+'">'+
   '<label class="field">سبب '+(r.is_admin?'سحب':'منح')+' صلاحية الإدارة<textarea name="reason" minlength="5" maxlength="500" required></textarea></label>'+
   '<button class="btn secondary" '+(!r.is_admin&&r.deleted_at?'disabled':'')+'>'+(r.is_admin?'سحب صلاحية المدير':'ترقية إلى مدير')+'</button><p role="status"></p></form>');
  const syncForm=r.auth_sync_pending?(
   '<form class="account-action18 panel" data-action="sync" data-user="'+r.user_id+'" data-revision="'+r.revision+'">'+
   '<input type="hidden" name="reason" value="'+esc((r.reason||'استكمال مزامنة الحظر').slice(0,500))+'">'+
   '<p class="notice">تم إغلاق الوصول احتياطيًا. أعد محاولة مزامنة تسجيل الدخول وإلغاء الجلسات قبل إتاحة الحساب.</p>'+
   '<button class="btn">إعادة مزامنة الحظر والجلسات</button><p role="status"></p></form>'):'';
  const accountStateForms=suspensionForm+deleteForm;
  const actionForms=(accountStateForms?'<section class="account-action-group18"><h4>حالة الحساب</h4>'+accountStateForms+'</section>':'')+
   (roleForm?'<section class="account-action-group18"><h4>صلاحيات الإدارة</h4>'+roleForm+'</section>':'')+
   (syncForm?'<section class="account-action-group18"><h4>مزامنة الدخول والجلسات</h4>'+syncForm+'</section>':'');
  const roleLabel=r.is_super_admin?'سوبر أدمن':r.is_admin?'مدير':'مستخدم';
  return '<article class="panel account-card18"><div class="account-card18__identity"><div><h2>'+esc(r.display_name||'حساب بدون اسم')+'</h2><p dir="ltr" class="account-email18">'+esc(r.email||'بدون بريد')+'</p></div><span class="account-role-badge18 '+(r.is_super_admin?'is-super-admin':r.is_admin?'is-admin':'is-user')+'">'+roleLabel+'</span></div><p class="account-state18">'+state+until+'</p>'+
   (r.reason?'<p class="account-reason18">'+esc(r.reason)+'</p>':'')+
   '<div class="account-card18__footer"><a class="btn secondary" href="#admin-control-audit/0/account/'+r.user_id+'">سجل قرارات الحساب</a>'+
   (actionForms?'<button type="button" class="btn account-actions-open18" data-open-account-actions>إجراءات الحساب</button>':'')+'</div>'+
   (controlLocked?'<p class="notice">الحساب محمي من الإيقاف والأرشفة. يمكن سحب صلاحية المدير من الحسابات الإدارية الأخرى فقط.</p>':'')+
   (actionForms?'<dialog class="account-action-sheet18" aria-label="إجراءات الحساب"><div class="account-action-sheet18__head"><h3>إجراءات الحساب</h3><button type="button" class="btn secondary" data-close-account-actions>إغلاق</button></div>'+actionForms+'</dialog>':'')+'</article>';
 }).join('')||empty('لا توجد حسابات مطابقة','')+
 controlPager18('admin-accounts-control',page,rows.length>25);
 if(!setView(v,html))return;
 main.querySelector('#account-search18').onsubmit=e=>{e.preventDefault();location.hash='admin-accounts/0/'+encodeURIComponent(e.target.elements.q.value.trim());};
 main.querySelectorAll('.account-action-sheet18').forEach(dialog=>{
  const opener=dialog.parentElement.querySelector('[data-open-account-actions]');
  const closer=dialog.querySelector('[data-close-account-actions]');
  if(opener)opener.onclick=()=>{if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');};
  if(closer)closer.onclick=()=>{if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');};
  dialog.addEventListener('click',event=>{if(event.target===dialog){if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');}});
 });
 main.querySelectorAll('.account-action18').forEach(form=>form.onsubmit=async e=>{
  e.preventDefault();
  const btn=form.querySelector('button'),status=form.querySelector('[role=status]');
  const reason=form.elements.reason.value.trim(),user=form.dataset.user;
  if(reason.length<5){status.textContent='اكتب سببًا لا يقل عن 5 أحرف.';return;}
  if(form.dataset.action==='role'&&form.dataset.granted!=='true'&&!confirm('تأكيد سحب صلاحية المدير من هذا الحساب؟ لن يتمكن من دخول لوحة الإدارة بعد تنفيذ القرار.'))return;
  btn.disabled=true;btn.setAttribute('aria-busy','true');
  try{
   let result;
   if(form.dataset.action==='suspension'){
    const suspended=form.dataset.suspended==='true';
    const duration=form.elements.duration.value;
    const {data,error}=await api.functions.invoke('nargis-superadmin-auth-control',{body:{
     action:suspended?'suspend':'unsuspend',user_id:user,reason,revision:Number(form.dataset.revision),
     suspended_until:suspended&&duration!=='forever'?controlUntil18(duration):null
    }});
    if(error||data?.ok!==true)throw Error('auth sync failed');
    result=true;
   }else if(form.dataset.action==='archive'){
    const {data,error}=await api.functions.invoke('nargis-superadmin-auth-control',{body:{
     action:form.dataset.deleted==='true'?'archive':'restore',user_id:user,reason,revision:Number(form.dataset.revision)
    }});
    if(error||data?.ok!==true)throw Error('auth sync failed');
    result=true;
   }else if(form.dataset.action==='sync'){
    const {data,error}=await api.functions.invoke('nargis-superadmin-auth-control',{body:{
     action:'sync',user_id:user,reason,revision:Number(form.dataset.revision)
    }});
    if(error||data?.ok!==true)throw Error('auth sync failed');
    result=true;
   }else{
    result=await api.rpc('set_admin_role_v1',{p_user:user,p_granted:form.dataset.granted==='true',p_reason:reason});
   }
   if(result!==true)throw Error('stale');
   window.nargisSuccessV51?.('تم حفظ القرار وتسجيله');
   if(current(v))route();
  }catch{
   status.textContent='تعذر تنفيذ القرار. قد تكون بيانات الحساب تغيرت؛ حدّث القائمة وحاول مجددًا.';
   btn.disabled=false;btn.removeAttribute('aria-busy');
  }
 });
}
function businessHardDeleteControl18(r){
 const businessId=esc(r.business_id),businessName=esc(r.name),revision=esc(r.review_revision);
 return '<details class="business-hard-delete-details18">'+
  '<summary>حذف النشاط نهائيًا</summary>'+
  '<p class="business-hard-delete-hint18">إجراء نهائي غير قابل للاستعادة، ومنفصل عن أرشفة النشاط القابلة للاستعادة.</p>'+
  '<button type="button" class="btn danger" data-open-business-hard-delete>متابعة الحذف النهائي</button>'+
  '<dialog class="account-action-sheet18 business-hard-delete-sheet18" aria-label="حذف النشاط نهائيًا">'+
   '<div class="account-action-sheet18__head"><h3>حذف النشاط نهائيًا</h3><button type="button" class="btn secondary" data-close-business-hard-delete>إغلاق</button></div>'+
   '<p class="notice">هذا الإجراء لا يمكن التراجع عنه. ستُحذف بيانات النشاط وصوره ومنتجاته وعروضه، مع الاحتفاظ بالسجلات المالية والتدقيقية الضرورية بعد فصلها عن النشاط.</p>'+
   '<form class="business-hard-delete18 panel" data-business="'+businessId+'" data-business-name="'+businessName+'" data-revision="'+revision+'">'+
    '<label class="field">اكتب اسم النشاط للتأكيد<input name="confirmation_name" autocomplete="off" required></label>'+
    '<label class="field">سبب الحذف الإداري<textarea name="reason" minlength="5" maxlength="500" required></textarea></label>'+
    '<div class="actions"><button type="submit" class="btn danger">تأكيد الحذف النهائي</button></div>'+
    '<p role="status" aria-live="polite"></p>'+
   '</form>'+
  '</dialog></details>';
}
function businessControlCard18(r,primaryId=''){
 const deleted=!!r.deleted_at,ownerDeleted=!!r.merchant_deleted_at,adminPaused=!!r.admin_paused&&(!r.admin_paused_until||new Date(r.admin_paused_until).getTime()>Date.now());
 const state=deleted?'مؤرشف إداريًا':ownerDeleted?'مخفي بواسطة صاحب النشاط':r.status==='approved'?'معتمد':r.status==='pending'?'قيد المراجعة':r.status==='rejected'?'مرفوض':'موقوف بالمراجعة';
 const publication=deleted||ownerDeleted?'مخفي من الدليل':r.status!=='approved'?'غير منشور':r.paused?'متوقف من صاحب النشاط':adminPaused?'متوقف إداريًا':'متاح للجمهور';
 const badgeClass=deleted||ownerDeleted?'is-archived':r.status==='approved'?(adminPaused||r.paused?'is-paused':'is-active'):r.status==='rejected'?'is-rejected':r.status==='pending'?'is-pending':'is-paused';
 const reviewLink=deleted||ownerDeleted?'':'<a class="btn secondary" href="#moderate/businesses/all/0/'+encodeURIComponent(r.name)+'">مراجعة الحالة</a>';
 const editButton=deleted||ownerDeleted?'':'<button type="button" class="btn secondary" data-admin-edit-business="'+r.business_id+'">تعديل البيانات</button>';
 const actions=ownerDeleted?'':'<button type="button" class="btn secondary" data-open-account-actions>إجراءات النشاط</button>'+
  '<dialog class="account-action-sheet18 business-action-sheet18" aria-label="إجراءات النشاط">'+
   '<div class="account-action-sheet18__head"><h3>إجراءات النشاط</h3><button type="button" class="btn secondary" data-close-account-actions>إغلاق</button></div>'+
   '<form class="business-action18 panel" data-business="'+r.business_id+'" data-action="'+(deleted?'restore':adminPaused?'resume':'pause')+'" data-paused="'+adminPaused+'" data-revision="'+r.review_revision+'">'+
    (!deleted&&!adminPaused?'<label class="field">مدة الإيقاف<select name="duration">'+controlDuration18()+'</select></label>':'')+
    '<label class="field">سبب القرار<textarea name="reason" minlength="5" maxlength="500" required></textarea></label>'+
    '<div class="actions"><button class="btn '+(deleted||adminPaused?'secondary':'')+'">'+(deleted?'استعادة النشاط':adminPaused?'إعادة تشغيل النشاط':'إيقاف النشاط')+'</button>'+
    (!deleted?'<button type="submit" data-action="delete" class="btn secondary">أرشفة النشاط</button>':'')+
    '</div><p role="status"></p></form></dialog>';
 return '<article class="panel account-card18">'+
  '<div class="account-card18__identity"><div><h2>'+esc(r.name)+'</h2><p class="account-email18">'+esc(r.owner_email||'')+'</p></div><span class="account-role-badge18 '+badgeClass+'">'+state+'</span></div>'+
  '<p class="account-state18">حالة النشر: '+publication+'</p>'+
  (primaryId?(r.business_id===primaryId?'<p class="account-state-detail18">النسخة الأساسية المعتمدة لهذا الاسم</p>':'<p class="account-state-detail18">سجل منفصل مكرر بالاسم نفسه</p>'):'')+
  (adminPaused?'<p class="account-state-detail18">الإيقاف الإداري: مفعّل</p>':'')+
  (r.paused?'<p class="account-state-detail18">الإيقاف من صاحب النشاط: مفعّل</p>':'')+
  (r.admin_paused_until?'<p>انتهاء الإيقاف الإداري: <bdi dir="ltr">'+esc(new Date(r.admin_paused_until).toLocaleString('ar-EG'))+'</bdi></p>':'')+
  (r.admin_pause_reason?'<p>'+esc(r.admin_pause_reason)+'</p>':'')+
  (r.deleted_reason?'<p>'+esc(r.deleted_reason)+'</p>':'')+
  reviewLink+editButton+actions+businessHardDeleteControl18(r)+'</article>';
}
function businessControlRows18(rows){
 const groups=new Map();
 const normalize=value=>String(value||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[\s\-_.،,]+/g,'').toLowerCase();
 for(const row of rows){
  const owner=String(row.owner_id||''),name=normalize(row.name);
  const key=owner&&name?owner+'|'+name:'single:'+row.business_id;
  if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);
 }
 return [...groups.values()].map(group=>{
  if(group.length===1)return businessControlCard18(group[0]);
  const first=group[0];
  const primary=group.find(row=>row.status==='approved'&&!row.deleted_at&&!row.merchant_deleted_at)||group.find(row=>!row.deleted_at&&!row.merchant_deleted_at)||first;
  const stateSummary=[['approved','معتمد'],['rejected','مرفوض'],['pending','قيد المراجعة']].map(([status,label])=>{const count=group.filter(row=>row.status===status).length;return count?count+' '+label:null;}).filter(Boolean).join(' · ');
  return '<section class="panel account-duplicate-group18"><div class="account-card18__identity"><div><h2>'+esc(first.name)+'</h2><p class="account-email18">'+esc(first.owner_email||'')+'</p></div><span class="account-duplicate-count18">'+group.length+' سجلات منفصلة</span></div><p class="account-duplicate-summary18">'+stateSummary+'</p><p>هذه سجلات مستقلة بالاسم والبريد نفسيهما. لكل سجل حالة وقرار منفصل؛ لم يتم حذف أو دمج أي سجل.</p><details><summary>عرض السجلات والإجراءات</summary><div class="account-duplicate-records18">'+group.map(row=>businessControlCard18(row,primary.business_id)).join('')+'</div></details></section>';
 }).join('');
}
async function adminBusinessesControl18(v,raw='0',query=''){
 if(!await needAdmin(v))return;
 const page=page12(raw);
 try{query=decodeURIComponent(query).slice(0,254)}catch{query=''}
 const rows=await api.rpc('admin_businesses_control_v1',{p_query:query,p_offset:page*25});
 if(!Array.isArray(rows))throw Error('تعذر تحميل الأنشطة');
 const html='<a class="back" href="#admin-center">‹ الإدارة</a><h1>التحكم في الأنشطة</h1>'+
 '<form id="business-search18" class="panel"><label class="field">اسم النشاط أو البريد<input name="q" maxlength="254" value="'+esc(query)+'"></label><button class="btn">بحث</button></form>'+
 '<p class="notice">الإيقاف الإداري منفصل عن حالة اعتماد النشاط. الإيقاف المؤقت ينتهي تلقائيًا. «أرشفة النشاط» تخفيه مع الاحتفاظ ببياناته وتسمح باستعادته. «حذف النشاط نهائيًا» إجراء منفصل يمسح النشاط ومحتواه المرتبط ولا يمكن التراجع عنه، ويتطلب تأكيد الاسم وسبب الحذف وقد تمنع الحماية تنفيذه عند وجود ارتباطات تمنع الحذف الآمن.</p>'+
 (businessControlRows18(rows.slice(0,25))||empty('لا توجد أنشطة مطابقة',''))+
 controlPager18('admin-businesses-control',page,rows.length>25);
 if(!setView(v,html))return;
 main.querySelectorAll('[data-admin-edit-business]').forEach(button=>button.onclick=async()=>{
  const businessId=button.dataset.adminEditBusiness;
  button.disabled=true;
  try{
   const detail=await api.rpc('admin_business_detail_v1',{p_business:businessId});
   if(!detail||detail.business_id!==businessId)throw Error('تعذر تحميل بيانات النشاط.');
   if(detail.deleted_at||detail.admin_deleted_at){const note=document.createElement('p');note.className='notice';note.textContent='هذا السجل مؤرشف؛ لا يمكن تعديل بياناته من شاشة الإدارة.';button.insertAdjacentElement('afterend',note);return;}
   const serviceOptions=[['contact','تواصل مباشر'],['visit','زيارة المكان'],['delivery','توصيل'],['home_visit','خدمة منزلية'],['appointment','بموعد']];
   const dialog=document.createElement('dialog');
   dialog.className='account-action-sheet18 business-edit-sheet18';
   dialog.setAttribute('aria-label','تعديل بيانات النشاط');
   dialog.innerHTML='<div class="account-action-sheet18__head"><h3>تعديل بيانات النشاط</h3><button type="button" class="btn secondary" data-close-business-edit>إغلاق</button></div>'+
    '<p class="notice">التعديل يحافظ على حالة النشر الحالية. اسم النشاط والتصنيف والتخصص وروابط التواصل والصور والمنتجات وملكية النشاط لها مسارات مستقلة ولا تتغير من هذه الشاشة.</p>'+
    '<form class="business-admin-edit18">'+
    '<label class="field">اسم النشاط (للعرض فقط)<input maxlength="80" readonly aria-readonly="true" value="'+esc(detail.name||'')+'"></label>'+
    '<label class="field">وصف النشاط<textarea name="description" minlength="5" maxlength="500" required>'+esc(detail.description||'')+'</textarea></label>'+
    '<label class="field">رقم التواصل<input name="public_phone" inputmode="numeric" maxlength="11" required value="'+esc(detail.public_phone||'')+'"></label>'+
    '<label class="field">العنوان أو وصف المكان<input name="public_location" maxlength="120" value="'+esc(detail.public_location||'')+'"></label>'+
    '<label class="field">مواعيد العمل<input name="hours_text" maxlength="120" value="'+esc(detail.hours_text||'')+'"></label>'+
    '<label class="field">طريقة تقديم الخدمة<select name="service_mode">'+serviceOptions.map(([value,label])=>'<option value="'+value+'" '+(detail.service_mode===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
    '<label class="field">سبب التعديل الإداري<textarea name="reason" minlength="5" maxlength="500" required></textarea></label>'+
    '<p class="muted">حالة النشر الحالية: '+esc(detail.status||'غير محددة')+' · رقم المراجعة: '+esc(detail.review_revision)+'</p>'+
    '<div class="actions"><button class="btn" type="submit">حفظ التعديلات</button></div><p role="status" aria-live="polite"></p></form>';
   main.appendChild(dialog);
   const close=()=>{if(typeof dialog.close==='function')dialog.close();dialog.remove();};
   dialog.querySelector('[data-close-business-edit]').onclick=close;
   dialog.addEventListener('click',event=>{if(event.target===dialog)close();});
   dialog.querySelector('form').onsubmit=async event=>{
    event.preventDefault();
    const form=event.currentTarget,submit=event.submitter,status=form.querySelector('[role=status]');
    const data=new FormData(form);
    const payload={description:String(data.get('description')||'').trim(),
     public_phone:String(data.get('public_phone')||'').trim(),public_location:String(data.get('public_location')||'').trim(),
     hours_text:String(data.get('hours_text')||'').trim(),service_mode:String(data.get('service_mode')||'contact')};
    if(!/^01[0125][0-9]{8}$/.test(payload.public_phone)){status.textContent='رقم الهاتف المصري غير صحيح.';return;}
    submit.disabled=true;submit.setAttribute('aria-busy','true');
    try{
     const result=await api.rpc('admin_business_update_v1',{p_business:businessId,p_payload:payload,p_reason:String(data.get('reason')||'').trim(),p_expected_revision:Number(detail.review_revision)});
     if(result?.state!=='saved')throw Error('لم يؤكد الخادم حفظ التعديلات.');
     window.nargisSuccessV51?.('تم حفظ بيانات النشاط مع الحفاظ على حالة النشر');
     if(current(v)){close();route();}
    }catch(error){
     status.textContent=String(error?.message||'').includes('business changed')?'تغيرت بيانات النشاط بعد فتح الشاشة. أغلقها وأعد تحميل السجل قبل التعديل.':
      String(error?.message||'').includes('super admin required')?'الحساب الحالي لا يملك صلاحية السوبر أدمن.':
      String(error?.message||'').includes('business admin access required')?'الحساب الحالي غير مخوّل لإدارة هذا النشاط.':
      String(error?.message||'').includes('active user session required')?'انتهت جلسة الدخول؛ سجّل الدخول مرة أخرى.':
      window.nargisSafeUiErrorMessage?.(error,'تعذر حفظ التعديلات. لم يتم تأكيد أي تغيير.')||'تعذر حفظ التعديلات. لم يتم تأكيد أي تغيير.';
     submit.disabled=false;submit.removeAttribute('aria-busy');
    }
   };
   if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
  }catch(error){
   const note=document.createElement('p');note.className='notice';
   note.textContent=window.nargisSafeUiErrorMessage?.(error,'تعذر تحميل بيانات النشاط.')||'تعذر تحميل بيانات النشاط.';
   button.insertAdjacentElement('afterend',note);
  }finally{button.disabled=false;}
 });
 main.querySelectorAll('.business-action-sheet18').forEach(dialog=>{
  const opener=dialog.parentElement.querySelector('[data-open-account-actions]');
  const closer=dialog.querySelector('[data-close-account-actions]');
  if(opener)opener.onclick=()=>{if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');};
  if(closer)closer.onclick=()=>{if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');};
  dialog.addEventListener('click',event=>{if(event.target===dialog){if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');}});
 });
 main.querySelector('#business-search18').onsubmit=e=>{e.preventDefault();location.hash='admin-businesses-control/0/'+encodeURIComponent(e.target.elements.q.value.trim());};
 main.querySelectorAll('.business-hard-delete-sheet18').forEach(dialog=>{
  const opener=dialog.parentElement.querySelector('[data-open-business-hard-delete]');
  const closer=dialog.querySelector('[data-close-business-hard-delete]');
  if(opener)opener.onclick=()=>{if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');};
  if(closer)closer.onclick=()=>{if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');};
  dialog.addEventListener('click',event=>{if(event.target===dialog){if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');}});
  const form=dialog.querySelector('.business-hard-delete18');
  if(form)form.onsubmit=async event=>{
   event.preventDefault();
   const button=event.submitter||form.querySelector('button[type=submit]'),status=form.querySelector('[role=status]');
   const confirmationName=form.elements.confirmation_name.value.trim(),reason=form.elements.reason.value.trim();
   if(confirmationName!==form.dataset.businessName){status.textContent='اسم النشاط غير مطابق. اكتبه كما يظهر أعلى البطاقة.';return;}
   if(reason.length<5){status.textContent='اكتب سببًا لا يقل عن 5 أحرف.';return;}
   button.disabled=true;button.setAttribute('aria-busy','true');
   try{
    const raw=await api.rpc('delete_business_permanently_v1',{p_business_id:form.dataset.business,p_confirmation_name:confirmationName,p_reason:reason,p_expected_revision:Number(form.dataset.revision)});
    const data=Array.isArray(raw)?raw[0]:raw;
    if(data?.state!=='deleted'){
     const messages={not_found:'النشاط غير موجود.',unauthorized:'الحساب غير مخوّل لحذف هذا النشاط.',name_mismatch:'اسم النشاط غير مطابق.',stale:'تغيرت بيانات النشاط؛ حدّث القائمة وحاول مجددًا.',protected_owner:'هذا النشاط تابع لحساب محمي.',blocked_trial_award:'النشاط مرتبط بمكافأة قائمة.',blocked_pending_ads:'هناك طلب إعلان قيد المراجعة.',blocked_pending_payment:'هناك دفعة إعلان غير محسومة.',blocked_linked_ad_request:'هناك طلب إعلاني مرتبط بحملة نشطة.',blocked_pending_booking:'هناك حجز إعلاني لم يُحسم.',blocked_dependency:'هناك ارتباط محفوظ يمنع الحذف الآمن.',reason_required:'سبب الحذف مطلوب.'};
     status.textContent=messages[data?.state]||'تعذر تأكيد الحذف النهائي.';button.disabled=false;button.removeAttribute('aria-busy');return;
    }
    if(typeof CustomEvent==='function'&&typeof window.dispatchEvent==='function'){
     for(const endpoint of ['/rest/v1/businesses','/rest/v1/business_directory_sections','/rest/v1/catalog_items','/rest/v1/offers','/rest/v1/entity_photos','/rest/v1/listing_photos_v5'])window.dispatchEvent(new CustomEvent('nargis-data-cache-invalidated',{detail:{endpoint}}));
    }
    window.nargisSuccessV51?.('تم حذف النشاط نهائيًا');
    if(current(v))route();
   }catch(error){const message=String(error?.message||'');status.textContent=message.includes('active user session required')?'انتهت جلسة الإدارة. سجّل الدخول مرة أخرى.':message.includes('super admin required')?'الحساب الحالي لا يملك صلاحية السوبر أدمن.':'تعذر حذف النشاط. حدّث القائمة وتحقق من الصلاحية ثم حاول مجددًا.';button.disabled=false;button.removeAttribute('aria-busy');}
  };
 });
 main.querySelectorAll('.business-action18').forEach(form=>form.onsubmit=async e=>{
  e.preventDefault();
  const btn=e.submitter||form.querySelector('button'),status=form.querySelector('[role=status]'),reason=form.elements.reason.value.trim();
  if(reason.length<5){status.textContent='اكتب سببًا لا يقل عن 5 أحرف.';return;}
  const action=e.submitter?.dataset.action||form.dataset.action;
  const duration=form.elements.duration?.value||'forever';
  btn.disabled=true;btn.setAttribute('aria-busy','true');
  try{
   const result=await api.rpc('set_business_control_v1',{
    p_business:form.dataset.business,p_action:action,p_reason:reason,
    p_until:action==='pause'&&duration!=='forever'?controlUntil18(duration):null,
    p_revision:Number(form.dataset.revision)
   });
   if(result!==true)throw Error('stale');
   window.nargisSuccessV51?.('تم حفظ قرار النشاط');
   if(current(v))route();
  }catch(error){
   const message=String(error?.message||'');
   status.textContent=message.includes('super admin required')?'الحساب الحالي لا يملك صلاحية السوبر أدمن.':
    message.includes('business admin access required')?'الحساب الحالي غير مخوّل لإدارة هذا النشاط.':
    message.includes('active user session required')?'انتهت جلسة الدخول؛ سجّل الدخول مرة أخرى.':
    message.includes('protected owner activity')?'هذا النشاط ما زال ضمن الأنشطة المحمية ولا يمكن تنفيذ القرار عليه.':
    'تعذر حفظ القرار. قد تكون حالة النشاط تغيرت بعد تحميل الصفحة؛ حدّث القائمة وتحقق من الحالة.';
   btn.disabled=false;btn.removeAttribute('aria-busy');
  }
 });
}
function controlAuditSafeName18(value){
 const raw=String(value||'').trim();
 if(!raw||/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(raw)||/[{}\[\]]/.test(raw)||raw==='admin_role')return '';
 return raw.replace(/\badmin_role\b/gi,'الصلاحيات');
}
async function controlAuditTargetNames18(rows){
 const businessIds=[...new Set(rows.filter(r=>r.target_type==='business'&&validId(r.target_id)).map(r=>r.target_id))],accountIds=[...new Set(rows.filter(r=>['account','admin_role'].includes(r.target_type)&&validId(r.target_id)).map(r=>r.target_id))],names=new Map();
 const jobs=[];
 if(businessIds.length)jobs.push(api.rest('businesses',{select:'id,name',id:'in.('+businessIds.join(',')+')',limit:String(businessIds.length)}).then(found=>{for(const r of found||[]){const name=controlAuditSafeName18(r.name);if(name)names.set('business:'+r.id,name);}}).catch(()=>{}));
 if(accountIds.length)jobs.push(api.rest('profiles',{select:'id,display_name',id:'in.('+accountIds.join(',')+')',limit:String(accountIds.length)}).then(found=>{for(const r of found||[]){const name=controlAuditSafeName18(r.display_name);if(name)names.set('account:'+r.id,name);}}).catch(()=>{}));
 await Promise.all(jobs);return names;
}
const controlTargetLabels18={account:'حساب',business:'نشاط',admin_role:'صلاحيات'};
const controlAuditPhrases18={
 account_suspend:'أوقف حسابًا',account_unsuspend:'أعاد تفعيل حساب',account_auth_suspend:'أوقف تسجيل الدخول لحساب',account_auth_unsuspend:'أعاد إتاحة تسجيل الدخول لحساب',account_auth_archive:'أرشف حسابًا',account_auth_restore:'أعاد إتاحة تسجيل الدخول لحساب',account_auth_sync:'أعاد مزامنة تسجيل الدخول لحساب',account_soft_delete:'أرشف حسابًا',account_restore:'استعاد حسابًا',
 admin_grant:'منح صلاحية مدير لـ',admin_approve:'وافق على منح صلاحية مدير لـ',admin_revoke:'سحب صلاحية مدير من',admin_request:'طلب صلاحية مدير لـ',admin_reject:'رفض طلب صلاحية مدير لـ',
 business_pause:'أوقف نشاطًا',business_resume:'أعاد تشغيل نشاط',business_soft_delete:'أرشف نشاطًا',business_restore:'استعاد نشاطًا',business_hard_delete:'حذف نشاطًا نهائيًا'
};
function controlAuditActor18(row){
 const raw=String(row.actor_name||'');
 const value=window.nargisSafeUiText?.(raw,'')||raw;
 return value&&!/[0-9a-f]{8}-[0-9a-f-]{27,}/i.test(value)&&!/[{}\[\]]/.test(value)&&!/^\S+@\S+\.\S+$/.test(value)?value:'المنفذ غير مسجل';
}
function controlAuditAction18(row){
 const action=String(row.action||'');
 if(/legacy|old_role|admin_role_legacy|قرار صلاحيات قديم/i.test(action)||String(row.legacy_action||'').length)return 'سجل قديم، تفاصيله غير كاملة';
 if(/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(action)||action==='admin_role')return 'إجراء إداري بشأن الصلاحيات';
 return controlAuditPhrases18[action]||'إجراء إداري';
}
function controlAuditTransition18(row){
 const before=controlAuditValue18(row.before_state),after=controlAuditValue18(row.after_state),parts=[];
 if(before)parts.push('<span>من: '+esc(before)+'</span>');
 if(after)parts.push('<span>إلى: '+esc(after)+'</span>');
 return parts.length?'<div class="control-audit-row18__transition">'+parts.join('')+'</div>':'';
}


async function adminControlAudit18(v,raw='0',type='',id=''){
 if(!await needAdmin(v))return;
 const page=page12(raw),targetType=['account','business','admin_role'].includes(type)?type:null,targetId=validId(id)?id:null;
 const rows=await api.rpc('admin_control_audit_v1',{p_offset:page*50,p_target_type:targetType,p_target_id:targetId});
 if(!Array.isArray(rows))throw Error('تعذر تحميل سجل القرارات');
 const lookupRows=rows.slice(0,50);
 if(targetType&&targetId&&!lookupRows.some(r=>r.target_id===targetId))lookupRows.push({target_type:targetType,target_id:targetId});
 const targetNames=await controlAuditTargetNames18(lookupRows);
 const selectedName=targetId?(targetNames.get((targetType==='business'?'business':'account')+':'+targetId)||(targetType==='business'?'نشاط محذوف':'حساب محذوف')):'';
 const cards=rows.slice(0,50).map(r=>{
  const kind=controlTargetLabels18[r.target_type]||'إجراء إداري';
  const name=targetNames.get((r.target_type==='business'?'business':'account')+':'+r.target_id)||(r.target_type==='business'?'نشاط محذوف':r.target_type==='admin_role'?'حساب محذوف':'حساب محذوف');
  const actor=controlAuditActor18(r),date=new Date(r.created_at).toLocaleString('ar-EG',{dateStyle:'medium',timeStyle:'short'});
  const action=controlAuditAction18(r),legacy=action==='سجل قديم، تفاصيله غير كاملة';
  const phrase=legacy?legacy:action==='إجراء إداري'?'إجراء إداري بشأن '+kind+' «'+name+'»':action+' «'+name+'»';
  const reasonRaw=window.nargisSafeUiText?.(r.reason,'')||'';
  const reason=reasonRaw.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi,'').replace(/\badmin_role\b/gi,'الصلاحيات').trim();
  const reasonBlock=reason&&!/[{}\\[\\]]/.test(reason)?'<details><summary>السبب</summary><p>'+esc(reason)+'</p></details>':'';
  return '<article class="panel control-audit-row18"><div class="control-audit-row18__head"><h2>'+esc(phrase)+'، بواسطة '+esc(actor)+'</h2><span class="account-role-badge18 is-user">'+esc(kind)+'</span></div>'+controlAuditTransition18(r)+'<time datetime="'+esc(r.created_at)+'">'+esc(date)+'</time>'+reasonBlock+'</article>';
 }).join('');
 const html='<a class="back" href="#admin-center">‹ الإدارة</a><h1>سجل التحكم الشامل</h1>'+
 (targetId?'<p class="notice">السجل مفلتر على '+esc(controlTargetLabels18[targetType]||'إجراء إداري')+' «'+esc(selectedName)+'» · <a href="#admin-control-audit">عرض الكل</a></p>':'')+
 (cards||empty('لا توجد قرارات مسجلة',''))+
 controlPager18('admin-control-audit',page,rows.length>50);
 setView(v,html);
}

const route17=route;
route=function(){
 const [p,a='0',b='',c='']=(location.hash.slice(1)||'home').split('/');
 const jobs={
  'admin-accounts':v=>adminAccountsControl18(v,a,b),
  'admin-accounts-control':v=>adminAccountsControl18(v,a,b),
  'admin-businesses-control':v=>adminBusinessesControl18(v,a,b),
  'admin-control-audit':v=>adminControlAudit18(v,a,b,c)
 };
 if(!Object.hasOwn(jobs,p))return route17();
 const v=++viewVersion;main.hidden=false;main.innerHTML='<p role="status">جاري تحميل أدوات التحكم…</p>';
 Promise.resolve().then(()=>jobs[p](v)).catch(()=>{if(!current(v))return;setView(v,'<section class="panel" role="alert"><h2>تعذر تحميل البيانات</h2><p>حدثت مشكلة مؤقتة أثناء تحميل الصفحة. حاول مرة أخرى، أو ارجع إلى لوحة الإدارة.</p><div class="actions"><button type="button" class="btn" id="control-audit-retry18">إعادة المحاولة</button><a class="btn secondary" href="#admin-center">العودة للإدارة</a></div></section>');const retry=main.querySelector('#control-audit-retry18');if(retry)retry.onclick=()=>route();});
};
