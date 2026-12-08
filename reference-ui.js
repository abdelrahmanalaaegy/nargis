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
const videoMenu=[...videoTabs,['#notices','الإشعارات','bell'],['#mine','مساحة صاحب النشاط','shop'],['#account','حسابك','user'],['#favorites','المفضلة','bookmark'],['#publish','انشر في النرجس','plus'],['#category/requests','مين عنده؟','qa'],['#category/news','أخبار المنطقة','news'],['#explore','كل الأقسام','directory'],['#compare','أوفر فين؟','tag'],['#groups','الشراء الجماعي','tag'],['#activity','متابعة نشاطي','user'],['#my-reports','بلاغاتي','qa']];
const videoCats=[['','الكل','',''],['restaurants','مطاعم','shops','مطاعم'],['cafes','كافيهات','shops','كافيهات'],['bakery','مخبوزات','shops','مخبوزات'],['pharmacy','صيدليات','shops','صيدليات'],['market','سوبر ماركت','shops','سوبر ماركت'],['services','خدمات ومهن','services',''],['beauty','عناية وجمال','shops','عناية وجمال'],...categories.filter(c=>businessCategories.has(c[0])&&!['services'].includes(c[0])).map(c=>[c[0],c[1],c[0],''])];
const videoAreas=[['all','الكل'],['n1','النرجس 1'],['n2','النرجس 2']];
const videoSorts=[['auto','تلقائي'],['latest','الأحدث']];
const videoState={cat:'',q:'',sort:'auto',page:0};
// Keep return state in memory only, never in persistent storage or public URLs.
let videoRenderedHash=location.hash||'#home',videoDetailOrigin=null,videoPendingReturn=null;
const videoDetailKey=h=>{const [p,id='']=String(h).replace(/^#/,'').split('/');return ['store','demo-store'].includes(p)&&id?p+'/'+id:'';};
function videoOpenDirectory(q='',cat=''){
 if(location.hash!=='#directory-ui')window.nargisRememberResidentOrigin?.();
 videoState.q=String(q).trim().slice(0,80);videoState.cat=videoCats.some(c=>c[0]===cat)?cat:'';videoState.page=0;videoState.sort='auto';
 if(location.hash==='#directory-ui')route();else location.hash='directory-ui';
}
function videoReturnScroll(v){
 const pending=videoPendingReturn;if(!pending||!current(v)||pending.source!==(location.hash||'#home'))return;
 videoPendingReturn=null;requestAnimationFrame(()=>{if(!current(v)||pending.source!==(location.hash||'#home'))return;const rail=main.querySelector('.video-featured>.feature-grid');if(rail)rail.scrollLeft=pending.rail;window.scrollTo(0,pending.scroll);});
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
function videoMenuOpen(trigger){
 const rows=items=>items.map(([url,label,icon])=>'<a href="'+url+'"><span>'+refIcon(icon,21)+esc(label)+'</span>'+refIcon('chevron',17)+'</a>').join('');
 const extras='<details class="video-menu-extra"><summary>المزيد من الخدمات '+refIcon('chevron',17)+'</summary><div class="video-menu-list">'+rows(videoMenu.slice(6))+'</div><label class="field video-menu-area">منطقتك<select id="video-menu-area">'+videoOption(videoAreas,region.value)+'</select></label><button type="button" class="btn secondary video-wide" id="video-toggle-demo">'+(demoOn()?'عرض البيانات الحقيقية':'شوف أمثلة العرض')+'</button></details>';
 const d=videoDialog('القائمة','', '<div class="video-menu-list video-menu-primary">'+rows(videoMenu.slice(0,6))+'</div>'+extras,trigger);d.classList.add('video-menu-sheet');
 d.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>d.close()));d.querySelector('#video-menu-area').onchange=e=>{videoSetArea(e.target.value);d.close();route();};d.querySelector('#video-toggle-demo').onclick=()=>{storage.set('nargis-demo',!demoOn());d.close();route();};
}
function videoDemoNotice(){demoNotice();const n=document.querySelector('#demo-mode');if(n){n.querySelector('span').textContent=demoOn()?'أمثلة توضيحية — ليست أنشطة حقيقية':'البيانات الحقيقية';n.querySelector('button').onclick=()=>{storage.set('nargis-demo',!demoOn());route();};}}
function videoMoveNotice(target){videoDemoNotice();const n=document.querySelector('#demo-mode');if(n&&target)target.append(n);}
function videoIntro(kicker,title,sub){return '<section class="video-intro"><div class="video-kicker">'+kicker+'</div><h1>'+title+'</h1><p>'+sub+'</p></section>';}
// Photo-only crops from the supplied video; never store a screenshot as a working UI.
function videoEditorial(kind){
 const merchant=kind==='merchant';
 // Generated editorial illustrations, not photos of actual listed businesses.
 const name=merchant?'merchant':'hero',stem='assets/editorial-'+name;
 const photo='<img class="video-recovered-photo" src="'+stem+'-640.webp" srcset="'+stem+'-640.webp 640w, '+stem+'-960.webp 960w" sizes="'+(merchant?'(max-width: 619px) 48vw, 240px':'(max-width: 619px) 60vw, 340px')+'" alt="" width="640" height="800" '+(merchant?'loading="lazy"':'fetchpriority="high"')+' decoding="async">';
 if(merchant)return '<div class="video-editorial merchant"><div class="video-arch">'+photo+'</div><span class="video-local-badge">'+refIcon('shop',28)+'<b>محلي<br>ومميز</b></span><span class="video-peach-dot" aria-hidden="true"></span><span class="video-merchant-note">من قلب النرجس ♡</span></div>';
 return '<div class="video-editorial video-hero-art"><div class="video-arch">'+photo+'</div><span class="video-editorial-label">'+refIcon('spark',20)+'<span>اختيارات محلية<small>منتقاة ليك</small></span></span><span class="video-rotated">هنا بتحلى الحكاية</span><a class="video-editorial-caption" href="#directory-ui"><span class="video-round-icon">'+refIcon('cup',22)+'</span><span><b>روتين صباحي أحلى</b><small>اختيارات من النرجس</small></span>'+refIcon('arrow',18)+'</a></div>';
}
function videoCardDecor(root){
 for(const a of root.querySelectorAll('article.business,article.demo-card')){if(a.dataset.videoCard)continue; a.dataset.videoCard='yes';const cover=a.querySelector('.activity-cover,.demo-art');const tag=a.querySelector('.tag');if(cover&&tag){const label=document.createElement('span');label.className='video-area-badge';const parts=tag.textContent.split(' · ');label.innerHTML=refIcon('pin',12);label.append(document.createTextNode(parts.length>1?parts.at(-1):a.querySelector('p.muted')?.textContent||tag.textContent));cover.append(label);}
 const fav=a.querySelector('[data-fav]');if(fav&&cover){fav.classList.add('video-bookmark');fav.innerHTML=refIcon('bookmark',19);fav.setAttribute('aria-label','حفظ النشاط');cover.append(fav);}
 const link=a.querySelector('a[href^="#store/"],a[href^="#demo-store/"]'),heading=a.querySelector('h2'),meta=a.querySelector('.section-head')||tag;
 if(link&&heading){a.classList.add('video-list-card');if(meta)heading.after(meta);link.classList.add('video-card-detail');link.setAttribute('aria-label','عرض '+heading.textContent);link.innerHTML='<span>التفاصيل</span>'+refIcon('arrow',17);}
 }
}
function videoEmpty(){return '<div class="video-empty">'+refIcon('search',38)+'<strong>ملقيناش اللي بتدور عليه</strong><p>جرّب كلمة أو تصنيف أو منطقة مختلفة.</p></div>';}
async function videoHome(v){
 const mood=videoCats.filter(x=>x[0]).slice(0,6);
 if(!setView(v,'<section class="video-home-hero"><div class="video-kicker video-eyebrow"><i></i>نبض الحي <span></span> حكايات محلية</div><h1>كل اللي بتحبه،<br><em>أقرب مما تتخيّل.</em></h1><p>اكتشف أحلى الأماكن والعروض والخدمات حوالين بيتك في النرجس 1 و2.</p><form class="search video-search" id="video-home-search" role="search">'+refIcon('search',22)+'<input name="q" type="search" maxlength="80" aria-label="بحث" placeholder="بتدور على إيه النهاردة؟"><button class="btn" aria-label="بحث">'+refIcon('arrow',22)+'</button></form><div class="video-location">'+refIcon('pin',16)+' مجتمع النرجس <span>•</span>'+refIcon('building',16)+' النرجس 1 و2</div>'+videoEditorial('hero')+'</section><a class="video-v2-offer" href="#offers-ui"><span><small>من قلب الحي</small><b>عروض وأنشطة قريبة منك</b></span><span class="video-v2-offer-action">اكتشف العروض '+refIcon('arrow',17)+'</span></a><div id="video-notice-slot"></div><section class="video-section"><div class="video-kicker">اختار على مزاجك</div><h2>كل مشوار وله حكاية.</h2><div class="video-moods">'+mood.map(([id,label],i)=>'<button type="button" data-mood="'+esc(id)+'"><span style="--mood:'+['#F3E5FF','#FFF0F8','#FFF2DF','#E3FAFF','#F2FFD7','#E4F0FF'][i%6]+'">'+refIcon(['cup','cup','shop','plus','shop','wrench'][i],27)+'</span>'+esc(label)+'</button>').join('')+'</div></section><section class="video-section"><div class="video-kicker">حاجات تستاهل التجربة</div><div class="video-section-head"><h2>مختارة ليك</h2><a href="#directory-ui">شوف كل الأنشطة '+refIcon('arrow',15)+'</a></div><div id="video-featured" class="video-featured" aria-live="polite">جاري التحميل…</div></section><section class="video-merchant"><div class="video-kicker">فرصتك تبقى جزء من الحكاية</div><h2>عندك مكان بتحبه؟<br><em>خلّي الجيران يعرفوه.</em></h2><p>ضيف نشاطك أو مهنتك الحرة لدليل النرجس ووصّل للناس اللي حواليك.</p><a class="btn" href="#business/new">أضف نشاطك '+refIcon('arrow',19)+'</a><a class="video-preview-link" href="#preview-business">عاين نشاطك أولًا</a>'+videoEditorial('merchant')+'</section><section class="video-section"><div class="video-kicker">مساحتنا المشتركة</div><h2>الخدمات العامة على رادارك</h2><a class="video-maint-card" href="#maintenance-ui">'+refIcon('wrench',29)+'<span>خدمات الصيانة<small>صنايعية وخدمات قريبة منك</small></span>'+refIcon('arrow')+'</a><div class="video-community-links">'+[['#category/requests','مين عنده؟'],['#category/news','أخبار المنطقة'],['#category/food','هناكل إيه النهارده؟'],['#explore','كل الأقسام']].map(([u,l])=>'<a href="'+u+'">'+l+'</a>').join('')+'</div></section><footer class="video-footer"><b>النرجس</b><p>دليلك المحلي لحياة أقرب</p><a href="#account">الخصوصية والحساب</a><a href="#publish">انشر نشاطك</a><a href="#explore">كل الخدمات</a></footer>'))return;
 videoMoveNotice(main.querySelector('#video-notice-slot'));
 main.querySelector('#video-home-search').onsubmit=e=>{e.preventDefault();const q=String(new FormData(e.target).get('q')||'').trim();videoOpenDirectory(q);};
 main.querySelectorAll('[data-mood]').forEach(x=>x.onclick=()=>{videoOpenDirectory('',x.dataset.mood);});
 main.querySelectorAll('a[href="#directory-ui"]').forEach(a=>a.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();videoOpenDirectory();}));
 const out=main.querySelector('#video-featured');
 try{const rows=demoOn()?demoSearch().slice(0,6):await api.rest('businesses',{...queryParams('businesses',{area:region.value}),limit:'6'});if(!current(v))return;out.innerHTML=rows.length?(demoOn()?demoGrid(rows):cardsBusinesses(rows)):videoEmpty();if(!demoOn()){wireStores();wireFavorites();}videoCardDecor(out);}catch{if(current(v))out.textContent='تعذر تحميل الأنشطة. افتح الدليل للمحاولة مرة أخرى.';}finally{videoReturnScroll(v);}
}
function videoFilterOpen(trigger,onApply=route){const d=videoDialog('اختار اللي يناسبك','تصفية النتائج','<form id="video-filter-form"><label class="field">ترتيب حسب<select name="sort">'+videoOption(videoSorts,videoState.sort)+'</select></label><label class="field">الفئة<select name="cat">'+videoOption(videoCats,videoState.cat)+'</select></label><label class="field">المنطقة<select name="area">'+videoOption(videoAreas,region.value)+'</select></label><div class="video-filter-actions"><button type="button" class="btn secondary" id="video-clear">مسح الفلاتر</button><button class="btn" type="submit">عرض النتائج '+refIcon('arrow',18)+'</button></div></form>',trigger);
 const f=d.querySelector('form');d.querySelector('#video-clear').onclick=()=>{f.elements.sort.value='auto';f.elements.cat.value='';f.elements.area.value='all';};f.onsubmit=e=>{e.preventDefault();const x=Object.fromEntries(new FormData(f));videoState.sort=videoSorts.some(a=>a[0]===x.sort)?x.sort:'auto';videoState.cat=videoCats.some(a=>a[0]===x.cat)?x.cat:'';videoState.page=0;videoSetArea(x.area);d.close();onApply();};}
function videoChipList(list,val,attr){return list.map(([id,label])=>'<button type="button" class="video-chip" '+attr+'="'+esc(id)+'" aria-pressed="'+String(id===val)+'">'+esc(label)+'</button>').join('');}
async function videoDirectoryRows(state,stillCurrent=()=>true){
 const selected=videoCats.find(x=>x[0]===state.cat)||videoCats[0];const [,label,cat,sub]=selected;
 if(demoOn()){
  let rows=demoSearch(state.q,cat);if(state.area&&state.area!=='all')rows=rows.filter(row=>row.area_id===state.area);
  // These aliases apply to the existing fictional names only, never to real taxonomy or records.
  const aliases={restaurants:['مطعم','مطاعم'],cafes:['كافيه','كافيهات','مقهى','مقاهي'],bakery:['مخبز','مخابز','مخبوزات'],pharmacy:['صيدلية','صيدليات'],market:['سوبر ماركت'],beauty:['عناية وجمال','صالون','كوافير']};
  if(sub){const terms=aliases[state.cat]||[sub,label];rows=rows.filter(r=>terms.some(term=>normalize(r.name).includes(normalize(term))));}
  return rows.slice(state.page*24,state.page*24+25);
 }
 const params=queryParams('businesses',{q:state.q,area:state.area||region.value,cat,offset:state.page*24});params.limit='25';if(state.sort==='latest')params.order='created_at.desc,id.asc';if(sub){const rows=await api.rest('business_subcategories',{select:'id,name',category_id:'eq.'+cat,name:'eq.'+sub,enabled:'eq.true',limit:'10'});if(!stillCurrent())return [];const ids=rows.map(x=>x.id).filter(validId);if(!ids.length)return [];params.subcategory_id='in.('+ids.join(',')+')';}return api.rest('businesses',params);
}
async function videoDirectory(v){
 const s={...videoState};if(!setView(v,videoIntro('دليلك المحلي','أماكن قريبة، ناس بتحب<br>شغلها.','كل اللي محتاجه حواليك، من المطاعم المفضلة للخدمات اليومية.')+'<a class="btn video-wide" href="#business/new">'+refIcon('plus',21)+' أضف نشاطك</a><div class="video-divider"></div><form class="video-directory-search" id="video-directory-search"><div class="video-search-field">'+refIcon('search',22)+'<input type="search" name="q" maxlength="80" aria-label="بحث الدليل" placeholder="اسم مكان، خدمة، أو كلمة مفتاحية" value="'+esc(s.q)+'"></div><button type="button" class="btn secondary" id="video-filter">'+refIcon('filter',22)+' تصفية النتائج</button><button type="submit" class="video-sr">بحث</button></form><div class="video-area-chips">'+videoChipList(videoAreas,region.value,'data-area')+'</div><div class="video-category-rail">'+videoChipList(videoCats,s.cat,'data-cat')+'</div><div class="video-result-head"><span id="video-result-count" role="status">جاري التحميل…</span><button type="button" id="video-sort">'+refIcon('sort',20)+esc(videoSorts.find(x=>x[0]===s.sort)?.[1]||'تلقائي')+'</button></div><div id="video-directory-results" class="video-directory-results" aria-live="polite"></div><div id="video-notice-slot"></div><a class="video-advanced" id="video-advanced-search" href="#discover">بحث متقدم في المنتجات والخدمات '+refIcon('arrow',16)+'</a>'))return;
 videoMoveNotice(main.querySelector('#video-notice-slot'));
 const form=main.querySelector('#video-directory-search'),input=form.elements.q,out=main.querySelector('#video-directory-results'),count=main.querySelector('#video-result-count');
 let searchTimer,seq=0;
 const areaChips=[...main.querySelectorAll('[data-area]')],catChips=[...main.querySelectorAll('[data-cat]')],sortButton=main.querySelector('#video-sort');
 const advanced=main.querySelector('#video-advanced-search');const syncAdvanced=()=>{advanced.href=input.value.trim()?'#search/'+encodeURIComponent(input.value.trim().slice(0,80)):'#discover';};syncAdvanced();
 const markPending=()=>{count.textContent='جاري التحميل…';out.setAttribute('aria-busy','true');out.inert=true;out.querySelectorAll('[data-page]').forEach(x=>x.disabled=true);};
 const load=async()=>{
   if(!current(v))return;const request=++seq,query={...videoState};markPending();
   try{const rows=await videoDirectoryRows(query,()=>current(v)&&request===seq);if(!current(v)||request!==seq)return;const shown=rows.slice(0,24);count.textContent=shown.length+' نشاط محلي'+(rows.length>24?' في هذه الصفحة':'')+(demoOn()?' · أمثلة':'');
    out.innerHTML=(shown.length?(demoOn()?demoGrid(shown):cardsBusinesses(shown)):videoEmpty()+'<button type="button" class="btn secondary video-wide" id="video-reset-results">مسح البحث والفلاتر</button>')+'<div class="video-page-controls">'+(query.page?'<button class="btn secondary" data-page="-1">السابق</button>':'')+(rows.length>24?'<button class="btn secondary" data-page="1">التالي</button>':'')+'</div>';
    if(!demoOn()){wireStores();wireFavorites();}videoCardDecor(out);
    const reset=out.querySelector('#video-reset-results');if(reset)reset.onclick=()=>{input.value='';videoState.cat='';videoState.sort='auto';videoSetArea('all');applyFilters();input.focus({preventScroll:true});};
    out.querySelectorAll('[data-page]').forEach(x=>x.onclick=()=>{if(!current(v)||request!==seq)return;videoState.page=Math.max(0,query.page+Number(x.dataset.page));load();});
   }catch{if(current(v)&&request===seq){count.textContent='تعذر التحميل';out.innerHTML='<button class="btn" id="video-retry">حاول مرة أخرى</button>';out.querySelector('button').onclick=load;}}
   finally{if(current(v)&&request===seq){out.removeAttribute('aria-busy');out.inert=false;}}
 };
 const syncFilters=()=>{for(const x of areaChips)x.setAttribute('aria-pressed',String(x.dataset.area===region.value));for(const x of catChips)x.setAttribute('aria-pressed',String(x.dataset.cat===videoState.cat));sortButton.innerHTML=refIcon('sort',20)+esc(videoSorts.find(x=>x[0]===videoState.sort)?.[1]||'تلقائي');};
 const applyFilters=()=>{clearTimeout(searchTimer);if(!current(v))return;videoState.q=input.value.trim();videoState.page=0;syncAdvanced();syncFilters();return load();};
 const openFilters=e=>videoFilterOpen(e.currentTarget,applyFilters);
 main.querySelector('#video-filter').onclick=openFilters;sortButton.onclick=openFilters;
 form.onsubmit=e=>{e.preventDefault();applyFilters();};
 input.addEventListener('input',()=>{if(!current(v))return;syncAdvanced();clearTimeout(searchTimer);videoState.q=input.value.trim();videoState.page=0;++seq;markPending();searchTimer=setTimeout(applyFilters,300);});
 areaChips.forEach(x=>x.onclick=()=>{videoSetArea(x.dataset.area);applyFilters();});
 catChips.forEach(x=>x.onclick=()=>{videoState.cat=x.dataset.cat;applyFilters();});
 await load();videoReturnScroll(v);
}
function videoOfferData(x,isDemo){return isDemo?{title:x.item,description:x.description,name:x.name,area:x.area_id,price:x.price,old:x.price+Math.ceil(x.price*.2),url:'#demo-store/'+esc(x.id),demo:true}:{title:x.title,description:x.description,name:x.businesses?.name||'نشاط محلي',area:x.businesses?.area_id,price:x.price,old:x.old_price,url:'#store/'+esc(x.business_id),report:'#report/offer_id/'+esc(x.id),bid:x.business_id,cat:x.businesses?.category_id};}
function videoOfferPhoto(o){return o.bid&&validId(o.bid)?photoCover09('business',o.bid,o.cat):'<div class="video-offer-placeholder">'+refIcon('tag',36)+'</div>';}
function videoOfferPrices(o){return '<span class="video-price">'+(o.old!=null?'<del>'+esc(priceText(o.old))+'</del>':'')+'<strong>'+esc(priceText(o.price))+'</strong></span>';}
async function videoOffers(v){
 if(!setView(v,videoIntro('عروض الحي','حاجات حلوة، <em>بسعر أحلى.</em>','عروض محلية من أنشطة النرجس. التفاصيل عند صاحب النشاط مباشرة.')+'<div class="video-divider"></div><div id="video-offer-results" aria-live="polite">جاري التحميل…</div><div id="video-notice-slot"></div><a class="video-advanced" href="#compare">أوفر فين؟ '+refIcon('arrow',16)+'</a>'))return;
 videoMoveNotice(main.querySelector('#video-notice-slot'));const out=main.querySelector('#video-offer-results');
 try{const rows=demoOn()?demoSearch().filter(x=>x.price!=null).slice(0,8):await api.rest('offers',queryParams('offers',{area:region.value}));if(!current(v))return;if(!rows.length){out.innerHTML='<div class="video-empty">'+refIcon('tag',38)+'<strong>مفيش عروض متاحة دلوقتي</strong><p>تقدر تستكشف الأنشطة القريبة منك.</p><a class="btn secondary" href="#directory-ui">افتح الدليل</a></div>';return;}const all=rows.map(x=>videoOfferData(x,demoOn())),a=all[0];out.innerHTML='<article class="video-offer-feature"><div><span class="video-offer-pill">'+(a.demo?'عرض توضيحي':'من عروض الحي')+'</span><h2>'+esc(a.title)+'</h2><p>'+esc(a.description)+'</p>'+videoOfferPrices(a)+'<a class="btn" href="'+a.url+'">تفاصيل العرض '+refIcon('arrow',18)+'</a>'+(a.report?'<a class="video-report" href="'+a.report+'">إبلاغ</a>':'')+'</div><div class="video-offer-arch">'+videoOfferPhoto(a)+'</div></article><section class="video-section"><div class="video-kicker">محدثة من أصحاب الأنشطة</div><h2>عروض شغالة دلوقتي</h2><div class="video-offer-list">'+all.map(o=>'<article><a class="video-offer-row" href="'+o.url+'">'+videoOfferPhoto(o)+'<span><small>'+esc(o.area?areaName(o.area):'النرجس')+(o.demo?' · مثال':'')+'</small><b>'+esc(o.title)+'</b><small>'+esc(o.name)+'</small>'+videoOfferPrices(o)+'</span>'+refIcon('chevron',18)+'</a>'+(o.report?'<a class="video-report" href="'+o.report+'">إبلاغ</a>':'')+'</article>').join('')+'</div></section>';}catch{if(current(v)){out.innerHTML='<div class="video-empty"><p>تعذر تحميل العروض.</p><button type="button" class="btn secondary" id="video-retry-offers">حاول مرة أخرى</button></div>';out.querySelector('#video-retry-offers').onclick=()=>{if(current(v))route();};}}finally{videoReturnScroll(v);}
}
function videoMaintenance(v){setView(v,videoIntro('مساحتنا المشتركة','خدمات الصيانة','صنايعية وخدمات قريبة منك في النرجس.')+'<a class="video-maint-card" href="#category/services">'+refIcon('wrench',32)+'<span>دليل الصنايعية<small>استكشف خدمات الصيانة</small></span>'+refIcon('arrow')+'</a><a class="video-maint-card" href="#community/urgent">'+refIcon('siren',30)+'<span>الحقني<small>طلبات الخدمات العاجلة</small></span>'+refIcon('arrow')+'</a><a class="video-maint-card" href="#urgent-now">'+refIcon('shop',30)+'<span>متاح دلوقتي<small>الخدمات المتاحة حاليًا</small></span>'+refIcon('arrow')+'</a><a class="btn video-wide" href="#publish">انشر طلبك أو نشاطك</a>');}
let videoLastPublic='#home',videoAuthPreview=null;
function videoCapturePublic(){
 if(!['home','directory-ui','offers-ui','maintenance-ui'].includes(document.body.dataset.refPage||''))return null;
 const copy=main.cloneNode(true);copy.removeAttribute('id');copy.removeAttribute('tabindex');copy.removeAttribute('aria-label');copy.className='video-auth-preview-content';
 copy.querySelectorAll('dialog,script,#demo-mode').forEach(el=>el.remove());
 for(const el of copy.querySelectorAll('*')){for(const attr of Array.from(el.attributes)){if(attr.name==='id'||attr.name==='name'||attr.name==='action'||attr.name==='href'||attr.name.startsWith('data-')||attr.name.startsWith('on'))el.removeAttribute(attr.name);}if(el.matches('input,textarea')){el.value='';el.removeAttribute('value');}if(el.matches('select'))el.selectedIndex=0;}
 const wrap=document.createElement('div');wrap.className='video-auth-preview';wrap.inert=true;wrap.setAttribute('aria-hidden','true');wrap.append(copy);return {wrap,scroll:window.scrollY};
}
function videoAuthSheet(){
 const f=main.querySelector('#auth-form');if(!f||f.closest('dialog'))return;const panel=f.closest('section.panel');if(!panel)return;
 const d=document.createElement('dialog');d.className='video-sheet video-auth-sheet';d.setAttribute('aria-labelledby','video-auth-title');d.innerHTML='<div class="video-sheet-inner"><div class="video-grip"></div><header class="video-sheet-head"><div><small class="video-kicker">حسابك ومساحتك</small><h2 id="video-auth-title">أهلاً بيك في النرجس</h2></div><button type="button" class="video-circle" aria-label="إغلاق" data-close>'+refIcon('close')+'</button></header></div>';panel.before(d);panel.querySelector('h1')?.remove();d.firstElementChild.append(panel);const preview=videoAuthPreview;if(preview)main.prepend(preview.wrap);const dismiss=()=>{if(d.open)d.close();if(location.hash==='#account'){location.hash=videoLastPublic;if(preview)requestAnimationFrame(()=>requestAnimationFrame(()=>window.scrollTo(0,preview.scroll)));}};d.querySelector('[data-close]').onclick=dismiss;d.addEventListener('cancel',e=>{e.preventDefault();dismiss();});d.addEventListener('click',e=>{if(e.target===d)dismiss();});d.showModal();if(preview)preview.wrap.scrollTop=preview.scroll;
}
function videoDecor(){const p=(location.hash.slice(1)||'home').split('/')[0];videoMark();if(p==='account')videoAuthSheet();if(['store','demo-store'].includes(p)){const back=main.querySelector(':scope > a.back');if(back&&videoDetailOrigin?.detail===videoDetailKey(location.hash)){back.href=videoDetailOrigin.source;back.textContent='‹ رجوع';}const a=main.querySelector('article.business,article.demo-card');if(a){a.classList.add('video-profile');const cover=a.querySelector('.activity-cover,.demo-art');const fav=a.querySelector('[data-fav]');if(cover&&fav&&!fav.classList.contains('video-bookmark')){fav.classList.add('video-bookmark');fav.setAttribute('aria-label','حفظ النشاط');cover.append(fav);fav.innerHTML=refIcon('bookmark',19);}const heading=main.querySelector(':scope > h1');if(heading&&a.querySelector('h2'))heading.classList.add('video-sr');if(cover&&!cover.querySelector('.video-area-badge')){const tag=a.querySelector('.tag');if(tag){const l=document.createElement('span');l.className='video-area-badge';l.textContent=tag.textContent;cover.append(l);}}}}}
const videoBeforeRoute=route,videoBeforeView=setView;
setView=function(v,html){const ok=videoBeforeView(v,html);if(ok)videoDecor();return ok;};
route=function(){
 const [p,cat='']=(location.hash.slice(1)||'home').split('/');
 const next=location.hash||'#home',previous=videoRenderedHash;videoRenderedHash=next;
 if(next!==previous){videoPendingReturn=null;if(videoDetailOrigin){if(next===videoDetailOrigin.source&&videoDetailKey(previous)===videoDetailOrigin.detail){videoPendingReturn=videoDetailOrigin;videoDetailOrigin=null;}else if(next!==videoDetailOrigin.source&&videoDetailKey(next)!==videoDetailOrigin.detail&&p!=='account')videoDetailOrigin=null;}}
 if(p==='account'){if(document.body.dataset.refPage!=='account')videoAuthPreview=videoCapturePublic();}else videoAuthPreview=null;
 if(['home','directory-ui','offers-ui','maintenance-ui','explore','directory','discover','search','category','community','store','demo-store'].includes(p))videoLastPublic=location.hash||'#home';
 document.querySelector('#video-dialog')?.close();
 if(['home','directory-ui','offers-ui','maintenance-ui','more'].includes(p)||(p==='category'&&cat==='offers')){
  const v=++viewVersion;videoDemoNotice();videoMark();
  if(p==='home')videoHome(v).catch(()=>fail(v));
  else if(p==='directory-ui')videoDirectory(v).catch(()=>fail(v));
  else if(p==='maintenance-ui')videoMaintenance(v);
  else if(p==='more'){location.replace('#home');}
  else videoOffers(v).catch(()=>fail(v));return;
 }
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
window.nargisHomeFeed=async function(){
 const demo=demoOn();
 const rows=demo?demoRegion(demoData).slice(0,6):await api.rest('businesses',{...queryParams('businesses',{area:region.value}),limit:'6'});
 return {demo,rows:rows.map(row=>({id:String(row.id),name:String(row.name||''),area:areaName(row.area_id),category:catName(row.category_id),demo}))};
};
window.nargisHomeAdsFeed=async function(){
 const now=new Date().toISOString();
 const rows=await api.rest('home_ad_slots',{select:'slot,title,media_type,media_b64,target_kind,target_value',enabled:'eq.true',starts_at:'lte.'+now,ends_at:'gt.'+now,order:'slot.asc',limit:'3'});
 return (rows||[]).filter(row=>Number(row.slot)>=1&&Number(row.slot)<=3&&typeof row.title==='string'&&typeof row.media_b64==='string').map(row=>{
  let externalUrl='';
  if(row.target_kind==='external'){try{const url=new URL(row.target_value);if(url.protocol==='https:'&&!url.username&&!url.password)externalUrl=url.href;}catch{}}
  return {slot:Number(row.slot),title:String(row.title),media_type:String(row.media_type),media_b64:String(row.media_b64),target_kind:String(row.target_kind),target_value:String(row.target_value),externalUrl};
 });
};
window.nargisHomeAdsAdminFeed=async function(){
 return api.rest('home_ad_slots',{select:'slot,title,media_type,media_b64,target_kind,target_value,enabled,starts_at,ends_at',order:'slot.asc',limit:'3'});
};
window.nargisHomeAdTargets=async function(){
 const now=new Date().toISOString();
 const [businesses,products,offers,posts]=await Promise.all([
  api.rest('businesses',{select:'id,name,area_id',status:'eq.approved',paused:'eq.false',order:'name.asc,id.asc',limit:'200'}),
  api.rest('catalog_items',{select:'id,name,business_id,businesses!inner(name,status,paused)',status:'eq.approved',available:'eq.true','businesses.status':'eq.approved','businesses.paused':'eq.false',order:'created_at.desc,id.asc',limit:'200'}),
  api.rest('offers',{select:'id,title,business_id,businesses!inner(name,status,paused)',status:'eq.approved',starts_at:'lte.'+now,ends_at:'gt.'+now,'businesses.status':'eq.approved','businesses.paused':'eq.false',order:'created_at.desc,id.asc',limit:'200'}),
  api.rest('community_posts',{select:'id,title,kind',status:'eq.approved',closed:'eq.false',expires_at:'gt.'+now,order:'created_at.desc,id.asc',limit:'200'})
 ]);
 return [
  ...(businesses||[]).map(row=>({target_kind:'business',target_value:String(row.id),label:`${row.name} · ${areaName(row.area_id)}`})),
  ...(products||[]).map(row=>({target_kind:'product',target_value:String(row.id),label:`${row.name} · ${row.businesses?.name||'نشاط محلي'}`})),
  ...(offers||[]).map(row=>({target_kind:'offer',target_value:String(row.id),label:`${row.title} · ${row.businesses?.name||'نشاط محلي'}`})),
  ...(posts||[]).map(row=>({target_kind:'post',target_value:String(row.id),label:`${row.title} · ${communityKinds[row.kind]||'منشور'}`}))
 ];
};
window.nargisResolveHomeAdTarget=async function(ad){
 const kind=String(ad?.target_kind||''),id=String(ad?.target_value||'');
 if(kind==='external'){try{const url=new URL(id);return url.protocol==='https:'&&!url.username&&!url.password?url.href:'';}catch{return '';}}
 if(!validId(id))return '';
 if(kind==='business'){
  const rows=await api.rest('businesses',{select:'id',id:'eq.'+id,status:'eq.approved',paused:'eq.false',limit:'1'});
  return rows.length?'#store/'+encodeURIComponent(id):'';
 }
 if(kind==='product'){
  const rows=await api.rest('catalog_items',{select:'id,business_id,businesses!inner(status,paused)',id:'eq.'+id,status:'eq.approved',available:'eq.true','businesses.status':'eq.approved','businesses.paused':'eq.false',limit:'1'});
  return rows.length&&validId(rows[0].business_id)?'#store/'+encodeURIComponent(rows[0].business_id)+'/0/0/item/'+encodeURIComponent(id):'';
 }
 if(kind==='offer'){
  const now=new Date().toISOString(),rows=await api.rest('offers',{select:'id,business_id,businesses!inner(status,paused)',id:'eq.'+id,status:'eq.approved',starts_at:'lte.'+now,ends_at:'gt.'+now,'businesses.status':'eq.approved','businesses.paused':'eq.false',limit:'1'});
  return rows.length&&validId(rows[0].business_id)?'#store/'+encodeURIComponent(rows[0].business_id)+'/0/0/offer/'+encodeURIComponent(id):'';
 }
 if(kind==='post'){
  const now=new Date().toISOString(),rows=await api.rest('community_posts',{select:'id',id:'eq.'+id,status:'eq.approved',closed:'eq.false',expires_at:'gt.'+now,limit:'1'});
  return rows.length?'#post/'+encodeURIComponent(id):'';
 }
 return '';
};
window.nargisSaveHomeAd=async function(row){
 const kinds=new Set(['business','product','offer','post','external']),types=new Set(['image/jpeg','image/png','image/webp','image/gif','video/mp4']);
 if(!Number.isInteger(row?.slot)||row.slot<1||row.slot>3||!String(row.title||'').trim()||String(row.title).trim().length>80)throw Error('بيانات الإعلان غير مكتملة.');
 if(!types.has(row.media_type)||typeof row.media_b64!=='string'||row.media_b64.length<4||row.media_b64.length>2000000||!/^[A-Za-z0-9+/]+={0,2}$/.test(row.media_b64))throw Error('الوسيط غير صالح أو حجمه أكبر من المسموح.');
 if(!kinds.has(row.target_kind)||!String(row.target_value||'').trim()||String(row.target_value).length>1000)throw Error('اختر وجهة صالحة للإعلان.');
 if(row.target_kind==='external'){let url;try{url=new URL(row.target_value);}catch{throw Error('الرابط الخارجي غير صالح.');}if(url.protocol!=='https:'||url.username||url.password)throw Error('الروابط الخارجية يجب أن تستخدم HTTPS.');}
 else if(!validId(row.target_value))throw Error('معرّف الوجهة غير صالح.');
 if(new Date(row.ends_at)<=new Date(row.starts_at))throw Error('وقت نهاية الإعلان يجب أن يكون بعد بدايته.');
 return api.rest('home_ad_slots',{on_conflict:'slot'},{method:'POST',body:row,prefer:'resolution=merge-duplicates,return=representation'});
};
// The React discovery cards request one approved public cover only when visible.
window.nargisApprovedBusinessPhoto=async function(id){
 if(demoOn()||!validId(id))return '';
 const [photo]=await api.rest('entity_photos',{select:'image_b64',business_id:'eq.'+id,status:'eq.approved',limit:'1'});
 const data=photo?.image_b64;
 return typeof data==='string'&&data.length>=16&&data.length<=128000&&data.length%4===0&&/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(data)?'data:image/jpeg;base64,'+data:'';
};
window.nargisOpenDirectory=(q='',cat='')=>videoOpenDirectory(q,cat);

window.nargisRoleHomeFeed=async function(role){
 const user=await api.user();if(!user)return {state:'signed-out'};
 if(role==='business'){
  const rows=await api.rest('businesses',{select:'id,name,status,category_id,area_id,paused',owner_id:'eq.'+user.id,order:'created_at.desc,id.desc',limit:'25'});
  return {state:'ready',businesses:rows.map(row=>({id:String(row.id),name:String(row.name||''),status:String(row.status||''),paused:!!row.paused,area:areaName(row.area_id),category:catName(row.category_id)}))};
 }
 const admins=await api.rest('admin_members',{select:'user_id',user_id:'eq.'+user.id,limit:'1'});if(!admins.length)return {state:'unauthorized'};
 const rows=await api.rpc('admin_queue_counts',{});const queue=Object.fromEntries((rows||[]).map(row=>[String(row.entity_type),Math.max(0,Number(row.total)||0)]));const total=Object.values(queue).reduce((sum,count)=>sum+count,0);
 return {state:'ready',queue,total};
};

window.nargisDirectorySelection=()=>({q:videoState.q||'',cat:videoState.cat||'',sort:videoState.sort||'auto',page:videoState.page||0});
window.nargisDirectoryUpdate=({q=videoState.q,cat=videoState.cat,sort=videoState.sort,page=videoState.page}={})=>{videoState.q=String(q||'').trim().slice(0,80);videoState.cat=videoCats.some(row=>row[0]===cat)?cat:'';videoState.sort=sort==='latest'?'latest':'auto';videoState.page=Number.isInteger(page)&&page>=0?Math.min(page,100):0;};
window.nargisDirectoryFilters=()=>videoCats.filter(row=>row[0]).map(([id,label])=>[id,label]);
window.nargisDirectoryPage=async function({q='',cat='',sort='auto',page=0,area='all'}={}){
 const safeCat=videoCats.some(row=>row[0]===cat)?cat:'';
 const safePage=Number.isInteger(page)&&page>=0?Math.min(page,100):0;
 const rows=await videoDirectoryRows({q:String(q).trim().slice(0,80),cat:safeCat,sort:sort==='latest'?'latest':'auto',page:safePage,area:area==='n1'||area==='n2'?area:'all'});
 const demo=demoOn();
 return {demo,hasMore:rows.length>24,items:rows.slice(0,24).map(row=>({id:String(row.id),name:String(row.name||''),area:areaName(row.area_id),category:catName(row.category_id),demo}))};
};
window.nargisOffersFeed=async function(){
 const demo=demoOn();
 let rows;
 if(demo)rows=demoSearch().filter(row=>row.price!=null).slice(0,25);
 else {const params=queryParams('offers',{area:region.value});params.limit='25';rows=await api.rest('offers',params);}
 return {demo,hasMore:rows.length>24,offers:rows.slice(0,24).map(row=>demo?{id:String(row.id),title:String(row.item||''),description:String(row.description||''),business:String(row.name||''),area:areaName(row.area_id),price:row.price,oldPrice:null,url:'#demo-store/'+encodeURIComponent(row.id),report:null}:{id:String(row.id),businessId:String(row.business_id||''),title:String(row.title||''),description:String(row.description||''),business:String(row.businesses?.name||'نشاط محلي'),area:areaName(row.businesses?.area_id),price:row.price,oldPrice:row.old_price,url:'#store/'+encodeURIComponent(row.business_id),report:'#report/offer_id/'+encodeURIComponent(row.id)})};
};
window.nargisResidentStoreData=async function(id,itemPage=0,offerPage=0,selectedItem='',selectedOffer=''){
 if(!validId(id))return {state:'unavailable'};
 const page=value=>Number.isSafeInteger(Number(value))&&Number(value)>=0&&Number(value)<=10000?Number(value):0;
 const ip=page(itemPage),op=page(offerPage),businesses=await api.rest('businesses',{select:businessFields,id:'eq.'+id,status:'eq.approved',paused:'eq.false',limit:'1'});
 if(!businesses.length)return {state:'unavailable'};
 const params=(type,offset)=>({...queryParams(type,{area:region?.value||'all'}),business_id:'eq.'+id,limit:'25',offset:String(offset*24)});
 const itemId=validId(selectedItem)?selectedItem:'',offerId=validId(selectedOffer)?selectedOffer:'';
 const [items,offers,photos,targetItems,targetOffers]=await Promise.all([api.rest('catalog_items',params('catalog_items',ip)),api.rest('offers',params('offers',op)),api.rest('entity_photos',{select:'image_b64,business_id',business_id:'eq.'+id,status:'eq.approved',limit:'1'}).catch(()=>[]),itemId?api.rest('catalog_items',{select:catalogFields,business_id:'eq.'+id,id:'eq.'+itemId,status:'eq.approved',available:'eq.true',limit:'1'}):Promise.resolve([]),offerId?api.rest('offers',{select:offerFields,business_id:'eq.'+id,id:'eq.'+offerId,status:'eq.approved',...queryParams('offers',{area:region?.value||'all'}),limit:'1'}):Promise.resolve([])]);
 const visibleItems=items.slice(0,24),visibleOffers=offers.slice(0,24);
 if(targetItems[0]&&!visibleItems.some(row=>row.id===targetItems[0].id))visibleItems.push(targetItems[0]);
 if(targetOffers[0]&&!visibleOffers.some(row=>row.id===targetOffers[0].id))visibleOffers.push(targetOffers[0]);
 return {state:'ready',business:businesses[0],items:visibleItems,offers:visibleOffers,hasMoreItems:items.length>24,hasMoreOffers:offers.length>24,itemPage:ip,offerPage:op,photo:photos[0]?.image_b64||null};
};
window.nargisRecordStoreInteraction=(id,event)=>record05(id,event);
window.nargisBusinessFormData=async function(id=''){
 const user=await api.user();if(!user)return {state:'signed-out'};
 const allowed=new Set(['shops','food','services','homebiz','delivery','property','health','education']);
 const businessTypes=categories.filter(row=>allowed.has(row[0])).map(([key,label])=>[key,label]);
 const modes={...serviceModes12};let business={name:'',category_id:'shops',subcategory_id:'',area_id:region.value==='n2'?'n2':'n1',description:'',public_location:'',hours_text:'',service_mode:'contact',public_phone:'',contact_consent:false};
 if(id){if(!validId(id))return {state:'error'};const rows=await api.rest('businesses',{select:'id,name,category_id,subcategory_id,area_id,description,public_location,hours_text,service_mode,public_phone,status',id:'eq.'+id,owner_id:'eq.'+user.id,limit:'1'});if(!rows.length||rows[0].status==='suspended')return {state:'error'};business={...business,...rows[0],contact_consent:false};}
 else {const draft=storage.get('nargis-preview-draft',{});if(draft&&typeof draft==='object')business={...business,name:typeof draft.name==='string'?draft.name.slice(0,80):'',description:typeof draft.description==='string'?draft.description.slice(0,500):'',category_id:allowed.has(draft.category_id)?draft.category_id:'shops',area_id:['n1','n2'].includes(draft.area_id)?draft.area_id:business.area_id};}
 const specialties=await api.rest('business_subcategories',{select:'id,name,category_id,enabled',order:'name.asc,id.asc',limit:'1000'});
 return {state:'ready',categories:businessTypes,modes,specialties:specialties.filter(row=>row.enabled||row.id===business.subcategory_id),business};
};
window.nargisSaveBusiness=async function(id,form){
 const user=await api.user();if(!user)throw Error('سجّل الدخول قبل إرسال النشاط.');
 if(!form.contact_consent)throw Error('وافق على نشر رقم التواصل بعد اعتماد النشاط.');
 const categories=new Set(['shops','food','services','homebiz','delivery','property','health','education']);
 const phone=String(form.public_phone||'');if(!/^01[0125][0-9]{8}$/.test(phone))throw Error('أدخل رقم هاتف مصري صحيحًا.');
 const payload={name:String(form.name||'').trim(),category_id:categories.has(form.category_id)?form.category_id:'shops',subcategory_id:form.subcategory_id||null,area_id:['n1','n2'].includes(form.area_id)?form.area_id:'n1',description:String(form.description||'').trim(),public_location:String(form.public_location||'').trim()||null,hours_text:String(form.hours_text||'').trim()||null,service_mode:Object.hasOwn(serviceModes12,form.service_mode)?form.service_mode:'contact',public_phone:phone,contact_consent:true};
 if(payload.name.length<2||payload.name.length>80||payload.description.length<5||payload.description.length>500)throw Error('راجع اسم النشاط والوصف.');
 const editing=Boolean(id);if(editing&&!validId(id))throw Error('معرّف النشاط غير صالح.');
 if(payload.subcategory_id){const matches=await api.rest('business_subcategories',{select:'id',id:'eq.'+payload.subcategory_id,category_id:'eq.'+payload.category_id,enabled:'eq.true',limit:'1'});if(!matches.length)throw Error('التخصص غير متاح لهذا التصنيف. اختر تخصصًا آخر.');}
 const rows=await api.rest('businesses',editing?{id:'eq.'+id,owner_id:'eq.'+user.id}:{},{method:editing?'PATCH':'POST',body:editing?{...payload,status:'pending'}:payload,prefer:'return=representation'});
 if(!rows?.length)throw Error('تعذر إرسال النشاط. تأكد من صلاحية الحساب والبيانات.');
 if(!editing)storage.set('nargis-preview-draft',{});return rows[0];
};
window.nargisBusinessManageFeed=async function(id){
 const user=await api.user();if(!user)return {state:'signed-out'};if(!validId(id))return {state:'unavailable'};
 const businesses=await api.rest('businesses',{select:'id,name,description,status,category_id,area_id,paused',id:'eq.'+id,owner_id:'eq.'+user.id,limit:'1'});if(!businesses.length)return {state:'unavailable'};
 const [items,offers,metrics]=await Promise.all([api.rest('catalog_items',{select:'id,business_id,kind,name,description,price,available,status,created_at',business_id:'eq.'+id,order:'created_at.desc,id.desc',limit:'25'}),api.rest('offers',{select:'id,business_id,title,description,price,old_price,starts_at,ends_at,status,created_at',business_id:'eq.'+id,order:'created_at.desc,id.desc',limit:'25'}),api.rpc('merchant_metrics',{p_business:id}).catch(()=>null)]);
 const metricRows=Array.isArray(metrics)?metrics:null;
 return {state:'ready',business:businesses[0],items,offers,metrics:metricRows};
};
window.nargisBusinessItemFormData=async function(type,businessId,itemId=''){
 const user=await api.user();if(!user)return {state:'signed-out'};if(!['catalog_items','offers'].includes(type)||!validId(businessId)||(itemId&&!validId(itemId)))return {state:'unavailable'};
 const businesses=await api.rest('businesses',{select:'id,name,status,owner_id',id:'eq.'+businessId,owner_id:'eq.'+user.id,limit:'1'});const business=businesses[0];if(!business||business.status!=='approved')return {state:'unavailable'};
 const fresh=type==='offers'?{title:'',description:'',price:'',old_price:'',starts_at:new Date().toISOString(),ends_at:new Date(Date.now()+86400000).toISOString()}:{name:'',kind:'product',description:'',price:'',available:true};let item=fresh;
 if(itemId){const fields=type==='offers'?offerFields:catalogFields;const rows=await api.rest(type,{select:fields,id:'eq.'+itemId,business_id:'eq.'+businessId,limit:'1'});if(!rows.length||rows[0].status==='suspended')return {state:'unavailable'};item=rows[0];}
 return {state:'ready',business,item};
};
window.nargisSaveBusinessItem=async function(type,businessId,itemId,form){
 const user=await api.user();if(!user)throw Error('سجّل الدخول قبل الحفظ.');if(!['catalog_items','offers'].includes(type)||!validId(businessId)||(itemId&&!validId(itemId)))throw Error('بيانات العنصر غير صالحة.');
 const businesses=await api.rest('businesses',{select:'id,status',id:'eq.'+businessId,owner_id:'eq.'+user.id,limit:'1'});if(!businesses[0]||businesses[0].status!=='approved')throw Error('اعتماد النشاط مطلوب قبل إضافة العناصر.');
 const editing=Boolean(itemId);if(editing){const prior=await api.rest(type,{select:'id,status',id:'eq.'+itemId,business_id:'eq.'+businessId,limit:'1'});if(!prior[0]||prior[0].status==='suspended')throw Error('العنصر غير متاح للتعديل.');}
 let payload;
 if(type==='offers'){
  const title=String(form.title||'').trim(),description=String(form.description||'').trim(),price=Number(form.price),oldPrice=form.old_price===''||form.old_price==null?null:Number(form.old_price),start=new Date(form.starts_at),end=new Date(form.ends_at);
  if(title.length<2||title.length>100||description.length<5||description.length>500||!Number.isFinite(price)||price<0||price>9999999999)throw Error('راجع اسم العرض والوصف والسعر.');
  if(oldPrice!==null&&(!Number.isFinite(oldPrice)||oldPrice<=price))throw Error('السعر السابق يجب أن يكون أعلى من سعر العرض.');
  if(Number.isNaN(+start)||Number.isNaN(+end)||end<=start)throw Error('نهاية العرض يجب أن تكون بعد بدايته.');
  payload={title,description,price,old_price:oldPrice,starts_at:start.toISOString(),ends_at:end.toISOString()};
 }else{
  const name=String(form.name||'').trim(),description=String(form.description||'').trim(),price=form.price===''||form.price==null?null:Number(form.price);
  if(name.length<2||name.length>100||description.length>500||(price!==null&&(!Number.isFinite(price)||price<0||price>9999999999))||!['product','menu','service'].includes(form.kind))throw Error('راجع اسم العنصر والوصف والسعر والنوع.');
  payload={name,kind:form.kind,description:description||null,price,available:form.available!==false};
 }
 const rows=await api.rest(type,editing?{id:'eq.'+itemId,business_id:'eq.'+businessId}:{},{method:editing?'PATCH':'POST',body:editing?{...payload,status:'pending'}:{...payload,business_id:businessId},prefer:'return=representation'});
 if(!rows?.length)throw Error('تعذر حفظ العنصر. راجع البيانات وصلاحية النشاط.');return rows[0];
};
