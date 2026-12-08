'use strict';
// Preview-only presentation separation. Server-side membership and RLS remain authoritative.
(()=>{
 const role=document.body.dataset.appRole||'resident', entry={resident:'home',business:'mine',control:'admin-center'}, label={resident:'النرجس',business:'النرجس بيزنس',control:'إدارة النرجس'};
 const merchant=new Set(['mine','business','edit','manage','item','business-life','merchant05','merchant-inbox','catalog-tools','verification-details','loyalty-member-search','loyalty-history','program','photo','preview-business']);
 const admin=new Set(['ads-admin','admin-center','moderate','photo-review','request-admin','admin-accounts','account-history','audit-log','taxonomy','exact-review','admin','review-items','review-community','review05']);
 const shared=new Set(['account','recover','reset-password','auth-return','notices','decisions','my-appeals','account-requests','account-export','store','post','activity','my-reports']);
 const appPage={resident:'index.html',business:'business.html',control:'control.html'};
 const pageOf=h=>String(h).replace(/^#/,'').split('/')[0];
 function destination(p){if(merchant.has(p))return 'business';if(admin.has(p))return 'control';return 'resident'}
 function permits(p){return shared.has(p)||destination(p)===role}
 function transfer(h,r){location.replace(appPage[r]+(h||'#'+entry[r]))}
 function chrome(){document.title=label[role];}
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
  if(role==='control'&&pageOf(location.hash)==='account'&&main.querySelector('#profile-form')&&!main.querySelector('#phone-recovery-admin')){
   const panel=document.createElement('section');panel.id='phone-recovery-admin';panel.className='panel';panel.hidden=true;
   panel.innerHTML='<h2>استعادة حساب بالموبايل</h2><form><label class="field">رقم الموبايل المصري<input name="phone" type="tel" inputmode="numeric" dir="ltr" pattern="01[0125][0-9]{8}" minlength="11" maxlength="11" required></label><label class="consent"><input name="reviewed" type="checkbox" required> تحققت من ملكية الرقم ومن صلة الشخص بالحساب الأصلي، وليس من الرقم وحده.</label><button class="btn secondary">إصدار رمز لمرة واحدة (15 دقيقة)</button><p role="status"></p><output dir="ltr" style="overflow-wrap:anywhere"></output></form>';
   main.append(panel);
   api.user().then(async u=>{if(!u)return;const rows=await api.rest('admin_members',{select:'user_id',user_id:'eq.'+u.id});if(panel.isConnected&&rows.length)panel.hidden=false}).catch(()=>{});
   const f=panel.querySelector('form');f.onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(f)),b=f.querySelector('button'),msg=f.querySelector('[role=status]'),out=f.querySelector('output');out.textContent='';b.disabled=true;try{nargisEgyptianMobile(d.phone);const code=await api.rpc('issue_phone_recovery_v1',{p_phone:d.phone,p_reviewed:d.reviewed==='on'});if(typeof code!=='string'||code.length!==64)throw Error('Invalid code');out.textContent=code;msg.textContent='شارك الرمز مع صاحب الحساب فقط عبر قناة خاصة وآمنة. ينتهي بعد 15 دقيقة.';f.reset()}catch{msg.textContent='تعذر إصدار الرمز. تأكد من الصلاحية والرقم والمراجعة.'}finally{b.disabled=false}};
  }
  document.title=label[role];
 }
 const previous=route;
 route=function(){
  const h=location.hash,p=pageOf(h);
  if(!p||(p==='home'&&role!=='resident')){history.replaceState(null,'',location.pathname+location.search+'#'+entry[role]);}
  else if(!permits(p)){transfer(h,destination(p));return}
  if(window.nargisReactOwnsRoute?.()){main.hidden=true;return;}
  main.hidden=false;previous();decorate();
 };
 chrome();
 new MutationObserver(()=>decorate()).observe(main,{childList:true,subtree:true});
 route();
})();
