'use strict';

const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {setTimeout:delay}=require('node:timers/promises');
const {chromium}=require('playwright');

const origin='http://localhost:4177';
const host='tvjghotcgsdzafnkeudn.supabase.co';
const version='2026-12-27-v1';
const terms=[
 'النرجس دليل يعرض الأنشطة، وليس طرفًا في أي بيع أو خدمة بين التاجر والعميل.',
 'التاجر مسؤول عن صحة بياناته وصوره وأسعاره وتراخيصه، وعن حقه في نشرها.',
 'التاجر موافق أن المستخدمين يقيّموا نشاطه، والتقييم رأي صاحبه وليس رأي النرجس.',
 'السكان يرون التقييم العددي فقط، والتعليقات المكتوبة تظهر للإدارة وصاحب النشاط فقط.',
 'من حق التاجر الإبلاغ عن تقييم مسيء أو كاذب، والإدارة تراجعه ولها إخفاؤه أو حذفه. الإعلانات المدفوعة لا تغيّر التقييم.',
 'للإدارة إيقاف أو حذف أي نشاط أو محتوى مخالف.',
 'التاجر يقدر يطلب حذف نشاطه وبياناته.',
 'الشكاوى تقدم للإدارة أولًا لمحاولة حلها وديًا، وده لا يلغي أي حق قانوني. ويسري القانون المصري.'
];
const server=spawn('npm',['run','preview','--','--host','127.0.0.1','--port','4177','--strictPort'],{stdio:'ignore',env:process.env});
const sleep=ms=>delay(ms);
async function waitForServer(){for(let i=0;i<80;i++){try{const r=await fetch(origin+'/business.html');if(r.ok)return;}catch{}await sleep(250);}throw new Error('Vite preview did not become ready');}
const acceptedAt='2026-12-27T10:00:00.000Z';
const effectiveAt='2026-12-27T00:00:00.000Z';
const graceDeadline='2027-01-10T00:00:00.000Z';

async function makePage(browser,role,userId){
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await context.addInitScript(({userId})=>{
  localStorage.setItem('nargis-demo','false');
  const claims=btoa(JSON.stringify({iss:'https://tvjghotcgsdzafnkeudn.supabase.co/auth/v1',ref:'tvjghotcgsdzafnkeudn',sub:userId,session_id:'92000000-0000-4000-8000-000000000001'}));
  localStorage.setItem('nargis-session-v2',JSON.stringify({
   access_token:'e30.'+claims+'.synthetic-signature',refresh_token:'synthetic-terms-test-refresh',
   expires_at:Math.floor(Date.now()/1000)+3600,user:{id:userId}
  }));
 },{userId});
 const page=await context.newPage();
 const state={accepted:false,statusCalls:0,acceptCalls:0,adminFeedCalls:0,errors:[]};
 page.on('pageerror',error=>state.errors.push(error.message));
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(!url.hostname.endsWith('.supabase.co'))return route.continue();
  if(url.hostname!==host)return route.abort();
  const path=url.pathname,method=request.method();
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*'};
  const reply=(status,data)=>route.fulfill({status,contentType:'application/json',headers,body:data===null?'':JSON.stringify(data)});
  if(method==='OPTIONS')return route.fulfill({status:204,headers,body:''});
  let body={};try{body=request.postData()?JSON.parse(request.postData()):{};}catch{}
  if(path==='/auth/v1/user'&&method==='GET')return reply(200,{id:userId,email:role==='control'?'admin@example.invalid':'merchant@example.invalid'});
  if(path==='/rest/v1/profiles'&&method==='GET')return reply(200,[{id:userId,display_name:role==='control'?'مدير اختبار':'تاجر اختبار',contact_phone:'01012345678',area_id:'n1',building_number:'10'}]);
  if(path==='/rest/v1/businesses'&&method==='GET')return reply(200,[{id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',owner_id:userId,name:'نشاط اختبار الشروط',description:'وصف تجريبي',status:'approved',category_id:'shops',area_id:'n1',paused:false,deleted_at:null}]);
  if(path==='/rest/v1/app_sections'&&method==='GET')return reply(200,[{id:'shops',name:'محلات',is_enabled:true,sort_order:1}]);
  if(path==='/rest/v1/categories'&&method==='GET')return reply(200,[{id:'shops',name:'محلات',business_enabled:true}]);
  if(path==='/rest/v1/business_subcategories'&&method==='GET')return reply(200,[]);
  if(path==='/rest/v1/rpc/merchant_terms_status_v1'&&method==='POST'){
   state.statusCalls++;
   return reply(200,{state:state.accepted?'accepted':'required',version,terms,effective_at:effectiveAt,grace_deadline:graceDeadline,accepted_at:state.accepted?acceptedAt:null});
  }
  if(path==='/rest/v1/rpc/accept_business_terms_v1'&&method==='POST'){
   state.acceptCalls++;assert.equal(body.p_version,version,'acceptance must send the exact displayed version');state.accepted=true;
   return reply(200,{state:'accepted',version,accepted_at:acceptedAt});
  }
  if(path==='/rest/v1/rpc/admin_merchant_terms_feed_v1'&&method==='POST'){
   state.adminFeedCalls++;
   return reply(200,{version,effective_at:effectiveAt,grace_deadline:graceDeadline,items:[
    {owner_id:'a1000000-0000-4000-8000-000000000001',owner_name:'تاجر وافق',email:'accepted@example.invalid',business_count:2,business_names:['نشاط ألف','نشاط باء'],accepted:true,accepted_at:acceptedAt,last_activity_at:effectiveAt},
    {owner_id:'a1000000-0000-4000-8000-000000000002',owner_name:'تاجر لم يوافق',email:'pending@example.invalid',business_count:1,business_names:['نشاط جيم'],accepted:false,accepted_at:null,last_activity_at:effectiveAt}
   ]});
  }
  if(path.startsWith('/rest/v1/rpc/')&&method==='POST')return reply(200,[]);
  if(path.startsWith('/rest/v1/')&&method==='GET')return reply(200,[]);
  if(path.startsWith('/auth/v1/'))return reply(200,{});
  return reply(200,[]);
 });
 return {context,page,state};
}

(async()=>{
 let browser;
 try{
  await waitForServer();
  browser=await chromium.launch({headless:true});
  const merchant=await makePage(browser,'business','a0000000-0000-4000-8000-000000000001');
  try{
   await merchant.page.goto(origin+'/business.html#mine',{waitUntil:'domcontentloaded'});
   await merchant.page.getByRole('heading',{name:'شروط وأحكام التجار'}).waitFor({timeout:20000});
   assert.equal(await merchant.page.locator('.merchant-sidebar').count(),0,'merchant navigation must remain blocked before acceptance');
   assert.equal(await merchant.page.locator('.merchant-terms-list li').count(),8,'all eight exact clauses must be shown');
   for(const clause of terms)assert.ok((await merchant.page.locator('.merchant-terms-list').innerText()).includes(clause),'missing displayed clause: '+clause);
   const checkbox=merchant.page.locator('.merchant-terms-consent input[type=checkbox]');
   const accept=merchant.page.getByRole('button',{name:'موافق ومتابعة'});
   assert.equal(await checkbox.isChecked(),false,'consent checkbox must not be checked by default');
   assert.equal(await accept.isDisabled(),true,'accept button must stay disabled before explicit consent');
   await checkbox.check();
   assert.equal(await accept.isEnabled(),true,'accept button should enable only after explicit consent');
   await accept.click();
   assert.equal(merchant.state.acceptCalls,1,'the acceptance RPC must be called exactly once');
   try {
    await merchant.page.locator('.merchant-sidebar').waitFor({state:'visible',timeout:10000});
    assert.ok(merchant.state.statusCalls>=2,'the app must re-read server acceptance before opening the workspace');
   } catch {
    const diagnostic=await merchant.page.evaluate(()=>({
     merchantAuth:document.body.dataset.merchantAuth||null,
     merchantAuthView:document.body.dataset.merchantAuthView||null,
     rootVisibility:getComputedStyle(document.querySelector('#root')).visibility,
     shellVisibility:getComputedStyle(document.querySelector('.shell')).visibility,
     sidebarDisplay:getComputedStyle(document.querySelector('.merchant-sidebar')).display,
     sidebarVisibility:getComputedStyle(document.querySelector('.merchant-sidebar')).visibility,
     termsHeading:document.querySelector('.merchant-terms-page h1')?.textContent||null,
     rootText:(document.querySelector('#root')?.innerText||'').slice(0,900)
    }));
    throw new Error('Merchant workspace stayed hidden after confirmed acceptance: '+JSON.stringify({diagnostic,state:merchant.state,errors:merchant.state.errors}));
   }
   await merchant.page.evaluate(()=>{location.hash='#merchant-terms';});
   await merchant.page.locator('.merchant-terms-meta').waitFor({timeout:15000});
   assert.equal(await merchant.page.locator('.merchant-terms-list li').count(),8,'the full terms must remain available after acceptance');
   assert.equal(merchant.state.errors.length,0,'merchant browser errors: '+merchant.state.errors.join(' | '));
  }finally{await merchant.context.close();}

  const admin=await makePage(browser,'control','a0000000-0000-4000-8000-000000000003');
  try{
   await admin.page.goto(origin+'/control.html#merchant-terms-admin',{waitUntil:'domcontentloaded'});
   await admin.page.getByRole('heading',{name:'موافقات التجار'}).waitFor({timeout:20000});
   await admin.page.getByText('تاجر وافق').waitFor({timeout:10000});
   await admin.page.getByText('تاجر لم يوافق').waitFor({timeout:10000});
   assert.equal(admin.state.adminFeedCalls,1,'admin page must load the server-backed acceptance feed');
   await admin.page.getByRole('button',{name:'لم يوافقوا'}).click();
   assert.equal(await admin.page.locator('.merchant-terms-admin-card').count(),1,'pending filter must isolate non-accepted merchants');
   assert.equal(admin.state.errors.length,0,'admin browser errors: '+admin.state.errors.join(' | '));
  }finally{await admin.context.close();}
  console.log(JSON.stringify({result:'PASS',merchantGate:'explicit unchecked consent and server-confirmed acceptance',fullTermsSettings:'available after acceptance',adminLists:'accepted and pending merchant lists',noLiveSupabaseAccess:true}));
 }finally{if(browser)await browser.close();server.kill('SIGTERM');}
})().catch(error=>{console.error(error);process.exitCode=1;});
