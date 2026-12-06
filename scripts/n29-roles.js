'use strict';
// Preview-only presentation separation. Server-side membership and RLS remain authoritative.
(()=>{
 const role=document.body.dataset.appRole||'resident', entry={resident:'home',business:'mine',control:'admin-center'}, label={resident:'النرجس',business:'النرجس بيزنس',control:'إدارة النرجس'}, logo={resident:'assets/brand/resident-icon.svg',business:'assets/brand/business-icon.svg',control:'assets/brand/control-icon.svg'};
 const merchant=new Set(['mine','business','edit','manage','item','business-life','merchant05','merchant-inbox','catalog-tools','verification-details','loyalty-member-search','loyalty-history','program','photo','preview-business']);
 const admin=new Set(['admin-center','moderate','photo-review','request-admin','admin-accounts','account-history','audit-log','taxonomy','exact-review','admin','review-items','review-community','review05']);
 const shared=new Set(['account','recover','reset-password','auth-return','notices','decisions','my-appeals','account-requests','account-export','store','post','activity','my-reports']);
 const appPage={resident:'index.html',business:'business.html',control:'control.html'};
 const pageOf=h=>String(h).replace(/^#/,'').split('/')[0];
 function destination(p){if(merchant.has(p))return 'business';if(admin.has(p))return 'control';return 'resident'}
 function permits(p){return shared.has(p)||destination(p)===role}
 function transfer(h,r){location.replace(appPage[r]+(h||'#'+entry[r]))}
 function chrome(){
  const brand=document.querySelector('.brand');brand.href='#'+entry[role];brand.querySelector('b').textContent=label[role];const mark=brand.querySelector('img');if(mark)mark.src=logo[role];
  const nav=role==='resident'?[['home','الرئيسية','compass'],['directory-ui','استكشف','shop'],['publish','انشر','plus'],['favorites','المفضلة','bookmark'],['account','حسابي','user']]:role==='business'?[['mine','نشاطي','shop'],['business/new','أضف نشاطًا','plus'],['notices','الإشعارات','bell'],['account','حسابي','user']]:[['admin-center','المراجعات','directory'],['admin-accounts/0','الحسابات','user'],['audit-log','سجل القرارات','news'],['account','حسابي','user']];
  document.querySelector('#nav').innerHTML=nav.map(([h,t,i])=>'<a href="#'+h+'">'+refIcon(i,23)+'<span>'+t+'</span></a>').join('');
  if(role==='resident')return;
  document.querySelector('#ref-head-actions').innerHTML='<a class="btn secondary" href="index.html#home">السكان</a>';
  document.querySelector('.ref-region-wrap').hidden=true;
 }
 function decorate(){
  for(const a of main.querySelectorAll('a[href^="#"]')){
   const h=a.getAttribute('href'),p=pageOf(h);if(p==='home'&&role!=='resident')a.href='#'+entry[role];
   else if(!permits(p))a.href=appPage[destination(p)]+h;
  }
  // Only an explicit owner action may consume the existing server-side invitation.
  if(role==='control'&&pageOf(location.hash)==='account'&&main.querySelector('#profile-form')&&!main.querySelector('#owner-invite29')){
   const panel=document.createElement('section');panel.className='panel';panel.id='owner-invite29';
   panel.innerHTML='<h2>دخول الإدارة</h2><a class="btn" href="#admin-center">لوحة الإدارة</a><button class="btn secondary" type="button">تفعيل دعوة الإدارة</button><p role="status"></p>';
   const b=panel.querySelector('button'),status=panel.querySelector('p');
   b.onclick=async()=>{b.disabled=true;try{const ok=await api.rpc('claim_first_admin',{});if(ok===true)location.hash='admin-center';else status.textContent='لا توجد دعوة صالحة لهذا الحساب.'}catch{status.textContent='تعذر التفعيل. تحقق من تأكيد بريدك.'}finally{b.disabled=false}};
   main.append(panel);
  }
  document.title=label[role];
 }
 const previous=route;
 route=function(){
  const h=location.hash,p=pageOf(h);
  if(!p||(p==='home'&&role!=='resident')){history.replaceState(null,'',location.pathname+location.search+'#'+entry[role]);}
  else if(!permits(p)){transfer(h,destination(p));return}
  previous();decorate();
 };
 chrome();
 new MutationObserver(()=>decorate()).observe(main,{childList:true,subtree:true});
 route();
})();
