'use strict';
// Role-specific presentation separation. Server-side membership and RLS remain authoritative.
(()=>{
 const role=document.body.dataset.appRole||'resident', entry={resident:'home',business:'mine',control:'admin-center'}, label={resident:'النرجس',business:'النرجس بيزنس',control:'إدارة النرجس'};
 const merchant=new Set(['mine','business','edit','manage','item','business-life','merchant05','merchant-inbox','catalog-tools','verification-details','loyalty-member-search','loyalty-history','program','photo','preview-business','rating-feedback']);
 const admin=new Set(['ads-admin','admin-center','moderate','photo-review','request-admin','admin-accounts','account-history','audit-log','taxonomy','exact-review','admin','review-items','review-community','review05','ratings-admin']);
 const shared=new Set(['account','notices','account-requests','account-export']);
 const obsoleteAuth=new Set(['recover','reset-password','auth-return']);
 const merchantShared=new Set(['decisions','my-appeals','post']);
 const pageOf=h=>String(h).replace(/^#/,'').split('/')[0];
 function destination(p){if(merchant.has(p))return 'business';if(admin.has(p))return 'control';return 'resident'}
 function permits(p,h=''){if(obsoleteAuth.has(p))return !nargisNamedHost(location.hostname);if(shared.has(p))return true;if(p==='photo')return h.split('/')[1]==='post'?role==='resident':role==='business';if(role==='business'&&p==='category')return ['requests','urgent'].includes(h.split('/')[1]);if(role==='business'&&merchantShared.has(p))return true;return destination(p)===role}
 function chrome(){document.title=label[role];}
 function decorate(){
  for(const a of main.querySelectorAll('a[href^="#"]')){
   const h=a.getAttribute('href'),p=pageOf(h);if(p==='home'&&role!=='resident')a.href='#'+entry[role];
   else if(!permits(p,h))a.hidden=true;
  }
  // Only an explicit owner action may consume the existing server-side invitation.
  if(role==='control'&&pageOf(location.hash)==='account'&&main.querySelector('[data-admin-member="no"] #profile-form')&&!main.querySelector('#owner-invite29')){
   const panel=document.createElement('section');panel.className='panel';panel.id='owner-invite29';
   panel.innerHTML='<h2>دخول الإدارة</h2><a class="btn" href="#admin-center">لوحة الإدارة</a><button class="btn secondary" type="button">تفعيل دعوة الإدارة</button><p role="status"></p>';
   const b=panel.querySelector('button'),status=panel.querySelector('p');
   b.onclick=async()=>{b.disabled=true;try{const ok=await api.rpc('claim_first_admin',{});if(ok===true)location.hash='admin-center';else status.textContent='لا توجد دعوة صالحة لهذا الحساب.'}catch{status.textContent='تعذر التفعيل. استخدم حساب Google المدعو للإدارة.'}finally{b.disabled=false}};
   main.append(panel);
  }
  document.title=label[role];
 }
 const previous=route;
 route=function(){
  const h=location.hash,p=pageOf(h);
  if(nargisNamedHost(location.hostname)&&obsoleteAuth.has(p)){api.cancelRecovery();location.hash='#account';return}
  if(!p||(p==='home'&&role!=='resident')){history.replaceState(null,'',location.pathname+location.search+'#'+entry[role]);}
  else if(!permits(p,h)){location.hash='#'+entry[role];return}
  if(window.nargisReactOwnsRoute?.()){main.hidden=true;return;}
  main.hidden=false;previous();decorate();
 };
 chrome();
 new MutationObserver(()=>decorate()).observe(main,{childList:true,subtree:true});
 route();
})();
