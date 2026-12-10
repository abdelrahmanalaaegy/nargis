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
const videoCats=[['','الكل','',''],['dining','مطاعم وكافيهات','shops','مطاعم وكافيهات'],['restaurants','مطاعم','shops','مطاعم'],['cafes','كافيهات','shops','كافيهات'],['bakery','مخبوزات','shops','مخبوزات'],['pharmacy','صيدليات','shops','صيدليات'],['market','سوبر ماركت','shops','سوبر ماركت'],['services','خدمات ومهن','services',''],['fitness','جيم ورياضة','services','جيم ولياقة بدنية'],['nursery','حضانات أطفال','education','حضانة'],['beauty','عناية وجمال','services','مراكز تجميل وعناية شخصية'],['women-salon','كوافير حريمي','services','كوافير حريمي'],['men-salon','حلاقة رجالي','services','حلاق وكوافير رجالي'],...categories.filter(c=>businessCategories.has(c[0])&&!['services'].includes(c[0])).map(c=>[c[0],c[1],c[0],''])];
const videoAreas=[['all','الكل'],['n1','النرجس 1'],['n2','النرجس 2']];
const videoSorts=[['auto','تلقائي'],['latest','الأحدث']];
const videoState={cat:'',q:'',sort:'auto',page:0};
// Keep return state in memory only, never in persistent storage or public URLs.
let videoRenderedHash=location.hash||'#home',videoDetailOrigin=null,videoPendingReturn=null;
const videoDetailKey=h=>{const [p,id='']=String(h).replace(/^#/,'').split('/');return ['store','demo-store'].includes(p)&&id?p+'/'+id:'';};
function videoOpenDirectory(q='',cat=''){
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
 const extras='<details class="video-menu-extra"><summary>المزيد من الخدمات '+refIcon('chevron',17)+'</summary><div class="video-menu-list">'+rows(videoMenu.slice(6))+'</div><label class="field video-menu-area">منطقتك<select id="video-menu-area">'+videoOption(videoAreas,region.value)+'</select></label>'+(demoAllowed()?'<button type="button" class="btn secondary video-wide" id="video-toggle-demo">'+(demoOn()?'عرض البيانات الحقيقية':'شوف أمثلة العرض')+'</button>':'')+'</details>';
 const d=videoDialog('القائمة','', '<div class="video-menu-list video-menu-primary">'+rows(videoMenu.slice(0,6))+'</div>'+extras,trigger);d.classList.add('video-menu-sheet');
 d.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>d.close()));d.querySelector('#video-menu-area').onchange=e=>{videoSetArea(e.target.value);d.close();route();};const demoToggle=d.querySelector('#video-toggle-demo');if(demoToggle)demoToggle.onclick=()=>{storage.set('nargis-demo',!demoOn());window.dispatchEvent(new Event('nargis-demo-change'));d.close();route();};
}
function videoDemoNotice(){demoNotice();const n=document.querySelector('#demo-mode');if(n){n.querySelector('span').textContent=demoOn()?'أمثلة توضيحية — ليست أنشطة حقيقية':'البيانات الحقيقية';n.querySelector('button').onclick=()=>{storage.set('nargis-demo',!demoOn());window.dispatchEvent(new Event('nargis-demo-change'));route();};}}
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
function directorySpecialtyId(value){const v=String(value||'');return v.startsWith('specialty:')&&validId(v.slice(10))?v.slice(10):null;}
async function videoDirectoryRows(state,stillCurrent=()=>true){
 const specialty=directorySpecialtyId(state.cat);
 if(specialty){if(demoOn())return [];const rows=await api.rest('business_subcategories',{select:'id,category_id',id:'eq.'+specialty,enabled:'eq.true',limit:'1'});if(!stillCurrent()||!rows.length||!businessCategories.has(rows[0].category_id))return [];const params=queryParams('businesses',{q:state.q,area:state.area||region.value,cat:rows[0].category_id,offset:state.page*24});params.limit='25';params.subcategory_id='eq.'+specialty;if(state.sort==='latest')params.order='created_at.desc,id.asc';return api.rest('businesses',params);}
 const selected=videoCats.find(x=>x[0]===state.cat)||videoCats[0];const [,label,cat,sub]=selected;
 if(demoOn()){
  let rows=demoSearch(state.q,cat);if(state.area&&state.area!=='all')rows=rows.filter(row=>row.area_id===state.area);
  // These aliases apply to the existing fictional names only, never to real taxonomy or records.
  const aliases={dining:['مطعم','مطاعم','كافيه','كافيهات','مقهى','مقاهي'],restaurants:['مطعم','مطاعم'],cafes:['كافيه','كافيهات','مقهى','مقاهي'],bakery:['مخبز','مخابز','مخبوزات'],pharmacy:['صيدلية','صيدليات'],market:['سوبر ماركت'],beauty:['عناية وجمال','صالون','كوافير']};
  if(sub){const terms=aliases[state.cat]||[sub,label];rows=rows.filter(r=>terms.some(term=>normalize(r.name).includes(normalize(term))));}
  return rows.slice(state.page*24,state.page*24+25);
 }
 const params=queryParams('businesses',{q:state.q,area:state.area||region.value,cat,offset:state.page*24});params.limit='25';if(state.sort==='latest')params.order='created_at.desc,id.asc';if(sub){const rows=await api.rest('business_subcategories',{select:'id,name',category_id:'eq.'+cat,name:({dining:'in.(مطاعم,كافيهات)',nursery:'in.(حضانة,حضانة أطفال)',fitness:'in.(جيم ولياقة بدنية,أكاديميات رياضية)',beauty:'in.(مراكز تجميل وعناية شخصية,كوافير حريمي,حلاق وكوافير رجالي)'})[state.cat]||'eq.'+sub,enabled:'eq.true',limit:'10'});if(!stillCurrent())return [];const ids=rows.map(x=>x.id).filter(validId);if(!ids.length)return [];params.subcategory_id='in.('+ids.join(',')+')';}return api.rest('businesses',params);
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
 return {demo,rows:rows.map(row=>({id:String(row.id),name:String(row.name||''),area:areaName(row.area_id),category:catName(row.category_id),publicPhone:demo?'':String(row.public_phone||''),demo}))};
};
// The React discovery cards request one approved public cover only when visible.
window.nargisApprovedBusinessPhoto=async function(id){
 if(demoOn()||!validId(id))return '';
 const [photo]=await api.rest('entity_photos',{select:'image_b64',business_id:'eq.'+id,status:'eq.approved',limit:'1'});
 const data=photo?.image_b64;
 return typeof data==='string'&&data.length>=16&&data.length<=128000&&data.length%4===0&&/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(data)?'data:image/jpeg;base64,'+data:'';
};
// V5 listing photographs are fetched independently of shop photographs.
function listingPhotoKeyV5(kind){return kind==='product'?'catalog_id':kind==='offer'?'offer_id':null;}
window.nargisListingPhotoV5=async function(kind,id,owner=false){
 const key=listingPhotoKeyV5(kind);if(!key||!validId(id)||demoOn())return null;
 const params={select:'id,image_b64,status,review_revision',[key]:'eq.'+id,limit:'1'};
 if(!owner)params.status='eq.approved';
 const [row]=await api.rest('listing_photos_v5',params);
 if(!row)return null;
 const src=photoDataURL(row.image_b64);
 return src?{id:row.id,src,status:row.status,revision:row.review_revision}:null;
};
window.nargisPrepareListingPhotoV5=async file=>photoDataURL(await compressPhoto(file));
window.nargisSaveListingPhotoV5=async function(kind,id,src){
 const key=listingPhotoKeyV5(kind);
 if(!key||!validId(id)||demoOn()||!api.hasSession())throw Error('سجّل الدخول إلى نشاطك أولًا.');
 const data=typeof src==='string'?src.slice('data:image/jpeg;base64,'.length):'';
 if(photoDataURL(data)!==src)throw Error('صيغة الصورة غير صالحة.');
 const old=await window.nargisListingPhotoV5(kind,id,true);
 if(old?.status==='suspended')throw Error('الصورة موقوفة من الإدارة.');
 const rows=await api.rest('listing_photos_v5',old?{id:'eq.'+old.id,review_revision:'eq.'+old.revision}:{},{method:old?'PATCH':'POST',body:old?{image_b64:data}:{[key]:id,image_b64:data},prefer:'return=representation'});
 if(!rows?.length||rows[0].status!=='approved')throw Error('تعذر حفظ الصورة. أعد المحاولة.');
 return true;
};
window.nargisOpenDirectory=(q='',cat='')=>videoOpenDirectory(q,cat);
window.nargisSaveFavorite=async function(id){
 if(!validId(id)||demoOn())return 'invalid';
 if(!api.hasSession()){storage.set('nargis-auth-intent13','#store/'+id);location.hash='account';return 'signed-out';}
 try{await api.rest('favorites',{}, {method:'POST',body:{business_id:id},prefer:'return=minimal'});return 'saved';}
 catch(e){if(e.status===409)return 'saved';throw e;}
};

window.nargisRoleHomeFeed=async function(role){
 const user=await api.user();if(!user)return {state:'signed-out'};
 if(role==='business'){
  const profile=await api.rest('profiles',{select:'display_name,contact_phone,area_id,building_number',id:'eq.'+user.id,limit:'1'});if(!profileComplete02(profile[0],'business'))return {state:'profile-required'};
  const rows=await api.rest('businesses',{select:'id,name,status,category_id,area_id,paused',owner_id:'eq.'+user.id,order:'created_at.desc,id.desc',limit:'25'});
  return {state:'ready',businesses:rows.map(row=>({id:String(row.id),name:String(row.name||''),status:String(row.status||''),paused:!!row.paused,area:areaName(row.area_id),category:catName(row.category_id)}))};
 }
 const admins=await api.rest('admin_members',{select:'user_id',user_id:'eq.'+user.id,limit:'1'});if(!admins.length)return {state:'unauthorized'};
 const rows=await api.rpc('admin_queue_counts',{});const queue=Object.fromEntries((rows||[]).map(row=>[String(row.entity_type),Math.max(0,Number(row.total)||0)]));const total=Object.values(queue).reduce((sum,count)=>sum+count,0);
 return {state:'ready',queue,total};
};

window.nargisDirectorySelection=()=>({q:videoState.q||'',cat:videoState.cat||'',sort:videoState.sort||'auto',page:videoState.page||0});
window.nargisDirectoryUpdate=({q=videoState.q,cat=videoState.cat,sort=videoState.sort,page=videoState.page}={})=>{videoState.q=String(q||'').trim().slice(0,80);videoState.cat=videoCats.some(row=>row[0]===cat)||directorySpecialtyId(cat)?cat:'';videoState.sort=sort==='latest'?'latest':'auto';videoState.page=Number.isInteger(page)&&page>=0?Math.min(page,100):0;};
window.nargisDirectoryFilters=()=>videoCats.filter(row=>row[0]).map(([id,label])=>[id,label]);
window.nargisDirectorySpecialties=async()=>{const rows=await api.rest('business_subcategories',{select:'id,name,category_id',enabled:'eq.true',order:'category_id.asc,name.asc,id.asc',limit:'1000'});return rows.filter(r=>validId(r.id)&&businessCategories.has(r.category_id)).map(r=>({id:'specialty:'+r.id,name:r.name,group:catName(r.category_id)}));};
window.nargisDirectoryPage=async function({q='',cat='',sort='auto',page=0,area='all'}={}){
 const safeCat=videoCats.some(row=>row[0]===cat)||directorySpecialtyId(cat)?cat:'';
 const safePage=Number.isInteger(page)&&page>=0?Math.min(page,100):0;
 const scope=area==='n1'||area==='n2'?area:'all',term=cleanSearch(q),demo=demoOn();
 const state={q:term,cat:safeCat,sort:sort==='latest'?'latest':'auto',page:safePage,area:scope};
 const shopResult=row=>({id:String(row.id),name:String(row.name||''),area:areaName(row.area_id),category:catName(row.category_id),publicPhone:demo?'':String(row.public_phone||''),demo});
 if(!term||demo){const rows=await videoDirectoryRows(state);return {demo,hasMore:rows.length>24,items:rows.slice(0,24).map(shopResult),listings:[],posts:[]};}
 const selected=videoCats.find(x=>x[0]===safeCat)||videoCats[0],specialty=directorySpecialtyId(safeCat);
 let catId=selected[2]||'',subIds=specialty?[specialty]:[];
 if(!specialty&&selected[3]){const names=({dining:'in.(مطاعم,كافيهات)',nursery:'in.(حضانة,حضانة أطفال)',fitness:'in.(جيم ولياقة بدنية,أكاديميات رياضية)',beauty:'in.(مراكز تجميل وعناية شخصية,كوافير حريمي,حلاق وكوافير رجالي)'})[safeCat]||'eq.'+selected[3];subIds=(await api.rest('business_subcategories',{select:'id',category_id:'eq.'+catId,name:names,enabled:'eq.true',limit:'10'})).map(x=>x.id).filter(validId);if(!subIds.length)return {demo:false,hasMore:false,items:[],listings:[],posts:[]};}
 const listingQuery=table=>{const p=queryParams(table,{q:term,area:scope,cat:catId,offset:safePage*24});p.limit='25';if(subIds.length)p['businesses.subcategory_id']='in.('+subIds.join(',')+')';return api.rest(table,p);};
 const postQuery=()=>{if(safeCat)return Promise.resolve([]);const p={select:'id,kind,area_id,title,description,created_at',status:'eq.approved',closed:'eq.false',expires_at:'gt.'+new Date().toISOString(),...smartSearchV51(term,['title','description']),order:'created_at.desc,id.asc',limit:'25',offset:String(safePage*24)};if(scope!=='all')p.area_id='eq.'+scope;return api.rest('community_posts',p);};
 const [shops,products,offers,posts]=await Promise.all([videoDirectoryRows(state),listingQuery('catalog_items'),listingQuery('offers'),postQuery()]);
 const found=new Map(shops.slice(0,24).map(x=>[x.id,shopResult(x)]));
 const listings=[...products.slice(0,24).map(x=>({...x,type:'product',title:x.name})),...offers.slice(0,24).map(x=>({...x,type:'offer'}))].filter(x=>validId(x.id)&&x.businesses&&validId(x.businesses.id));
 for(const x of listings){const shop=x.businesses,existing=found.get(shop.id)||shopResult(shop);existing.matches=[...new Set([...(existing.matches||[]),x.title])].slice(0,5);found.set(shop.id,existing);}
 return {demo:false,hasMore:[shops,products,offers,posts].some(x=>x.length>24),items:[...found.values()],listings: listings.map(x=>({id:x.id,type:x.type,title:x.title,description:x.description,price:x.price,businessId:x.business_id,business:x.businesses.name})),posts:posts.slice(0,24).map(x=>({id:x.id,title:x.title,kind:communityKinds[x.kind]||'منشور',area:areaName(x.area_id)}))};
};
window.nargisOffersFeed=async function({q='',cat='',page=0}={}){
 const demo=demoOn(),safeCat=businessCategories.has(cat)?cat:'',safePage=Number.isSafeInteger(page)&&page>=0?Math.min(page,100):0;
 let rows;
 if(demo)rows=demoSearch(String(q).slice(0,80),safeCat).filter(row=>row.price!=null).slice(safePage*24,safePage*24+25);
 else {const params=queryParams('offers',{area:region.value,q:String(q).slice(0,80),cat:safeCat,offset:safePage*24});params.limit='25';rows=await api.rest('offers',params);}
 return {demo,hasMore:rows.length>24,offers:rows.slice(0,24).map(row=>demo?{id:String(row.id),title:String(row.item||''),description:String(row.description||''),business:String(row.name||''),area:areaName(row.area_id),price:row.price,oldPrice:null,url:'#demo-store/'+encodeURIComponent(row.id),report:null}:{id:String(row.id),businessId:String(row.business_id||''),title:String(row.title||''),description:String(row.description||''),business:String(row.businesses?.name||'نشاط محلي'),area:areaName(row.businesses?.area_id),price:row.price,oldPrice:row.old_price,endsAt:row.ends_at,url:'#listing/offer/'+encodeURIComponent(row.id),report:'#report/offer_id/'+encodeURIComponent(row.id)})};
};
window.nargisOfferCategories=()=>categories.filter(row=>businessCategories.has(row[0])).map(([id,label])=>({id,label}));
window.nargisResidentStoreData=async function(id,itemPage=0,offerPage=0){
 if(!validId(id))return {state:'unavailable'};
 const page=value=>Number.isSafeInteger(Number(value))&&Number(value)>=0&&Number(value)<=10000?Number(value):0;
 const ip=page(itemPage),op=page(offerPage),businesses=await api.rest('businesses',{select:businessFields,id:'eq.'+id,status:'eq.approved',paused:'eq.false',limit:'1'});
 if(!businesses.length)return {state:'unavailable'};
 const params=(type,offset)=>({...queryParams(type,{area:region?.value||'all'}),business_id:'eq.'+id,limit:'25',offset:String(offset*24)});
 const [items,offers,photos,availability]=await Promise.all([api.rest('catalog_items',params('catalog_items',ip)),api.rest('offers',params('offers',op)),api.rest('entity_photos',{select:'image_b64,business_id',business_id:'eq.'+id,status:'eq.approved',limit:'1'}).catch(()=>[]),api.rest('business_availability',{select:'state,expires_at',business_id:'eq.'+id,limit:'1'}).catch(()=>[])]);
 return {state:'ready',business:businesses[0],items:items.slice(0,24),offers:offers.slice(0,24),hasMoreItems:items.length>24,hasMoreOffers:offers.length>24,itemPage:ip,offerPage:op,photo:photos[0]?.image_b64||null,availabilityText:availability?.[0]&&Date.parse(availability[0].expires_at)>Date.now()?availabilityText12(availability[0]):''};
};
window.nargisRecordStoreInteraction=(id,event)=>record05(id,event);
window.nargisBusinessFormData=async function(id=''){
 const user=await api.user();if(!user)return {state:'signed-out'};
 const profile=await api.rest('profiles',{select:'display_name,contact_phone,area_id,building_number',id:'eq.'+user.id,limit:'1'});if(!profileComplete02(profile[0],'business'))return {state:'profile-required'};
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
 const profile=await api.rest('profiles',{select:'display_name,contact_phone,area_id,building_number',id:'eq.'+user.id,limit:'1'});if(!profileComplete02(profile[0],'business'))throw Error('كمّل بيانات حسابك أولًا.');
 if(!form.contact_consent)throw Error('وافق على نشر رقم التواصل بعد اعتماد النشاط.');
 const categories=new Set(['shops','food','services','homebiz','delivery','property','health','education']);
 const phone=String(form.public_phone||'');if(!/^01[0125][0-9]{8}$/.test(phone))throw Error('أدخل رقم هاتف مصري صحيحًا.');
 if(!categories.has(form.category_id)||!['n1','n2'].includes(form.area_id)||!Object.hasOwn(serviceModes12,form.service_mode))throw Error('اختر تصنيفًا ومنطقة وطريقة خدمة صحيحة.');
 const payload={name:String(form.name||'').trim(),category_id:form.category_id,subcategory_id:form.subcategory_id||null,area_id:form.area_id,description:String(form.description||'').trim(),public_location:String(form.public_location||'').trim()||null,hours_text:String(form.hours_text||'').trim()||null,service_mode:Object.hasOwn(serviceModes12,form.service_mode)?form.service_mode:'contact',public_phone:phone,contact_consent:true};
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
  if(title.length<2||title.length>100||description.length<5||description.length>500||form.price==null||String(form.price).trim()===''||!Number.isFinite(price)||price<0||price>9999999999)throw Error('راجع اسم العرض والوصف والسعر.');
  if(oldPrice!==null&&(!Number.isFinite(oldPrice)||oldPrice<=price||oldPrice>9999999999))throw Error('السعر السابق يجب أن يكون أعلى من سعر العرض.');
  if(Number.isNaN(+start)||Number.isNaN(+end)||end<=start)throw Error('نهاية العرض يجب أن تكون بعد بدايته.');
  payload={title,description,price,old_price:oldPrice,starts_at:start.toISOString(),ends_at:end.toISOString()};
 }else{
  const name=String(form.name||'').trim(),description=String(form.description||'').trim(),price=form.price===''||form.price==null?null:Number(form.price);
  if(name.length<2||name.length>100||description.length>500||(price!==null&&(!Number.isFinite(price)||price<0||price>9999999999))||!['product','menu','service'].includes(form.kind))throw Error('راجع اسم العنصر والوصف والسعر والنوع.');
  payload={name,kind:form.kind,description,price,available:form.available!==false};
 }
 const rows=await api.rest(type,editing?{id:'eq.'+itemId,business_id:'eq.'+businessId}:{},{method:editing?'PATCH':'POST',body:editing?{...payload,status:'pending'}:{...payload,business_id:businessId},prefer:'return=representation'});
 if(!rows?.length)throw Error('تعذر حفظ العنصر. راجع البيانات وصلاحية النشاط.');return rows[0];
};

// Smart navigation and bounded advertising; all writes remain subject to database RLS.
window.nargisListingData=async function(kind,id){if(!validId(id)||!['product','offer'].includes(kind))return null;const table=kind==='offer'?'offers':'catalog_items';const p=queryParams(table,{area:'all'});p.id='eq.'+id;p.limit='1';const [row]=await api.rest(table,p);return row||null;};
window.nargisAdsRead=async function(admin=false){if(admin){const u=await api.user();if(!u)return {state:'signed-out'};const a=await api.rest('admin_members',{select:'user_id',user_id:'eq.'+u.id,limit:'1'});if(!a.length)return {state:'unauthorized'};}const p={select:'slot,title,media_type,target_kind,target_value,enabled,starts_at,ends_at',order:'slot.asc',limit:'3'};if(!admin){const now=new Date().toISOString();p.enabled='eq.true';p.starts_at='lte.'+now;p.ends_at='gt.'+now;}return {state:'ready',rows:await api.rest('home_ad_slots',p)};};
window.nargisAdMedia=async function(slot,admin=false){if(![1,2,3].includes(Number(slot)))return null;const p={select:'media_type,media_b64',slot:'eq.'+slot,limit:'1'};if(!admin){const now=new Date().toISOString();p.enabled='eq.true';p.starts_at='lte.'+now;p.ends_at='gt.'+now;}const [row]=await api.rest('home_ad_slots',p);return row||null;};
window.nargisAdTargets=async function(kind){if(!['business','product','offer','post'].includes(kind))return [];const table={business:'businesses',product:'catalog_items',offer:'offers',post:'community_posts'}[kind];const p=kind==='post'?{select:'id,title',status:'eq.approved',closed:'eq.false',expires_at:'gt.'+new Date().toISOString()}:queryParams(table,{area:'all'});p.limit='100';const rows=await api.rest(table,p);return rows.map(x=>({id:x.id,label:x.title||x.name}));};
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
window.nargisRoleTasksV51=async function(user){
 if(!api.hasSession())return [];
 const u=user||await api.user();if(!u?.id)return [];
 const role=document.body.dataset.appRole;
 if(role==='control')return window.nargisAdminTasksV51(u);
 if(role!=='business')return [];
 // Real, actionable reminders for the merchant's own approved offers only.
 const now=new Date(),until=new Date(+now+24*3600000);
 const offers=await api.rest('offers',{select:'id,title,business_id,ends_at,businesses!inner(owner_id,status,paused)',status:'eq.approved','businesses.owner_id':'eq.'+u.id,'businesses.status':'eq.approved','businesses.paused':'eq.false',starts_at:'lte.'+now.toISOString(),and:'(ends_at.gt.'+now.toISOString()+',ends_at.lte.'+until.toISOString()+')',order:'ends_at.asc,id.asc',limit:'8'});
 return offers.filter(x=>validId(x.id)&&validId(x.business_id)&&Date.parse(x.ends_at)>+now&&Date.parse(x.ends_at)<=+until).map(x=>({label:'عرض ينتهي خلال 24 ساعة: '+String(x.title||'').slice(0,80),href:'#item/offers/'+x.business_id+'/'+x.id}));
};
window.nargisAdminTasksV51=async function(user){
 if(!api.hasSession())return [];
 const u=user||await api.user();if(!u?.id)return [];
 const members=await api.rest('admin_members',{select:'user_id',user_id:'eq.'+u.id,limit:'1'});if(!members.length)return [];
 const specs=[['businesses','أنشطة جديدة تحتاج الاعتماد','#moderate/businesses/pending/0'],['reports','بلاغات تحتاج المراجعة','#moderate/reports/pending/0'],['business_verifications','طلبات توثيق جديدة','#moderate/business_verifications/pending/0'],['moderation_appeals','اعتراضات تحتاج المراجعة','#request-admin/moderation_appeals/pending/0'],['account_requests','طلبات حسابات تحتاج الإجراء','#request-admin/account_requests/pending/0']];
 const [counts,role]=await Promise.all([api.rpc('admin_queue_counts',{}),api.rpc('v5_admin_access_status',{})]);
 const totals=Object.fromEntries((counts||[]).map(x=>[x.entity_type,Number(x.total)]));
 const tasks=specs.filter(([table])=>totals[table]>0).map(([table,label,href])=>({label:label+' ('+totals[table]+')',href}));
 if(role==='super_admin'){const rows=await api.rpc('v5_admin_access_list',{p_offset:0});if(rows.some(x=>x.state==='pending'))tasks.push({label:'طلب صلاحية إدارة يحتاج قرارك',href:'#account'});}
 return tasks;
};

// Smart Ads V1: only placement IDs are sent to the server; search context stays in memory.
window.nargisSmartAdList=async function(placements){
 const ids=[...new Set(Array.isArray(placements)?placements:[])].filter(x=>/^A(?:0[1-9]|10)$/.test(x));
 if(!ids.length)return [];
 const now=new Date().toISOString(),rows=[];
 const select='id,business_id,title,target_kind,target_value,placements,topics,keywords,areas,starts_at,ends_at,enabled,approval_status,payment_status,priority,quality,ad_creatives_v1!inner(campaign_id)';
 for(let offset=0;offset<1000;offset+=100){
  const batch=await api.rest('ad_campaigns_v1',{select,placements:'ov.{'+ids.join(',')+'}',enabled:'eq.true',approval_status:'eq.approved',payment_status:'eq.confirmed',starts_at:'lte.'+now,ends_at:'gt.'+now,order:'id.asc',limit:'100',offset:String(offset)});
  if(!Array.isArray(batch))throw Error('تعذر تحميل الإعلانات');
  rows.push(...batch);
  if(batch.length<100){const loads=new Map();try{for(let start=0;start<rows.length;start+=100){const chunk=rows.slice(start,start+100);const values=await api.rest('rpc/ad_delivery_load_v2',{p_ids:'{'+chunk.map(x=>x.id).join(',')+'}'});for(const x of Array.isArray(values)?values:[]){if(!loads.has(x.campaign_id))loads.set(x.campaign_id,{});loads.get(x.campaign_id)[x.placement_id]=Math.max(0,Number(x.load_bucket)||0);}}}catch{}return rows.map(x=>({...x,delivery_load:loads.get(x.id)||{}}));}
 }
 // Do not silently bias delivery when the bounded catalogue is exceeded.
 throw Error('كتالوج الإعلانات تجاوز حد التحميل');
};
window.nargisSmartAdCreative=async function(id){
 if(!validId(id))return null;
 const [row]=await api.rest('ad_creatives_v1',{select:'media_type,media_b64',campaign_id:'eq.'+id,limit:'1'});
 return row||null;
};

async function smartAdAdminAllowed(){
 const user=await api.user();if(!user)return 'signed-out';
 const rows=await api.rest('admin_members',{select:'user_id',user_id:'eq.'+user.id,limit:'1'});
 return rows.length?'ready':'unauthorized';
}
window.nargisSmartAdAdminRead=async function(){
 const state=await smartAdAdminAllowed();if(state!=='ready')return {state};
 const rows=[],select='id,business_id,title,target_kind,target_value,placements,topics,keywords,areas,starts_at,ends_at,enabled,approval_status,payment_status,priority,quality,created_at,ad_creatives_v1(campaign_id,media_type),ad_bookings_v1(campaign_id,agreed_amount,received_amount,status,confirmed_at,currency)';
 for(let offset=0;offset<2000;offset+=100){
  const page=await api.rest('ad_campaigns_v1',{select,order:'created_at.desc,id.asc',limit:'100',offset:String(offset)});
  if(!Array.isArray(page))throw Error('تعذر تحميل الحملات');
  rows.push(...page);if(page.length<100)break;if(offset===1900)throw Error('تجاوز عدد الحملات حد التحميل');
 }
 let stats=null;try{const values=await api.rpc('ad_admin_summary_v1',{p_days:30});if(Array.isArray(values))stats=values}catch{}
 return {state:'ready',rows,stats};
};
window.nargisSmartAdSave=async function(id,campaign,creative,booking){
 if(id!=null&&!validId(id))throw Error('حملة غير صالحة');
 if(await smartAdAdminAllowed()!=='ready')throw Error('غير مصرح');
 const saved=await api.rpc('save_smart_ad_v1',{p_id:id||null,p_campaign:campaign,p_creative:creative||null,p_booking:booking||null});
 if(!validId(saved))throw Error('تعذر تأكيد الحفظ');return saved;
};
window.nargisSmartAdPause=async function(id){
 if(!validId(id)||await smartAdAdminAllowed()!=='ready')throw Error('غير مصرح');
 const rows=await api.rest('ad_campaigns_v1',{id:'eq.'+id},{method:'PATCH',body:{enabled:false},prefer:'return=representation'});
 if(!Array.isArray(rows)||rows.length!==1)throw Error('تعذر إيقاف الحملة');return true;
};
window.nargisRecordSmartAd=async function(id,placement,event,session){
 if(!validId(id)||!validId(session)||!/^A(?:0[1-9]|10)$/.test(placement)||!['impression','click'].includes(event))return false;
 return api.adEvent({p_campaign_id:id,p_placement:placement,p_event:event,p_session:session});
};

window.nargisGrowthRead=async function(admin=false){
 const u=await api.user();if(!u)return {state:'signed-out'};
 if(admin&&await smartAdAdminAllowed()!=='ready')return {state:'unauthorized'};
 const [packages,requests,businesses,campaigns,trialPolicies]=await Promise.all([
 api.rest('ad_packages_v1',{select:'id,title,placements,duration_days,price,enabled',order:'id.asc'}),
 api.rest('ad_requests_v1',{select:'id,business_id,package_id,goal,title,notes,preferred_days,budget,creative_type,needs_design,trial_requested,status,quoted_price,admin_message,campaign_id,created_at',...(admin?{}:{requester_id:'eq.'+u.id}),order:'created_at.desc,id.asc',limit:'100'}),
 admin?[]:api.rest('businesses',{select:'id,name,category_id,area_id',owner_id:'eq.'+u.id,status:'eq.approved',paused:'eq.false',limit:'100'}),
 admin?api.rest('ad_campaigns_v1',{select:'id,title,business_id',order:'created_at.desc,id.asc',limit:'100'}):api.rpc('merchant_ad_campaigns_v1',{}),api.rest('ad_trial_policy_v2',{select:'enabled,duration_days,max_awards',singleton:'eq.true',limit:'1'})
 ]);
 return {state:'ready',packages,requests,businesses,campaigns,trialPolicy:trialPolicies[0]||null};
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
 const state=await smartAdAdminAllowed();if(state!=='ready')return {state};
 const permissions=await api.rpc('notice_permissions_read_v2',{});
 if(!permissions?.can_send)return {state:'unauthorized'};
 const [categories,history]=await Promise.all([api.rest('categories',{select:'id,name',business_enabled:'eq.true',order:'name.asc'}),api.rest('smart_broadcasts_v1',{select:'id,title,body,audience,area,category_id,sound,destination,send_at,recipient_count,created_at,purpose,image_path',order:'created_at.desc,id.asc',limit:'50'})]);
 let stats=null;try{stats=history.length?await api.rpc('broadcast_stats_v2',{p_ids:history.map(x=>x.id)}):[]}catch{}
 return {state,categories,history,permissions,stats};
};
window.nargisBroadcast=async function(body){
 if(await smartAdAdminAllowed()!=='ready')throw Error('غير مصرح');
 return api.rpc('smart_broadcast_v2',body);
};
window.nargisSmartInbox=async function(user,unread=false){
 const u=user||await api.user(),role=document.body.dataset.appRole;
 if(!u||!['resident','business'].includes(role))return [];
 return api.rest('smart_notice_inbox_v1',{select:'id,title,body,destination,sound,available_at,is_read,purpose,image_path,opened_at',recipient_id:'eq.'+u.id,app_role:'eq.'+role,available_at:'lte.'+new Date().toISOString(),...(unread?{is_read:'eq.false'}:{}),order:'available_at.desc,id.desc',limit:unread?'1':'50'});
};
window.nargisSmartNoticeRead=async function(id){
 if(!validId(id))throw Error('إشعار غير صالح');
 const rows=await api.rest('smart_notice_inbox_v1',{id:'eq.'+id},{method:'PATCH',body:{is_read:true},prefer:'return=representation'});
 if(!Array.isArray(rows)||rows.length!==1)throw Error('تعذر تحديث الإشعار');
 window.dispatchEvent(new Event('nargis-notices-changed'));return true;
};

/* Browser notifications: only an explicit user action requests permission. */
const pushOwnerKeyV1='nargis-push-owner-v1';
const pushRoleV1=()=>document.body.dataset.appRole;
const pushSupportedV1=()=>typeof Notification!=='undefined'&&'serviceWorker' in navigator&&'PushManager' in window&&window.isSecureContext;
function pushRegistrationV1(){
 return Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('worker unavailable')),5000))]);
}
function pushOwnerV1(){try{return localStorage.getItem(pushOwnerKeyV1)||''}catch{return ''}}
function pushRememberV1(value){try{if(value)localStorage.setItem(pushOwnerKeyV1,value);else localStorage.removeItem(pushOwnerKeyV1)}catch{}}
function decodePushKeyV1(value){return Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-value.length%4)%4)),x=>x.charCodeAt(0));}
window.nargisPushStatus=async function(){
 if(!pushSupportedV1()||!['resident','business'].includes(pushRoleV1()))return 'unsupported';
 if(Notification.permission==='denied')return 'denied';
 if(Notification.permission!=='granted')return 'off';
 try{const u=await api.user(),reg=await pushRegistrationV1(),sub=await reg.pushManager.getSubscription();return u&&sub&&pushOwnerV1()===u.id?'on':'off'}catch{return 'off'}
};
window.nargisEnablePush=async function(){
 const role=pushRoleV1();if(!pushSupportedV1()||!['resident','business'].includes(role))throw Error('جهازك أو المتصفح لا يدعم إشعارات الويب.');
 const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
 if(permission!=='granted')throw Error('اسمح بالإشعارات من إعدادات المتصفح أو الهاتف.');
 const u=await api.user();if(!u?.id)throw Error('سجّل الدخول أولًا.');
 const reg=await pushRegistrationV1(),key=await api.rpc('push_public_key_v1',{});
 if(typeof key!=='string'||!/^[A-Za-z0-9_-]{87}$/.test(key))throw Error('خدمة الإشعارات غير متاحة الآن.');
 let sub=await reg.pushManager.getSubscription();
 if(sub&&pushOwnerV1()!==u.id){await sub.unsubscribe();sub=null;}
 let created=false;
 try{if(!sub){sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodePushKeyV1(key)});created=true;}
 const j=sub.toJSON();
 if(await api.rpc('push_register_v1',{p_role:role,p_endpoint:j.endpoint,p_p256dh:j.keys?.p256dh,p_auth:j.keys?.auth,p_enable:true})!==true)throw Error('تعذر ربط الجهاز.');
 const verified=await api.user();if(verified?.id!==u.id)throw Error('تغير الحساب.');
 pushRememberV1(u.id);return true;
 }catch(e){if(created&&sub)await sub.unsubscribe().catch(()=>{});throw e}
};
window.nargisDisablePush=async function(){
 pushRememberV1('');
 if(!pushSupportedV1())return true;
 const reg=await navigator.serviceWorker.getRegistration();const sub=await reg?.pushManager?.getSubscription();
 if(!sub)return true;
 const endpoint=sub.endpoint;
 const removed=await sub.unsubscribe();
 if(!removed&&await reg.pushManager.getSubscription())throw Error('تعذر إيقاف الإشعارات على الجهاز.');
 if(api.hasSession())await api.rpc('push_register_v1',{p_role:pushRoleV1(),p_endpoint:endpoint,p_enable:false}).catch(()=>{});
 return true;
};
window.addEventListener('nargis-auth-changed',()=>{
 const saved=pushOwnerV1();if(!saved||!pushSupportedV1())return;
 (async()=>{let u=null;try{u=await api.user()}catch{}if(u?.id!==saved){pushRememberV1('');try{const reg=await navigator.serviceWorker.getRegistration();await (await reg?.pushManager?.getSubscription())?.unsubscribe()}catch{}}})().catch(()=>{});
});

window.nargisMerchantDemand=async function(id){if(!validId(id))throw Error('invalid business');return api.rpc('merchant_demand_v2',{p_business:id});};
window.nargisConvertAdRequest=async function(id,topics){if(!validId(id)||await smartAdAdminAllowed()!=='ready')throw Error('غير مصرح');const result=await api.rpc('convert_ad_request_v2',{p_request:id,p_topics:topics,p_keywords:[]});if(!validId(result))throw Error('تعذر التحويل');return result;};

window.nargisTrialPolicy=async function(body){if(await smartAdAdminAllowed()!=='ready')throw Error('غير مصرح');const rows=await api.rest('ad_trial_policy_v2',{singleton:'eq.true'},{method:'PATCH',body,prefer:'return=representation'});if(!Array.isArray(rows)||rows.length!==1)throw Error('تعذر الحفظ');return true;};

window.nargisRecordSearchInterest=async function(topics,area,session){if(!Array.isArray(topics)||!topics.length||topics.length>3||!['all','n1','n2'].includes(area)||!validId(session))return false;return api.searchInterest({p_topics:topics,p_area:area,p_session:session});};
window.nargisMerchantSearchInterest=async function(id){if(!validId(id))throw Error('invalid business');return api.rpc('merchant_search_interest_v2',{p_business:id});};

window.nargisNoticePermissionSet=async function(id,enabled){if(!validId(id)||typeof enabled!=='boolean')throw Error('invalid permission');return api.rpc('notice_permission_set_v2',{p_user:id,p_send:enabled});};
window.nargisNoticeUpload=async function(file){if(!file||file.size>204800||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('اختار صورة JPG أو PNG أو WebP لا تزيد عن 200 كيلوبايت.');const path=await api.rpc('reserve_notice_image_v2',{p_mime:file.type});await api.uploadNoticeImage(path,file);return path;};
window.nargisNoticeImageUrl=path=>api.noticeImageUrl(path);
window.nargisNoticePreferencesRead=async function(){const role=document.body.dataset.appRole;if(!['resident','business'].includes(role))return null;const [rows,categories]=await Promise.all([api.rest('notice_preferences_v2',{select:'marketing_enabled,categories',app_role:'eq.'+role,limit:'1'}),api.rest('categories',{select:'id,name',business_enabled:'eq.true',order:'name.asc'})]);return {prefs:rows[0]||{marketing_enabled:false,categories:[]},categories};};
window.nargisNoticePreferencesSave=async function(enabled,categories){const role=document.body.dataset.appRole;return api.rpc('save_notice_preferences_v2',{p_role:role,p_enabled:enabled,p_categories:categories});};
window.nargisSmartNoticeOpen=async function(id){if(!validId(id))return false;const role=document.body.dataset.appRole;if(!['resident','business'].includes(role)||!api.hasSession())return false;const result=await api.rpc('open_smart_notice_v2',{p_id:id,p_role:role});if(result)window.dispatchEvent(new Event('nargis-notices-changed'));return result;};
let pendingNoticeV2='';try{const u=new URL(location.href),id=u.searchParams.get('notice');if(validId(id)){pendingNoticeV2=id;u.searchParams.delete('notice');history.replaceState(history.state,'',u.href);}}catch{}
async function openPendingNoticeV2(){if(!pendingNoticeV2||!api.hasSession())return;const id=pendingNoticeV2;try{await window.nargisSmartNoticeOpen(id);pendingNoticeV2='';}catch{}}
window.addEventListener('nargis-auth-changed',openPendingNoticeV2);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(openPendingNoticeV2,1000),{once:true});else setTimeout(openPendingNoticeV2,1000);
