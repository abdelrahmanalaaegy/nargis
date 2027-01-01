'use strict';
// VIDEO-LOCK-V1; presentation only. All existing write and authorization paths remain unchanged.
const refIcons={
home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-7h6v7"/>',
directory:'<path d="M21 6h-8m8 6h-8m8 6h-8M3 6h4v12h4M7 12h4"/>',
news:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8m-8 4h8m-8 4h4"/>',
qa:'<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4m.1 3h.01"/>',
menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
tag:'<path d="M20 13 11 4H4v7l9 9a2 2 0 0 0 3 0l4-4a2 2 0 0 0 0-3z"/><circle cx="8.5" cy="8.5" r="1"/>',
siren:'<path d="M7 18v-6a5 5 0 0 1 10 0v6M3 18h18v3H3zM12 2v2M4 6l2 2m14-2-2 2"/>',
plus:'<path d="M12 5v14M5 12h14"/>',
search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>',
chevron:'<path d="m15 18-6-6 6-6"/>',
pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.5"/>'
};
function refIcon(name,size=20){return '<svg aria-hidden="true" focusable="false" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+(refIcons[name]||refIcons.menu)+'</svg>';}

Object.assign(refIcons,{
compass:'<circle cx="12" cy="12" r="10"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5z"/>',
shop:'<path d="M3 9l3-6h12l3 6v3a3 3 0 0 1-4.5 2.6 3 3 0 0 1-4.5 0 3 3 0 0 1-4.5 0A3 3 0 0 1 3 12zM5 15v6h14v-6M10 21v-6h4v6"/>',
wrench:'<path d="M14.7 6.3a4.5 4.5 0 0 0-5.9 5.9L3 18l3 3 5.8-5.8a4.5 4.5 0 0 0 5.9-5.9L15 12l-3-3z"/>',
filter:'<path d="M3 4h18l-7 8v7l-4 2v-9z"/>',
sort:'<path d="M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6"/>',
close:'<path d="m6 6 12 12M18 6 6 18"/>',
arrow:'<path d="M20 12H4m7-7-7 7 7 7"/>',
bookmark:'<path d="M6 4h12v17l-6-4-6 4z"/>',
spark:'<path d="M12 2l2.3 7.7L22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3z"/>',
cup:'<path d="M4 8h12v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 9h2a3 3 0 1 1 0 6h-2M7 2v3m5-3v3"/>',
building:'<path d="M4 21V6h6V3h10v18zM8 10h2m4-3h2m-2 4h2m-2 4h2m-6 6v-5h4v5"/>'
});
const videoTabs=[['#home','اكتشف','compass'],['#directory-ui','الدليل','shop'],['#offers-ui','العروض','tag'],['#maintenance-ui','الصيانة','wrench']];
const videoMenu=[['#home','الرئيسية','home'],['#directory-ui','المحلات والخدمات','directory'],['#offers-ui','العروض','tag'],['#category/requests','مين عنده؟','qa'],['#notices','الإشعارات','bell'],['#account','حسابي','user'],['#category/news','أخبار المنطقة','news'],['#favorites','المفضلة','bookmark'],['#publish','شارك مع جيرانك','plus'],['#compare','أوفر فين؟','tag'],['#groups','الشراء الجماعي','tag'],['#my-reports','بلاغاتي','qa']];
const videoCats=[['','الكل','',''],['food','مطاعم وأكل','food',''],['grocery','بقالة وأكل','grocery',''],['health','دكاترة وصيدليات','health',''],['beauty','كوافير وتجميل','beauty',''],['services','صنايعية وصيانة','services',''],['home_services','خدمات للبيت','home_services',''],['shops','محلات ومنتجات','shops',''],['homebiz','شغل من البيت','homebiz',''],['delivery','توصيل ونقل','delivery',''],['car_services','خدمات العربيات','car_services',''],['education','تعليم وحضانات','education',''],['games','رياضة وخروجات','games','']];
const videoAreas=[['all','الكل'],['n1','النرجس 1'],['n2','النرجس 2']];
const videoState={cat:'',q:'',sort:'auto',page:0};
// Keep return state in memory only, never in persistent storage or public URLs.
let videoRenderedHash=location.hash||'#home',videoDetailOrigin=null,videoPendingReturn=null;
const videoDetailKey=h=>{const [p,id='']=String(h).replace(/^#/,'').split('/');return ['store','demo-store'].includes(p)&&id?p+'/'+id:'';};
function videoOpenDirectory(q='',cat=''){
 videoState.q=String(q).trim().slice(0,80);videoState.cat=videoCats.some(c=>c[0]===cat)?cat:'';videoState.page=0;videoState.sort='auto';
 if(location.hash==='#directory-ui')route();else location.hash='directory-ui';
}
function videoRememberDetail(e){
 if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 const link=e.target.closest('a[href]');if(!link)return;const detail=videoDetailKey(link.getAttribute('href'));
 const source=location.hash||'#home';if(!detail||!['#home','#directory-ui','#offers-ui','#category/offers'].includes(source))return;
 videoDetailOrigin={detail,source,scroll:window.scrollY,rail:main.querySelector('.video-featured>.feature-grid')?.scrollLeft||0};
}
main.addEventListener('click',videoRememberDetail);
function videoOption(list,val){return list.map(([id,label])=>'<option value="'+esc(id)+'"'+(id===val?' selected':'')+'>'+esc(label)+'</option>').join('');}
function videoActive(hash){
 const [p,k='']=(hash.replace(/^#/,'')||'home').split('/');
 if(p==='home')return '#home';
 if(p==='offers-ui'||(p==='category'&&k==='offers'))return '#offers-ui';
 if(p==='maintenance-ui'||p==='urgent-now'||(p==='category'&&k==='services')||(p==='community'&&k==='urgent'))return '#maintenance-ui';
 if(['directory-ui','directory','specialty','discover','search','store','demo-store','explore'].includes(p)||(p==='category'&&businessCategories.has(k)))return '#directory-ui';
 return '';
}
function videoMark(){const [p,k='']=(location.hash.slice(1)||'home').split('/');document.body.dataset.refPage=p==='category'&&k==='offers'?'offers-ui':p;for(const a of document.querySelectorAll('#nav a')){if(a.hash===videoActive(location.hash))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}const t=videoTabs.find(x=>x[0]===videoActive(location.hash));if(t)document.title=t[1]+' | النرجس';}
function videoDialog(title,eyebrow,body,trigger){
 const prev=trigger||document.activeElement,openedHash=location.hash;document.querySelector('#video-dialog')?.remove();
 const d=document.createElement('dialog');d.id='video-dialog';d.className='video-sheet';d.setAttribute('aria-labelledby','video-sheet-title');
 d.innerHTML='<div class="video-sheet-inner"><div class="video-grip"></div><header class="video-sheet-head"><div><small class="video-kicker">'+esc(eyebrow)+'</small><h2 id="video-sheet-title">'+esc(title)+'</h2></div><button type="button" class="video-circle" data-close aria-label="إغلاق">'+refIcon('close')+'</button></header>'+body+'</div>';
 document.body.append(d);d.querySelector('[data-close]').onclick=()=>d.close();d.addEventListener('click',e=>{if(e.target===d)d.close();});d.addEventListener('close',()=>{d.remove();if(prev?.isConnected&&location.hash===openedHash)prev.focus({preventScroll:true});},{once:true});d.showModal();return d;
}
function videoSetArea(a){if(!videoAreas.some(x=>x[0]===a))return;region.value=a;storage.set('nargis-region',a);videoState.page=0;}
async function videoMenuOpen(trigger){
 const activeIds=new Set(await window.nargisVisibleSectionIds().catch(()=>[])),directoryIds=['shops','food','services','homebiz','delivery','health','education','games','car_services'];
 const visible=item=>{const href=item[0];if(href==='#directory-ui')return directoryIds.some(id=>activeIds.has(id));if(href==='#offers-ui')return activeIds.has('offers');if(href==='#category/requests')return activeIds.has('requests');if(href==='#category/news')return activeIds.has('news');return true;};
 const primaryItems=videoMenu.slice(0,6).filter(visible),extraItems=videoMenu.slice(6).filter(visible);
 const rows=items=>items.map(([url,label,icon])=>'<a href="'+url+'"><span>'+refIcon(icon,21)+esc(label)+'</span>'+refIcon('chevron',17)+'</a>').join('');
 const extras='<details class="video-menu-extra"><summary>المزيد من الخدمات '+refIcon('chevron',17)+'</summary><div class="video-menu-list">'+rows(extraItems)+'</div><label class="field video-menu-area">منطقتك<select id="video-menu-area">'+videoOption(videoAreas,region.value)+'</select></label>'+(demoAllowed()?'<button type="button" class="btn secondary video-wide" id="video-toggle-demo">'+(demoOn()?'عرض البيانات الحقيقية':'شوف أمثلة العرض')+'</button>':'')+'</details>';
 const d=videoDialog('القائمة','', '<div class="video-menu-list video-menu-primary">'+rows(primaryItems)+'</div>'+extras,trigger);d.classList.add('video-menu-sheet');
 d.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>d.close()));d.querySelector('#video-menu-area').onchange=e=>{videoSetArea(e.target.value);d.close();route();};const demoToggle=d.querySelector('#video-toggle-demo');if(demoToggle)demoToggle.onclick=()=>{storage.set('nargis-demo',!demoOn());window.dispatchEvent(new Event('nargis-demo-change'));d.close();route();};
}
function videoDemoNotice(){demoNotice();const n=document.querySelector('#demo-mode');if(n){n.querySelector('span').textContent=demoOn()?'أمثلة توضيحية — ليست أنشطة حقيقية':'البيانات الحقيقية';n.querySelector('button').onclick=()=>{storage.set('nargis-demo',!demoOn());window.dispatchEvent(new Event('nargis-demo-change'));route();};}}
function directorySpecialtyId(value){const v=String(value||'');return v.startsWith('specialty:')&&validId(v.slice(10))?v.slice(10):null;}
const directoryCursorPages=new Map();
function directoryCursorState(key){
 let value=directoryCursorPages.get(key);
 if(!value){value={businesses:[null],products:[null],offers:[null],posts:[null],places:[null]};directoryCursorPages.set(key,value);}
 while(directoryCursorPages.size>20)directoryCursorPages.delete(directoryCursorPages.keys().next().value);
 return value;
}
function directoryCursorFor(state,source,page){return state[source][page]===false?false:(state[source][page]||null);}
function rememberDirectoryCursor(state,source,page,rows){
 const visible=(rows||[]).slice(0,24),last=visible[visible.length-1];
 if((rows||[]).length>24&&last){const cursor=last.__directoryCursor||last;state[source][page+1]={created_at:cursor.created_at,id:cursor.id};}
 else state[source][page+1]=false;
}
window.addEventListener('nargis-auth-changed',()=>directoryCursorPages.clear());
window.addEventListener('nargis-data-cache-invalidated',()=>directoryCursorPages.clear());
async function videoDirectoryRows(state,stillCurrent=()=>true,signal){
 const specialty=directorySpecialtyId(state.cat),selected=videoCats.find(x=>x[0]===state.cat)||null;
 let sectionId=selected?.[2]||'',subIds=specialty?[specialty]:[];
 if(specialty){if(demoOn())return [];const rows=await api.rest('business_subcategories',{select:'id,category_id',id:'eq.'+specialty,enabled:'eq.true',limit:'1'},{signal});if(!stillCurrent()||!rows.length||!businessCategories.has(rows[0].category_id))return [];sectionId=rows[0].category_id;}
 else if(selected?.[3]){const names=({dining:'in.(مطاعم,كافيهات)',nursery:'in.(حضانة,حضانة أطفال)',fitness:'in.(جيم ولياقة بدنية,أكاديميات رياضية)',beauty:'in.(مراكز تجميل وعناية شخصية,كوافير حريمي,حلاق وكوافير رجالي)'})[state.cat]||'eq.'+selected[3];const rows=await api.rest('business_subcategories',{select:'id',category_id:'eq.'+sectionId,name:names,enabled:'eq.true',limit:'10'},{signal});if(!stillCurrent())return [];subIds=rows.map(x=>x.id).filter(validId);if(!subIds.length)return [];}
 if(demoOn()){let rows=demoSearch(state.q,sectionId);if(state.area&&state.area!=='all')rows=rows.filter(row=>row.area_id===state.area);const aliases={dining:['مطعم','مطاعم','كافيه','كافيهات','مقهى','مقاهي'],restaurants:['مطعم','مطاعم'],cafes:['كافيه','كافيهات','مقهى','مقاهي'],bakery:['مخبز','مخابز','مخبوزات'],pharmacy:['صيدلية','صيدليات'],market:['سوبر ماركت'],beauty:['عناية وجمال','صالون','كوافير']};if(selected?.[3]){const terms=aliases[state.cat]||[selected[3],selected[1]];rows=rows.filter(r=>terms.some(term=>normalize(r.name).includes(normalize(term))));}return rows.slice(state.page*24,state.page*24+25);}
 if(!sectionId){const params=queryParams('businesses',{q:state.q,area:state.area||region.value,cursor:state.cursor});params.select='id,name,description,category_id,area_id,public_phone,status,created_at,public_location,hours_text,service_mode,subcategory_id,business_subcategories(name),paused,weekly_hours';params.status='eq.approved';params.paused='eq.false';params.deleted_at='is.null';params.mall_place_id='is.null';params.limit='25';if(state.sort==='latest')params.order='created_at.desc,id.asc';const rows=await api.rest('businesses',params,{signal});return stillCurrent()?rows:[];}
 const params={select:'created_at,business_id,businesses!inner(id,name,description,category_id,area_id,public_phone,status,created_at,public_location,hours_text,service_mode,subcategory_id,business_subcategories(name),paused,weekly_hours)',section_id:'eq.'+sectionId,'businesses.status':'eq.approved','businesses.paused':'eq.false','businesses.deleted_at':'is.null','businesses.mall_place_id':'is.null',order:'created_at.desc,business_id.asc',limit:'25'};
 const area=state.area||region.value;if(area==='n1'||area==='n2')params['businesses.area_id']='eq.'+area;if(subIds.length)params['businesses.subcategory_id']='in.('+subIds.join(',')+')';const term=cleanSearch(state.q);if(term)params['businesses.name']='ilike.*'+term+'*';if(state.cursor)nargisApplyCursorParams(params,state.cursor,'business_id');const memberships=await api.rest('business_directory_sections',params,{signal});if(!stillCurrent())return [];return memberships.map(row=>({...row.businesses,__directoryCursor:{created_at:row.created_at,id:row.business_id}})).filter(row=>row&&validId(row.id));
}
function decorateAccountBrand(){
 const panel=main.querySelector('section.auth-flow');if(!panel||panel.querySelector('.lock-auth-brand'))return;
 const role=document.body.dataset.appRole;
 const brand=document.createElement('div');brand.className='lock-auth-brand';
 const img=document.createElement('img');img.src='assets/visual-lock/'+(role==='resident'?'resident-logo.webp':role+'-symbol.webp');img.alt='';
 brand.append(img);const title=document.createElement('strong');title.textContent=role==='business'?'النرجس بيزنس':role==='control'?'إدارة النرجس':'النرجس';brand.append(title);panel.prepend(brand);
}
function videoDecor(){const p=(location.hash.slice(1)||'home').split('/')[0];videoMark();if(p==='account')decorateAccountBrand();if(['store','demo-store'].includes(p)){const back=main.querySelector(':scope > a.back');if(back&&videoDetailOrigin?.detail===videoDetailKey(location.hash)){back.href=videoDetailOrigin.source;back.textContent='‹ رجوع';}const a=main.querySelector('article.business,article.demo-card');if(a){a.classList.add('video-profile');const cover=a.querySelector('.activity-cover,.demo-art');const fav=a.querySelector('[data-fav]');if(cover&&fav&&!fav.classList.contains('video-bookmark')){fav.classList.add('video-bookmark');fav.setAttribute('aria-label','حفظ النشاط');cover.append(fav);fav.innerHTML=refIcon('bookmark',19);}const heading=main.querySelector(':scope > h1');if(heading&&a.querySelector('h2'))heading.classList.add('video-sr');if(cover&&!cover.querySelector('.video-area-badge')){const tag=a.querySelector('.tag');if(tag){const l=document.createElement('span');l.className='video-area-badge';l.textContent=tag.textContent;cover.append(l);}}}}}
const videoBeforeRoute=route,videoBeforeView=setView;
setView=function(v,html){const ok=videoBeforeView(v,html);if(ok)videoDecor();return ok;};
route=function(){
 const [p,cat='']=(location.hash.slice(1)||'home').split('/');
 const next=location.hash||'#home',previous=videoRenderedHash;videoRenderedHash=next;
 if(next!==previous){videoPendingReturn=null;if(videoDetailOrigin){if(next===videoDetailOrigin.source&&videoDetailKey(previous)===videoDetailOrigin.detail){videoPendingReturn=videoDetailOrigin;videoDetailOrigin=null;}else if(next!==videoDetailOrigin.source&&videoDetailKey(next)!==videoDetailOrigin.detail&&p!=='account')videoDetailOrigin=null;}}
 document.querySelector('#video-dialog')?.close();
 const reactOwnsRoute=()=>Boolean(window.nargisReactOwnsRoute?.());
 if(['home','directory-ui','offers-ui','maintenance-ui','more'].includes(p)||(p==='category'&&cat==='offers')){
  const v=++viewVersion;videoDemoNotice();videoMark();
  if(p==='more')location.replace('#home');
  else if(!reactOwnsRoute())fail(v);
  return;
 }
 // React is the sole renderer for migrated routes; legacy routing must not run beside it.
 if(reactOwnsRoute()){videoMark();return;}
 videoBeforeRoute();videoDecor();
};
if(!window.nargisReactShell){
 document.querySelector('#nav').innerHTML=videoTabs.map(([url,label,icon])=>'<a href="'+url+'">'+refIcon(icon,24)+'<span>'+label+'</span></a>').join('');
 document.querySelector('#ref-head-actions').innerHTML='<button class="video-circle" id="video-menu" type="button" aria-label="فتح القائمة">'+refIcon('menu',24)+'</button>';
}
const menuButton=document.querySelector('#video-menu');
if(menuButton)menuButton.onclick=e=>videoMenuOpen(e.currentTarget);
// Initial navigation is owned by the final UI layer.

// React resident home consumes the same live public feed and directory navigation as the legacy app.
window.nargisHomeFeed=async function(forceRefresh=false,{signal}={}){
 const ensureActive=()=>{if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}};
 ensureActive();
 const demo=demoOn();
 const rows=demo?demoRegion(demoData).slice(0,6):await api.rest('businesses',{...queryParams('businesses',{area:region.value}),status:'eq.approved',paused:'eq.false',deleted_at:'is.null',mall_place_id:'is.null',select:'id,name,area_id,category_id,public_phone',limit:'6'},{public:true,forceRefresh,signal});
 ensureActive();
 return {demo,rows:rows.map(row=>({id:String(row.id),name:String(row.name||''),area:areaName(row.area_id),category:catName(row.category_id),publicPhone:demo?'':String(row.public_phone||''),demo}))};
};
window.nargisMallRecommendationsFeed=async function({signal}={}){
 if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});
 const malls=await api.rpc('mall_directory_options_v1',{}, {signal});
 if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});
 const results=await Promise.all((Array.isArray(malls)?malls:[]).map(async mall=>{
  const businesses=mall.operational_status==='operating'?await api.rest('businesses',{select:'id,name,category_id,description,mall_place_id',mall_place_id:'eq.'+mall.id,status:'eq.approved',paused:'eq.false',deleted_at:'is.null',order:'name.asc',limit:'12'},{public:true,signal}):[];
  return {...mall,businesses:Array.isArray(businesses)?businesses:[],is_visit_ready:mall.operational_status==='operating'};
 }));
 return results;
};
window.nargisImportantPlacesFeed=async function({signal}={}){
 if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});
 const rows=await api.rest('important_places',{select:'id,category,name,description,address,phone,google_maps_url,has_image,schedule,hours_text,sort_order,updated_at',is_active:'eq.true',category:'neq.mall',order:'sort_order.asc,name.asc',limit:'300'},{public:true,signal});
 if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});
 return Array.isArray(rows)?rows:[];
};
// The React discovery cards request one approved public cover only when visible.
const approvedBusinessPhotoCache=new Map(),approvedBusinessPhotoQueue=new Map(),approvedBusinessPhotoInFlight=new Map();
let approvedBusinessPhotoTimer=null,approvedBusinessPhotoEpoch=0;
function approvedBusinessPhotoData(data){if(typeof data!=='string'||data.length<16||data.length>128000||data.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))return '';const type=data.startsWith('/9j/')?'jpeg':data.startsWith('UklGR')?'webp':null;return type?'data:image/'+type+';base64,'+data:'';}
function rememberApprovedBusinessPhoto(id,value){
 approvedBusinessPhotoCache.delete(id);approvedBusinessPhotoCache.set(id,value);
 while(approvedBusinessPhotoCache.size>30)approvedBusinessPhotoCache.delete(approvedBusinessPhotoCache.keys().next().value);
}
function settleApprovedBusinessPhotoConsumer(consumer,value){
 if(consumer.settled)return;
 consumer.settled=true;
 if(consumer.signal&&consumer.onAbort)consumer.signal.removeEventListener('abort',consumer.onAbort);
 consumer.resolve(value);
}
function approvedBusinessPhotoBatchCanAbort(batch){return batch.entries.every(([,entry])=>entry.consumers.size===0);}
function detachApprovedBusinessPhotoConsumer(consumer){
 const entry=consumer.entry;if(!entry)return;
 entry.consumers.delete(consumer);consumer.entry=null;
 if(entry.batch){
  if(approvedBusinessPhotoBatchCanAbort(entry.batch)){
   const batch=entry.batch;
   for(const [id,batchEntry] of batch.entries)if(approvedBusinessPhotoInFlight.get(id)===batchEntry)approvedBusinessPhotoInFlight.delete(id);
   batch.controller.abort();
  }
 }else if(!entry.consumers.size){
  for(const [id,queued] of approvedBusinessPhotoQueue)if(queued===entry)approvedBusinessPhotoQueue.delete(id);
  if(!approvedBusinessPhotoQueue.size&&approvedBusinessPhotoTimer){clearTimeout(approvedBusinessPhotoTimer);approvedBusinessPhotoTimer=null;}
 }
}
async function flushApprovedBusinessPhotos(){
 if(approvedBusinessPhotoTimer){clearTimeout(approvedBusinessPhotoTimer);approvedBusinessPhotoTimer=null;}
 const ids=[...approvedBusinessPhotoQueue.keys()].slice(0,8);if(!ids.length)return;
 const batch={controller:new AbortController(),epoch:approvedBusinessPhotoEpoch,entries:[]};
 for(const id of ids){
  const entry=approvedBusinessPhotoQueue.get(id);if(!entry?.consumers.size){approvedBusinessPhotoQueue.delete(id);continue;}
  approvedBusinessPhotoQueue.delete(id);entry.batch=batch;batch.entries.push([id,entry]);approvedBusinessPhotoInFlight.set(id,entry);
 }
 if(!batch.entries.length)return;
 const activeIds=batch.entries.map(([id])=>id);
 try{
  const rows=await api.rest('entity_photos',{select:'business_id,image_b64,photo_kind,created_at',business_id:'in.('+activeIds.join(',')+')',status:'eq.approved',order:'created_at.desc,id.desc'},{signal:batch.controller.signal});
  const grouped=new Map();
  for(const row of Array.isArray(rows)?rows:[]){const src=approvedBusinessPhotoData(row.image_b64);if(!src)continue;const kind=row.photo_kind||'legacy',current=grouped.get(row.business_id)||{};if(kind==='card'&&!current.card)current.card=src;if(kind==='cover'&&!current.cover)current.cover=src;if(kind==='legacy'&&!current.legacy)current.legacy=src;grouped.set(row.business_id,current);}
  const byId=new Map([...grouped].map(([id,value])=>[id,value.card?{src:value.card,legacy:false}:value.cover?{src:value.cover,legacy:false}:value.legacy?{src:value.legacy,legacy:true}:null]));
  for(const [id,entry] of batch.entries){
   if(approvedBusinessPhotoInFlight.get(id)===entry)approvedBusinessPhotoInFlight.delete(id);
   if(batch.epoch===approvedBusinessPhotoEpoch&&entry.consumers.size){
    const value=byId.get(id)||'';rememberApprovedBusinessPhoto(id,value);
    for(const consumer of [...entry.consumers])settleApprovedBusinessPhotoConsumer(consumer,value);
   }else for(const consumer of [...entry.consumers])settleApprovedBusinessPhotoConsumer(consumer,'');
   entry.consumers.clear();
  }
 }catch{
  for(const [id,entry] of batch.entries){
   if(approvedBusinessPhotoInFlight.get(id)===entry)approvedBusinessPhotoInFlight.delete(id);
   for(const consumer of [...entry.consumers])settleApprovedBusinessPhotoConsumer(consumer,'');
   entry.consumers.clear();
  }
 }
 if(approvedBusinessPhotoQueue.size&&!approvedBusinessPhotoTimer)approvedBusinessPhotoTimer=setTimeout(flushApprovedBusinessPhotos,30);
}
if(typeof window!=='undefined'){
 window.addEventListener('nargis-auth-changed',()=>{
 approvedBusinessPhotoEpoch++;approvedBusinessPhotoCache.clear();
 if(approvedBusinessPhotoTimer)clearTimeout(approvedBusinessPhotoTimer);approvedBusinessPhotoTimer=null;
 for(const entry of approvedBusinessPhotoQueue.values())for(const consumer of [...entry.consumers])settleApprovedBusinessPhotoConsumer(consumer,'');
 approvedBusinessPhotoQueue.clear();
 const batches=new Set([...approvedBusinessPhotoInFlight.values()].map(entry=>entry.batch));
 for(const batch of batches)batch.controller.abort();
 for(const entry of approvedBusinessPhotoInFlight.values())for(const consumer of [...entry.consumers])settleApprovedBusinessPhotoConsumer(consumer,'');
 approvedBusinessPhotoInFlight.clear();
 });
 window.addEventListener('nargis-data-cache-invalidated',event=>{const endpoint=String(event?.detail?.endpoint||'').split('?')[0];if(!endpoint||endpoint==='/rest/v1/entity_photos'){approvedBusinessPhotoEpoch++;approvedBusinessPhotoCache.clear();}});
}
window.nargisApprovedBusinessPhoto=async function(id,{signal}={}){
 if(demoOn()||!validId(id)||signal?.aborted)return '';
 if(approvedBusinessPhotoCache.has(id)){const value=approvedBusinessPhotoCache.get(id);approvedBusinessPhotoCache.delete(id);approvedBusinessPhotoCache.set(id,value);return value;}
 return new Promise(resolve=>{
  const consumer={resolve,signal,onAbort:null,settled:false,entry:null};
  const existing=approvedBusinessPhotoInFlight.get(id);
  let entry=existing&&!existing.batch.controller.signal.aborted?existing:approvedBusinessPhotoQueue.get(id);
  if(!entry){entry={consumers:new Set(),batch:null};approvedBusinessPhotoQueue.set(id,entry);}
  consumer.entry=entry;entry.consumers.add(consumer);
  if(signal){
   consumer.onAbort=()=>{detachApprovedBusinessPhotoConsumer(consumer);settleApprovedBusinessPhotoConsumer(consumer,'');};
   signal.addEventListener('abort',consumer.onAbort,{once:true});
   if(signal.aborted)consumer.onAbort();
  }
  if(!entry.batch&&!approvedBusinessPhotoTimer)approvedBusinessPhotoTimer=setTimeout(flushApprovedBusinessPhotos,30);
 });
};
// V5 listing photographs are fetched independently of shop photographs.
function listingPhotoKeyV5(kind){return kind==='product'?'catalog_id':kind==='offer'?'offer_id':null;}
window.nargisListingPhotoV5=async function(kind,id,owner=false,{signal,forceRefresh=false}={}){
 const key=listingPhotoKeyV5(kind);if(!key||!validId(id)||demoOn())return null;
 if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}
 const params={select:owner?'id,image_b64,status,review_revision,review_reason':'id,image_b64,status,review_revision',[key]:'eq.'+id,limit:'1'};
 if(!owner)params.status='eq.approved';
 const [row]=await api.rest('listing_photos_v5',params,{signal,forceRefresh});
 if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}
 if(!row)return null;
 const src=photoDataURL(row.image_b64);
 if(!src)throw Error('Invalid listing photo data');
 return {id:row.id,src,status:row.status,revision:row.review_revision,review_reason:row.review_reason||''};
};
window.nargisPrepareListingPhotoV5=async file=>photoDataURL(await compressPhoto(file));
window.nargisSaveListingPhotoV5=async function(kind,id,src){
 const key=listingPhotoKeyV5(kind);
 if(!key||!validId(id)||demoOn()||!api.hasSession())throw Error('سجّل الدخول إلى نشاطك أولًا.');
 const match=typeof src==='string'?/^data:image\/(?:jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(src):null,data=match?.[1]||'';
 if(!data||photoDataURL(data)!==src)throw Error('صيغة الصورة غير صالحة.');
 const old=await window.nargisListingPhotoV5(kind,id,true,{forceRefresh:true});
 if(old?.status==='suspended')throw Error('الصورة موقوفة من الإدارة.');
 await api.rest('listing_photos_v5',old?{id:'eq.'+old.id,review_revision:'eq.'+old.revision}:{},{method:old?'PATCH':'POST',body:old?{image_b64:data,status:'pending',review_reason:null}:{[key]:id,image_b64:data,status:'pending'},prefer:'return=minimal'});
 const saved=await window.nargisListingPhotoV5(kind,id,true,{forceRefresh:true});
 if(!saved||saved.status!=='pending')throw Error('تم إرسال الحفظ، لكن تعذر تحميل الصورة بعده. أعد فتح الصفحة للتحقق.');
 return saved;
};
window.nargisDeleteListingPhotoV5=async function(kind,id){
 const key=listingPhotoKeyV5(kind);if(!key||!validId(id)||demoOn()||!api.hasSession())throw Error('سجّل الدخول إلى نشاطك أولًا.');
 const old=await window.nargisListingPhotoV5(kind,id,true,{forceRefresh:true});if(!old?.id)throw Error('لا توجد صورة لحذفها.');
 await api.rest('listing_photos_v5',{id:'eq.'+old.id,review_revision:'eq.'+old.revision},{method:'DELETE',prefer:'return=minimal'});
 const remaining=await window.nargisListingPhotoV5(kind,id,true,{forceRefresh:true});
 if(remaining)throw Error('تعذر تأكيد حذف الصورة. أعد المحاولة.');
 return true;
};
window.nargisSetBusinessOfferState=async function(businessId,offerId,{enabled,deleted=false}={}) {
 if(!validId(businessId)||!validId(offerId)||demoOn()||!api.hasSession())throw Error('بيانات العرض غير صالحة.');
 if(typeof enabled!=='boolean'&&!deleted)throw Error('حالة العرض غير صالحة.');
 const user=await api.user();if(!user)throw Error('سجّل الدخول قبل تعديل العرض.');
 const [business]=await api.rest('businesses',{select:'id,status,deleted_at',id:'eq.'+businessId,owner_id:'eq.'+user.id,limit:'1'});
 if(!business||business.status!=='approved'||business.deleted_at)throw Error('لا تملك صلاحية إدارة عروض هذا النشاط.');
 const [offer]=await api.rest('offers',{select:'id,status,merchant_enabled,merchant_deleted_at',id:'eq.'+offerId,business_id:'eq.'+businessId,merchant_deleted_at:'is.null',limit:'1'},{forceRefresh:true});
 if(!offer||offer.status==='suspended')throw Error('العرض غير متاح للتحكم.');
 const body=deleted?{merchant_deleted_at:new Date().toISOString()}:{merchant_enabled:enabled};
 await api.rest('offers',{id:'eq.'+offerId,business_id:'eq.'+businessId,merchant_deleted_at:'is.null'},{method:'PATCH',body,prefer:'return=minimal'});
 const [saved]=await api.rest('offers',{select:'id,status,merchant_enabled,merchant_deleted_at',id:'eq.'+offerId,business_id:'eq.'+businessId,limit:'1'},{forceRefresh:true});
 if(!saved||(deleted?!saved.merchant_deleted_at:saved.merchant_enabled!==enabled))throw Error('تعذر تأكيد تحديث حالة العرض. حدّث الصفحة وحاول مرة أخرى.');
 businessManageFeedCache.delete(user.id+'|'+businessId);
 if(typeof CustomEvent==='function'&&typeof window.dispatchEvent==='function')window.dispatchEvent(new CustomEvent('nargis-data-cache-invalidated',{detail:{endpoint:'/rest/v1/offers'}}));
 return saved;
};

window.nargisDeleteBusinessItem=async function(type,businessId,itemId){
 if(type!=='catalog_items'||!validId(businessId)||!validId(itemId)||demoOn()||!api.hasSession())throw Error('بيانات المنتج غير صالحة.');
 const user=await api.user();if(!user)throw Error('سجّل الدخول قبل حذف المنتج.');
 const [business]=await api.rest('businesses',{select:'id,status,deleted_at',id:'eq.'+businessId,owner_id:'eq.'+user.id,limit:'1'});
 if(!business||business.status!=='approved'||business.deleted_at)throw Error('لا تملك صلاحية حذف هذا المنتج.');
 const [item]=await api.rest('catalog_items',{select:'id',id:'eq.'+itemId,business_id:'eq.'+businessId,merchant_deleted_at:'is.null',admin_deleted_at:'is.null',limit:'1'},{forceRefresh:true});
 if(!item)throw Error('المنتج غير موجود أو سبق حذفه.');
 await api.rest('catalog_items',{id:'eq.'+itemId,business_id:'eq.'+businessId,merchant_deleted_at:'is.null',admin_deleted_at:'is.null'},{method:'PATCH',body:{available:false,merchant_deleted_at:new Date().toISOString()},prefer:'return=minimal'});
 const remaining=await api.rest('catalog_items',{select:'id',id:'eq.'+itemId,business_id:'eq.'+businessId,merchant_deleted_at:'is.null',admin_deleted_at:'is.null',limit:'1'},{forceRefresh:true});
 if(remaining?.length)throw Error('لم يتم تأكيد إخفاء المنتج. حدّث الصفحة وحاول مرة أخرى.');
 if(typeof CustomEvent==='function'&&typeof window.dispatchEvent==='function')window.dispatchEvent(new CustomEvent('nargis-data-cache-invalidated',{detail:{endpoint:'/rest/v1/catalog_items'}}));
 if(typeof CustomEvent==='function'&&typeof window.dispatchEvent==='function')window.dispatchEvent(new CustomEvent('nargis-data-cache-invalidated',{detail:{endpoint:'/rest/v1/listing_photos_v5'}}));
 return true;
};
window.nargisBusinessPhotoData=async function(id){
 if(!validId(id)||demoOn())return {state:'unavailable'};
 const user=await api.user();if(!user)return {state:'signed-out'};
 const [business]=await api.rest('businesses',{select:'id,name,status',id:'eq.'+id,owner_id:'eq.'+user.id,deleted_at:'is.null',limit:'1'});
 if(!business||business.status==='suspended')return {state:'unavailable'};
 const rows=await api.rest('entity_photos',{select:'id,business_id,image_b64,photo_kind,status,review_revision,review_reason,created_at',business_id:'eq.'+id,order:'created_at.desc,id.desc',limit:'30'});
 const approved={},pending={},rejected={};
 for(const row of rows||[]){
  const kind=row.photo_kind||'legacy',target=row.status==='approved'?approved:row.status==='pending'?pending:row.status==='rejected'?rejected:null;
  if(!target)continue;
  const src=photoDataURL(row.image_b64);if(!src)continue;
  if(kind==='legacy'){if(!target.legacy)target.legacy={id:row.id,src,legacy:true,status:row.status};}
  else if(['card','cover'].includes(kind)&&!target[kind])target[kind]={id:row.id,src,legacy:false,status:row.status,review_reason:row.review_reason||''};
 }
 return {state:'ready',business,approved,pending,rejected};
};
window.nargisSaveBusinessPhoto=async function(id,kind,image_b64){
 if(!validId(id)||!['card','cover'].includes(kind)||demoOn()||!api.hasSession())throw Error('سجّل الدخول إلى نشاطك أولًا.');
 if(!photoDataURL(image_b64))throw Error('صيغة الصورة غير صالحة أو حجمها أكبر من المسموح.');
 const user=await api.user();if(!user)throw Error('انتهت جلسة الدخول. سجّل الدخول وحاول مرة أخرى.');
 const [business]=await api.rest('businesses',{select:'id,status',id:'eq.'+id,owner_id:'eq.'+user.id,deleted_at:'is.null',limit:'1'});
 if(!business||business.status==='suspended')throw Error('لا يمكن تعديل صور هذا النشاط حاليًا.');
 const [existing]=await api.rest('entity_photos',{select:'id,status,review_revision',business_id:'eq.'+id,photo_kind:'eq.'+kind,status:'neq.suspended',order:'created_at.desc,id.desc',limit:'1'});
 if(existing?.status==='suspended')throw Error('الصورة موقوفة من الإدارة.');
 const rows=await api.rest('entity_photos',existing?{id:'eq.'+existing.id,review_revision:'eq.'+existing.review_revision}:{},{method:existing?'PATCH':'POST',body:existing?{image_b64,status:'pending',review_reason:null}:{business_id:id,photo_kind:kind,image_b64,status:'pending'},prefer:'return=representation'});
 if(!rows?.length||rows[0].status!=='pending')throw Error('تعذر حفظ الصورة. حاول مرة أخرى.');
 return {id:rows[0].id,status:rows[0].status,photo_kind:kind};
};
window.nargisOpenDirectory=(q='',cat='')=>videoOpenDirectory(q,cat);
window.nargisSaveFavorite=async function(id){
 if(!validId(id)||demoOn())return 'invalid';
 if(!api.hasSession()){storage.set('nargis-auth-intent13','#store/'+id);location.hash='account';return 'signed-out';}
 const notify=()=>{if(typeof window!=='undefined'&&typeof window.dispatchEvent==='function'&&typeof Event==='function')window.dispatchEvent(new Event('nargis-favorites-invalidated'));};
 try{await api.rest('favorites',{}, {method:'POST',body:{business_id:id},prefer:'return=minimal'});notify();return 'saved';}
 catch(e){if(e.status===409){notify();return 'saved';}throw e;}
};
window.nargisFavoriteBusinessIds=async function(ids,{signal}={}) {
 const ensureActive=()=>{if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}};
 ensureActive();
 const businessIds=[...new Set((Array.isArray(ids)?ids:[]).filter(validId))].slice(0,30);
 if(!api.hasSession())return {ids:[],signedOut:true};
 if(!businessIds.length)return {ids:[],signedOut:false};
 const user=await api.user();ensureActive();
 if(!user)return {ids:[],signedOut:true};
 const rows=await api.rest('favorites',{select:'business_id,businesses!inner(id)',user_id:'eq.'+user.id,business_id:'in.('+businessIds.join(',')+')','businesses.status':'eq.approved','businesses.paused':'eq.false','businesses.deleted_at':'is.null','businesses.mall_place_id':'is.null',limit:String(businessIds.length)},{signal});
 ensureActive();
 return {ids:rows.map(row=>String(row.business_id)),signedOut:false};
};

window.nargisRoleHomeFeed=async function(role,{signal}={}){
 const user=await api.sessionUser({timeoutMs:10000,diagnosticScope:role==='control'?'admin-review':'role-home'});if(signal?.aborted){const e=new Error('Request cancelled');e.name='AbortError';e.code='NARGIS_ABORTED';throw e;}if(!user)return {state:'signed-out'};
 if(role==='business'){
  const [profile,rows,submissionRows]=await Promise.all([
   api.rest('profiles',{select:'display_name,contact_phone,area_id,building_number',id:'eq.'+user.id,limit:'1'},{timeoutMs:10000,signal}),
   api.rest('businesses',{select:'id,name,status,category_id,area_id,paused,deleted_at',owner_id:'eq.'+user.id,order:'created_at.asc,id.asc',limit:'100'},{timeoutMs:10000,signal}),
   api.rest('moderation_submissions_v1',{select:'id,group_id,attempt_no,entity_type,entity_id,business_id,status,proposed_data,rejection_reason,submitted_at',owner_id:'eq.'+user.id,order:'submitted_at.desc,attempt_no.desc,id.desc',limit:'100'},{timeoutMs:10000,signal}).catch(error=>{if(signal?.aborted)throw error;return [];})
  ]);
  if(!profileComplete02(profile[0],'business'))return {state:'profile-required'};
  if(signal?.aborted){const e=new Error('Request cancelled');e.name='AbortError';e.code='NARGIS_ABORTED';throw e;}
  const latestByGroup=new Map();for(const row of submissionRows||[])if(row.group_id&&!latestByGroup.has(row.group_id))latestByGroup.set(row.group_id,row);
  const submissions=[...latestByGroup.values()].filter(row=>['pending','rejected'].includes(row.status)).map(row=>({id:String(row.id),groupId:String(row.group_id),attemptNo:Number(row.attempt_no)||1,entityType:String(row.entity_type),entityId:row.entity_id||null,businessId:row.business_id||null,status:String(row.status),title:String(row.proposed_data?.name||row.proposed_data?.title||'طلب جديد'),rejectionReason:String(row.rejection_reason||''),submittedAt:row.submitted_at}));
  return {state:'ready',businesses:rows.map(row=>({id:String(row.id),name:String(row.name||''),status:String(row.status||''),paused:!!row.paused,area:areaName(row.area_id),category:catName(row.category_id),deletedAt:row.deleted_at||null})),submissions};
 }
 const rows=await api.rpc('admin_queue_counts',{}, {timeoutMs:5000,diagnosticScope:'admin-review',signal});if(!Array.isArray(rows)||!rows.length)return {state:'unauthorized'};const queue=Object.fromEntries((rows||[]).map(row=>[String(row.entity_type),Math.max(0,Number(row.total)||0)]));const total=Object.values(queue).reduce((sum,count)=>sum+count,0);
 return {state:'ready',queue,total};
};

window.nargisImportantPlaceImage=async function(id){
 if(!validId(id))throw Error('مكان غير صالح.');
 const result=await api.rpc('important_place_image_v1',{p_id:id},{timeoutMs:10000,diagnosticScope:'important-place-image'});
 const value=Array.isArray(result)?result[0]:result;
 return typeof value==='string'&&/^data:image\/(?:jpeg|png|webp);base64,/.test(value)?value:null;
};
window.nargisAdminSectionsFeed=async function({signal}={}){
 const ensureActive=()=>{if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}};
 ensureActive();
 const user=await api.user();ensureActive();if(!user)return {state:'signed-out'};
 const admins=await api.rest('admin_members',{select:'user_id',user_id:'eq.'+user.id,limit:'1'},{signal});ensureActive();if(!admins.length)return {state:'unauthorized'};
 const [sections,audit]=await Promise.all([api.rest('app_sections',{select:'id,name,description,sort_order,is_enabled,revision,updated_at',order:'sort_order.asc,id.asc',limit:'100'},{signal}),api.rest('app_section_audit',{select:'id,section_id,actor_id,previous_enabled,new_enabled,created_at',order:'created_at.desc,id.desc',limit:'20'},{signal}).catch(error=>{if(signal?.aborted||error?.name==='AbortError'||error?.code==='NARGIS_ABORTED')throw error;return [];})]);
 ensureActive();
 const actorIds=[...new Set(audit.map(row=>row.actor_id).filter(validId))],actorNames=new Map();
 if(actorIds.length)try{const profiles=await api.rest('profiles',{select:'id,display_name',id:'in.('+actorIds.join(',')+')',limit:String(actorIds.length)},{signal});for(const profile of profiles||[])if(profile.display_name)actorNames.set(profile.id,String(profile.display_name));}catch(error){if(signal?.aborted||error?.name==='AbortError'||error?.code==='NARGIS_ABORTED')throw error;}
 const namedAudit=audit.map(row=>({...row,actor_name:actorNames.get(row.actor_id)||'مسؤول الإدارة'}));
 return {state:'ready',sections,audit:namedAudit};
};
window.nargisImportantPlacesAdminFeed=async function({signal}={}){
 if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});
 if(!api.hasSession())return {state:'signed-out'};
 const user=await api.user();if(!user)return {state:'signed-out'};
 // The protected SECURITY DEFINER RPC owns the membership check. Do not read admin_members directly.
 let result;
 try{
  result=await api.rpc('important_places_admin_feed_v1',{}, {signal,timeoutMs:12000,diagnosticScope:'admin-important-places'});
 }catch(error){
  if(String(error?.code||'')==='42501'||Number(error?.status)===403)return {state:'unauthorized'};
  throw error;
 }
 if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});
 return {state:'ready',rows:Array.isArray(result)?result:[]};
};
window.nargisImportantPlaceSave=async function(place){
 const mapsUrl=String(place?.google_maps_url||'').trim();
 const validMapsUrl=!mapsUrl||/^https:\/\/(?:www\.)?(?:google\.com\/maps(?:\/|\?|$)|maps\.google\.com(?:\/|\?|$)|maps\.app\.goo\.gl\/)/i.test(mapsUrl);
 if(!place||!['police','hospital','health_unit','ambulance','pharmacy','school','bakery','ration_outlet','mobile_ration','post_office','atm','government_service','youth_center','civil_defense','public_transport','mall','other'].includes(place.category)
 ||typeof place.name!=='string'||place.name.trim().length<2||place.name.trim().length>120
 ||typeof place.address!=='string'||place.address.trim().length<3||place.address.trim().length>240
 ||!validMapsUrl||mapsUrl.length>500
 ||!Array.isArray(place.schedule)||place.schedule.length>30
 ||(place.image_data_url!=null&&place.image_data_url!==''&&(!/^data:image\/(?:jpeg|png|webp);base64,/.test(place.image_data_url)||place.image_data_url.length>300000)))throw Error('راجع بيانات المكان ورابط Google Maps والصورة والجدول.');
 const result=await api.rpc('important_place_save_v2',{
  p_id:place.id||null,p_category:place.category,p_name:place.name.trim(),p_description:String(place.description||'').slice(0,1200),
  p_address:place.address.trim(),p_phone:place.phone||null,p_google_maps_url:mapsUrl||null,
  p_image_data_url:place.image_data_url===''?'__REMOVE_IMAGE__':place.image_data_url||null,p_schedule:place.schedule,p_hours_text:String(place.hours_text||'').slice(0,240),
  p_is_active:place.is_active!==false,p_sort_order:Number.isSafeInteger(Number(place.sort_order))?Number(place.sort_order):100
 },{timeoutMs:15000,diagnosticScope:'admin-important-places'});
 const row=Array.isArray(result)?result[0]:result;
 if(!row?.id)throw Error('لم يؤكد الخادم حفظ المكان.');
 return row;
};

window.nargisMallAdminFeed=async function({signal}={}){
 if(!api.hasSession())return {state:'signed-out'};
 try{const result=await api.rpc('mall_admin_feed_v1',{}, {signal,timeoutMs:12000,diagnosticScope:'mall-admin'});const data=Array.isArray(result)?result[0]:result;if(!data||!Array.isArray(data.venues)||!Array.isArray(data.suggestions))throw Error('تعذر قراءة دليل المولات.');return {state:'ready',...data};}
 catch(error){if(String(error?.code||'')==='42501'||Number(error?.status)===403)return {state:'unauthorized'};throw error;}
};
window.nargisMallAdminSave=async function(venue){
 if(!venue||typeof venue.name!=='string'||venue.name.trim().length<2)throw Error('اسم المول مطلوب.');
 const result=await api.rpc('mall_admin_save_v1',{p_id:venue.id||null,p_name:venue.name.trim(),p_address:String(venue.address||'').trim()||null,p_operational_status:venue.operational_status||'unknown',p_is_active:venue.is_active!==false,p_sort_order:Number(venue.sort_order)||100},{timeoutMs:12000,diagnosticScope:'mall-admin'});
 const row=Array.isArray(result)?result[0]:result;if(!row?.id)throw Error('لم يؤكد الخادم حفظ المول.');return row;
};
window.nargisMallSuggestionDecision=async function(id,decision,status='unknown'){
 if(!validId(id)||!['approve','reject'].includes(decision))throw Error('بيانات المراجعة غير صالحة.');
 const result=await api.rpc('mall_suggestion_decide_v1',{p_id:id,p_decision:decision,p_operational_status:status},{timeoutMs:12000,diagnosticScope:'mall-admin'});
 const data=Array.isArray(result)?result[0]:result;if(!data||!['saved','stale'].includes(data.state))throw Error('لم يؤكد الخادم قرار المراجعة.');return data;
};
window.nargisBusinessRecommendationAdminFeed=async function({signal}={}){
 if(!api.hasSession())return {state:'signed-out'};
 try{
  const result=await api.rpc('business_recommendation_admin_feed_v1',{}, {signal,timeoutMs:12000,diagnosticScope:'business-recommendations-admin'});
  const data=Array.isArray(result)?result[0]:result;
  if(!data||!Array.isArray(data.subcategories)||!Array.isArray(data.relations))throw Error('تعذر قراءة علاقات الأنشطة.');
  return {state:'ready',...data};
 }catch(error){if(String(error?.code||'')==='42501'||Number(error?.status)===403)return {state:'unauthorized'};throw error;}
};
window.nargisBusinessRecommendationAdminSave=async function(relation){
 if(!relation||!validId(relation.source_subcategory_id)||!validId(relation.target_subcategory_id)||relation.source_subcategory_id===relation.target_subcategory_id)throw Error('اختار تخصصين مختلفين.');
 if(!['similar','complementary'].includes(relation.relationship_type))throw Error('نوع العلاقة غير صالح.');
 const priority=Number(relation.priority);
 if(!Number.isInteger(priority)||priority<1||priority>1000)throw Error('الأولوية لازم تكون رقمًا من 1 إلى 1000.');
 const result=await api.rpc('business_recommendation_admin_save_v1',{
  p_id:relation.id||null,p_source_subcategory_id:relation.source_subcategory_id,
  p_target_subcategory_id:relation.target_subcategory_id,p_relationship_type:relation.relationship_type,
  p_priority:priority,p_is_active:relation.is_active!==false
 },{timeoutMs:12000,diagnosticScope:'business-recommendations-admin'});
 const data=Array.isArray(result)?result[0]:result;
 if(!data||data.state!=='saved'||!data.id)throw Error('لم يؤكد الخادم حفظ العلاقة.');
 return data;
};
window.nargisSetSectionVisibility=async function(id,enabled,revision){
 if(!/^[a-z][a-z0-9_]{1,39}$/.test(String(id||''))||typeof enabled!=='boolean'||!Number.isSafeInteger(Number(revision)))throw Error('بيانات القسم غير صالحة.');
 const rows=await api.rpc('admin_set_app_section_visibility',{p_section_id:id,p_enabled:enabled,p_expected_revision:Number(revision)});
 if(!Array.isArray(rows)||!rows.length)throw Error('تعذر حفظ حالة القسم.');return rows[0];
};
window.nargisTaxonomyReviewFeed=async function({signal}={}) {
 const ensureActive=()=>{if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}};
 ensureActive();
 if(!api.hasSession())return {state:'signed-out'};
 const user=await api.user();ensureActive();if(!user)return {state:'signed-out'};
 const admins=await api.rest('admin_members',{select:'user_id',user_id:'eq.'+user.id,limit:'1'},{signal});
 ensureActive();if(!admins.length)return {state:'unauthorized'};
 const result=await api.rpc('admin_taxonomy_review_feed_v1',{}, {timeoutMs:12000,diagnosticScope:'admin-review',signal});
 ensureActive();
 const data=Array.isArray(result)?result[0]:result;
 if(!data||data.state!=='ready'||!Array.isArray(data.items)||!Array.isArray(data.audit))throw Error('تعذر تحميل بيانات مراجعة التصنيفات.');
 return data;
};
window.nargisTaxonomyReviewDecision=async function({review_id,business_id,decision,reason,expected_revision}={}) {
 if(!validId(review_id)||!validId(business_id)||!['approve','reject','defer','request_info','refresh'].includes(decision)
   ||typeof reason!=='string'||reason.trim().length<5||reason.trim().length>500
   ||!Number.isSafeInteger(Number(expected_revision)))throw Error('بيانات قرار المراجعة غير صالحة.');
 if(!api.hasSession())throw Object.assign(new Error('انتهت جلسة الإدارة. سجّل الدخول مجددًا.'),{status:401});
 const result=await api.rpc('admin_taxonomy_review_decision_v1',{
   p_review_id:review_id,p_business_id:business_id,p_decision:decision,
   p_reason:reason.trim(),p_expected_revision:Number(expected_revision)
 },{timeoutMs:12000,diagnosticScope:'admin-review'});
 const data=Array.isArray(result)?result[0]:result;
 if(!data||data.state!=='saved')throw Error('لم يؤكد الخادم تسجيل القرار.');
 return data;
};
window.nargisTaxonomyOptions=async function({signal}={}) {
 if(!api.hasSession())return {state:'signed-out'};
 const result=await api.rpc('admin_taxonomy_options_v1',{}, {timeoutMs:12000,diagnosticScope:'admin-review',signal});
 const data=Array.isArray(result)?result[0]:result;
 if(!data||data.state!=='ready'||!Array.isArray(data.categories)||!Array.isArray(data.specialties))throw Error('تعذر تحميل قائمة التصنيفات والتخصصات.');
 return data;
};
window.nargisTaxonomyManualUpdate=async function({review_id,business_id,category_id,specialty_id=null,reason,expected_revision}={}) {
 if(!validId(review_id)||!validId(business_id)||typeof category_id!=='string'||!/^[a-z0-9_-]{1,80}$/i.test(category_id)
   ||(specialty_id!==null&&!validId(specialty_id))||typeof reason!=='string'||reason.trim().length<5||reason.trim().length>500
   ||!Number.isSafeInteger(Number(expected_revision)))throw Error('بيانات تعديل التصنيف غير صالحة.');
 if(!api.hasSession())throw Object.assign(new Error('انتهت جلسة الإدارة. سجّل الدخول مجددًا.'),{status:401});
 const result=await api.rpc('admin_business_taxonomy_manual_update_v1',{
   p_review_id:review_id,p_business_id:business_id,p_category_id:category_id,
   p_subcategory_id:specialty_id,p_reason:reason.trim(),p_expected_revision:Number(expected_revision)
 },{timeoutMs:12000,diagnosticScope:'admin-review'});
 const data=Array.isArray(result)?result[0]:result;
 if(!data||!['saved','unchanged'].includes(data.state))throw Error('لم يؤكد الخادم حفظ تعديل التخصص.');
 if(data.state==='saved'&&typeof CustomEvent==='function'&&typeof window.dispatchEvent==='function'){
  window.dispatchEvent(new CustomEvent('nargis-data-cache-invalidated',{detail:{endpoint:'/rest/v1/businesses'}}));
  window.dispatchEvent(new CustomEvent('nargis-data-cache-invalidated',{detail:{endpoint:'/rest/v1/business_subcategories'}}));
 }
 return data;
};
window.nargisCachedVisibleSectionIds=()=>{const rows=api.cached('/rest/v1/app_sections?select=id&is_enabled=eq.true&limit=100');return Array.isArray(rows)?rows.map(x=>x.id):null;};
window.nargisVisibleSectionIds=async function(forceRefresh=false,{signal}={}){
 const ensureActive=()=>{if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}};
 ensureActive();
 const rows=await api.rest('app_sections',{select:'id',is_enabled:'eq.true',limit:'100'},{public:true,forceRefresh,signal});
 ensureActive();
 return rows.map(x=>x.id);
};
window.nargisDirectorySelection=()=>({q:videoState.q||'',cat:videoState.cat||'',sort:videoState.sort||'auto',page:videoState.page||0});
window.nargisDirectoryUpdate=({q=videoState.q,cat=videoState.cat,sort=videoState.sort,page=videoState.page}={})=>{videoState.q=String(q||'').trim().slice(0,80);videoState.cat=videoCats.some(row=>row[0]===cat)||directorySpecialtyId(cat)?cat:'';videoState.sort=sort==='latest'?'latest':'auto';videoState.page=Number.isInteger(page)&&page>=0?Math.min(page,100):0;};
window.nargisDirectoryFilters=async()=>{const rows=await api.rest('app_sections',{select:'id',is_enabled:'eq.true',limit:'100'});const active=new Set(rows.map(x=>x.id));return videoCats.filter(row=>row[0]&&(!row[2]||active.has(row[2]))).map(([id,label])=>[id,label]);};
window.nargisDirectorySpecialties=async()=>{const rows=await api.rest('business_subcategories',{select:'id,name,category_id',enabled:'eq.true',order:'category_id.asc,name.asc,id.asc',limit:'1000'});return rows.filter(r=>validId(r.id)&&businessCategories.has(r.category_id)).map(r=>({id:'specialty:'+r.id,name:r.name,group:catName(r.category_id)}));};
let directoryPageRequestEpoch=0;
window.nargisCancelDirectoryPage=()=>{directoryPageRequestEpoch++;};
window.nargisDirectoryPage=async function({q='',cat='',sort='auto',page=0,area='all',signal}={}){
 const requestEpoch=++directoryPageRequestEpoch,stillCurrent=()=>requestEpoch===directoryPageRequestEpoch;
 const safeCat=videoCats.some(row=>row[0]===cat)||directorySpecialtyId(cat)?cat:'',safePage=Number.isInteger(page)&&page>=0?Math.min(page,100):0;
 const scope=area==='n1'||area==='n2'?area:'all',term=cleanSearch(q),demo=demoOn(),state={q:term,cat:safeCat,sort:sort==='latest'?'latest':'auto',page:safePage,area:scope};
 const shopResult=row=>({id:String(row.id),name:String(row.name||''),area:areaName(row.area_id),category:catName(row.category_id),publicPhone:demo?'':String(row.public_phone||''),demo});
 if(demo){const rows=await videoDirectoryRows(state,stillCurrent,signal);if(!stillCurrent())return null;return {demo,hasMore:rows.length>24,items:rows.slice(0,24).map(shopResult),listings:[],posts:[]};}
 const cursorKey=JSON.stringify([term,safeCat,state.sort,scope]),cursors=directoryCursorState(cursorKey);
 const businessCursor=directoryCursorFor(cursors,'businesses',safePage);
 const shopsPromise=businessCursor===false?Promise.resolve([]):videoDirectoryRows({...state,cursor:businessCursor},stillCurrent,signal);
 if(!term){
  const shops=await shopsPromise;
  if(!stillCurrent())return null;
  rememberDirectoryCursor(cursors,'businesses',safePage,shops);
  return {demo:false,hasMore:shops.length>24,items:shops.slice(0,24).map(shopResult),listings:[],posts:[],places:[]};
 }
 // Search products and offers independently of matching business names. Category filtering
 // is already applied through the embedded business category in queryParams().
 const productIntent=personalInterestSearchTopicsV1(term).includes('products');
 const listingQuery=async(table,source)=>{
  const cursor=directoryCursorFor(cursors,source,safePage);
  if(cursor===false){rememberDirectoryCursor(cursors,source,safePage,[]);return [];}
  const p=queryParams(table,{q:table==='catalog_items'&&productIntent?'':term,area:scope,cat:safeCat,cursor});p.status='eq.approved';p['businesses.status']='eq.approved';p['businesses.paused']='eq.false';p['businesses.deleted_at']='is.null';p['businesses.mall_place_id']='is.null';p.limit='25';
  const rows=await api.rest(table,p,{signal});if(!stillCurrent()||signal?.aborted)return [];rememberDirectoryCursor(cursors,source,safePage,rows);return rows;
 };
 const placesQuery=async()=>{
  if(safeCat)return [];
  const cursor=directoryCursorFor(cursors,'places',safePage);
  if(cursor===false)return [];
  const p={select:'id,category,name,description,address,phone,latitude,longitude,hours_text,updated_at,sort_order',is_active:'eq.true',order:'updated_at.desc,id.asc',limit:'25',...smartSearchV51(term,['name','description','address','category'])};
  if(cursor){
   const clauses=[];
   if(p.and){const value=String(p.and);clauses.push(value.startsWith('(')&&value.endsWith(')')?value.slice(1,-1):value);}
   if(p.or)clauses.push('or'+String(p.or));
   if(clauses.length)p.and='('+clauses.join(',')+')';
   p.or='(updated_at.lt.'+cursor.updated_at+',and(updated_at.eq.'+cursor.updated_at+',id.gt.'+cursor.id+'))';
  }
  const rows=await api.rest('important_places',p,{public:true,signal});
  if(!stillCurrent()||signal?.aborted)return [];
  const visible=rows.slice(0,24),last=visible[visible.length-1];
  if(rows.length>24&&last)cursors.places[safePage+1]={updated_at:last.updated_at,id:last.id};
  else cursors.places[safePage+1]=false;
  return rows;
 };
 const postQuery=async()=>{
  if(safeCat){rememberDirectoryCursor(cursors,'posts',safePage,[]);return [];}
  const cursor=directoryCursorFor(cursors,'posts',safePage);
  if(cursor===false)return [];
  const p={select:'id,kind,area_id,title,description,created_at',status:'eq.approved',closed:'eq.false',expires_at:'gt.'+new Date().toISOString(),...smartSearchV51(term,['title','description']),order:'created_at.desc,id.asc',limit:'25'};
  if(scope!=='all')p.area_id='eq.'+scope;if(cursor)nargisApplyCursorParams(p,cursor,'id');
  const rows=await api.rest('community_posts',p,{signal});if(!stillCurrent()||signal?.aborted)return [];rememberDirectoryCursor(cursors,'posts',safePage,rows);return rows;
 };
 const secondaryPromise=Promise.all([listingQuery('catalog_items','products'),listingQuery('offers','offers'),postQuery(),placesQuery()]).then(value=>({value}),error=>({error}));
 const shops=await shopsPromise;
 if(!stillCurrent())return null;
 rememberDirectoryCursor(cursors,'businesses',safePage,shops);
 const rankedShops=smartSearchRankV51(shops,term,['name','description']);
 const loadExtras=async({signal:extraSignal}={})=>{
  if(extraSignal?.aborted)return null;
  const settled=await secondaryPromise;
  if(settled.error)throw settled.error;
  if(!stillCurrent()||signal?.aborted||extraSignal?.aborted)return null;
  const [products,offers,posts,places]=settled.value;
  const rankedProducts=smartSearchRankV51(products,term,['name','description']);
  const rankedOffers=smartSearchRankV51(offers,term,['title','description']);
  const rankedPosts=smartSearchRankV51(posts,term,['title','description']);
  const rankedPlaces=smartSearchRankV51(places,term,['name','description','address','category']);
  const found=new Map(rankedShops.slice(0,24).map(x=>[x.id,shopResult(x)]));
  const listings=[...rankedProducts.slice(0,24).map(x=>({...x,type:'product',title:x.name})),...rankedOffers.slice(0,24).map(x=>({...x,type:'offer'}))].filter(x=>validId(x.id)&&x.businesses&&validId(x.businesses.id));
  for(const x of listings){const shop=x.businesses,existing=found.get(shop.id)||shopResult(shop);existing.matches=[...new Set([...(existing.matches||[]),x.title])].slice(0,5);found.set(shop.id,existing);}
  return {hasMore:[shops,products,offers,posts,places].some(x=>x.length>24),items:[...found.values()],listings:listings.map(x=>({id:x.id,type:x.type,title:x.title,description:x.description,price:x.price,businessId:x.business_id,business:x.businesses.name})),posts:rankedPosts.slice(0,24).map(x=>({id:x.id,title:x.title,kind:communityKinds[x.kind]||'منشور',area:areaName(x.area_id)})),places:rankedPlaces.slice(0,24).map(x=>({id:x.id,category:x.category,name:x.name,description:x.description,address:x.address,phone:x.phone,hoursText:x.hours_text})),extrasState:'ready'};
 };
 return {demo:false,hasMore:shops.length>24,items:rankedShops.slice(0,24).map(shopResult),listings:[],posts:[],places:[],extrasState:'loading',loadExtras};
};
window.nargisOffersFeed=async function({q='',cat='',page=0,signal}={}){
 const [offerSection]=await api.rest('app_sections',{select:'id,is_enabled',id:'eq.offers',limit:'1'},{signal});if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}if(!offerSection?.is_enabled)return {disabled:true,demo:false,hasMore:false,offers:[]};
 const demo=demoOn(),safeCat=businessCategories.has(cat)?cat:'',safePage=Number.isSafeInteger(page)&&page>=0?Math.min(page,100):0;let rows;
 if(demo)rows=demoSearch(String(q).slice(0,80),safeCat).filter(row=>row.price!=null).slice(safePage*24,safePage*24+25);
 else{const params=queryParams('offers',{area:region.value,q:String(q).slice(0,80),cat:safeCat,offset:safePage*24});params.status='eq.approved';params.merchant_enabled='eq.true';params.merchant_deleted_at='is.null';params['businesses.status']='eq.approved';params['businesses.paused']='eq.false';params['businesses.deleted_at']='is.null';params['businesses.mall_place_id']='is.null';params.limit='25';rows=await api.rest('offers',params,{signal});}
 return {demo,hasMore:rows.length>24,offers:rows.slice(0,24).map(row=>demo?{id:String(row.id),title:String(row.item||''),description:String(row.description||''),business:String(row.name||''),area:areaName(row.area_id),price:row.price,oldPrice:null,url:'#demo-store/'+encodeURIComponent(row.id),report:null}:{id:String(row.id),businessId:String(row.business_id||''),title:String(row.title||''),description:String(row.description||''),business:String(row.businesses?.name||'نشاط محلي'),area:areaName(row.businesses?.area_id),price:row.price,oldPrice:row.old_price,endsAt:row.ends_at,untilSoldOut:row.until_sold_out===true,url:'#listing/offer/'+encodeURIComponent(row.id),report:'#report/offer_id/'+encodeURIComponent(row.id)})};
};
window.nargisOfferCategories=async({signal}={})=>{const rows=await api.rest('app_sections',{select:'id',is_enabled:'eq.true',limit:'100'},{signal});if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}const active=new Set(rows.map(x=>x.id));return categories.filter(row=>businessCategories.has(row[0])&&active.has(row[0])).map(([id,label])=>({id,label}));};
window.nargisResidentRelatedBusinesses=async function(id,{signal}={}){
 if(!id||typeof id!=='string'||id.length>80)return [];
 if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});
 const rows=await api.rpc('business_related_recommendations_v1',{p_business_id:id},{signal,public:true});
 if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});
 return Array.isArray(rows)?rows.filter(row=>row&&row.id&&row.id!==id).slice(0,10):[];
};
window.nargisResidentStoreData=async function(id,itemPage=0,offerPage=0,{signal}={}){
 if(!validId(id))return {state:'unavailable'};
 const page=value=>Number.isSafeInteger(Number(value))&&Number(value)>=0&&Number(value)<=10000?Number(value):0;
 const ip=page(itemPage),op=page(offerPage);
 const fields=Array.from(new Set('id,name,description,category_id,area_id,public_phone,social_links,public_location,hours_text'.split(',').concat('mall_place_id'))).join(',');
 const businesses=await api.rest('businesses',{select:fields,id:'eq.'+id,status:'eq.approved',paused:'eq.false',deleted_at:'is.null',limit:'1'},{signal});
 if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}
 if(!businesses.length)return {state:'unavailable'};
 const loadExtras=async({signal:extraSignal}={})=>{
  const requestSignal=extraSignal||signal;
  const params=(type,offset,select)=>{const p=queryParams(type,{area:region?.value||'all'});p.select=select;p.business_id='eq.'+id;p.limit='25';p.offset=String(offset*24);return p;};
  const [items,offers,photos,availability]=await Promise.all([
   api.rest('catalog_items',params('catalog_items',ip,'id,name,description,price,kind,businesses!inner(id)'),{signal:requestSignal}),
   api.rest('offers',params('offers',op,'id,title,description,price,old_price,ends_at,until_sold_out,businesses!inner(id)'),{signal:requestSignal}),
   api.rest('entity_photos',{select:'image_b64,photo_kind',business_id:'eq.'+id,status:'eq.approved',or:'(photo_kind.in.(card,cover,legacy),photo_kind.is.null)',order:'photo_kind.asc,created_at.desc,id.desc',limit:'3'},{signal:requestSignal}).catch(error=>{if(requestSignal?.aborted)throw error;return []}),
   api.rest('business_availability',{select:'state,expires_at',business_id:'eq.'+id,limit:'1'},{signal:requestSignal}).catch(error=>{if(requestSignal?.aborted)throw error;return []})
  ]);
  if(requestSignal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}
  const legacy=photos.find(row=>!row.photo_kind||row.photo_kind==='legacy'),card=photos.find(row=>row.photo_kind==='card')||legacy,cover=photos.find(row=>row.photo_kind==='cover')||legacy;
  return {items:items.slice(0,24),offers:offers.slice(0,24),hasMoreItems:items.length>24,hasMoreOffers:offers.length>24,itemPage:ip,offerPage:op,photoCard:card?photoDataURL(card.image_b64):null,photoCardLegacy:!!card&&((card.photo_kind||'legacy')==='legacy'),photoCover:cover?photoDataURL(cover.image_b64):null,photoCoverLegacy:!!cover&&((cover.photo_kind||'legacy')==='legacy'),availabilityText:availability?.[0]&&Date.parse(availability[0].expires_at)>Date.now()?availabilityText12(availability[0]):'',extrasState:'ready'};
 };
 return {state:'ready',business:businesses[0],items:[],offers:[],hasMoreItems:false,hasMoreOffers:false,itemPage:ip,offerPage:op,photoCover:null,photoCoverLegacy:false,availabilityText:'',extrasState:'loading',loadExtras};
};
// Restore the approved loyalty workflow on the React-owned store.
window.nargisStoreLoyalty=async function(id){
 if(!validId(id)||demoOn())return {state:'unavailable'};
 const programs=await api.rest('loyalty_programs',{select:'id,reward,target',business_id:'eq.'+id,status:'eq.approved',limit:'1'});
 const program=programs[0];if(!program||!validId(program.id))return {state:'unavailable'};
 const u=await api.user();
 if(!u)return {state:'signed-out',program};
 const members=await api.rest('loyalty_members',{select:'id,balance',program_id:'eq.'+program.id,resident_id:'eq.'+u.id,limit:'1'});
 return {state:members.length?'joined':'eligible',program,member:members[0]||null};
};
window.nargisJoinStoreLoyalty=async function(id){
 if(!validId(id)||demoOn())throw Error('النشاط غير متاح.');
 if(!api.hasSession()){storage.set('nargis-auth-intent13','#store/'+id);location.hash='account';return 'signed-out';}
 const data=await window.nargisStoreLoyalty(id);
 if(data.state==='joined')return 'joined';
 if(data.state!=='eligible')throw Error('برنامج الولاء غير متاح.');
 try{await write05('loyalty_members',{program_id:data.program.id});}
 catch(e){if(e.status!==409)throw e;const latest=await window.nargisStoreLoyalty(id);if(latest.state!=='joined')throw e;}
 return 'joined';
};
window.nargisRecordStoreInteraction=(id,event)=>record05(id,event);
const businessSocialHosts={facebook:['facebook.com','fb.com'],instagram:['instagram.com'],tiktok:['tiktok.com'],youtube:['youtube.com','youtu.be'],whatsapp_group:['chat.whatsapp.com']};
const BUSINESS_FORM_REFERENCE_TTL_MS=5*60*1000;
let businessFormReferenceCache=null;
let businessFormReferencePromise=null;
async function loadBusinessFormReferences(){
 if(businessFormReferenceCache&&Date.now()-businessFormReferenceCache.at<BUSINESS_FORM_REFERENCE_TTL_MS)return businessFormReferenceCache.value;
 if(!businessFormReferencePromise){
  businessFormReferencePromise=Promise.all([
   api.rest('app_sections',{select:'id,name,sort_order',is_enabled:'eq.true',order:'sort_order.asc,id.asc',limit:'100'}),
   api.rest('categories',{select:'id,name,business_enabled',business_enabled:'eq.true',order:'name.asc',limit:'100'}),
   api.rest('business_subcategories',{select:'id,name,category_id,enabled',order:'name.asc,id.asc',limit:'1000'}),
   api.rest('business_subcategory_directory_sections',{select:'subcategory_id,section_id',limit:'1000'})
  ]).then(([directorySections,categoryRows,specialties,directoryMap])=>{
   const value={directorySections,categoryRows,specialties,directoryMap};
   businessFormReferenceCache={at:Date.now(),value};return value;
  }).finally(()=>{businessFormReferencePromise=null;});
 }
 return businessFormReferencePromise;
}
const merchantMetricsCache=new Map();
const businessManageFeedCache=new Map();
(()=>{
 window.addEventListener('nargis-data-cache-invalidated',()=>{businessFormReferenceCache=null;merchantMetricsCache.clear();businessManageFeedCache.clear();});
 window.addEventListener('nargis-auth-changed',()=>{merchantMetricsCache.clear();businessManageFeedCache.clear();});
})();
function normalizeBusinessSocialLinks(value){
 const source=value&&typeof value==='object'&&!Array.isArray(value)?value:{},result={};
 for(const key of ['facebook','instagram','tiktok','youtube','website','whatsapp_group']){
  const raw=String(source[key]||'').trim();if(!raw)continue;
  if(raw.length>300)throw Error('رابط '+key+' أطول من المسموح.');
  let url;try{url=new URL(raw)}catch{throw Error('أدخل رابطًا كاملًا وصحيحًا لحساب '+key+'.');}
  if(url.protocol!=='https:'||url.username||url.password)throw Error('استخدم رابط HTTPS آمنًا لحساب '+key+'.');
  if(key==='whatsapp_group'){if(url.hostname!=='chat.whatsapp.com')throw Error('استخدم رابط دعوة جروب واتساب الرسمي من chat.whatsapp.com.');}else if(key!=='website'&&!businessSocialHosts[key].some(host=>url.hostname===host||url.hostname.endsWith('.'+host)))throw Error('الرابط لا يطابق منصة '+key+'.');
  result[key]=url.href;
 }
 const whatsappPhone=String(source.whatsapp_phone||'').replace(/\D/g,'');
 if(whatsappPhone){if(!/^01[0125][0-9]{8}$/.test(whatsappPhone))throw Error('أدخل رقم واتساب مصري صحيحًا.');result.whatsapp_phone=whatsappPhone;}
 return result;
}
window.nargisBusinessFormData=async function(id='',{signal,submissionId=''}={}){
 const user=await api.user();if(!user)return {state:'signed-out'};if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});
 const [profile,references,mallOptions]=await Promise.all([
  api.rest('profiles',{select:'display_name,contact_phone,area_id,building_number',id:'eq.'+user.id,limit:'1'},{signal}),
  loadBusinessFormReferences(),
  api.rpc('mall_directory_options_v1',{}, {signal}).catch(error=>{if(signal?.aborted||error?.name==='AbortError'||error?.code==='NARGIS_ABORTED')throw error;return [];})
 ]);
 if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});if(!profileComplete02(profile[0],'business'))return {state:'profile-required'};
 let moderationSubmission=null;
 if(submissionId){if(!validId(submissionId))return {state:'error'};const submissions=await api.rest('moderation_submissions_v1',{select:'id,group_id,entity_type,entity_id,business_id,owner_id,status,proposed_data,proposed_photos,rejection_reason',id:'eq.'+submissionId,owner_id:'eq.'+user.id,limit:'1'},{signal});if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});moderationSubmission=submissions[0];if(!moderationSubmission||moderationSubmission.entity_type!=='businesses'||moderationSubmission.status!=='rejected')return {state:'unavailable'};}
 let moderationHistory=[];
 if(moderationSubmission){
  moderationHistory=await api.rest('moderation_submissions_v1',{select:'id,attempt_no,status,rejection_reason,submitted_at,decided_at',group_id:'eq.'+moderationSubmission.group_id,owner_id:'eq.'+user.id,order:'attempt_no.asc',limit:'100'},{signal,forceRefresh:true}).catch(error=>{if(signal?.aborted)throw error;return [];});
  if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});
 }
 const allowed=new Set(['shops','grocery','food','beauty','services','home_services','homebiz','delivery','health','education','games','car_services']);
 const {directorySections,categoryRows,specialties,directoryMap}=references;
 const activeIds=new Set(directorySections.map(x=>x.id)),businessTypes=categoryRows.filter(row=>allowed.has(row.id)&&activeIds.has(row.id)).map(row=>[row.id,row.name]),modes={...serviceModes12};
 let business={name:'',category_id:'shops',subcategory_id:'',area_id:region.value==='n2'?'n2':'n1',description:'',public_location:'',hours_text:'',service_mode:'contact',public_phone:String(profile[0]?.contact_phone||''),social_links:{facebook:'',instagram:'',tiktok:'',youtube:'',website:'',whatsapp_group:'',whatsapp_phone:''},contact_consent:false,directory_section_ids:['shops'],mall_place_id:null};
 if(id){if(!validId(id))return {state:'error'};const rows=await api.rest('businesses',{select:'id,name,category_id,subcategory_id,area_id,description,public_location,hours_text,service_mode,public_phone,social_links,mall_place_id,status,review_reason,deleted_at',id:'eq.'+id,owner_id:'eq.'+user.id,limit:'1'},{signal});if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});if(!rows.length||rows[0].status==='suspended'||rows[0].deleted_at)return {state:'error'};business={...business,...rows[0],contact_consent:true};const [memberships,complianceRows,photoRows]=await Promise.all([api.rpc('get_business_directory_sections',{p_business_id:id},{signal}),api.rpc('get_my_business_compliance_v1',{}, {signal}).catch(error=>{if(signal?.aborted||error?.name==='AbortError'||error?.code==='NARGIS_ABORTED')throw error;return []; }),api.rest('entity_photos',{select:'photo_kind,image_b64,status,created_at',business_id:'eq.'+id,photo_kind:'in.(card,cover)',status:'eq.approved',order:'created_at.desc,id.desc',limit:'10'},{signal})]);if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});business.directory_section_ids=(memberships||[]).map(row=>row.section_id).filter(sectionId=>activeIds.has(sectionId));const compliance=(Array.isArray(complianceRows)?complianceRows:[]).find(row=>String(row.business_id)===String(id));business.complianceIssues=Array.isArray(compliance?.issue_codes)?compliance.issue_codes:[];business.activity_photos={};for(const photo of photoRows||[]){if(['card','cover'].includes(photo.photo_kind)&&!business.activity_photos[photo.photo_kind]){const src=photoDataURL(photo.image_b64);if(src)business.activity_photos[photo.photo_kind]={src};}}if(business.complianceIssues.includes('category_inactive')){business.category_id=businessTypes[0]?.[0]||'';business.directory_section_ids=business.category_id?[business.category_id]:[];business.subcategory_id='';}else if(business.complianceIssues.includes('specialty_missing_or_inactive'))business.subcategory_id='';}
 else if(moderationSubmission){business={...business,...moderationSubmission.proposed_data,contact_consent:true,moderation_group_id:moderationSubmission.group_id,moderation_submission_id:moderationSubmission.id,moderation_entity_id:moderationSubmission.entity_id||null,moderation_business_id:moderationSubmission.business_id||null,moderation_history:moderationHistory,moderation_photos:moderationSubmission.proposed_photos||{},review_reason:moderationSubmission.rejection_reason||''};business.activity_photos={};for(const [kind,value] of Object.entries(business.moderation_photos||{})){if(['cover','card'].includes(kind)){const src=photoDataURL(value);if(src)business.activity_photos[kind]={src};}}}
 else{const draft=storage.get('nargis-preview-draft',{});if(draft&&typeof draft==='object')business={...business,name:typeof draft.name==='string'?draft.name.slice(0,40):'',description:typeof draft.description==='string'?draft.description.slice(0,500):'',category_id:allowed.has(draft.category_id)?draft.category_id:'shops',area_id:['n1','n2'].includes(draft.area_id)?draft.area_id:business.area_id};}
 if(!id&&!businessTypes.some(row=>row[0]===business.category_id)){business.category_id=businessTypes[0]?.[0]||'';business.directory_section_ids=business.category_id?[business.category_id]:[];}
 if(id&&business.category_id&&!businessTypes.some(row=>row[0]===business.category_id))businessTypes.push([business.category_id,catName(business.category_id)]);
 if(activeIds.has(business.category_id)&&!business.directory_section_ids.includes(business.category_id))business.directory_section_ids.push(business.category_id);
 if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});
 return {state:'ready',categories:businessTypes,directorySections,directoryMap,modes,mallOptions:Array.isArray(mallOptions)?mallOptions:[],specialties:specialties.filter(row=>row.enabled||row.id===business.subcategory_id),business};
};
window.nargisBusinessNameAvailable=async function(name,id=''){
 const value=String(name||'').trim();if(value.length<2)return true;
 try{
  const available=await api.rpc('check_business_name_available_v1',{p_name:value,p_exclude_business_id:id||null});
  if(typeof available!=='boolean')throw Object.assign(new Error('استجابة غير صالحة للتحقق من اسم النشاط.'),{code:'NARGIS_NAME_GUARD_INVALID_RESPONSE'});
  return available;
 }catch(error){
  // The UI can render before the separately approved database migration.
  // The save path fails closed until this RPC and its database trigger are installed.
  if(error?.code==='PGRST202'||error?.code==='42883')return null;
  throw error;
 }
};
window.nargisSaveBusiness=async function(id,form){
 const user=await api.user();if(!user)throw Error('سجّل الدخول قبل إرسال النشاط.');
 const profile=await api.rest('profiles',{select:'display_name,contact_phone,area_id,building_number',id:'eq.'+user.id,limit:'1'});
 if(!profileComplete02(profile[0],'business'))throw Error('كمّل بيانات حسابك أولًا.');
 const categories=new Set(['shops','grocery','food','beauty','services','home_services','homebiz','delivery','health','education','games','car_services']),phone=String(form.public_phone||'');
 if(!/^01[0125][0-9]{8}$/.test(phone))throw Error('أدخل رقم هاتف مصري صحيحًا.');
 if(!categories.has(form.category_id)||!['n1','n2'].includes(form.area_id)||!Object.hasOwn(serviceModes12,form.service_mode))throw Error('اختر تصنيفًا ومنطقة وطريقة خدمة صحيحة.');
 if(form.contact_consent!==true)throw Error('وافق على ظهور رقم التواصل للجمهور قبل إرسال النشاط.');
 const payload={name:String(form.name||'').trim(),category_id:form.category_id,subcategory_id:form.subcategory_id||null,area_id:form.area_id,description:String(form.description||'').trim(),public_location:String(form.public_location||'').trim()||null,hours_text:String(form.hours_text||'').trim()||null,service_mode:Object.hasOwn(serviceModes12,form.service_mode)?form.service_mode:'contact',public_phone:phone,social_links:normalizeBusinessSocialLinks(form.social_links),mall_place_id:form.mall_place_id||null,contact_consent:form.contact_consent===true};
 if(payload.name.length<2||payload.name.length>40||payload.description.length<5||payload.description.length>500)throw Error('راجع اسم النشاط والوصف.');
 const targetId=id||form.moderation_entity_id||'';const targetBusinessId=id||form.moderation_business_id||'';const editing=Boolean(targetId);if(editing&&!validId(targetId))throw Error('بيانات النشاط غير مكتملة. أعد فتح النشاط وحاول مرة أخرى.');
 if(!payload.subcategory_id)throw Error('اختار التخصص الدقيق قبل إرسال النشاط.');
 if(payload.mall_place_id&&!validId(payload.mall_place_id))throw Error('اختار مولًا معتمدًا من القائمة أو اترك الحقل بدون اختيار.');
 if(payload.mall_place_id){const mallOptions=await api.rpc('mall_directory_options_v1',{});if(!Array.isArray(mallOptions)||!mallOptions.some(m=>m.id===payload.mall_place_id))throw Error('المول المختار لم يعد متاحًا. حدّث القائمة واختر مولًا معتمدًا.');}
 const unchangedName=editing&&String(form.original_name||'').trim()===payload.name;
 if(unchangedName&&Array.isArray(form.compliance_issues)&&form.compliance_issues.includes('duplicate_name')){const duplicate=new Error('اسم النشاط ده مكرر. لازم تختار اسمًا مختلفًا قبل حفظ التعديلات.');duplicate.code='NARGIS_DUPLICATE_BUSINESS_NAME';throw duplicate;}
 if(!unchangedName){let nameAvailable=null;try{nameAvailable=await window.nargisBusinessNameAvailable(payload.name,editing?targetId:'');}catch(error){const unavailable=new Error('التحقق من تكرار أسماء الأنشطة غير متاح حاليًا. لم نرسل النشاط حفاظًا على عدم تكراره.');unavailable.code='NARGIS_NAME_GUARD_NOT_READY';unavailable.cause=error;throw unavailable;}
 if(nameAvailable===null){const unavailable=new Error('ميزة منع تكرار الأنشطة لم تُفعّل في قاعدة البيانات بعد. لن نرسل نشاطًا جديدًا قبل تفعيل الحماية.');unavailable.code='NARGIS_NAME_GUARD_NOT_READY';throw unavailable;}
 if(nameAvailable===false){const duplicate=new Error('اسم النشاط مسجل بالفعل. لو ده نشاطك، اطلب مراجعة ملكيته بدل إنشاء نسخة ثانية؛ ولو فرع مختلف أضف اسم الفرع أو المنطقة.');duplicate.code='NARGIS_DUPLICATE_BUSINESS_NAME';throw duplicate;}}
 const matches=await api.rest('business_subcategories',{select:'id',id:'eq.'+payload.subcategory_id,category_id:'eq.'+payload.category_id,enabled:'eq.true',limit:'1'});
 if(!matches.length)throw Error('التخصص غير متاح لهذا التصنيف. اختر تخصصًا آخر.');
 const [activeSections,mappedSections]=await Promise.all([api.rest('app_sections',{select:'id',is_enabled:'eq.true',limit:'100'}),api.rest('business_subcategory_directory_sections',{select:'section_id',subcategory_id:'eq.'+payload.subcategory_id,limit:'10'})]);
 const activeIds=new Set(activeSections.map(x=>x.id));
 payload.directory_section_ids=[...new Set([payload.category_id,...mappedSections.map(x=>x.section_id)])].filter(x=>activeIds.has(x)).slice(0,3);
 const photos={...(form.moderation_photos||{})};for(const kind of ['cover','card'])if(form.photos?.[kind])photos[kind]=form.photos[kind];
 const result=await window.nargisSubmitModerationV1('businesses',targetId||null,targetBusinessId||null,payload,{...(form.moderation_photos||{}),...photos},form.moderation_group_id||null);
 if(!editing&&!form.moderation_group_id){try{storage.set('nargis-preview-draft',{});}catch{}}
 return {...result,status:result.status,review_status:result.status};
};

window.nargisMerchantTermsStatus=async function({signal}={}){
 const raw=await api.rpc('merchant_terms_status_v1',{}, {signal,timeoutMs:10000,diagnosticScope:'merchant-terms-status'});
 const value=Array.isArray(raw)?raw[0]:raw;
 if(!value||!['required','accepted'].includes(value.state)||typeof value.version!=='string'||!Array.isArray(value.terms)||value.terms.length<1)throw Error('تعذر التحقق من موافقة شروط التجار.');
 return value;
};
window.nargisAcceptMerchantTerms=async function(version){
 if(typeof version!=='string'||!version.trim())throw Error('نسخة الشروط غير صالحة.');
 const raw=await api.rpc('accept_business_terms_v1',{p_version:version},{timeoutMs:12000,diagnosticScope:'merchant-terms-acceptance'});
 const value=Array.isArray(raw)?raw[0]:raw;
 if(value?.state!=='accepted'||value.version!==version||!value.accepted_at)throw Error('لم يؤكد الخادم تسجيل الموافقة.');
 window.dispatchEvent(new Event('nargis-merchant-terms-updated'));
 return value;
};
window.nargisMallSuggestionSubmit=async function(name,address='',details=''){
 const value=String(name||'').trim();if(value.length<2||value.length>120)throw Error('اكتب اسم المول بشكل صحيح.');
 const result=await api.rpc('mall_suggestion_submit_v1',{p_name:value,p_address:String(address||'').trim()||null,p_details:String(details||'').slice(0,600)},{timeoutMs:12000,diagnosticScope:'mall-suggestion'});
 const data=Array.isArray(result)?result[0]:result;if(!data||!['submitted','already_exists'].includes(data.state))throw Error('لم يؤكد الخادم استلام اقتراح المول.');return data;
};
window.nargisSoftDeleteBusiness=async function(id){
 if(!validId(id))throw Error('بيانات النشاط غير مكتملة. أعد فتح النشاط وحاول مرة أخرى.');
 const user=await api.user();if(!user)throw Error('سجّل الدخول أولًا.');
 const result=await api.rpc('merchant_soft_delete_business',{p_business_id:id});
 if(result!==true&&result?.success!==true)throw Error('تعذر إخفاء النشاط. تأكد من ملكيته وحاول مرة أخرى.');
 window.dispatchEvent(new Event('nargis-data-cache-invalidated'));return true;
};
window.nargisRestoreBusiness=async function(id){
 if(!validId(id))throw Error('بيانات النشاط غير مكتملة. أعد فتح النشاط وحاول مرة أخرى.');
 const user=await api.user();if(!user)throw Error('سجّل الدخول أولًا.');
 const result=await api.rpc('merchant_restore_business',{p_business_id:id});
 if(result!==true&&result?.success!==true)throw Error('تعذر إعادة النشاط. تأكد من ملكيته وحاول مرة أخرى.');
 window.dispatchEvent(new Event('nargis-data-cache-invalidated'));return true;
};
window.nargisBusinessManageFeed=async function(id,{signal}={}){
 const ensureActive=()=>{if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}};
 ensureActive();
 const user=await api.user();ensureActive();if(!user)return {state:'signed-out'};if(!validId(id))return {state:'unavailable'};
 const cacheKey=user.id+'|'+id,cached=businessManageFeedCache.get(cacheKey);
 if(cached&&Date.now()-cached.at<20000)return cached.value;
 const businesses=await api.rest('businesses',{select:'id,name,description,status,category_id,area_id,paused,deleted_at,social_links',id:'eq.'+id,owner_id:'eq.'+user.id,limit:'1'},{signal});ensureActive();if(!businesses.length)return {state:'unavailable'};
 const [items,offers]=await Promise.all([api.rest('catalog_items',{select:'id,business_id,kind,name,description,price,available,status,created_at,review_reason,review_reason_code',business_id:'eq.'+id,merchant_deleted_at:'is.null',admin_deleted_at:'is.null',order:'created_at.desc,id.desc',limit:'25'},{signal}),api.rest('offers',{select:'id,business_id,title,description,price,old_price,starts_at,ends_at,status,merchant_enabled,until_sold_out,merchant_deleted_at,created_at,review_reason',business_id:'eq.'+id,merchant_deleted_at:'is.null',order:'created_at.desc,id.desc',limit:'25'},{signal})]);
 ensureActive();
 const value={state:'ready',business:businesses[0],items,offers};businessManageFeedCache.set(cacheKey,{at:Date.now(),value});return value;
};
window.nargisBusinessQualityFeed=async function(id,{signal}={}){
 if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}
 if(!validId(id))throw Error('نشاط غير صالح');
 const user=await api.user();if(!user)throw Error('سجّل الدخول أولًا.');
 const runCheck=()=>api.rpc('get_my_business_compliance_v1',{}, {timeoutMs:10000,diagnosticScope:'business-activity-quality',signal});
 let rows;
 try{rows=await runCheck();}
 catch(error){
  const transient=error?.status===0||error?.code==='FETCH_ERROR'||error instanceof TypeError||/network|fetch|timeout|load failed/i.test(String(error?.message||''));
  if(!transient||signal?.aborted)throw error;
  await new Promise((resolve,reject)=>{
   const onAbort=()=>{clearTimeout(timer);reject(Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'}));};
   const timer=setTimeout(()=>{signal?.removeEventListener('abort',onAbort);resolve();},650);
   if(signal?.aborted)onAbort();else signal?.addEventListener('abort',onAbort,{once:true});
  });
  rows=await runCheck();
 }
 if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}
 const row=(Array.isArray(rows)?rows:[]).find(item=>String(item.business_id)===String(id));
 return {state:'ready',issues:Array.isArray(row?.issue_codes)?row.issue_codes:[]};
};
window.nargisBusinessMetrics=async function(id,{signal}={}){
 const ensureActive=()=>{if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}};
 ensureActive();if(!validId(id))throw Error('نشاط غير صالح');
 const cached=merchantMetricsCache.get(id);if(cached&&Date.now()-cached.at<30000)return cached.rows;
 const rows=await api.rpc('merchant_metrics',{p_business:id},{...(signal?{signal}:{})});
 ensureActive();merchantMetricsCache.set(id,{at:Date.now(),rows});return rows;
};
window.nargisBusinessItemFormData=async function(type,businessId,itemId='',{signal}={}){
 const ensureActive=()=>{if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}};
 ensureActive();
 const user=await api.user();ensureActive();if(!user)return {state:'signed-out'};if(!['catalog_items','offers'].includes(type)||!validId(businessId)||(itemId&&!validId(itemId)))return {state:'unavailable'};
 const businesses=await api.rest('businesses',{select:'id,name,status,owner_id,deleted_at',id:'eq.'+businessId,owner_id:'eq.'+user.id,limit:'1'},{signal});ensureActive();const business=businesses[0];if(!business||business.status!=='approved'||business.deleted_at)return {state:'unavailable'};
 const fresh=type==='offers'?{title:'',description:'',price:'',old_price:'',starts_at:new Date().toISOString(),ends_at:new Date(Date.now()+86400000).toISOString()}:{name:'',kind:'product',description:'',price:'',available:true};let item=fresh;
 if(itemId){const fields=type==='offers'?'id,business_id,title,description,price,old_price,starts_at,ends_at,status,merchant_enabled,until_sold_out,merchant_deleted_at,created_at':'id,business_id,kind,name,description,price,available,status,created_at,review_reason,review_reason_code,admin_deleted_at';const rows=await api.rest(type,{select:fields,id:'eq.'+itemId,business_id:'eq.'+businessId,...(type==='catalog_items'?{merchant_deleted_at:'is.null',admin_deleted_at:'is.null'}:{}),limit:'1'},{signal});ensureActive();if(!rows.length||rows[0].status==='suspended'||(type==='offers'&&rows[0].merchant_deleted_at))return {state:'unavailable'};item=rows[0];}
 ensureActive();
 return {state:'ready',business,item};
};
window.nargisSaveBusinessItem=async function(type,businessId,itemId,form,photos={}){
 const itemLabel=type==='offers'?'العرض':'المنتج أو الخدمة';
 const user=await api.user();if(!user)throw Error('سجّل الدخول قبل الحفظ.');
 if(!['catalog_items','offers'].includes(type)||!validId(businessId)||(itemId&&!validId(itemId)))throw Error('بيانات '+itemLabel+' غير صالحة.');
 const businesses=await api.rest('businesses',{select:'id,status,deleted_at',id:'eq.'+businessId,owner_id:'eq.'+user.id,limit:'1'});
 if(!businesses[0]||businesses[0].status!=='approved'||businesses[0].deleted_at)throw Error('اعتماد النشاط وظهوره مطلوب قبل إضافة المنتجات أو الخدمات.');
 const editing=Boolean(itemId);
 if(editing){const rows=await api.rest(type,{select:'id,status'+(type==='catalog_items'?',merchant_deleted_at,admin_deleted_at':''),id:'eq.'+itemId,business_id:'eq.'+businessId,...(type==='catalog_items'?{merchant_deleted_at:'is.null',admin_deleted_at:'is.null'}:{}),limit:'1'});const prior=rows[0];if(!prior||prior.status==='suspended')throw Error(itemLabel+' غير متاح للتعديل.');}
 let payload;
 if(type==='offers'){
  const title=String(form.title||'').trim(),description=String(form.description||'').trim(),price=Number(form.price),oldPrice=form.old_price===''||form.old_price==null?null:Number(form.old_price),start=new Date(form.starts_at),untilSoldOut=form.until_sold_out===true,end=form.ends_at?new Date(form.ends_at):null;
  if(title.length<2||title.length>50||description.length<5||description.length>140||form.price==null||String(form.price).trim()===''||!Number.isFinite(price)||price<0||price>9999999999)throw Error('راجع اسم العرض والوصف والسعر.');
  if(oldPrice!==null&&(!Number.isFinite(oldPrice)||oldPrice<=price||oldPrice>9999999999))throw Error('السعر السابق يجب أن يكون أعلى من سعر العرض.');
  if(Number.isNaN(+start)||(!untilSoldOut&&(!end||Number.isNaN(+end)||end<=start)))throw Error('نهاية العرض يجب أن تكون بعد بدايته، أو اختر «حتى نفاد الكمية».');
  payload={title,description,price,old_price:oldPrice,starts_at:start.toISOString(),ends_at:untilSoldOut?null:end.toISOString(),until_sold_out:untilSoldOut};
 }else{
  const name=String(form.name||'').trim(),description=String(form.description||'').trim(),price=form.price===''||form.price==null?null:Number(form.price);
  if(name.length<2||name.length>100||description.length>500||(price!==null&&(!Number.isFinite(price)||price<0||price>9999999999))||!['product','menu','service'].includes(form.kind))throw Error('راجع اسم '+itemLabel+' والوصف والسعر والتصنيف.');
  payload={name,kind:form.kind,description,price,available:form.available!==false};
 }
 return window.nargisSubmitModerationV1(type,itemId||null,businessId,payload,photos);
};

window.nargisDeleteBusinessPermanentlyV1=async function({businessId,confirmationName,reason='',expectedRevision=null}={}){
 if(!validId(businessId)||typeof confirmationName!=='string'||!confirmationName.trim()||demoOn()||!api.hasSession())throw Error('سجّل الدخول إلى حساب صاحب النشاط أولًا.');
 const user=await api.user();if(!user)throw Error('انتهت جلسة الدخول. سجّل الدخول مرة أخرى.');
 const raw=await api.rpc('delete_business_permanently_v1',{
  p_business_id:businessId,p_confirmation_name:confirmationName.trim(),
  p_reason:typeof reason==='string'&&reason.trim()?reason.trim():null,
  p_expected_revision:Number.isSafeInteger(Number(expectedRevision))&&expectedRevision!==null?Number(expectedRevision):null
 },{timeoutMs:20000,diagnosticScope:'business-permanent-delete'});
 const data=Array.isArray(raw)?raw[0]:raw;
 if(!data||!['deleted','not_found','unauthorized','name_mismatch','stale','protected_owner','blocked_trial_award','blocked_pending_ads','blocked_pending_payment','blocked_linked_ad_request','blocked_pending_booking','blocked_dependency','reason_required'].includes(data.state))throw Error('لم يؤكد الخادم نتيجة الحذف النهائي.');
 if(data.state==='deleted'&&typeof CustomEvent==='function'&&typeof window.dispatchEvent==='function'){
  for(const endpoint of ['/rest/v1/businesses','/rest/v1/business_directory_sections','/rest/v1/catalog_items','/rest/v1/offers','/rest/v1/entity_photos','/rest/v1/listing_photos_v5'])window.dispatchEvent(new CustomEvent('nargis-data-cache-invalidated',{detail:{endpoint}}));
 }
 return data;
};

// Smart navigation and bounded advertising; all writes remain subject to database RLS.
window.nargisMerchantSubmissionData=async function(submissionId,{signal}={}){
 if(!validId(submissionId))return {state:'unavailable'};
 const user=await api.user();if(!user)return {state:'signed-out'};
 const rows=await api.rest('moderation_submissions_v1',{select:'id,group_id,attempt_no,entity_type,entity_id,business_id,owner_id,status,proposed_data,proposed_photos,rejection_reason,submitted_at',id:'eq.'+submissionId,owner_id:'eq.'+user.id,limit:'1'},{signal,forceRefresh:true});
 if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});
 if(!rows.length)return {state:'unavailable'};
 const row=rows[0];
 const history=await api.rest('moderation_submissions_v1',{select:'id,attempt_no,status,rejection_reason,submitted_at,decided_at',group_id:'eq.'+row.group_id,owner_id:'eq.'+user.id,order:'attempt_no.asc',limit:'100'},{signal,forceRefresh:true}).catch(error=>{if(signal?.aborted)throw error;return [];});
 return {state:'ready',row,history:Array.isArray(history)?history:[]};
};
window.nargisResubmitModerationV1=async function(submissionId,proposedData,photos={}){
 if(!validId(submissionId))throw Error('طلب المراجعة غير صالح.');
 const user=await api.user();if(!user)throw Error('سجّل الدخول قبل إعادة الإرسال.');
 const rows=await api.rest('moderation_submissions_v1',{select:'id,group_id,entity_type,entity_id,business_id,status,owner_id',id:'eq.'+submissionId,owner_id:'eq.'+user.id,status:'eq.rejected',limit:'1'},{forceRefresh:true});
 const row=rows[0];if(!row)throw Error('يمكن تعديل الطلب بعد رفضه فقط. حدّث الصفحة وتأكد من حالته.');
 return window.nargisSubmitModerationV1(row.entity_type,row.entity_id,row.business_id,proposedData,photos,row.group_id);
};
window.nargisSubmitModerationV1=async function(entityType,entityId,businessId,proposedData,photos={},groupId=null) {
 if(demoOn()||!api.hasSession())throw Error('سجّل الدخول قبل إرسال التعديلات.');
 const user=await api.user();if(!user)throw Error('انتهت جلسة الدخول. سجّل الدخول مرة أخرى.');
 const normalized={};
 for(const [kind,value] of Object.entries(photos||{})){
  if(value==null||value==='')continue;
  const raw=String(value).replace(/^data:image\/(?:jpeg|webp);base64,/,'');
  if(!photoDataURL(raw))throw Error('صيغة الصورة غير صالحة.');
  normalized[kind]=raw;
 }
 const raw=await api.rpc('submit_moderation_submission_v1',{
  p_entity_type:entityType,p_entity_id:entityId||null,p_business_id:businessId||null,p_group_id:groupId||null,
  p_proposed_data:proposedData,p_proposed_photos:normalized
 },{timeoutMs:20000,diagnosticScope:'unified-moderation-submit'});
 const result=Array.isArray(raw)?raw[0]:raw;
 if(!result?.submission_id||!['pending','approved','rejected'].includes(result.status))throw Error('تعذر تأكيد استلام طلب المراجعة.');
 if(result.status==='approved')window.dispatchEvent(new Event('nargis-data-cache-invalidated'));
 return {...result,id:result.entity_id||null};
};
window.nargisAdminModerationQueueV1=async function({signal,offset=0}={}) {
 if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});
 const user=await api.user();if(!user)return {state:'signed-out'};
 const admins=await api.rest('admin_members',{select:'user_id',user_id:'eq.'+user.id,limit:'1'},{signal});
 if(!admins.length)return {state:'unauthorized'};
 const safeOffset=Number.isSafeInteger(Number(offset))?Math.max(0,Math.min(100000,Number(offset))):0;
 const rows=await api.rest('moderation_submissions_v1',{select:'id,group_id,attempt_no,entity_type,entity_id,business_id,owner_id,status,proposed_data,proposed_photos,previous_data,previous_photos,auto_review_status,auto_review_reason,rejection_reason,submitted_at,decided_at,decided_by',status:'eq.pending',order:'submitted_at.asc,id.asc',limit:'50',offset:String(safeOffset)},{signal,forceRefresh:true});
 if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});
 return {state:'ready',rows:Array.isArray(rows)?rows:[],hasMore:Array.isArray(rows)&&rows.length===50,offset:safeOffset};
};
window.nargisAdminModerationHistoryV1=async function(groupId,{signal}={}){
 if(!validId(groupId))throw Error('سجل المحاولات غير صالح.');
 const user=await api.user();if(!user)return {state:'signed-out'};
 const admins=await api.rest('admin_members',{select:'user_id',user_id:'eq.'+user.id,limit:'1'},{signal});
 if(!admins.length)return {state:'unauthorized'};
 const rows=await api.rest('moderation_submissions_v1',{select:'id,attempt_no,status,rejection_reason,submitted_at,decided_at,decided_by',group_id:'eq.'+groupId,order:'attempt_no.asc',limit:'100'},{signal,forceRefresh:true});
 return Array.isArray(rows)?rows:[];
};
window.nargisDecideModerationV1=async function(submissionId,decision,rejectionReason='') {
 if(!validId(submissionId)||!['approve','reject'].includes(decision))throw Error('قرار المراجعة غير صالح.');
 if(decision==='reject'&&!String(rejectionReason||'').trim())throw Error('سبب الرفض مطلوب.');
 const raw=await api.rpc('decide_moderation_submission_v1',{
  p_submission_id:submissionId,p_decision:decision,p_rejection_reason:decision==='reject'?String(rejectionReason).trim():null
 },{timeoutMs:20000,diagnosticScope:'unified-moderation-decision'});
 const result=Array.isArray(raw)?raw[0]:raw;
 if(result?.status!==(decision==='approve'?'approved':'rejected'))throw Error('لم يؤكد الخادم تنفيذ القرار.');
 window.dispatchEvent(new Event('nargis-data-cache-invalidated'));
 return result;
};

window.nargisListingData=async function(kind,id,{signal}={}){
 if(!validId(id)||!['product','offer'].includes(kind))return null;
 const ensureActive=()=>{if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}};
 ensureActive();
 const table=kind==='offer'?'offers':'catalog_items',p=queryParams(table,{area:'all'});
 p.id='eq.'+id;p.status='eq.approved';p['businesses.status']='eq.approved';p['businesses.paused']='eq.false';p['businesses.deleted_at']='is.null';p['businesses.mall_place_id']='is.null';p.limit='1';
 const [row]=await api.rest(table,p,{signal});
 ensureActive();
 return row||null;
};
window.nargisAdsRead=async function(admin=false,{signal}={}){if(signal?.aborted){const e=new Error('Request cancelled');e.name='AbortError';e.code='NARGIS_ABORTED';throw e;}if(admin){const u=await api.user();if(signal?.aborted){const e=new Error('Request cancelled');e.name='AbortError';e.code='NARGIS_ABORTED';throw e;}if(!u)return {state:'signed-out'};const a=await api.rest('admin_members',{select:'user_id',user_id:'eq.'+u.id,limit:'1'},{signal});if(signal?.aborted){const e=new Error('Request cancelled');e.name='AbortError';e.code='NARGIS_ABORTED';throw e;}if(!a.length)return {state:'unauthorized'};}const p={select:'slot,title,media_type,target_kind,target_value,enabled,starts_at,ends_at',order:'slot.asc',limit:'3'};if(!admin){const now=new Date().toISOString();p.enabled='eq.true';p.starts_at='lte.'+now;p.ends_at='gt.'+now;}const rows=await api.rest('home_ad_slots',p,{signal});if(signal?.aborted){const e=new Error('Request cancelled');e.name='AbortError';e.code='NARGIS_ABORTED';throw e;}return {state:'ready',rows};};
window.nargisAdMedia=async function(slot,admin=false,{signal}={}){if(![1,2,3].includes(Number(slot)))return null;const p={select:'media_type,media_b64',slot:'eq.'+slot,limit:'1'};if(!admin){const now=new Date().toISOString();p.enabled='eq.true';p.starts_at='lte.'+now;p.ends_at='gt.'+now;}const [row]=await api.rest('home_ad_slots',p,{signal});if(signal?.aborted){const e=new Error('Request cancelled');e.name='AbortError';e.code='NARGIS_ABORTED';throw e;}return row||null;};
window.nargisAdTargets=async function(kind,{signal}={}){const ensureActive=()=>{if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}};ensureActive();if(!['business','product','offer','post'].includes(kind))return [];const table={business:'businesses',product:'catalog_items',offer:'offers',post:'community_posts'}[kind];const p=kind==='post'?{select:'id,title',status:'eq.approved',closed:'eq.false',expires_at:'gt.'+new Date().toISOString()}:queryParams(table,{area:'all'});p.limit='100';const rows=await api.rest(table,p,{signal});ensureActive();return rows.map(x=>({id:x.id,label:x.title||x.name}));};
window.nargisAdSave=async function(slot,row){const u=await api.user();if(!u)throw Error('سجّل الدخول');const admins=await api.rest('admin_members',{select:'user_id',user_id:'eq.'+u.id,limit:'1'});if(!admins.length||![1,2,3].includes(Number(slot)))throw Error('غير مصرح');const old=await api.rest('home_ad_slots',{select:'slot',slot:'eq.'+slot,limit:'1'});const data=await api.rest('home_ad_slots',old.length?{slot:'eq.'+slot}:{},{method:old.length?'PATCH':'POST',body:old.length?row:{...row,slot},prefer:'return=representation'});if(!data?.length)throw Error('لم يتم الحفظ');return data[0];};
window.nargisAdDelete=async function(slot){if(![1,2,3].includes(Number(slot)))throw Error('خانة غير صالحة');const u=await api.user();if(!u)throw Error('سجّل الدخول');const admins=await api.rest('admin_members',{select:'user_id',user_id:'eq.'+u.id,limit:'1'});if(!admins.length)throw Error('غير مصرح');const rows=await api.rest('home_ad_slots',{slot:'eq.'+slot},{method:'DELETE',prefer:'return=representation'});if(!Array.isArray(rows)||rows.length!==1)throw Error('لم يتم حذف الإعلان');return true;};

window.nargisUnreadV51=async function(){
 if(!api.hasSession())return false;
 const u=await api.user();if(!u?.id)return false;
 const rows=await api.rest('account_notices',{select:'id',recipient_id:'eq.'+u.id,is_read:'eq.false',limit:'1'});
 if(Array.isArray(rows)&&rows.length>0)return true;
 if((await window.nargisSmartInbox(u,true).catch(()=>[])).length)return true;
 const [tasks,relevant]=await Promise.all([window.nargisRoleTasksV51(u),window.nargisRelevantV52(u).catch(()=>[])]);
 return tasks.length>0||relevant.some(x=>!x.seen);
};
window.nargisUnreadCountV3=async function(){
 if(!api.hasSession())return 0;
 const role=document.body.dataset.appRole;
 if(!['resident','business','control'].includes(role))return 0;
 try{
  const value=await api.rpc('notification_unread_count_v3',{p_role:role});
  return Math.max(0,Math.min(999,Number(value)||0));
 }catch{
  return (await window.nargisUnreadV51().catch(()=>false))?1:0;
 }
};
window.nargisRoleTasksV51=async function(user){
 if(!api.hasSession())return [];
 const u=user||await api.user();if(!u?.id)return [];
 const role=document.body.dataset.appRole;
 if(role==='control')return window.nargisAdminTasksV51(u);
 if(role!=='business')return [];
 // Real, actionable reminders for the merchant's own approved offers only.
 const now=new Date(),until=new Date(+now+24*3600000);
  const offers=await api.rest('offers',{select:'id,title,business_id,ends_at,merchant_enabled,merchant_deleted_at,until_sold_out,businesses!inner(owner_id,status,paused,deleted_at)',status:'eq.approved',merchant_enabled:'eq.true',merchant_deleted_at:'is.null',until_sold_out:'eq.false','businesses.owner_id':'eq.'+u.id,'businesses.status':'eq.approved','businesses.paused':'eq.false','businesses.deleted_at':'is.null',starts_at:'lte.'+now.toISOString(),and:'(ends_at.gt.'+now.toISOString()+',ends_at.lte.'+until.toISOString()+')',order:'ends_at.asc,id.asc',limit:'8'});
  return offers.filter(x=>validId(x.id)&&validId(x.business_id)&&x.merchant_enabled!==false&&!x.merchant_deleted_at&&x.until_sold_out!==true&&Date.parse(x.ends_at)>+now&&Date.parse(x.ends_at)<=+until).map(x=>({label:'عرض ينتهي خلال 24 ساعة: '+String(x.title||'').slice(0,80),href:'#item/offers/'+x.business_id+'/'+x.id}));
};
window.nargisAdminTasksV51=async function(user){
 if(!api.hasSession())return [];
 const u=user||await api.user();if(!u?.id)return [];
 const members=await api.rest('admin_members',{select:'user_id',user_id:'eq.'+u.id,limit:'1'});if(!members.length)return [];
 const specs=[['reports','بلاغات تحتاج المراجعة','#moderate/reports/pending/0'],['business_verifications','طلبات توثيق جديدة','#moderate/business_verifications/pending/0'],['moderation_appeals','اعتراضات تحتاج المراجعة','#request-admin/moderation_appeals/pending/0'],['account_requests','طلبات حسابات تحتاج الإجراء','#request-admin/account_requests/pending/0']];
 const [counts,role]=await Promise.all([api.rpc('admin_queue_counts',{}),api.rpc('v5_admin_access_status',{})]);
 const totals=Object.fromEntries((counts||[]).map(x=>[x.entity_type,Number(x.total)]));
 const tasks=specs.filter(([table])=>totals[table]>0).map(([table,label,href])=>({label:label+' ('+totals[table]+')',href}));
 try{const pending=await api.rest('moderation_submissions_v1',{select:'id',status:'eq.pending',limit:'1'});if(pending.length)tasks.unshift({label:'طلبات بيانات وصور تحتاج المراجعة',href:'#unified-moderation'});}catch{}
 if(role==='super_admin'){const rows=await api.rpc('v5_admin_access_list',{p_offset:0});if(rows.some(x=>x.state==='pending'))tasks.push({label:'طلب صلاحية إدارة يحتاج قرارك',href:'#account'});}
 return tasks;
};

// Smart Ads V1: only placement IDs are sent to the server; search context stays in memory.
window.nargisSmartAdList=async function(placements,{signal}={}){
 const ensureActive=()=>{if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}};
 ensureActive();
 const ids=[...new Set(Array.isArray(placements)?placements:[])].filter(x=>/^A(?:0[1-9]|10)$/.test(x));
 if(!ids.length)return [];
 const now=new Date(Math.floor(Date.now()/10000)*10000).toISOString(),select='id,business_id,title,target_kind,target_value,placements,topics,keywords,areas,starts_at,ends_at,enabled,approval_status,payment_status,priority,quality';
 // Keep campaign visibility checks in one table query; fetch creative IDs separately
 // so PostgREST does not expand both tables' nested RLS policies into one join plan.
 const batch=await api.rest('ad_campaigns_v1',{select,placements:'ov.{'+ids.join(',')+'}',enabled:'eq.true',approval_status:'eq.approved',payment_status:'eq.confirmed',starts_at:'lte.'+now,ends_at:'gt.'+now,order:'id.asc',limit:'1000',offset:'0'},{signal});
 ensureActive();
 if(!Array.isArray(batch))throw Error('تعذر تحميل الإعلانات');
 if(batch.length>=1000)throw Error('كتالوج الإعلانات تجاوز حد التحميل');
 if(!batch.length)return [];
 const campaignIds=batch.map(x=>x.id).filter(validId),creativeIds=new Set();
 for(let start=0;start<campaignIds.length;start+=100){
  ensureActive();
  const chunk=campaignIds.slice(start,start+100);
  const creatives=await api.rest('ad_creatives_v1',{select:'campaign_id',campaign_id:'in.('+chunk.join(',')+')',limit:String(chunk.length)},{signal});
  ensureActive();
  for(const row of Array.isArray(creatives)?creatives:[])if(validId(row.campaign_id))creativeIds.add(row.campaign_id);
 }
 // RLS on ad_campaigns_v1 and the database campaign guard already exclude
 // deleted advertisers and destinations. Avoid a second businesses read here.
 const eligible=batch.filter(row=>creativeIds.has(row.id));
 if(!eligible.length)return [];
 const loads=new Map();
 try{
  for(let start=0;start<eligible.length;start+=100){
   ensureActive();
   // Use the REST GET path: api.rpc sends POST and rejects guest sessions.
   const chunk=eligible.slice(start,start+100),values=await api.rest('rpc/ad_delivery_load_v2',{p_ids:'{'+chunk.map(x=>x.id).join(',')+'}'},{signal});
   ensureActive();
   for(const x of Array.isArray(values)?values:[]){if(!loads.has(x.campaign_id))loads.set(x.campaign_id,{});loads.get(x.campaign_id)[x.placement_id]=Math.max(0,Number(x.load_bucket)||0);}
  }
 }catch(error){if(signal?.aborted||error?.name==='AbortError'||error?.code==='NARGIS_ABORTED')throw error;}
 return eligible.map(x=>({...x,delivery_load:loads.get(x.id)||{}}));
};
window.nargisSmartAdCreative=async function(id,{signal}={}){
 if(!validId(id))return null;
 const [row]=await api.rest('ad_creatives_v1',{select:'media_type,media_b64',campaign_id:'eq.'+id,limit:'1'},{signal});
 if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}
 return row||null;
};

async function smartAdAdminAllowed({signal}={}){
  const ensureActive=()=>{if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}};
  ensureActive();
  const user=await api.sessionUser({timeoutMs:2400,diagnosticScope:'admin-operations'});ensureActive();if(!user)return 'signed-out';
  const rows=await api.rest('admin_members',{select:'user_id',user_id:'eq.'+user.id,limit:'1'},{timeoutMs:2400,diagnosticScope:'admin-operations',signal});
  ensureActive();
  return rows.length?'ready':'unauthorized';
 }
 const nargisAdminReadCacheV1=new Map(),nargisAdminReadInflightV1=new Map();let nargisAdminReadCacheEpochV1=0;
 const nargisAdminReadKeyV1=key=>api.identityKey()+'|'+key;
 function nargisAdminReadCacheClearV1(){nargisAdminReadCacheEpochV1++;nargisAdminReadCacheV1.clear();nargisAdminReadInflightV1.clear();}
 function nargisAdminReadCachedV1(key,loader,ttl=15000){
  const full=nargisAdminReadKeyV1(key),cached=nargisAdminReadCacheV1.get(full);
  const refresh=()=>{
   if(nargisAdminReadInflightV1.has(full))return nargisAdminReadInflightV1.get(full);
   const epoch=nargisAdminReadCacheEpochV1;
   const task=Promise.resolve().then(loader).then(data=>{
    if(epoch===nargisAdminReadCacheEpochV1&&data?.state==='ready'){
     nargisAdminReadCacheV1.set(full,{at:Date.now(),value:data});
     if(typeof window!=='undefined')if(typeof CustomEvent==='function'&&typeof window.dispatchEvent==='function')window.dispatchEvent(new CustomEvent('nargis-admin-data-updated',{detail:{key,data}}));
    }
    return data;
   }).finally(()=>{if(nargisAdminReadInflightV1.get(full)===task)nargisAdminReadInflightV1.delete(full)});
   nargisAdminReadInflightV1.set(full,task);return task;
  };
  if(cached){if(Date.now()-cached.at>=ttl)refresh().catch(()=>{});return Promise.resolve(cached.value);}
  return refresh();
 }
 function nargisAdminReadCachePatchV1(key,patch,guard){
  const full=nargisAdminReadKeyV1(key),entry=nargisAdminReadCacheV1.get(full);
  if(!entry||(guard&&!guard(entry.value)))return;
  const value={...entry.value,...patch};
  nargisAdminReadCacheV1.set(full,{at:Date.now(),value});
  if(typeof CustomEvent==='function'&&typeof window.dispatchEvent==='function')window.dispatchEvent(new CustomEvent('nargis-admin-data-updated',{detail:{key,data:value}}));
 }
 window.nargisAdminReadCacheGet=key=>nargisAdminReadCacheV1.get(nargisAdminReadKeyV1(key))?.value||null;
 window.addEventListener('nargis-auth-changed',nargisAdminReadCacheClearV1);
 window.addEventListener('nargis-data-cache-invalidated',nargisAdminReadCacheClearV1);
 window.nargisSmartAdAdminRead=async function(){
  return nargisAdminReadCachedV1('smart-ads-admin',async()=>{
   const user=await api.sessionUser({timeoutMs:2400,diagnosticScope:'smart-ads-center'});if(!user)return {state:'signed-out',rows:[],stats:null};
   try{
    const [rows,stats]=await Promise.all([
     api.rpc('ad_admin_campaigns_read_v1',{p_limit:2001,p_offset:0},{timeoutMs:2400,diagnosticScope:'smart-ads-center'}),
     api.rpc('ad_admin_summary_v1',{p_days:30},{timeoutMs:2400,diagnosticScope:'smart-ads-center'}).catch(()=>null)
    ]);
    if(!Array.isArray(rows))throw Error('تعذر تحميل الحملات');
    if(rows.length>2000)throw Error('تجاوز عدد الحملات حد التحميل');
    return {state:'ready',rows,stats:Array.isArray(stats)?stats:null};
   }catch(error){
    if([401,403].includes(error?.status)||error?.code==='42501')return {state:'unauthorized',rows:[],stats:null};
    throw error;
   }
  },15000);
 };
 window.nargisSmartAdSave=async function(id,campaign,creative,booking){
 if(id!=null&&!validId(id))throw Error('حملة غير صالحة');
 if(await smartAdAdminAllowed()!=='ready')throw Error('غير مصرح');
 const saved=await api.rpc('save_smart_ad_v1',{p_id:id||null,p_campaign:campaign,p_creative:creative||null,p_booking:booking||null},{diagnosticScope:'smart-ads-center'});
 if(!validId(saved))throw Error('تعذر تأكيد الحفظ');return saved;
};
window.nargisSmartAdPause=async function(id,reason){return window.nargisSmartAdLifecycleAction(id,'pause',reason);};
window.nargisSmartAdLifecycleAction=async function(id,action,reason=''){
 if(!validId(id)||!['pause','resume','cancel'].includes(action)||await smartAdAdminAllowed()!=='ready')throw Error('غير مصرح');
 if(['pause','cancel'].includes(action)&&String(reason||'').trim().length<2)throw Error('lifecycle reason required');
 const result=await api.rpc('admin_merchant_ad_campaign_action_v2',{p_campaign_id:id,p_action:action,p_reason:String(reason||'').trim()||null},{timeoutMs:20000,diagnosticScope:'smart-ads-lifecycle'});
 if(!result||result.action!==action)throw Error('تعذر تأكيد إجراء الحملة'); 
 window.dispatchEvent(new CustomEvent('nargis-data-cache-invalidated',{detail:{endpoint:'/rest/v1/ad_campaigns_v1'}}));
 return result;
};
window.nargisRecordSmartAd=async function(id,placement,event,session){
 if(!validId(id)||!validId(session)||!/^A(?:0[1-9]|10)$/.test(placement)||!['impression','click'].includes(event))return false;
 return api.adEvent({p_campaign_id:id,p_placement:placement,p_event:event,p_session:session});
};

window.nargisMerchantAdsV2Read=async function(admin=false,{signal}={}){
 const controller=new AbortController();let timer;
 const abortExternal=()=>controller.abort();
 if(signal?.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});
 signal?.addEventListener('abort',abortExternal,{once:true});
 const work=(async()=>{
  const user=await api.user();if(!user)return {state:'signed-out'};
  if(controller.signal.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});
  if(admin&&await smartAdAdminAllowed({signal:controller.signal})!=='ready')return {state:'unauthorized'};
  const jobs=[
   api.rpc('merchant_ad_form_v2',{}, {signal:controller.signal}),
   api.rpc('merchant_ad_requests_v2',{p_admin:Boolean(admin)}, {signal:controller.signal}),
   admin?Promise.resolve([]):api.rest('businesses',{select:'id,name,category_id,area_id',owner_id:'eq.'+user.id,status:'eq.approved',paused:'eq.false',deleted_at:'is.null',limit:'100'},{signal:controller.signal}),
   api.rest('ad_requests_v1',{select:'id,business_id,package_id,goal,title,notes,preferred_days,budget,creative_type,needs_design,trial_requested,status,quoted_price,admin_message,campaign_id,created_at',...(admin?{}:{requester_id:'eq.'+user.id}),order:'created_at.desc,id.asc',limit:'100'},{signal:controller.signal}).catch(()=>[])
  ];
  const settled=await Promise.allSettled(jobs);
  if(controller.signal.aborted)throw Object.assign(new Error('Request cancelled'),{name:'AbortError',code:'NARGIS_ABORTED'});
  const failed=settled.slice(0,3).find(x=>x.status==='rejected');if(failed)throw failed.reason;
  return {state:'ready',form:settled[0].value||{wallet_number:'',placements:[]},requests:Array.isArray(settled[1].value)?settled[1].value:[],businesses:Array.isArray(settled[2].value)?settled[2].value:[],legacyRequests:Array.isArray(settled[3]?.value)?settled[3].value:[]};
 })();
 const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error('NARGIS_ADS_READ_TIMEOUT'))},12000)});
 try{return await Promise.race([work,deadline]);}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abortExternal);}
};
window.nargisGrowthRequest=async function(body){
 const rows=await api.rest('ad_requests_v1',{}, {method:'POST',body,prefer:'return=representation'});
 if(!Array.isArray(rows)||rows.length!==1)throw Error('تعذر حفظ الطلب');return rows[0].id;
};
window.nargisGrowthQuote=async function(id,body){
 if(!validId(id)||await smartAdAdminAllowed()!=='ready')throw Error('غير مصرح');
 const rows=await api.rest('ad_requests_v1',{id:'eq.'+id},{method:'PATCH',body,prefer:'return=representation'});
 if(!Array.isArray(rows)||rows.length!==1)throw Error('تعذر حفظ القرار');return true;
};
window.nargisGrowthAccept=async function(id,price){
 if(!validId(id)||await api.rpc('accept_ad_quote_v1',{p_id:id,p_price:price})!==true)throw Error('تغير السعر أو الحالة. حدّث الطلب.');
 return true;
};
window.nargisGrowthPackage=async function(id,body){
 if(!['reach','target','plus'].includes(id)||await smartAdAdminAllowed()!=='ready')throw Error('غير مصرح');
 const rows=await api.rest('ad_packages_v1',{id:'eq.'+id},{method:'PATCH',body,prefer:'return=representation'});
 if(!Array.isArray(rows)||rows.length!==1)throw Error('تعذر حفظ الباقة');return true;
};
window.nargisGrowthCreative=async function(id){
 if(!validId(id))return null;
 const [row]=await api.rest('ad_requests_v1',{select:'creative_type,creative_b64',id:'eq.'+id,limit:'1'});return row||null;
};
window.nargisBroadcastRead=async function(){
  return nargisAdminReadCachedV1('broadcast-admin',async()=>{
   const user=await api.sessionUser({timeoutMs:2400,diagnosticScope:'notification-center'});if(!user)return {state:'signed-out'};
   const [membershipResult,permissionResult,categoryResult,historyResult]=await Promise.allSettled([
    api.rest('admin_members',{select:'user_id',user_id:'eq.'+user.id,limit:'1'},{timeoutMs:2400,diagnosticScope:'notification-center'}),
    api.rpc('notice_permissions_read_v2',{},{timeoutMs:2400,diagnosticScope:'notification-center'}),
    api.rest('categories',{select:'id,name',business_enabled:'eq.true',order:'name.asc'},{timeoutMs:2400,diagnosticScope:'notification-center'}),
    api.rest('smart_broadcasts_v1',{select:'id,title,body,audience,area,category_id,sound,destination,send_at,recipient_count,created_at,purpose,image_path',order:'created_at.desc,id.asc',limit:'50'},{timeoutMs:2400,forceRefresh:true,diagnosticScope:'notification-center'})
   ]);
   if(membershipResult.status==='rejected'){const error=membershipResult.reason;if([401,403].includes(error?.status)||error?.code==='42501')return {state:'unauthorized'};throw error;}
   if(!membershipResult.value?.length)return {state:'unauthorized'};
   if(permissionResult.status==='rejected'){
    const error=permissionResult.reason;
    if([401,403].includes(error?.status)||error?.code==='42501')return {state:'unauthorized'};
    throw error;
   }
   const permissions=permissionResult.value;
   if(!permissions?.can_send)return {state:'unauthorized'};
   if(categoryResult.status==='rejected')throw categoryResult.reason;
   if(historyResult.status==='rejected')throw historyResult.reason;
   const categories=categoryResult.value,history=historyResult.value;
   if(history.length){
    const ids=history.map(x=>x.id),cacheEpoch=nargisAdminReadCacheEpochV1;
    api.rpc('broadcast_stats_v2',{p_ids:ids},{timeoutMs:2400,diagnosticScope:'notification-center'}).then(stats=>{
     if(cacheEpoch!==nargisAdminReadCacheEpochV1)return;
     nargisAdminReadCachePatchV1('broadcast-admin',{stats:Array.isArray(stats)?stats:[]},current=>JSON.stringify((current.history||[]).map(x=>x.id))===JSON.stringify(ids));
    }).catch(()=>{});
   }
   return {state:'ready',categories,history,permissions,stats:null};
  },15000);
 };
 window.nargisNoticeTargets=async function(kind,query='',page=0,{signal}={}){
 const ensureActive=()=>{if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}};
 ensureActive();
 if(await smartAdAdminAllowed({signal})!=='ready')throw Error('غير مصرح');
 ensureActive();
 if(!['business','product','offer','post'].includes(kind)||!Number.isSafeInteger(page)||page<0||page>200)return {rows:[],hasMore:false};
 const table={business:'businesses',product:'catalog_items',offer:'offers',post:'community_posts'}[kind],term=cleanSearch(String(query||'').slice(0,80));
 const p=kind==='post'?{select:'id,title',status:'eq.approved',closed:'eq.false',expires_at:'gt.'+new Date().toISOString(),order:'created_at.desc,id.asc',...(term?smartSearchV51(term,['title','description']):{})}:queryParams(table,{q:term,area:'all'});
 p.limit='26';p.offset=String(page*25);
 const rows=await api.rest(table,p,{timeoutMs:2400,diagnosticScope:'notification-center',signal});ensureActive();if(!Array.isArray(rows))throw Error('تعذر تحميل المحتوى');
 return {rows:rows.slice(0,25).filter(x=>validId(x.id)).map(x=>({id:x.id,label:x.title||x.name||(kind==='business'?'نشاط محذوف':kind==='product'?'منتج محذوف':kind==='offer'?'عرض محذوف':'منشور محذوف'),business:x.businesses?.name||''})),hasMore:rows.length>25};
};
window.nargisBroadcast=async function(body){
 if(await smartAdAdminAllowed()!=='ready')throw Error('غير مصرح');
 return api.rpc('smart_broadcast_v2',body,{diagnosticScope:'notification-center'});
};
window.nargisSmartInbox=async function(user,unread=false,offset=0){
 const u=user||await api.user(),role=document.body.dataset.appRole;
 if(!u||!['resident','business','control'].includes(role))return [];
 const pageOffset=Math.max(0,Math.floor(Number(offset)||0));
 return api.rest('smart_notice_inbox_v1',{select:'id,title,body,destination,sound,available_at,is_read,purpose,image_path,opened_at,category,target_area_id',recipient_id:'eq.'+u.id,app_role:'eq.'+role,available_at:'lte.'+new Date(Math.floor(Date.now()/10000)*10000).toISOString(),...(unread?{is_read:'eq.false'}:{}),order:'available_at.desc,id.desc',limit:unread?'1':'51',...(unread?{}:{offset:String(pageOffset)})});
};
window.nargisSmartNoticeRead=async function(id){
 if(!validId(id))throw Error('إشعار غير صالح');
 const role=document.body.dataset.appRole;
 if(!['resident','business','control'].includes(role))throw Error('تطبيق غير صالح.');
 const result=await api.rpc('open_smart_notice_v2',{p_id:id,p_role:role});
 if(result!==true)throw Error('تعذر تحديث الإشعار.');
 window.dispatchEvent(new Event('nargis-notices-changed'));return true;
};

/* Browser notifications: permission is requested only after the user's explicit choice. */
const pushOwnerKeyV1='nargis-push-owner-v1';
const pushPendingKeyV1='nargis-push-pending-v1';
const pushEndpointKeyV1='nargis-push-endpoint-v1';
const pushRoleV1=()=>document.body.dataset.appRole;
function pushIdentityLockV1(task){
 if(typeof navigator!=='undefined'&&navigator.locks?.request)return navigator.locks.request('nargis-push-identity-v1',{mode:'exclusive'},task);
 return task();
}
const pushSupportedV1=()=>typeof Notification!=='undefined'&&'serviceWorker' in navigator&&'PushManager' in window&&window.isSecureContext;
function pushRegistrationV1(){
 return Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('worker unavailable')),5000))]);
}
function pushOwnerV1(){try{return localStorage.getItem(pushOwnerKeyV1)||''}catch{return ''}}
function pushRememberV1(value){try{if(value)localStorage.setItem(pushOwnerKeyV1,value);else localStorage.removeItem(pushOwnerKeyV1)}catch{}}
function pushEndpointV1(){try{return localStorage.getItem(pushEndpointKeyV1)||''}catch{return ''}}
function pushRememberEndpointV1(value){try{if(value)localStorage.setItem(pushEndpointKeyV1,value);else localStorage.removeItem(pushEndpointKeyV1)}catch{}}
function pushPendingV1(){try{return localStorage.getItem(pushPendingKeyV1)==='1'}catch{return false}}
function pushRememberPendingV1(value){try{if(value)localStorage.setItem(pushPendingKeyV1,'1');else localStorage.removeItem(pushPendingKeyV1)}catch{}}
function pushIdentityDbOpenV1(){
 if(typeof indexedDB==='undefined')return Promise.reject(Error('IndexedDB unavailable'));
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('nargis-push-identity-v1',1);
  request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains('state'))db.createObjectStore('state');};
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error||Error('Push identity storage unavailable'));
  request.onblocked=()=>reject(Error('Push identity storage is blocked'));
 });
}
async function pushIdentityReadV1(){
 const db=await pushIdentityDbOpenV1();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('state','readonly'),request=tx.objectStore('state').get('active');
  request.onsuccess=()=>resolve(request.result||null);
  request.onerror=()=>reject(request.error||Error('Push identity read failed'));
  tx.oncomplete=()=>db.close();
  tx.onerror=()=>{db.close();reject(tx.error||Error('Push identity read failed'));};
  tx.onabort=()=>{db.close();reject(tx.error||Error('Push identity read aborted'));};
 });
}
async function pushIdentityClearV1(){
 const db=await pushIdentityDbOpenV1();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('state','readwrite');
  tx.objectStore('state').delete('active');
  tx.oncomplete=()=>{db.close();resolve(true);};
  tx.onerror=()=>{db.close();reject(tx.error||Error('Push identity clear failed'));};
  tx.onabort=()=>{db.close();reject(tx.error||Error('Push identity clear aborted'));};
 });
}
async function pushCloseNotificationsV1(reg){
 if(typeof reg?.getNotifications!=='function')return true;
 try{for(const notice of await reg.getNotifications())notice.close();return true;}
 catch{return false;}
}
async function pushIdentityWriteV1(userId,role,pushEnabled=true,areaIds=[]){
 if(typeof userId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)||!['resident','business','control'].includes(role)||typeof pushEnabled!=='boolean'||!Array.isArray(areaIds))throw Error('Invalid Push identity');
 const normalizedAreas=[...new Set(areaIds.filter(area=>area==='n1'||area==='n2'))].sort();
 let previous;
 try{previous=await pushIdentityReadV1();}
 catch(error){try{await pushIdentityClearV1()}catch{}throw error;}
 const previousAreas=Array.isArray(previous?.area_ids)?[...new Set(previous.area_ids)].sort():[];
 const areaChanged=!!previous&&JSON.stringify(previousAreas)!==JSON.stringify(normalizedAreas);
 const identityChanged=!!previous&&(previous.user_id!==userId||previous.app_role!==role);
 const pushDisabled=previous?.push_enabled===true&&!pushEnabled;
 const db=await pushIdentityDbOpenV1();
 await new Promise((resolve,reject)=>{
  const tx=db.transaction('state','readwrite');
  tx.objectStore('state').put({user_id:userId,app_role:role,push_enabled:pushEnabled,area_ids:normalizedAreas},'active');
  tx.oncomplete=resolve;
  tx.onerror=()=>reject(tx.error||Error('Push identity write failed'));
  tx.onabort=()=>reject(tx.error||Error('Push identity write aborted'));
 }).finally(()=>db.close());
 if(identityChanged||areaChanged||pushDisabled){
  const reg=await navigator.serviceWorker?.getRegistration?.().catch(()=>null);
  if(!await pushCloseNotificationsV1(reg)){
   try{await pushIdentityClearV1()}catch{}
   throw Error('تعذر إغلاق إشعارات المنطقة أو الإعداد السابق على الجهاز.');
  }
 }
 return true;
}
async function pushCurrentAreaIdsV1(userId,role){
 if(role==='resident'){
  const rows=await api.rest('profiles',{select:'area_id',id:'eq.'+userId,limit:'1'});
  if(!Array.isArray(rows)||!rows.length)throw Error('تعذر التحقق من منطقة الحساب.');
  return rows[0].area_id==='n1'||rows[0].area_id==='n2'?[rows[0].area_id]:[];
 }
 if(role==='business'){
  const rows=await api.rest('businesses',{select:'area_id',owner_id:'eq.'+userId,deleted_at:'is.null',limit:'100'});
  if(!Array.isArray(rows))throw Error('تعذر التحقق من مناطق الأنشطة.');
  return [...new Set(rows.map(row=>row.area_id).filter(area=>area==='n1'||area==='n2'))];
 }
 return [];
}
function decodePushKeyV1(value){return Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-value.length%4)%4)),x=>x.charCodeAt(0));}
async function pushBusinessEligibleV1(userId){
 if(typeof userId!=='string'||!userId)return false;
 try{
  const rows=await api.rest('businesses',{select:'id',owner_id:'eq.'+userId,deleted_at:'is.null',limit:'1'});
  return Array.isArray(rows)&&rows.length>0;
 }catch{return false}
}
async function pushControlEligibleV1(userId){
 if(typeof userId!=='string'||!userId)return false;
 try{
  const rows=await api.rest('admin_members',{select:'user_id',user_id:'eq.'+userId,limit:'1'});
  return Array.isArray(rows)&&rows.length===1;
 }catch{return false}
}
async function pushLinkCurrentSubscriptionV1(){
 const role=pushRoleV1();
 if(!pushSupportedV1()||Notification.permission!=='granted'||!['resident','business','control'].includes(role)||!api.hasSession())return false;
 const u=await api.user();if(!u?.id||!api.isCurrentSession?.(u.id))return false;
 const reg=await pushRegistrationV1();
 let sub=await reg.pushManager.getSubscription();
 const owner=pushOwnerV1(),storedEndpoint=pushEndpointV1(),currentEndpoint=sub?.endpoint||'';
 // A subscription owned by another account must never be revoked through the new
 // account's session. Detach it locally first; the old server row becomes harmless
 // when the push service invalidates this endpoint (404/410).
 if(owner!==u.id&&(owner||sub)){
  if(sub){
   try{await sub.unsubscribe()}catch{}
   if(await reg.pushManager.getSubscription())throw Error('تعذر فصل اشتراك الحساب السابق عن الجهاز.');
  }
  await pushIdentityClearV1();
  if(!await pushCloseNotificationsV1(reg))throw Error('تعذر إغلاق إشعارات الحساب السابق على الجهاز.');
  pushRememberV1('');pushRememberEndpointV1('');
  sub=null;
 }else if(storedEndpoint&&storedEndpoint!==currentEndpoint){
  // Same owner: cleanup is best-effort and must not block a healthy current endpoint.
  try{await api.rpc('push_register_v1',{p_role:role,p_endpoint:storedEndpoint,p_enable:false});}catch{}
  pushRememberEndpointV1('');
 }
 if(role==='business'&&!await pushBusinessEligibleV1(u.id))return false;
 if(role==='control'&&!await pushControlEligibleV1(u.id))return false;
 const areaIds=await pushCurrentAreaIdsV1(u.id,role);
 const key=await api.rpc('push_public_key_v1',{});
 if(typeof key!=='string'||!/^[A-Za-z0-9_-]{87}$/.test(key))throw Error('خدمة الإشعارات غير متاحة الآن.');
 if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodePushKeyV1(key)});
 const j=sub.toJSON();
 const beforeRegister=await api.user();
 if(beforeRegister?.id!==u.id||pushRoleV1()!==role){
  try{await sub.unsubscribe()}catch{}
  throw Error('تغير الحساب أثناء ربط الإشعارات. أعد المحاولة.');
 }
 if(await api.rpc('push_register_v1',{p_role:role,p_endpoint:j.endpoint,p_p256dh:j.keys?.p256dh,p_auth:j.keys?.auth,p_enable:true})!==true)throw Error('تعذر ربط الجهاز.');
 const verified=await api.user();
 if(verified?.id!==u.id||pushRoleV1()!==role){
  try{await sub.unsubscribe()}catch{}
  pushRememberV1('');pushRememberEndpointV1('');
  throw Error('تغير الحساب أثناء ربط الإشعارات. أعد المحاولة.');
 }
 try{await pushIdentityWriteV1(u.id,role,true,areaIds);}
 catch{
  try{await api.rpc('push_register_v1',{p_role:role,p_endpoint:j.endpoint,p_enable:false});}catch{}
  try{await sub.unsubscribe()}catch{}
  try{await pushIdentityClearV1()}catch{}
  pushRememberV1('');pushRememberEndpointV1('');
  throw Error('تعذر تأمين ربط الإشعارات على هذا الجهاز. حاول مرة أخرى.');
 }
 const identityAfterWrite=await api.user();
 if(identityAfterWrite?.id!==u.id||pushRoleV1()!==role||!api.isCurrentSession?.(u.id)){
  try{await pushIdentityClearV1()}catch{}
  try{await sub.unsubscribe()}catch{}
  pushRememberV1('');pushRememberEndpointV1('');
  throw Error('تغير الحساب أثناء تأمين الإشعارات. أعد المحاولة.');
 }
 pushRememberV1(u.id);pushRememberEndpointV1(j.endpoint);pushRememberPendingV1(false);return true;
}
let pushLinkPromiseV1=null;
window.nargisSyncPushRegistration=async function(){
 if(pushLinkPromiseV1)return pushLinkPromiseV1;
 pushLinkPromiseV1=pushIdentityLockV1(()=>pushLinkCurrentSubscriptionV1()).catch(()=>false).finally(()=>{pushLinkPromiseV1=null});
 return pushLinkPromiseV1;
};
window.nargisWaitPushIdleV1=async function(){
 if(!(typeof navigator!=='undefined'&&navigator.locks?.request)&&pushLinkPromiseV1){try{await pushLinkPromiseV1}catch{}}
 return true;
};
window.nargisPushStatus=async function(){
 const role=pushRoleV1();
 if(!pushSupportedV1()||!['resident','business','control'].includes(role))return 'unsupported';
 if(Notification.permission==='denied')return 'denied';
 if(Notification.permission!=='granted')return 'off';
 try{
  const u=await api.user();if(!u?.id)return 'off';
  if(role==='business'&&!await pushBusinessEligibleV1(u.id))return 'off';
  if(role==='control'&&!await pushControlEligibleV1(u.id))return 'off';
  const reg=await pushRegistrationV1(),sub=await reg.pushManager.getSubscription();
  if(!u||!sub||pushOwnerV1()!==u.id)return 'off';
  const linked=await api.rpc('push_registration_status_v1',{p_role:role,p_endpoint:sub.endpoint});
  return linked===true?'on':'off';
 }catch{return 'off'}
};
window.nargisPushOfferState=async function(){
 const role=pushRoleV1();
 if(!pushSupportedV1()||!['resident','business','control'].includes(role)||Notification.permission==='denied'||!api.hasSession())return null;
 const user=await api.user();if(!user?.id)return null;
 if(Notification.permission==='granted'){
  try{await window.nargisSyncPushRegistration();}catch{/* Permission remains granted; retry registration on the next app start. */}
  return null;
 }
 let saved='';try{saved=localStorage.getItem('nargis-push-onboarding-v2:'+role)||''}catch{}
 if(saved==='enabled'||Number(saved)>Date.now())return null;
 return {offer:true,role};
};
window.nargisEnablePush=async function(){
 const role=pushRoleV1();
 if(!pushSupportedV1()||!['resident','business','control'].includes(role))throw Error('جهازك أو المتصفح لا يدعم إشعارات الويب.');
 const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
 if(permission!=='granted')throw Error('اسمح بالإشعارات من إعدادات المتصفح أو الهاتف.');
 if(!api.hasSession())throw Error('سجّل الدخول أولًا لربط الإشعارات بحسابك.');
 const user=await api.user();
 if(!user?.id)throw Error('تعذر التحقق من الحساب الحالي.');
 if(role==='business'&&!await pushBusinessEligibleV1(user.id))throw Error('لا يوجد نشاط مرتبط بحسابك حتى الآن.');
 if(role==='control'&&!await pushControlEligibleV1(user.id))throw Error('حساب الإدارة غير مخوّل لاستقبال إشعارات الإدارة.');
 pushRememberPendingV1(true);
 if(await window.nargisSyncPushRegistration()!==true)throw Error('تعذر ربط الجهاز بحسابك. حاول مرة أخرى.');
 return true;
};
window.nargisDisablePush=async function(stillCurrent=()=>true){
 const fail=(code,message,localDetached=false)=>Object.assign(new Error(message),{code,localDetached});
 if(!(typeof navigator!=='undefined'&&navigator.locks?.request)&&pushLinkPromiseV1){try{await pushLinkPromiseV1}catch{}}
 if(!stillCurrent())return false;
 if(!pushSupportedV1()){
  pushRememberV1('');pushRememberEndpointV1('');pushRememberPendingV1(false);
  return true;
 }
 const role=pushRoleV1();
 let reg,sub;
 try{
  reg=await navigator.serviceWorker.getRegistration();
  sub=await reg?.pushManager?.getSubscription();
 }catch{
  throw fail('NARGIS_PUSH_LOCAL_DETACH_FAILED','تعذر التحقق من اشتراك الإشعارات على هذا الجهاز.');
 }
 if(!stillCurrent())return false;
 const endpoint=sub?.endpoint||pushEndpointV1();
 if(sub){
  try{await sub.unsubscribe();}catch{}
  let remaining;
  try{remaining=await reg?.pushManager?.getSubscription();}catch{
   throw fail('NARGIS_PUSH_LOCAL_DETACH_FAILED','تعذر التأكد من فصل إشعارات الحساب عن هذا الجهاز.');
  }
  if(remaining)throw fail('NARGIS_PUSH_LOCAL_DETACH_FAILED','المتصفح لم يؤكد فصل إشعارات الحساب عن هذا الجهاز.');
 }
 if(!stillCurrent())return false;
 try{await pushIdentityClearV1();}catch{
  throw fail('NARGIS_PUSH_LOCAL_DETACH_FAILED','تعذر إزالة ربط الإشعارات القديم من هذا الجهاز.');
 }
 if(!await pushCloseNotificationsV1(reg))throw fail('NARGIS_PUSH_LOCAL_DETACH_FAILED','تعذر إغلاق إشعارات الحساب السابق على الجهاز.');
 // Local detachment is the privacy boundary. Clear the old owner before any
 // network cleanup so a later account can never inherit this device binding.
 pushRememberV1('');pushRememberEndpointV1('');
 pushRememberPendingV1(typeof Notification!=='undefined'&&Notification.permission==='granted');
 let serverRemoved=!endpoint;
 if(endpoint&&api.hasSession()&&stillCurrent()){
  try{serverRemoved=await api.rpc('push_register_v1',{p_role:role,p_endpoint:endpoint,p_enable:false})===true;}
  catch{serverRemoved=false;}
 }
 if(!serverRemoved)throw fail('NARGIS_PUSH_SERVER_CLEANUP_PENDING','تم فصل الإشعارات عن هذا الجهاز، لكن تعذر تأكيد تنظيف الاشتراك القديم على الخادم. سيُعاد تنظيفه عند محاولة التسليم.',true);
 return true;
};
let pushReconcilePromiseV1=null,pushReconcileRequestedV1=false;
async function reconcilePushOwnerV1(){
 if(pushReconcilePromiseV1){pushReconcileRequestedV1=true;return pushReconcilePromiseV1;}
 pushReconcilePromiseV1=pushIdentityLockV1(async()=>{
  const saved=pushOwnerV1(),u=await api.user();
  if(u?.id&&!api.isCurrentSession?.(u.id))return false;
  let orphanReg=null,orphanSub=null;
  if(!saved&&u?.id&&pushSupportedV1()){
   orphanReg=await navigator.serviceWorker.getRegistration();
   orphanSub=await orphanReg?.pushManager?.getSubscription();
  }
  // A previously granted browser permission should automatically register
  // the signed-in account even when this browser has no saved subscription yet.
  if(!saved&&u?.id&&typeof Notification!=='undefined'&&Notification.permission==='granted')pushRememberPendingV1(true);
  if(saved&&u?.id!==saved){
   const reg=await navigator.serviceWorker.getRegistration();
   const sub=await reg?.pushManager?.getSubscription();
   if(sub){
    const detached=await sub.unsubscribe();
    if(!detached&&await reg.pushManager.getSubscription())return false;
   }
   try{await pushIdentityClearV1();}catch{return false;}
   if(!await pushCloseNotificationsV1(reg))return false;
   // Never call the old owner's disable RPC using a newly authenticated user.
   pushRememberV1('');pushRememberEndpointV1('');
   pushRememberPendingV1(Notification.permission==='granted');
   if(u?.id&&Notification.permission==='granted'){
    // A granted system permission is the only user-facing delivery switch.
    // Account, role, and current-area checks remain enforced by registration and the server.
    pushRememberPendingV1(true);
    await (typeof navigator!=='undefined'&&navigator.locks?.request?pushLinkCurrentSubscriptionV1():window.nargisSyncPushRegistration());
   }
   return true;
  }
  if(saved&&u?.id===saved){
   const role=pushRoleV1();
   const allowed=typeof Notification!=='undefined'&&Notification.permission==='granted';
   const areaIds=await pushCurrentAreaIdsV1(u.id,role);
   await pushIdentityWriteV1(u.id,role,allowed,areaIds);
   const latest=await api.user();
   if(latest?.id!==u.id||pushRoleV1()!==role||!api.isCurrentSession?.(u.id)){try{await pushIdentityClearV1()}catch{}return false;}
   if(!allowed){pushRememberPendingV1(false);return true;}
  }
  if(pushPendingV1()&&u?.id){
   await (typeof navigator!=='undefined'&&navigator.locks?.request?pushLinkCurrentSubscriptionV1():window.nargisSyncPushRegistration());
  }
  return true;
 }).finally(()=>{
  pushReconcilePromiseV1=null;
  if(pushReconcileRequestedV1){
   pushReconcileRequestedV1=false;
   Promise.resolve().then(()=>reconcilePushOwnerV1()).catch(()=>{});
  }
 });
 return pushReconcilePromiseV1;
}
window.addEventListener('nargis-auth-changed',()=>{reconcilePushOwnerV1().catch(()=>{});});
window.addEventListener('online',()=>{reconcilePushOwnerV1().catch(()=>{});});
window.addEventListener('nargis-data-cache-invalidated',event=>{
 const endpoint=String(event?.detail?.endpoint||'').split('?')[0];
 if(!endpoint||endpoint==='/rest/v1/profiles'||endpoint==='/rest/v1/businesses')reconcilePushOwnerV1().catch(()=>{});
});
// Reconcile a permission accepted before signup when the app is opened again.
function pushBootSyncV1(){
 if(api.hasSession())reconcilePushOwnerV1().catch(()=>{});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',pushBootSyncV1,{once:true});
else Promise.resolve().then(pushBootSyncV1);

window.nargisMerchantDemand=async function(id,{signal}={}){if(!validId(id))throw Error('invalid business');return api.rpc('merchant_demand_v2',{p_business:id},{signal});};
window.nargisConvertAdRequest=async function(id,topics){if(!validId(id)||await smartAdAdminAllowed()!=='ready')throw Error('غير مصرح');const result=await api.rpc('convert_ad_request_v2',{p_request:id,p_topics:topics,p_keywords:[]});if(!validId(result))throw Error('تعذر التحويل');return result;};

window.nargisMerchantAdsV2Decide=async function(id,approve,reason=''){
 if(!validId(id)||typeof approve!=='boolean')throw Error('طلب غير صالح');
 try{return await api.rpc('decide_merchant_ad_request_v2',{p_id:id,p_approve:approve,p_reason:reason||null},{timeoutMs:20000,diagnosticScope:'merchant-ad-review'});}
 catch(error){if(error?.code==='NARGIS_TIMEOUT')throw new Error('NARGIS_AD_DECISION_TIMEOUT');throw error;}
};
window.nargisMerchantAdsV2CancelRequest=async function(id,reason=''){
 if(!validId(id))throw Error('طلب غير صالح');
 const result=await api.rpc('cancel_merchant_ad_request_v2',{p_id:id,p_reason:String(reason||'').trim()||null},{timeoutMs:20000,diagnosticScope:'merchant-ad-cancel'});
 if(!result||result.status!=='cancelled')throw Error('تعذر تأكيد إلغاء الطلب');
 window.dispatchEvent(new CustomEvent('nargis-data-cache-invalidated',{detail:{endpoint:'/rest/v1/ad_merchant_requests_v2'}}));
 return result;
};
window.nargisMerchantAdsV2CancelCampaign=async function(id,reason=''){
 if(!validId(id))throw Error('حملة غير صالحة');
 const result=await api.rpc('cancel_merchant_ad_campaign_v2',{p_campaign_id:id,p_reason:String(reason||'').trim()||null},{timeoutMs:20000,diagnosticScope:'merchant-ad-cancel'});
 if(!result||result.status!=='cancelled')throw Error('تعذر تأكيد إلغاء الحملة');
 window.dispatchEvent(new CustomEvent('nargis-data-cache-invalidated',{detail:{endpoint:'/rest/v1/ad_campaigns_v1'}}));
 return result;
};
window.nargisMerchantAdsV2Settings=async function(wallet,placements){
 if(await smartAdAdminAllowed()!=='ready')throw Error('غير مصرح');
 try{const saved=await api.rpc('update_merchant_ad_settings_v2',{p_wallet:wallet,p_prices:placements},{timeoutMs:20000,diagnosticScope:'merchant-ad-settings'});if(saved!==true)throw Error('تعذر تأكيد حفظ الإعدادات');return true;}
 catch(error){if(error?.code==='NARGIS_TIMEOUT')throw new Error('NARGIS_AD_SETTINGS_TIMEOUT');throw error;}
};
window.nargisTrialPolicy=async function(body){if(await smartAdAdminAllowed()!=='ready')throw Error('غير مصرح');const rows=await api.rest('ad_trial_policy_v2',{singleton:'eq.true'},{method:'PATCH',body,prefer:'return=representation'});if(!Array.isArray(rows)||rows.length!==1)throw Error('تعذر الحفظ');return true;};

window.nargisRecordSearchInterest=async function(topics,area,session){if(!Array.isArray(topics)||!topics.length||topics.length>3||!['all','n1','n2'].includes(area)||!validId(session))return false;return api.searchInterest({p_topics:topics,p_area:area,p_session:session});};
window.nargisMerchantSearchInterest=async function(id){if(!validId(id))throw Error('invalid business');return api.rpc('merchant_search_interest_v2',{p_business:id});};

window.nargisMerchantAdsV2Price=async function(placements,days){
 if(!Array.isArray(placements)||!placements.length)return {total_amount:0,items:[]};
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{return await api.rpc('merchant_ad_price_v2',{p_placements:placements,p_duration_days:Number(days)},{signal:controller.signal});}
 catch(error){if(controller.signal.aborted)throw new Error('NARGIS_AD_PRICE_TIMEOUT');throw error;}
 finally{clearTimeout(timer);}
};
window.nargisMerchantAdsV2Create=async function(body){
 try{
  const result=await api.rpc('create_merchant_ad_request_v2',{
   p_business_id:body.business_id,p_idempotency_key:body.idempotency_key,p_title:body.title,p_ad_kind:body.ad_kind,
   p_placements:body.placements,p_duration_days:body.duration_days,p_creative_type:body.creative_type,
   p_creative_b64:body.creative_b64,p_transfer_number:body.transfer_number,p_proof_type:body.proof_type,p_proof_b64:body.proof_b64
  },{timeoutMs:20000,diagnosticScope:'merchant-ad-submit'});
  if(!result?.id)throw Error('تعذر تأكيد استلام الطلب');return result;
 }catch(error){if(error?.code==='NARGIS_TIMEOUT')throw new Error('NARGIS_AD_SUBMIT_TIMEOUT');throw error;}
};
window.nargisNoticePermissionSet=async function(id,enabled){if(!validId(id)||typeof enabled!=='boolean')throw Error('invalid permission');return api.rpc('notice_permission_set_v2',{p_user:id,p_send:enabled});};
window.nargisNoticeUpload=async function(file){if(!file||file.size>204800||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('اختار صورة JPG أو PNG أو WebP لا تزيد عن 200 كيلوبايت.');const path=await api.rpc('reserve_notice_image_v2',{p_mime:file.type});await api.uploadNoticeImage(path,file);return path;};
window.nargisNoticeImageUrl=path=>api.noticeImageUrl(path);
window.nargisNoticePreferencesRead=async function(){
 const role=document.body.dataset.appRole;
 if(!['resident','business','control'].includes(role)||!api.hasSession())return null;
 const deviceStatus=await window.nargisPushStatus();
 return {role,push_status:deviceStatus};
};
window.nargisNoticePreferencesSave=async function(){
 if(typeof Notification!=='undefined'&&Notification.permission==='granted')return window.nargisSyncPushRegistration();
 return true;
};
window.nargisSmartNoticeOpen=async function(id){if(!validId(id))return false;const role=document.body.dataset.appRole;if(!['resident','business','control'].includes(role)||!api.hasSession())return false;const result=await api.rpc('open_smart_notice_v2',{p_id:id,p_role:role});if(result)window.dispatchEvent(new Event('nargis-notices-changed'));return result;};
window.nargisNoticeDestinationV3=function(destination,role=document.body.dataset.appRole){
 const allowed=role==='business'?['#notices','#mine','#growth']:role==='control'?['#notices','#admin-center','#ads-admin','#growth-admin']:['#notices','#home','#offers-ui','#loyalty','#my-groups'];
 if(allowed.includes(destination))return destination;
 if(typeof destination==='string'&&role==='resident'&&/^#(?:listing\/(?:offer|product)|store|post)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(destination))return destination;
 if(typeof destination==='string'&&role==='business'&&/^#merchant05\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(destination))return destination;
 if(typeof destination==='string'&&role==='business'&&/^#edit\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(?:name|category_id|subcategory_id|description|public_location|hours_text|service_mode|public_phone|image)$/i.test(destination))return destination;
 if(typeof destination==='string'&&role==='business'&&/^#item\/(?:catalog_items|offers)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(?:name|title|description|price|old_price|kind|image)$/i.test(destination))return destination;
 if(typeof destination==='string'&&role==='business'&&/^#photo\/business\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(?:card|cover)$/i.test(destination))return destination;
 if(typeof destination==='string'&&role==='control'&&destination==='#unified-moderation')return destination;
 if(typeof destination==='string'&&role==='control'&&/^#(?:moderate\/(?:businesses|catalog_items|offers|entity_photos|reports|business_verifications|community_posts|request_replies|loyalty_programs|group_campaigns)\/(?:pending|all)\/0|request-admin\/(?:moderation_appeals|account_requests)\/pending\/0|photo-review\/0\/pending)$/.test(destination))return destination;
 return '#notices';
};
let pendingNoticeV2='',lastOpenedNoticeV2='',openingNoticeV2='',focusNoticeV2='';
function queueNoticeV2(id){if(!validId(id))return;if(id!==lastOpenedNoticeV2)pendingNoticeV2=id;focusNoticeV2=id;}
try{const u=new URL(location.href),id=u.searchParams.get('notice');if(validId(id)){queueNoticeV2(id);u.searchParams.delete('notice');history.replaceState(history.state,'',u.href);}}catch{}
async function openPendingNoticeV2(){if(!pendingNoticeV2||!api.hasSession()||openingNoticeV2)return;const id=pendingNoticeV2;openingNoticeV2=id;try{if(await window.nargisSmartNoticeOpen(id)){lastOpenedNoticeV2=id;if(pendingNoticeV2===id)pendingNoticeV2='';}}catch{}finally{openingNoticeV2='';if(pendingNoticeV2&&pendingNoticeV2!==id)openPendingNoticeV2();}}
window.nargisFocusNoticeV2=function(){if(!focusNoticeV2||location.hash!=='#notices')return;const card=Array.from(document.querySelectorAll('[data-smart-notice-id]')).find(el=>el.dataset.smartNoticeId===focusNoticeV2);if(card){focusNoticeV2='';requestAnimationFrame(()=>{if(card.isConnected){card.scrollIntoView({block:'center',behavior:'instant'});card.focus({preventScroll:true});}})}};
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',event=>{
 const data=event.data;if(!['NARGIS_OPEN_NOTICE','NARGIS_NOTICE_RECEIVED'].includes(data?.type))return;
 try{const source=new URL(event.source?.scriptURL||'');if(source.origin!==location.origin||!source.pathname.endsWith('/sw.js'))return;}catch{return}
 if(data.type==='NARGIS_NOTICE_RECEIVED'){window.dispatchEvent(new Event('nargis-notices-changed'));return;}
 const role=document.body.dataset.appRole,allowed=role==='business'?['#notices','#mine','#growth']:role==='resident'?['#notices','#home','#offers-ui']:['#notices','#admin-center'];
 const destination=window.nargisNoticeDestinationV3(data.destination,role);
 queueNoticeV2(data.id);if(location.hash!==destination)location.hash=destination;else window.nargisFocusNoticeV2();openPendingNoticeV2();
});
window.addEventListener('nargis-auth-changed',()=>{lastOpenedNoticeV2='';openPendingNoticeV2()});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(openPendingNoticeV2,1000),{once:true});else setTimeout(openPendingNoticeV2,1000);


// Admin-only reversible catalog archiving. Authorization and revision checks are enforced again in SQL.
window.nargisAdminCatalogArchiveFeed=async function({scope='active',search='',signal}={}){
 const ensureActive=()=>{if(signal?.aborted){const error=new Error('Request cancelled');error.name='AbortError';error.code='NARGIS_ABORTED';throw error;}};
 ensureActive();
 const user=await api.user();ensureActive();
 if(!user)return {state:'signed-out'};
 const members=await api.rest('admin_members',{select:'user_id',user_id:'eq.'+user.id,limit:'1'},{signal});
 ensureActive();if(!members.length)return {state:'unauthorized'};
 const result=await api.rpc('admin_catalog_archive_feed_v1',{
  p_scope:scope,p_search:String(search||'').trim()||null,p_limit:150,p_offset:0
 },{timeoutMs:12000,diagnosticScope:'admin-catalog-archive',signal});
 ensureActive();
 const data=Array.isArray(result)?result[0]:result;
 if(!data||!['ready','unauthorized','session_blocked'].includes(data.state))throw Error('تعذر تحميل أرشيف المنتجات.');
 return data;
};
window.nargisAdminCatalogArchiveDecision=async function({catalog_item_id,action,reason,expected_revision}={}){
 if(!validId(catalog_item_id)||!['archive','restore'].includes(action)
   ||typeof reason!=='string'||reason.trim().length<5||reason.trim().length>500
   ||!Number.isSafeInteger(Number(expected_revision)))throw Error('بيانات إجراء الأرشفة غير صالحة.');
 if(!api.hasSession())throw Object.assign(new Error('انتهت جلسة الإدارة. سجّل الدخول مجددًا.'),{status:401});
 const result=await api.rpc('admin_catalog_archive_decide_v1',{
  p_catalog_item_id:catalog_item_id,p_action:action,p_reason:reason.trim(),
  p_expected_revision:Number(expected_revision)
 },{timeoutMs:12000,diagnosticScope:'admin-catalog-archive'});
 const data=Array.isArray(result)?result[0]:result;
 if(!data||!['saved','stale','already_archived','not_archived','not_found','unauthorized','session_blocked'].includes(data.state))
  throw Error('لم يؤكد الخادم حفظ إجراء الأرشفة.');
 if(data.state==='saved'&&typeof CustomEvent==='function'&&typeof window.dispatchEvent==='function'){
  for(const endpoint of ['/rest/v1/catalog_items','/rest/v1/listing_photos_v5'])window.dispatchEvent(new CustomEvent('nargis-data-cache-invalidated',{detail:{endpoint}}));
 }
 return data;
};
