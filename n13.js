'use strict';
// N13 — requires staged N12 and N13 SQL; no publication before integration.
const noticeLabels13={...auditLabels,entity_photos:'صورة',reply_received:'رد جديد على طلبك'};
// Resolve notice links and titles in bounded batches. Every query still runs under the recipient's RLS context.
async function resolveNoticeEntities13(rows){
 const result=new Map(),groups=new Map();
 for(const row of rows){if(!validId(row.entity_id))continue;const type=row.entity_type;
  if(['businesses','community_posts','reply_received','business_verifications','reports'].includes(type)){
   const destination=type==='businesses'?'#manage/'+row.entity_id:['community_posts','reply_received'].includes(type)?'#post/'+row.entity_id:type==='business_verifications'?'#verification-details/'+row.entity_id:'#my-reports';
   result.set(type+':'+row.entity_id,{destination,title:''});
   if(['businesses','community_posts','business_verifications'].includes(type)){if(!groups.has(type))groups.set(type,new Set());groups.get(type).add(row.entity_id);}
   else continue;
  }
  if(!['businesses','community_posts','business_verifications','catalog_items','offers','request_replies','loyalty_programs','group_campaigns','entity_photos'].includes(type))continue;
  if(!groups.has(type))groups.set(type,new Set());groups.get(type).add(row.entity_id);
 }
 const specs={
  businesses:{table:'businesses',select:'id,name',title:'name'},business_verifications:{table:'businesses',select:'id,name',title:'name'},
  catalog_items:{table:'catalog_items',select:'id,business_id,name',title:'name'},
  offers:{table:'offers',select:'id,business_id,title',title:'title'},
  community_posts:{table:'community_posts',select:'id,title',title:'title'},
  request_replies:{table:'request_replies',select:'id,business_id,post_id'},
  loyalty_programs:{table:'loyalty_programs',select:'id,business_id'},
  group_campaigns:{table:'group_campaigns',select:'id,business_id'},
  entity_photos:{table:'entity_photos',select:'id,business_id,post_id'}
 };
 await Promise.all([...groups].map(async([type,ids])=>{
  const spec=specs[type];if(!spec)return;
  try{
   const found=await api.rest(spec.table,{select:spec.select,id:'in.('+[...ids].join(',')+')',limit:String(ids.size)});
   for(const row of found||[]){let destination=null;
    if(['catalog_items','offers'].includes(type)&&validId(row.business_id))destination='#item/'+type+'/'+row.business_id+'/'+row.id;
    else if(type==='entity_photos'){if(validId(row.post_id))destination='#photo/post/'+row.post_id;else if(validId(row.business_id))destination='#photo/business/'+row.business_id;}
    else if(type==='request_replies'&&validId(row.post_id))destination='#post/'+row.post_id;
    else if(validId(row.business_id))destination='#merchant05/'+row.business_id;
    result.set(type+':'+row.id,{destination,title:spec.title&&typeof row[spec.title]==='string'?row[spec.title].slice(0,100):''});
   }
  }catch{/* Inaccessible or failed lookups remain generic; never broaden RLS. */}
 }));
 return result;
}
function safeLegacyNoticeDestination13(destination,role){
 if(typeof destination!=='string')return '';
 if(role==='resident'&&(/^#post\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(destination)||destination==='#my-reports'))return destination;
 if(role==='business'&&(
  /^#(?:manage|verification-details|merchant05)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(destination)||
  /^#item\/(?:catalog_items|offers)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(destination)||
  /^#post\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(destination)||
  /^#photo\/(?:post|business)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(destination)
 ))return destination;
 return '';
}
async function notices13(v,raw){
 const u=await needUser(v);if(!u)return;
 const query=new URLSearchParams(String(raw||'').split('?')[1]||''),p=page12(raw),sp=Math.max(0,Number(query.get('sp'))||0),role=document.body.dataset.appRole;
 const legacyNoticeTypes=role==='resident'?['reply_received','community_posts','reports']:role==='business'?['businesses','catalog_items','offers','business_verifications','loyalty_programs','group_campaigns','request_replies','entity_photos']:[];
 const [rows,tasks,smartRows,prefs,unreadCount]=await Promise.all([
  legacyNoticeTypes.length?api.rest('account_notices',{select:'id,entity_type,entity_id,new_status,created_at,is_read',recipient_id:'eq.'+u.id,entity_type:'in.('+legacyNoticeTypes.join(',')+')',order:'created_at.desc,id.desc',limit:'25',offset:String(p*24)}).catch(()=>[]):Promise.resolve([]),
  window.nargisRoleTasksV51(u).catch(()=>[]),
  window.nargisSmartInbox(u,false,sp*50).catch(()=>[]),
  window.nargisNoticePreferencesRead?.().catch(()=>null),
  api.rpc('notification_unread_count_v3',{p_role:role}).catch(()=>null)
 ]);
 const smartHasMore=smartRows.length>50,smart=smartRows.slice(0,50);
 const resolved=await resolveNoticeEntities13(rows.slice(0,24));
 const cards=[
  ...smart.map(x=>{
   const rawDestination=typeof x.destination==='string'?x.destination:'';
   const candidate=rawDestination?window.nargisNoticeDestinationV3(rawDestination,role):'';
   const destination=candidate&&!(candidate==='#notices'&&rawDestination!=='#notices')?candidate:'';
   return {kind:'smart',id:String(x.id),title:window.nargisSafeUiText?.(x.title)||x.title||'إشعار من النرجس',body:window.nargisSafeUiText?.(x.body)||x.body||'',at:x.available_at,is_read:!!x.is_read,destination,image_path:x.image_path||''};
  }),
  ...rows.slice(0,24).map(r=>{
   const entity=resolved.get(r.entity_type+':'+r.entity_id)||{};
   const rawDestination=entity.destination||'';
   const destination=safeLegacyNoticeDestination13(rawDestination,role);
   const title=(noticeLabels13[r.entity_type]||'تحديث')+(entity.title?' · '+(window.nargisSafeUiText?.(entity.title)||entity.title):'');
   const body=r.entity_type==='reply_received'?'وصل رد تاجر على طلبك.':({approved:'تم اعتماد المحتوى وأصبح متاحًا بحسب حالته.',rejected:'لم يتم اعتماد المحتوى. راجع القرار والتفاصيل.',suspended:'تم إيقاف المحتوى. راجع سبب القرار.',resolved:'تمت معالجة البلاغ.',dismissed:'تم حفظ البلاغ دون إجراء.'})[r.new_status]||n05Status(r.new_status);
   return {kind:'legacy',id:String(r.id),title,body,at:r.created_at,is_read:!!r.is_read,destination,image_path:''};
  })
 ].sort((a,b)=>(Date.parse(b.at)||0)-(Date.parse(a.at)||0));
 const unread=unreadCount==null?cards.filter(x=>!x.is_read).length:Math.max(0,Number(unreadCount)||0);
 const pushStatus=prefs?.push_status||'unsupported';
 const statusCopy={on:'الإشعارات مفعّلة على هذا الجهاز',off:'الإشعارات غير مفعّلة على هذا الجهاز',denied:'الإشعارات محظورة من إعدادات الهاتف أو المتصفح',unsupported:'الإشعارات غير مدعومة على هذا الجهاز أو المتصفح'};
 const permissionAction=pushStatus==='off'?'<button class="notice-enable13" type="button" data-notice-enable>تفعيل الإشعارات</button>':pushStatus==='denied'?'<p class="notice-permission-help13">افتح إعدادات الهاتف، ثم إعدادات إشعارات التطبيق أو المتصفح، واسمح بالإشعارات.</p>':'';
 const permission='<section class="notice-permission13" aria-label="حالة إشعارات الجهاز"><span class="notice-permission-dot13 '+(pushStatus==='on'?'is-on':'')+'" aria-hidden="true"></span><span>'+esc(statusCopy[pushStatus]||'حالة الإشعارات غير معروفة')+'</span>'+permissionAction+'</section>';
 const cardHtml=cards.map(x=>{
  const icon=x.kind==='smart'?'✦':x.kind==='legacy'?'●':'•';
  const elapsed=Math.max(0,Date.now()-(Date.parse(x.at)||Date.now())),minutes=Math.floor(elapsed/60000),hours=Math.floor(elapsed/3600000),days=Math.floor(elapsed/86400000);
  const age=elapsed<60000?'الآن':minutes<60?'منذ '+minutes+' دقيقة':hours<24?'منذ '+hours+' ساعة':days<7?'منذ '+days+' يوم':new Date(x.at).toLocaleDateString('ar-EG');
  const image=x.image_path&&window.nargisNoticeImageUrl(x.image_path)?'<img class="notice-card-image13" alt="" loading="lazy" src="'+esc(window.nargisNoticeImageUrl(x.image_path))+'">':'';
  return '<button type="button" class="notice-card13 '+(x.is_read?'':'is-unread')+'" data-notice-kind="'+x.kind+'" data-notice-id="'+esc(x.id)+'" data-notice-destination="'+esc(x.destination)+'" aria-label="'+esc(x.title)+(x.destination?'، فتح التفاصيل':'، تحديد كمقروء')+'"><span class="notice-card-icon13" aria-hidden="true">'+icon+'</span><span class="notice-card-copy13"><strong>'+esc(x.title)+'</strong>'+(x.body?'<span class="notice-card-body13">'+esc(x.body)+'</span>':'')+'<small>'+esc(age)+'</small></span>'+(image?image:'')+(x.is_read?'':'<span class="notice-card-new13">جديد</span>')+'</button>';
 }).join('');
 const tasksHtml=tasks.length?'<section class="notice-tasks13"><h2>تحتاج إجراءك</h2>'+tasks.map(x=>'<a class="notice-task13" href="'+esc(x.href)+'">'+esc(x.label)+' <span aria-hidden="true">‹</span></a>').join('')+'</section>':'';
 const pagination=(sp>0?'<button class="btn secondary" data-smart-newer>الإشعارات الأحدث</button>':'')+(smartHasMore?'<button class="btn secondary" data-smart-more>تحميل إشعارات أقدم</button>':'')+(legacyNoticeTypes.length?pager12('notices',p,rows.length>24):'');
 if(!setView(v,'<div class="notice-center13"><header class="notice-center-head13"><h1>الإشعارات</h1><p class="muted">كل التحديثات اللي تهمك وتخص حسابك ونشاطك في النرجس، من مكان واحد.</p></header>'+permission+'<div class="notice-list-tools13"><span>غير المقروءة ('+unread+')</span>'+(unread?'<button type="button" data-notice-mark-all>تحديد الكل كمقروء</button>':'')+'</div><div class="notice-list13" aria-label="قائمة الإشعارات">'+(cardHtml||'<div class="notice-empty13"><span aria-hidden="true">✦</span><strong>لا توجد إشعارات حتى الآن</strong><small>كل شيء محدث. سنعرض هنا أي جديد يخصك.</small></div>')+'</div><p class="notice-feedback13" id="notice-center-status" role="status" aria-live="polite"></p>'+(pagination?'<div class="notice-pagination13">'+pagination+'</div>':'')+tasksHtml+'</div>'))return;
 window.dispatchEvent(new Event('nargis-notices-changed'));
 window.nargisFocusNoticeV2?.();
 main.querySelectorAll('[data-notice-kind]').forEach(card=>card.onclick=async()=>{
  if(card.disabled)return;
  const kind=card.dataset.noticeKind,id=card.dataset.noticeId,destination=card.dataset.noticeDestination||'';
  card.disabled=true;
  try{
   if(kind==='smart'){if(await window.nargisSmartNoticeOpen(id)!==true)throw Error('تعذر تحديث الإشعار.');}
   else if(kind==='legacy'){await write05('account_notices',{is_read:true},{id:'eq.'+id,recipient_id:'eq.'+u.id},'PATCH');window.dispatchEvent(new Event('nargis-notices-changed'));}
   else throw Error('إشعار غير صالح.');
   if(destination&&destination!=='#notices')location.hash=destination;else if(current(v))route();
  }catch{card.disabled=false;const status=main.querySelector('#notice-center-status');if(status)status.textContent='تعذر تحديث الإشعار. حاول مرة أخرى.';}
 });
 const markAll=main.querySelector('[data-notice-mark-all]');
 if(markAll)markAll.onclick=async()=>{
  markAll.disabled=true;
  const status=main.querySelector('#notice-center-status');
  if(status)status.textContent='جاري تحديث الإشعارات…';
  try{
   const [smartResult]=await Promise.all([
    api.rpc('mark_all_smart_notices_read_v1',{p_role:role}),
    legacyNoticeTypes.length?write05('account_notices',{is_read:true},{recipient_id:'eq.'+u.id,is_read:'eq.false',entity_type:'in.('+legacyNoticeTypes.join(',')+')'},'PATCH'):Promise.resolve(true)
   ]);
   if(smartResult===false)throw Error('bulk read failed');
   if(current(v))route();
  }catch{markAll.disabled=false;if(status)status.textContent='تعذر تحديث كل الإشعارات. حاول مرة أخرى.';}
 };
 main.querySelector('[data-notice-enable]')?.addEventListener('click',async event=>{
  const button=event.currentTarget;button.disabled=true;
  try{await window.nargisEnablePush();if(current(v))route();}
  catch(error){button.disabled=false;const status=main.querySelector('#notice-center-status');if(status)status.textContent=window.nargisSafeUiErrorMessage?.(error,'تعذر تفعيل الإشعارات. راجع إعدادات الهاتف وحاول مرة أخرى.')||'تعذر تفعيل الإشعارات. راجع إعدادات الهاتف وحاول مرة أخرى.';}
 });
 main.querySelector('[data-smart-more]')?.addEventListener('click',()=>{const next=new URLSearchParams(location.hash.split('?')[1]||'');next.set('sp',String(sp+1));location.hash='#notices/'+page12(raw)+'?'+next.toString();});
 main.querySelector('[data-smart-newer]')?.addEventListener('click',()=>{const next=new URLSearchParams(location.hash.split('?')[1]||'');next.delete('sp');location.hash='#notices/'+page12(raw)+(next.toString()?'?'+next.toString():'');});
}async function taxonomy13(v,rawCat){if(!await needAdmin(v))return;const cat=businessCategories.has(rawCat)?rawCat:'services';const rows=await api.rest('business_subcategories',{select:'id,name,enabled,category_id',category_id:'eq.'+cat,order:'name.asc,id.asc',limit:'1000'});if(!setView(v,`<a class="back" href="#admin-center">‹ الإدارة</a><h1>التصنيفات الفرعية</h1><label class="field">القسم<select id="tax-cat13">${categories.filter(c=>businessCategories.has(c[0])).map(c=>`<option value="${c[0]}" ${cat===c[0]?'selected':''}>${esc(c[1])}</option>`).join('')}</select></label><form id="tax-add13" class="panel"><label class="field">تخصص جديد<input name="name" minlength="2" maxlength="60" required></label><button class="btn">إضافة</button><p role="status" id="tax-status13"></p></form><p class="muted">إيقاف تخصص يمنع اختياره في الأنشطة الجديدة دون حذف الأنشطة القديمة.</p>${rows.map(r=>`<form class="panel tax-row13" data-tax13="${r.id}"><label class="field">الاسم<input name="name" minlength="2" maxlength="60" required value="${esc(r.name)}"></label><label class="consent"><input name="enabled" type="checkbox" ${r.enabled?'checked':''}> متاح للاختيار</label><button class="btn secondary">حفظ</button><p role="status"></p></form>`).join('')}`))return;main.querySelector('#tax-cat13').onchange=e=>{location.hash='taxonomy/'+e.target.value;};const add=main.querySelector('#tax-add13');add.onsubmit=async e=>{e.preventDefault();const b=add.querySelector('button');b.disabled=true;try{await write05('business_subcategories',{category_id:cat,name:add.elements.name.value.trim()});if(current(v))route();}catch{status('tax-status13','تعذر الإضافة. تأكد من عدم تكرار الاسم.');b.disabled=false;}};main.querySelectorAll('[data-tax13]').forEach(f=>f.onsubmit=async e=>{e.preventDefault();if(!validId(f.dataset.tax13))return;const b=f.querySelector('button');b.disabled=true;try{await write05('business_subcategories',{name:f.elements.name.value.trim(),enabled:f.elements.enabled.checked},{id:'eq.'+f.dataset.tax13},'PATCH');if(current(v))route();}catch{f.querySelector('[role=status]').textContent='تعذر الحفظ.';b.disabled=false;}});}
async function specialty13(v,cat,id,raw){if(!businessCategories.has(cat)||!validId(id))return fail(v);const [s]=await api.rest('business_subcategories',{select:'id,name',category_id:'eq.'+cat,id:'eq.'+id,enabled:'eq.true'});if(!s)return setView(v,empty('التخصص غير متاح','ارجع إلى القسم.'));const p=page12(raw),params=queryParams('businesses',{cat,area:region.value,offset:p*24});params.subcategory_id='eq.'+id;params.limit='25';const rows=await api.rest('businesses',params);if(!setView(v,`<a class="back" href="#category/${cat}">‹ ${esc(catName(cat))}</a><h1>${esc(s.name)}</h1><p class="muted">${esc(regionName())}</p>${cardsBusinesses(rows.slice(0,24))}${pager12('specialty/'+cat+'/'+id,p,rows.length>24)}`))return;wireStores();wireFavorites();}
const directoryBefore13=directory12;directory12=async function(v,cat,raw){await directoryBefore13(v,cat,raw);if(demoOn()||!current(v)||!businessCategories.has(cat))return;try{const rows=await api.rest('business_subcategories',{select:'id,name',category_id:'eq.'+cat,enabled:'eq.true',order:'name.asc,id.asc',limit:'1000'});if(!current(v)||!rows.length)return;const box=document.createElement('div');box.className='chips specialty13';box.setAttribute('aria-label','التخصصات');box.innerHTML=rows.map(s=>`<a class="chip" href="#specialty/${cat}/${esc(s.id)}/0">${esc(s.name)}</a>`).join('');main.querySelector('h1')?.after(box);}catch{/* Directory remains usable if specialty data fails. */}};
async function catalogTools13(v,id){if(!validId(id))return fail(v);const u=await needUser(v);if(!u)return;const [b]=await api.rest('businesses',{select:'id,name,status',owner_id:'eq.'+u.id,id:'eq.'+id,deleted_at:'is.null'});if(!b||b.status!=='approved')return setView(v,empty('النشاط غير متاح','اعتماد نشاطك مطلوب.'));if(!setView(v,`<a class="back" href="#manage/${id}">‹ إدارة النشاط</a><h1>منتجات ${esc(b.name)}</h1><p class="notice">تغيير توافر المنتجات والخدمات المنشورة يسري مباشرة. لن تتغير الأسعار أو الأوصاف.</p><form class="panel" id="cat-search13"><label class="field">بحث<input type="search" name="q" maxlength="80" placeholder="اسم المنتج أو الخدمة"></label><label class="field">الحالة<select name="state"><option value="all">الكل</option>${Object.entries(names).map(([k,n])=>`<option value="${k}">${esc(n)}</option>`).join('')}</select></label><button class="btn">بحث</button></form><div id="cat-list13" aria-live="polite"></div>`))return;const f=main.querySelector('#cat-search13'),out=main.querySelector('#cat-list13');let page=0,seq=0;async function load(){const n=++seq;out.textContent='جاري التحميل…';const q=cleanSearch(f.elements.q.value),state=f.elements.state.value,p={select:catalogFields+',review_revision',business_id:'eq.'+id,order:'name.asc,id.asc',limit:'25',offset:String(page*24)};if(q)p.name='ilike.*'+q+'*';if(Object.hasOwn(names,state))p.status='eq.'+state;try{const rows=await api.rest('catalog_items',p);if(!current(v)||seq!==n)return;const visible=rows.slice(0,24);out.innerHTML=`<div class="panel"><div class="actions"><button class="btn secondary" type="button" id="cat-all13">تحديد المتاح للتعديل</button><button class="btn secondary" data-bulk13="true">متاح</button><button class="btn secondary" data-bulk13="false">غير متاح</button></div><p id="cat-status13" role="status"></p>${visible.map(x=>`<div class="catalog-row13"><label class="consent"><input type="checkbox" value="${x.id}" ${x.status==='suspended'?'disabled':''}><span><strong>${esc(x.name)}</strong><small>${esc(priceText(x.price))} · ${esc(names[x.status])} · ${x.available?'متاح':'غير متاح'}</small></span></label><a class="btn secondary" href="#item/catalog_items/${id}/${x.id}">تعديل</a></div>`).join('')||'<p>لا توجد نتائج.</p>'}<div class="actions">${page?'<button class="btn secondary" id="cat-prev13">السابق</button>':''}${rows.length>24?'<button class="btn secondary" id="cat-next13">التالي</button>':''}</div></div>`;out.querySelector('#cat-all13').onclick=()=>out.querySelectorAll('input[type=checkbox]:not(:disabled)').forEach(x=>x.checked=true);out.querySelector('#cat-prev13')?.addEventListener('click',()=>{page--;load();});out.querySelector('#cat-next13')?.addEventListener('click',()=>{page++;load();});out.querySelectorAll('[data-bulk13]').forEach(btn=>btn.onclick=async()=>{const ids=new Set([...out.querySelectorAll('input:checked')].map(x=>x.value)),items=visible.filter(x=>ids.has(x.id)&&x.status!=='suspended'&&Number.isSafeInteger(x.review_revision)).map(x=>({id:x.id,revision:x.review_revision}));if(!items.length)return status('cat-status13','حدد المنتجات أولًا.');if(!confirm('تحديث '+items.length+' منتجًا أو خدمة وإعادتها للمراجعة؟'))return;const controls=out.querySelectorAll('button,input');controls.forEach(x=>x.disabled=true);try{const count=await api.rpc('catalog_bulk_availability',{p_business:id,p_items:items,p_available:btn.dataset.bulk13==='true'});if(count!==items.length)throw Error();if(current(v))await load();}catch{if(current(v)){await load();status('cat-status13','تعذر التحديث. ربما تغير أحد العناصر؛ راجع القائمة.');}}});}catch{if(current(v)&&seq===n)out.textContent='تعذر تحميل المنتجات. أعد البحث.';}}f.onsubmit=e=>{e.preventDefault();page=0;load();};await load();}
// Allow only internal, well-formed protected routes as post-login destinations.
function validIntent13(h){const p=String(h||'').replace(/^#/,'').split('/');const [k,a='',b='',c='']=p;if(p.length>4)return false;if(k==='account-export')return p.length===1;if(k==='store')return p.length===2&&validId(a);if(['account-requests','my-appeals','mine'].includes(k))return p.length<=2&&(!a||/^\d+$/.test(a));if(k==='business-life')return p.length===2&&validId(a);if(k==='decisions')return p.length<=3&&['businesses','catalog_items','offers','community_posts','request_replies','business_verifications','loyalty_programs','group_campaigns','entity_photos'].includes(a)&&(!b||/^\d+$/.test(b));if(k==='my-posts')return p.length<=3&&(!a||/^\d+$/.test(a))&&(!b||['all','active','closed','expired'].includes(b));if(k==='merchant05')return validId(a)&&(!b||/^\d+$/.test(b))&&(!c||/^\d+$/.test(c));if(k==='loyalty-member-search')return validId(a)&&p.length===2;if(['activity','my-reports','loyalty','notices','my-groups','favorites','groups'].includes(k))return p.length<=2&&(!a||/^\d+$/.test(a));if(k==='verification-details')return p.length===2&&validId(a);if(k==='business')return a==='new'&&p.length===2;if(['edit','edit-post','manage','merchant05','catalog-tools','merchant-inbox','loyalty-history'].includes(k))return validId(a)&&p.length<=3&&(!b||/^\d+$/.test(b));if(k==='admin-news-create')return p.length===1;if(k==='new-post')return Object.hasOwn(communityKinds,a)&&p.length===2;if(k==='photo')return ['business','post'].includes(a)&&validId(b)&&p.length===3;if(k==='item')return ['catalog_items','offers'].includes(a)&&validId(b)&&(!c||validId(c));if(k==='report')return Object.hasOwn(reportTargets,a)&&validId(b)&&p.length===3;return false;}
function consumeIntent13(){const h=storage.get('nargis-auth-intent13','');storage.set('nargis-auth-intent13','');return validIntent13(h)?h:'';}
function publish13(v){demoNotice();setView(v,`<section class="panel community-publish-heading"><h1>شارك مع جيرانك</h1><p class="muted">اختر نوع المشاركة. يُنشر المحتوى السليم مباشرة مع الرقابة اللاحقة.</p></section><div class="publish-grid13">${Object.entries(communityKinds).map(([k,n])=>`<a class="panel" href="#new-post/${k}">${esc(n)} <span aria-hidden="true">‹</span></a>`).join('')}</div><a class="btn secondary" href="#my-posts">منشوراتي وطلباتي</a>`);}
const route12=route;route=function(){const [page,p='',q='',r='0']=(location.hash.slice(1)||'home').split('/');const href=location.hash;if(!['store','groups'].includes(page)&&validIntent13(href)&&!api.hasSession()){storage.set('nargis-auth-intent13',href);location.hash='account';return;}const jobs={publish:publish13,notices:v=>notices13(v,p),taxonomy:v=>taxonomy13(v,p),specialty:v=>specialty13(v,p,q,r),'catalog-tools':v=>catalogTools13(v,p)};if(!Object.hasOwn(jobs,page))return route12();document.querySelectorAll('#nav a').forEach(a=>{if(a.hash===(page==='specialty'?'#explore':page==='publish'?'#publish':'#account'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});demoNotice();const v=++viewVersion;main.innerHTML='<p role="status">جاري التحميل…</p>';Promise.resolve().then(()=>jobs[page](v)).catch(()=>fail(v));};
