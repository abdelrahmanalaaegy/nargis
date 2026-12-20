'use strict';
const auditLabels={businesses:'نشاط تجاري',catalog_items:'منتج / خدمة',offers:'عرض',community_posts:'منشور',request_replies:'رد تاجر',business_verifications:'توثيق',reports:'بلاغ',loyalty_programs:'ولاء',group_campaigns:'شراء جماعي'};
const auditDecisionFilters06=[['all','كل القرارات'],['approved','نشر'],['rejected','رفض'],['suspended','إيقاف']];
async function audit06(v,rawPage,rawFilter='all'){
 if(!await needAdmin(v))return;
 const page=Math.max(0,Math.min(10000,Number.isSafeInteger(Number(rawPage))?Number(rawPage):0));
 const filter=auditDecisionFilters06.some(([key])=>key===rawFilter)?rawFilter:'all';
 const params={select:'id,entity_type,entity_id,actor_id,previous_status,new_status,created_at',order:'created_at.desc,id.desc',limit:'51',offset:String(page*50)};
 if(filter!=='all')params.new_status='eq.'+filter;
 const rows=await api.rest('moderation_audit',params);
 if(!current(v))return;
 const base='#audit-log/'+filter+'/';
 setView(v,`<a class="back" href="#admin-center">‹ الإدارة</a><h1>سجل المراجعات</h1><p class="muted">سجل تغييرات الحالة · للقراءة فقط</p><div class="chips" aria-label="تصفية قرارات المراجعة">${auditDecisionFilters06.map(([key,label])=>`<a class="chip" href="#audit-log/${key}/0" ${filter===key?'aria-current="page"':''}>${label}</a>`).join('')}</div>${rows.length?rows.slice(0,50).map(r=>`<article class="panel audit-row control-moderation-audit-row06"><div class="control-audit-row18__head"><h2>${esc(auditLabels[r.entity_type]||r.entity_type)}</h2><span class="moderation-row07-type">${esc(n05Status(r.new_status))}</span></div><div class="control-audit-row18__transition"><span>من: ${esc(n05Status(r.previous_status))}</span><span>إلى: ${esc(n05Status(r.new_status))}</span></div><time dir="ltr" datetime="${esc(r.created_at)}">${esc(new Date(r.created_at).toLocaleString('en-GB'))}</time><details><summary>تفاصيل العملية</summary><p>العنصر: <b dir="ltr">${esc(r.entity_id)}</b></p><p>المنفذ: <b dir="ltr">${esc(r.actor_id||'غير متاح')}</b></p></details></article>`).join(''):empty('لا توجد عمليات مطابقة','غيّر فلتر القرار أو انتقل إلى صفحة أخرى.') }<div class="actions">${page?`<a class="btn secondary" href="${base}${page-1}">السابق</a>`:''}${rows.length>50?`<a class="btn secondary" href="${base}${page+1}">التالي</a>`:''}</div>`);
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
