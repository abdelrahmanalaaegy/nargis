'use strict';
// Elnarges-main reference presentation. Existing auth, storage, routes and policies stay intact.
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
const refPrimary=[['#home','الرئيسية','home'],['#directory-ui','الدليل','directory'],['#category/news','الأخبار','news'],['#category/requests','Q&A','qa'],['#more','المزيد','menu']];
const refMore=[['#favorites','المفضلة','heart'],['#category/offers','العروض','tag'],['#community/urgent','طوارئ النرجس','siren'],['#notices','الإشعارات','bell'],['#account','الحساب','user'],['#publish','انشر في النرجس','plus'],['#explore','كل الأقسام','directory'],['#compare','أوفر فين؟','tag'],['#urgent-now','متاح دلوقتي','siren'],['#category/food','أكل بيتي','directory'],['#groups','الشراء الجماعي','tag'],['#activity','متابعة نشاطي','user'],['#my-reports','بلاغاتي','qa']];
function refNavKey(hash){
 const [p,k='']=(hash.replace(/^#/,'')||'home').split('/');
 if(p==='home')return '#home';
 if((p==='category'||p==='community')&&k==='news')return '#category/news';
 if((p==='category'||p==='community')&&k==='requests')return '#category/requests';
 if(p==='directory-ui'||['explore','directory','specialty','discover','search','store','demo-store'].includes(p)||(p==='category'&&!['offers','news','requests'].includes(k)))return '#directory-ui';
 return '#more';
}
function refActive(){
 const p=(location.hash.slice(1)||'home').split('/')[0];
 document.body.dataset.refPage=p;
 for(const a of document.querySelectorAll('#nav a')){if(a.hash===refNavKey(location.hash))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
 if(p==='directory-ui')document.title='الدليل | النرجس';
 if(p==='more')document.title='المزيد | النرجس';
}
function refHome(){
 if(main.querySelector('.ref-quick'))return;
 const search=main.querySelector('#search-form');if(!search)return;
 main.querySelector('.hero')?.remove();
 search.querySelector('input').placeholder='إيه اللي بتدور عليه؟';
 const submit=search.querySelector('button');if(submit){submit.innerHTML=refIcon('search',18);submit.setAttribute('aria-label','بحث');}
 const quick=[['#directory-ui','الدليل'],['#category/news','أخبار النرجس'],['#category/requests','Q&A'],['#category/offers','العروض'],['#community/urgent','طوارئ النرجس']];
 const grid=document.createElement('div');grid.className='ref-quick';grid.innerHTML=quick.map(([url,label])=>'<a href="'+url+'">'+label+'</a>').join('');
 main.prepend(search);search.after(grid);
}
function refMorePage(){
 ++viewVersion;demoNotice();
 main.innerHTML='<h1>المزيد</h1><div class="ref-more-list">'+refMore.map(([url,label,icon])=>'<a href="'+url+'"><span>'+refIcon(icon,18)+esc(label)+'</span>'+refIcon('chevron',18)+'</a>').join('')+'</div>';
}
async function refDirectory(v,cat,rawPage){
 const selected=businessCategories.has(cat)?cat:'',p=page12(rawPage);
 const filters=[['','الكل'],...categories.filter(c=>businessCategories.has(c[0])).map(c=>[c[0],c[1]])];
 const prefix='<h1>الدليل</h1><div class="ref-filters" aria-label="تصفية حسب التصنيف">'+filters.map(([id,label])=>'<a class="chip" '+(id===selected?'aria-current="true" ':'')+'href="#directory-ui/'+id+'/0">'+esc(label)+'</a>').join('')+'</div><a class="ref-advanced" href="#discover">'+refIcon('search',16)+' البحث المتقدم</a>';
 if(demoOn()){
   const all=demoSearch('',selected);setView(v,prefix+'<div class="ref-directory-cards">'+demoGrid(all.slice(p*24,(p+1)*24))+'</div>'+pager12('directory-ui/'+selected,p,all.length>(p+1)*24));return;
 }
 const q=queryParams('businesses',{area:region.value,cat:selected,offset:p*24});q.limit='25';
 const rows=await api.rest('businesses',q);
 if(!setView(v,prefix+'<div class="ref-directory-cards">'+cardsBusinesses(rows.slice(0,24))+'</div>'+pager12('directory-ui/'+selected,p,rows.length>24)))return;
 wireStores();wireFavorites();
}
const refBeforeRoute=route,refBeforeView=setView;
setView=function(v,html){const ok=refBeforeView(v,html);if(ok)refActive();return ok;};
route=function(){
 const [p,cat='',page='0']=(location.hash.slice(1)||'home').split('/');
 if(p==='more'){refMorePage();refActive();return;}
 if(p==='directory-ui'){demoNotice();const v=++viewVersion;main.innerHTML='<p role="status">جاري تحميل الأنشطة التجارية...</p>';refDirectory(v,cat,page).catch(()=>fail(v));refActive();return;}
 refBeforeRoute();if(p==='home')refHome();refActive();
};
// Original n16 startup has already rendered; restyle it without duplicate network calls.
document.querySelector('#nav').innerHTML=refPrimary.map(([url,label,icon])=>'<a href="'+url+'"'+(icon==='qa'?' aria-label="Q&A — مين عنده؟"':'')+'>'+refIcon(icon,22)+'<span>'+label+'</span></a>').join('');
document.querySelector('#ref-head-actions').innerHTML='<a href="#notices" aria-label="الإشعارات">'+refIcon('bell')+'</a><a href="#account" aria-label="الحساب">'+refIcon('user')+'</a>';
const initialRefPage=(location.hash.slice(1)||'home').split('/')[0];
if(['directory-ui','more'].includes(initialRefPage))route();else{if(initialRefPage==='home')refHome();refActive();}
