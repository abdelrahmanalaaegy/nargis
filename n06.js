'use strict';
const auditLabels={businesses:'نشاط تجاري',catalog_items:'منتج / خدمة',offers:'عرض',community_posts:'منشور',request_replies:'رد تاجر',business_verifications:'توثيق',reports:'بلاغ',loyalty_programs:'ولاء',group_campaigns:'شراء جماعي'};
const auditDecisionFilters06=[['all','كل القرارات'],['approved','نشر'],['rejected','رفض'],['suspended','إيقاف']];
async function auditNames06(rows){
 const idsByType=new Map();
 for(const row of rows){const type=row.entity_type;if(!idsByType.has(type))idsByType.set(type,new Set());idsByType.get(type).add(row.entity_id);}
 const specs={businesses:['businesses','id,name','name','نشاط'],profiles:['profiles','id,display_name','display_name','حساب'],catalog_items:['catalog_items','id,name','name','منتج'],offers:['offers','id,title','title','عرض'],community_posts:['community_posts','id,title','title','منشور'],request_replies:['request_replies','id,message','message','رد'],business_verifications:['businesses','id,name','name','نشاط'],reports:['reports','id,reason','reason','بلاغ'],loyalty_programs:['loyalty_programs','id,reward','reward','برنامج ولاء'],group_campaigns:['group_campaigns','id,title','title','حملة']};
 const names=new Map(),actorIds=[...new Set(rows.map(row=>row.actor_id).filter(validId))];
 await Promise.all([...idsByType].map(async([type,ids])=>{
  const spec=specs[type];if(!spec)return;
  try{const found=await api.rest(spec[0],{select:spec[1],id:'in.('+[...ids].join(',')+')',limit:String(ids.size)});for(const item of found||[]){const value=String(item[spec[2]]||'').trim();if(value)names.set(type+':'+item.id,{name:value,type:spec[3]});}}
  catch{/* Keep a safe deleted label when the related record is unavailable. */}
 }));
 const actors=new Map();
 if(actorIds.length)try{const found=await api.rest('profiles',{select:'id,display_name',id:'in.('+actorIds.join(',')+')',limit:String(actorIds.length)});for(const item of found||[])if(item.display_name)actors.set(item.id,String(item.display_name).trim());}catch{}
 return {names,actors};
}
const auditDeleted06={profiles:'حساب محذوف',account:'حساب محذوف',accounts:'حساب محذوف',admin_role:'حساب محذوف',businesses:'نشاط محذوف',business_verifications:'نشاط محذوف',catalog_items:'منتج محذوف',offers:'عرض محذوف',community_posts:'منشور محذوف',request_replies:'رد محذوف',reports:'بلاغ محذوف',loyalty_programs:'برنامج ولاء محذوف',group_campaigns:'حملة محذوفة'};
const auditVerb06={approved:'اعتمد',rejected:'رفض',suspended:'أوقف',resolved:'عالج',dismissed:'أغلق'};
async function audit06(v,rawPage,rawFilter='all'){
 if(!await needAdmin(v))return;
 const page=Math.max(0,Math.min(10000,Number.isSafeInteger(Number(rawPage))?Number(rawPage):0));
 const filter=auditDecisionFilters06.some(([key])=>key===rawFilter)?rawFilter:'all';
 const params={select:'id,entity_type,entity_id,actor_id,previous_status,new_status,created_at',order:'created_at.desc,id.desc',limit:'51',offset:String(page*50)};
 if(filter!=='all')params.new_status='eq.'+filter;
 const rows=await api.rest('moderation_audit',params);
 if(!current(v))return;
 const base='#audit-log/'+filter+'/';
 const resolved=await auditNames06(rows.slice(0,50));
 setView(v,`<a class="back" href="#admin-center">‹ الإدارة</a><h1>سجل المراجعات</h1><p class="muted">سجل تغييرات الحالة · للقراءة فقط</p><div class="chips" aria-label="تصفية قرارات المراجعة">${auditDecisionFilters06.map(([key,label])=>`<a class="chip" href="#audit-log/${key}/0" ${filter===key?'aria-current="page"':''}>${label}</a>`).join('')}</div>${rows.length?rows.slice(0,50).map(r=>{const found=resolved.names.get(r.entity_type+':'+r.entity_id),kind=found?.type||auditLabels[r.entity_type]||'محتوى',name=found?.name||auditDeleted06[r.entity_type]||'محتوى محذوف',actor=resolved.actors.get(r.actor_id)||'مسؤول الإدارة',verb=auditVerb06[r.new_status]||'حدّث حالة',date=new Date(r.created_at).toLocaleString('ar-EG',{dateStyle:'medium',timeStyle:'short'});return `<article class="panel audit-row control-moderation-audit-row06"><div class="control-audit-row18__head"><h2>${esc(window.nargisSafeUiText?.(actor)||actor)} ${esc(verb)} ${esc(kind)} ${esc(window.nargisSafeUiText?.(name)||name)}</h2><span class="moderation-row07-type">${esc(n05Status(r.new_status))}</span></div><div class="control-audit-row18__transition"><span>من: ${esc(n05Status(r.previous_status))}</span><span>إلى: ${esc(n05Status(r.new_status))}</span></div><time dir="ltr" datetime="${esc(r.created_at)}">${esc(date)}</time></article>`;}).join(''):empty('لا توجد عمليات مطابقة','غيّر فلتر القرار أو انتقل إلى صفحة أخرى.') }<div class="actions">${page?`<a class="btn secondary" href="${base}${page-1}">السابق</a>`:''}${rows.length>50?`<a class="btn secondary" href="${base}${page+1}">التالي</a>`:''}</div>`);
}
const route05=route;
route=function(){
 const [page,a='0',b='0']=(location.hash.slice(1)||'home').split('/');
 if(page==='audit-log'){
  const isFilter=['all','approved','rejected','suspended'].includes(a);
  const filter=isFilter?a:'all',rawPage=isFilter?b:a;
  const v=++viewVersion;main.innerHTML='<p role="status">جاري التحميل…</p>';
  audit06(v,rawPage,filter).catch(()=>fail(v));return;
 }
 return route05();
};
