'use strict';
async function reportTargetNames17(rows){
 const specs={business_id:['businesses','name','businesses'],post_id:['community_posts','title','community_posts'],offer_id:['offers','title','offers'],catalog_id:['catalog_items','name','catalog_items']},groups=new Map(),names=new Map();
 for(const report of rows)for(const [field,spec] of Object.entries(specs)){const id=report[field];if(!validId(id))continue;const key=field+':'+id;if(!groups.has(field))groups.set(field,new Set());groups.get(field).add(id);}
 await Promise.all([...groups].map(async([field,ids])=>{const spec=specs[field];try{const found=await api.rest(spec[0],{select:'id,'+spec[1],id:'in.('+[...ids].join(',')+')',limit:String(ids.size)});for(const row of found||[])if(row[spec[1]])names.set(field+':'+row.id,String(row[spec[1]]));}catch{}}));
 return names;
}
function reportTargetLink17(r,names){const keys={business_id:'businesses',post_id:'community_posts',offer_id:'offers',catalog_id:'catalog_items'};const found=Object.entries(keys).find(([k])=>validId(r[k]));if(!found)return '<p class="muted">المحتوى غير متاح.</p>';const name=names.get(found[0]+':'+r[found[0]])||({business_id:'نشاط محذوف',post_id:'منشور محذوف',offer_id:'عرض محذوف',catalog_id:'منتج محذوف'})[found[0]];return `<a class="btn secondary" href="#exact-review/${found[1]}/${esc(r[found[0]])}">فتح ${esc(window.nargisSafeUiText?.(name)||name)} للمراجعة</a>`;}

const moderationTables={
 businesses:{label:'الأنشطة',key:'id',fields:'id,name,description,status,created_at,public_location,hours_text,service_mode,public_phone,area_id,category_id,business_subcategories(name)'},
 catalog_items:{label:'المنتجات والخدمات',key:'id',fields:'id,business_id,name,description,status,created_at,kind,price,available'},
 offers:{label:'العروض',key:'id',fields:'id,business_id,title,description,status,created_at,price,old_price,starts_at,ends_at,merchant_enabled,merchant_deleted_at,until_sold_out'},
 community_posts:{label:'المنشورات',key:'id',fields:'id,title,description,status,closed,created_at,kind,area_id,price,source,contact_phone,expires_at'},
 request_replies:{label:'الردود',key:'id',fields:'id,post_id,business_id,message,status,created_at,price'},
 business_verifications:{label:'التوثيق',key:'business_id',fields:'business_id,status,created_at'},
 reports:{label:'البلاغات',key:'id',fields:'id,reason,status,created_at,business_id,post_id,offer_id,catalog_id'},
 loyalty_programs:{label:'الولاء',key:'id',fields:'id,business_id,reward,status,created_at,target'},
 group_campaigns:{label:'الشراء الجماعي',key:'id',fields:'id,business_id,title,description,status,created_at,price,target,joined_count,ends_at'}
};
function offerMerchantState07(row){
 if(row.merchant_deleted_at)return 'حذفه التاجر';
 if(row.merchant_enabled===false)return 'أوقفه التاجر';
 if(row.until_sold_out===true)return 'حتى نفاد الكمية';
 if(row.ends_at&&Date.parse(row.ends_at)<=Date.now())return 'انتهى تاريخ العرض';
 return 'مفعّل لدى التاجر';
}

function moderationSpec(table,state,page){
 if(!Object.hasOwn(moderationTables,table))throw Error('invalid table');
 const meta=moderationTables[table],states=table==='reports'?['pending','resolved','dismissed']:['pending','approved','rejected','suspended'];
 if(!['all',...states].includes(state))throw Error('invalid state');
 const n=Number(page);if(!Number.isSafeInteger(n)||n<0||n>10000)throw Error('invalid page');
 const params={select:meta.fields+',review_revision,review_reason',order:'created_at.desc,'+meta.key+'.desc',limit:'31',offset:String(n*30)};
 if(state!=='all')params.status='eq.'+state;if(table==='community_posts'&&state==='pending'){params.closed='eq.false';params.expires_at='gt.'+new Date().toISOString();}
 return {meta,states,params,n};
}
async function moderate07(v,table,state='pending',page='0',rawQuery=''){
 if(!await needAdmin(v)||!current(v))return;
 const {meta,states,params,n}=moderationSpec(table,state,page);
 const newsOnly=table==='community_posts'&&rawQuery==='news',displayLabel=newsOnly?'أخبار المنطقة':meta.label;
 if(newsOnly)params.kind='eq.news';
 let query='';
 if(table==='businesses'){
  try{query=decodeURIComponent(String(rawQuery||''))}catch{query=''}
  query=query.replace(/[^\p{L}\p{M}\p{N}\s-]/gu,' ').replace(/\s+/g,' ').trim().slice(0,80);
  if(query)params.name='ilike.*'+query+'*';
 }
 const rows=await api.rest(table,params);let reviewSnapshots07=new Map();if(['businesses','catalog_items','offers'].includes(table)&&rows.length){const ids=rows.slice(0,30).map(row=>row.id).filter(validId);if(ids.length)try{const found=await api.rest('moderation_review_snapshots_v1',{select:'id,entity_type,entity_id,review_revision,before_data,after_data,changed_fields,before_images,after_images,submitted_at',entity_type:'eq.'+table,entity_id:'in.('+ids.join(',')+')',order:'submitted_at.desc',limit:'120'});for(const snapshot of found||[])if(!reviewSnapshots07.has(snapshot.entity_id))reviewSnapshots07.set(snapshot.entity_id,snapshot);}catch{}}const newsPhotoByPost=new Map();if(newsOnly&&rows.length){const ids=rows.slice(0,30).map(row=>row.id).filter(validId);if(ids.length)try{const photos=await api.rest('entity_photos',{select:'post_id,image_b64,status',post_id:'in.('+ids.join(',')+')',status:'in.(pending,approved)',limit:String(ids.length)});for(const photo of photos||[]){const src=photoDataURL(photo.image_b64);if(src)newsPhotoByPost.set(photo.post_id,{src,status:photo.status});}}catch{}}const verificationNames=new Map();if(table==='business_verifications'){const ids=[...new Set(rows.map(r=>r.business_id).filter(validId))];if(ids.length)try{const found=await api.rest('businesses',{select:'id,name',id:'in.('+ids.join(',')+')',limit:String(ids.length)});for(const item of found||[])if(item.name)verificationNames.set(item.id,item.name);}catch{}}const reportNames=table==='reports'?await reportTargetNames17(rows.slice(0,30)):new Map();
 const encodedQuery=query?'/'+encodeURIComponent(query):'';
 const link=(s,p)=>'#moderate/'+table+'/'+s+'/'+p+(newsOnly?'/news':encodedQuery);
 const searchForm=table==='businesses'?'<form id="moderation-business-search07" class="panel"><label class="field" for="moderation-business-name07">ابحث باسم النشاط<input id="moderation-business-name07" name="q" type="search" maxlength="80" autocomplete="off" placeholder="اكتب اسم النشاط أو جزءًا منه" value="'+esc(query)+'"></label><div class="actions"><button class="btn" type="submit">بحث</button>'+(query?'<a class="btn secondary" href="'+link(state,0).replace(encodedQuery,'')+'">مسح البحث</a>':'')+'</div></form>':'';
 const emptyTypes={businesses:'أنشطة',catalog_items:'منتجات أو خدمات',offers:'عروض',reports:'بلاغات',business_verifications:'طلبات توثيق',community_posts:'منشورات',request_replies:'ردود'};const noResults=empty(query?'لا توجد نتائج مطابقة':'لا توجد '+(emptyTypes[table]||'سجلات'),query?'جرّب جزءًا آخر من الاسم.':'جرّب حالة أخرى.');
 if(!setView(v,`<a class="back" href="#admin-center">‹ الإدارة</a><h1>${newsOnly?'مراجعة أخبار المنطقة':'إدارة '+esc(displayLabel)}</h1>${searchForm}<div class="chips">${['all',...states].map(s=>`<a class="chip" ${s===state?'aria-current="page"':''} href="${link(s,0)}">${esc(s==='all'?'الكل':n05Status(s))}</a>`).join('')}</div>${rows.length?rows.slice(0,30).map(r=>`<article class="panel moderation-row07"><div class="moderation-row07-head"><div><h2>${esc(r.title||r.name||r.reward||verificationNames.get(r.business_id)||meta.label)}</h2><p class="moderation-row07-status status-${esc(r.status)}">${esc(n05Status(r.status))}${r.closed?' · مغلق':postExpired16(r)?' · انتهت الصلاحية':''}</p>${table==='offers'?'<p class="muted">حالة التاجر: '+esc(offerMerchantState07(r))+'</p>':''}<time class="moderation-row07-time" datetime="${esc(r.created_at)}">${esc(new Date(r.created_at).toLocaleString('ar-EG'))}</time></div><span class="moderation-row07-type">${esc(displayLabel)}</span></div><details class="moderation-details07"><summary>${newsOnly?'تفاصيل الخبر':'تفاصيل المحتوى'}</summary>${['businesses','catalog_items','offers'].includes(table)&&typeof reviewSnapshotV1==='function'?reviewSnapshotV1(reviewSnapshots07.get(r.id)):''}${newsOnly&&newsPhotoByPost.get(r.id)?`<img src='${esc(newsPhotoByPost.get(r.id).src)}' alt='الصورة المرفقة بالخبر' style='display:block;width:100%;max-height:240px;object-fit:contain;border-radius:12px;background:#f8fafc'><p class='muted'>${newsPhotoByPost.get(r.id).status==='pending'?'الصورة المرفقة تحتاج اعتمادًا من شاشة مراجعة الصور قبل ظهورها مع الخبر.':'الصورة المرفقة معتمدة بالفعل.'}</p>${newsPhotoByPost.get(r.id).status==='pending'?`<a class='btn secondary' href='#photo-review/0/pending'>فتح مراجعة الصور</a>`:''}`:''}<p>${esc(r.description||r.message||r.reason||'')}</p>${newsOnly&&r.source?`<p><b>المصدر:</b> ${esc(r.source)}</p>`:''}${newsOnly?`<p class='muted'>المنطقة: ${esc(areaName(r.area_id))}</p>`:''}${typeof reviewDetails12==='function'?reviewDetails12(r):''}${r.business_subcategories?.name?`<p>التخصص: ${esc(r.business_subcategories.name)}</p>`:''}${r.business_id?`<p><a class="back" href="#store/${esc(r.business_id)}">عرض النشاط</a></p>`:''}${r.post_id?`<p><a class="back" href="#post/${esc(r.post_id)}">عرض المنشور</a></p>`:''}${table==='reports'?reportTargetLink17(r,reportNames):''}</details>${table==='business_verifications'?`<details class="moderation-details07 moderation-actions07"><summary>فتح تفاصيل التوثيق واتخاذ القرار</summary><a class="btn" href="#exact-review/business_verifications/${esc(r[meta.key])}">فتح ملف التوثيق</a></details>`:`<dialog class="moderation-reason-sheet07" aria-label="سبب قرار المراجعة">${reasonField14(r.review_reason)}<div class="actions"><button type="button" class="btn" data-save-reason07>حفظ السبب والمتابعة</button><button type="button" class="btn secondary" data-cancel-reason07>إلغاء</button></div></dialog>`}<details class="moderation-details07 moderation-actions07"><summary>إجراءات المراجعة</summary><div class="actions">${(table==='business_verifications'?[]:states).filter(s=>s!=='pending'&&s!==r.status&&!(table==='community_posts'&&s==='approved'&&(r.closed||postExpired16(r)))).map(s=>`<button class="btn secondary" data-mod-id="${esc(r[meta.key])}" data-mod-status="${s}">${esc(({approved:'نشر',rejected:'رفض',suspended:'إيقاف',resolved:'تمت المعالجة',dismissed:'حفظ دون إجراء'})[s]||n05Status(s))}</button>`).join('')}</div></details><p role="status" class="muted mod-note"></p></article>`).join(''):noResults}<div class="actions">${n>0?`<a class="btn secondary" href="${link(state,n-1)}">السابق</a>`:''}${rows.length>30?`<a class="btn secondary" href="${link(state,n+1)}">التالي</a>`:''}</div>`))return;
 if(table==='businesses'){
  const form=main.querySelector('#moderation-business-search07');
  form.onsubmit=e=>{e.preventDefault();const value=form.elements.q.value.trim();location.hash='#moderate/businesses/'+state+'/0'+(value?'/'+encodeURIComponent(value):'');};
 }
 main.querySelectorAll('.moderation-row07').forEach(article=>{
  const dialog=article.querySelector('.moderation-reason-sheet07');
  const save=dialog?.querySelector('[data-save-reason07]');
  const cancel=dialog?.querySelector('[data-cancel-reason07]');
  if(save)save.onclick=()=>{
   const field=dialog.querySelector('[data-reason14]'),value=field?.value.trim()||'';
   if(value.length<5||value.length>500){if(field){field.focus();field.setCustomValidity('اكتب سببًا من 5 إلى 500 حرف.');field.reportValidity();field.addEventListener('input',()=>field.setCustomValidity(''),{once:true});}return;}
   dialog.dataset.reasonReady='true';
   if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');
   const action=article.querySelector('[data-mod-id][data-mod-status="'+dialog.dataset.pendingStatus+'"]');
   if(action)action.click();
  };
  if(cancel)cancel.onclick=()=>{dialog.dataset.reasonReady='';if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');const active=article.querySelector('[data-mod-id][data-confirmed="true"]');if(active)active.dataset.confirmed='';};
  if(dialog)dialog.addEventListener('close',()=>{if(!dialog.dataset.reasonReady){const pending=article.querySelector('[data-mod-id][data-mod-status="'+dialog.dataset.pendingStatus+'"]');if(pending)pending.dataset.confirmed='';}});
  if(dialog)dialog.addEventListener('click',event=>{if(event.target===dialog){dialog.dataset.reasonReady='';if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');const pending=article.querySelector('[data-mod-id][data-mod-status="'+dialog.dataset.pendingStatus+'"]');if(pending)pending.dataset.confirmed='';}});
 });
 main.querySelectorAll('[data-mod-id]').forEach(btn=>btn.onclick=async()=>{
  const id=btn.dataset.modId,next=btn.dataset.modStatus,row=rows.find(r=>r[meta.key]===id),article=btn.closest('article'),dialog=article?.querySelector('.moderation-reason-sheet07');if(!row||!Number.isSafeInteger(row.review_revision)||!validId(id)||!states.includes(next)||next==='pending')return;
  if(!btn.dataset.confirmed){if(!await confirmDecisionV5('تأكيد تغيير حالة '+displayLabel+'؟')||!current(v))return;btn.dataset.confirmed='true';}
  if(['rejected','suspended','dismissed'].includes(next)&&dialog&&!dialog.dataset.reasonReady){
   dialog.dataset.pendingStatus=next;
   if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
   return;
  }
  btn.dataset.confirmed='';
  btn.disabled=true;btn.setAttribute('aria-busy','true');try{const reason=reviewReason14(article,next);await write05(table,{status:next,review_reason:reason},{[meta.key]:'eq.'+id,status:'eq.'+row.status,review_revision:'eq.'+row.review_revision},'PATCH');window.nargisSuccessV51?.('تم حفظ قرار المراجعة');if(current(v))route();}catch(err){btn.disabled=false;btn.removeAttribute('aria-busy');const note=article.querySelector('.mod-note');note.textContent=err.message?.startsWith('اذكر')?err.message:'تعذر تحديث الحالة. راجع الصلاحية أو حدّث القائمة.';}
 });
}

async function adminGlobalSearch07(v,rawQuery=''){
 if(!await needAdmin(v))return;
 let query='';try{query=decodeURIComponent(String(rawQuery||''))}catch{query=String(rawQuery||'')}
 query=query.replace(/[\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim().slice(0,80);
 const labels={businesses:'الأنشطة',catalog_items:'المنتجات والخدمات',offers:'العروض',community_posts:'المنشورات',request_replies:'الردود',business_verifications:'طلبات التوثيق',reports:'البلاغات',loyalty_programs:'برامج الولاء',group_campaigns:'الشراء الجماعي',entity_photos:'الصور',moderation_appeals:'الاعتراضات',account_requests:'طلبات الحسابات',accounts:'الحسابات'};
 const states={pending:'قيد المراجعة',approved:'معتمد',rejected:'مرفوض',suspended:'موقوف',resolved:'تمت المعالجة',dismissed:'تم الحفظ',account:'حساب'};
 const rows=query.length>=2?await api.rpc('admin_global_search_v1',{p_query:query}):[];
 if(!Array.isArray(rows))throw Error('تعذر تنفيذ البحث');
 const html='<a class="back" href="#admin-center">‹ لوحة الإدارة</a><h1>نتائج البحث</h1>'+
  '<form id="admin-global-search07" class="panel"><label class="field">ابحث في كل الإدارة<input name="q" type="search" maxlength="80" minlength="2" required value="'+esc(query)+'" placeholder="اسم نشاط، منتج، عرض، حساب أو بلاغ"></label><button class="btn">بحث</button></form>'+
  (query.length<2?empty('اكتب حرفين على الأقل',''):rows.length?'<p class="muted">عدد النتائج: '+new Intl.NumberFormat('ar-EG').format(rows.length)+'</p><div class="admin-global-search-results07">'+rows.map(row=>{
   const href=typeof row.target_hash==='string'&&row.target_hash.startsWith('#')?row.target_hash:'#admin-center';
   const title=String(row.title||labels[row.entity_type]||'نتيجة');
   const subtitle=String(row.subtitle||'');
   const date=row.created_at?new Date(row.created_at).toLocaleDateString('ar-EG'):'';
   return '<article class="panel admin-global-search-result07"><div><small>'+esc(labels[row.entity_type]||'نتيجة')+'</small><h2>'+esc(title)+'</h2>'+(subtitle?'<p>'+esc(subtitle)+'</p>':'')+'<span class="tag">'+esc(states[row.status]||row.status||'')+'</span>'+(date?'<time>'+esc(date)+'</time>':'')+'</div><a class="btn secondary" href="'+esc(href)+'">فتح النتيجة</a></article>';
  }).join('')+'</div>':empty('لا توجد نتائج مطابقة','جرّب كلمة أقصر أو جزءًا من الاسم.'))+
  '<p role="status" class="muted" aria-live="polite"></p>';
 if(!setView(v,html))return;
 const form=main.querySelector('#admin-global-search07');
 if(form)form.onsubmit=event=>{event.preventDefault();const value=form.elements.q.value.trim();if(value.length>=2)location.hash='#admin-search/'+encodeURIComponent(value);};
}

async function admin07(v){
 if(!await needAdmin(v))return;
 setView(v,`<h1>إدارة النرجس</h1><p class="muted">راجع المحتوى المنشور والمعلق والمرفوض والموقوف.</p><div class="feature-grid">${Object.entries(moderationTables).map(([t,m])=>`<a class="panel" href="#moderate/${t}/pending/0"><h2>${esc(m.label)}</h2><span class="tag">مراجعة وإدارة</span></a>`).join('')}<a class="panel" href="#moderate/community_posts/pending/0/news"><h2>أخبار المنطقة</h2><span class="tag">مراجعة اقتراحات الأخبار قبل النشر</span></a><a class="panel" href="#photo-review"><h2>مراجعة الصور</h2></a><a class="panel" href="#audit-log"><h2>سجل المراجعات</h2></a><a class="panel" href="#taxonomy"><h2>التصنيفات الفرعية</h2></a></div>`);
}
// N07_ADMIN_BLOCK_END
const route06=route;
route=function(){
 const [page,kind,state='pending',offset='0',searchQuery='']=(location.hash.slice(1)||'home').split('/');
 if(['admin','review-items','review-community','review05'].includes(page)){location.hash='admin-center';return;}
 if(page==='admin-search'){const v=++viewVersion;main.textContent='جاري التحميل…';adminGlobalSearch07(v,kind).catch(()=>fail(v));return;}
 if(page==='admin-news-create'){const v=++viewVersion;main.textContent='جاري التحميل…';(async()=>{if(!await needAdmin(v)||!current(v))return;await postForm(v,'news')})().catch(()=>fail(v));return;}
 if(page==='moderate'||page==='admin-center'){const v=++viewVersion;main.textContent='جاري التحميل…';(page==='moderate'?moderate07(v,kind,state,offset,searchQuery):admin07(v)).catch(()=>fail(v));return;}
 return route06();
};
