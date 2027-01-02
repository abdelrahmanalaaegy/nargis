'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const origin='http://127.0.0.1:4182';
const userId='00000000-0000-4000-8000-000000000284';
const businessId='10000000-0000-4000-8000-000000000284';
const submissionA='30000000-0000-4000-8000-000000000284';
const submissionB='30000000-0000-4000-8000-000000000285';
const image='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l7sAAAAASUVORK5CYII=';
const server=spawn('npm',['run','preview','--','--host','127.0.0.1','--port','4182','--strictPort'],{stdio:'ignore',env:process.env});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function waitForServer(){for(let i=0;i<80;i++){try{const r=await fetch(origin+'/control.html');if(r.ok)return;}catch{}await sleep(250);}throw new Error('Local admin preview did not start.');}
(async()=>{
 let browser;
 try{
  await waitForServer();browser=await chromium.launch({headless:true});
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await context.addInitScript(({userId,businessId,submissionA,submissionB,image})=>{
   localStorage.setItem('nargis-demo','false');
   localStorage.setItem('nargis-session-v2:tvjghotcgsdzafnkeudn',JSON.stringify({
    access_token:'e30.'+btoa(JSON.stringify({iss:'https://tvjghotcgsdzafnkeudn.supabase.co/auth/v1',ref:'tvjghotcgsdzafnkeudn',sub:userId,session_id:'92000000-0000-4000-8000-000000000284'}))+'.synthetic-signature',
    refresh_token:'synthetic-admin-interaction-refresh',
    expires_at:Math.floor(Date.now()/1000)+3600,
    user:{id:userId,email:'admin-test@example.invalid'}
   }));
   window.__hashChanges=[];window.addEventListener('hashchange',()=>window.__hashChanges.push({hash:location.hash,at:performance.now()}));
   window.__decisions=[];
   const rows=[
    {id:submissionA,group_id:'40000000-0000-0000-0000-000000000284',attempt_no:1,entity_type:'businesses',entity_id:businessId,business_id:businessId,owner_id:'owner-1',status:'pending',submitted_at:'2026-12-31T08:00:00Z',proposed_data:{name:'نشاط موحد للاختبار',description:'وصف جديد للنشاط',category_id:'shops',area_id:'n1',mall_place_id:null},previous_data:{name:'النشاط المنشور',description:'الوصف المنشور',category_id:'shops',area_id:'n1',mall_place_id:null},proposed_photos:{cover:image},previous_photos:[{photo_kind:'cover',image_b64:image}],auto_review_status:null},
    {id:submissionB,group_id:'40000000-0000-0000-0000-000000000285',attempt_no:2,entity_type:'catalog_items',entity_id:null,business_id:businessId,owner_id:'owner-1',status:'pending',submitted_at:'2026-12-31T08:05:00Z',proposed_data:{name:'منتج للاختبار',kind:'product',description:'وصف المنتج',price:15,available:true},previous_data:null,proposed_photos:{image},previous_photos:[],auto_review_status:'approved',auto_review_reason:'اجتاز التقييم الآلي'}
   ];
   window.__queueRows=rows;
   let realQueue,realDecision;
   Object.defineProperty(window,'nargisAdminModerationQueueV1',{configurable:true,get:()=>async()=>({state:'ready',rows:window.__queueRows}),set:fn=>{realQueue=fn;}});
   Object.defineProperty(window,'nargisDecideModerationV1',{configurable:true,get:()=>async(id,decision,reason)=>{window.__decisions.push({id,decision,reason});window.__queueRows=window.__queueRows.filter(row=>row.id!==id);return {status:decision==='approve'?'approved':'rejected'};},set:fn=>{realDecision=fn;}});
  },{userId,businessId,submissionA,submissionB,image});
  const page=await context.newPage(),errors=[],supabaseRequests=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.hostname.endsWith('.supabase.co')){
    supabaseRequests.push({method:route.request().method(),path:url.pathname,query:url.search,body:route.request().postData()?.slice(0,500)||null});
    const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*'};
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
    if(url.pathname==='/auth/v1/user')return route.fulfill({status:200,contentType:'application/json',headers,body:JSON.stringify({id:userId,email:'admin-test@example.invalid'})});
    if(url.pathname==='/rest/v1/admin_members')return route.fulfill({status:200,contentType:'application/json',headers,body:JSON.stringify([{user_id:userId}])});
    if(url.pathname==='/rest/v1/profiles')return route.fulfill({status:200,contentType:'application/json',headers,body:JSON.stringify([{id:userId,display_name:'إدارة الاختبار',area_id:'n1',contact_phone:'01012345678',building_number:'1'}])});
    if(url.pathname==='/rest/v1/rpc/v5_admin_access_status')return route.fulfill({status:200,contentType:'application/json',headers,body:JSON.stringify('super_admin')});
    return route.fulfill({status:200,contentType:'application/json',headers,body:'[]'});
   }
   if(url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com')return route.abort();
   return route.continue();
  });
  await page.goto(origin+'/control.html#unified-moderation',{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>document.body.hasAttribute('data-react-shell-ready'),null,{timeout:20000});
  await page.waitForFunction(()=>document.body.dataset.appRole==='control',null,{timeout:15000});
  await page.waitForFunction(()=>typeof window.nargisAdminModerationQueueV1==='function',null,{timeout:15000});
  await page.waitForTimeout(1200);
  const routeDiagnostics=await page.evaluate(()=>({hash:location.hash,hashChanges:window.__hashChanges,role:document.body.dataset.appRole,reactOwnsRoute:window.nargisReactOwnsRoute?.(),shellReady:document.body.hasAttribute('data-react-shell-ready'),queueType:typeof window.nargisAdminModerationQueueV1,feedType:typeof window.nargisRoleHomeFeed,authUser:window.nargisAuthUser?.()?.id||null,sessionKeys:Object.keys(localStorage).filter(key=>key.includes('session')),bodyText:document.body.innerText.slice(0,1000)}));
  if(routeDiagnostics.hash!=='#unified-moderation')throw new Error('Admin route diagnostic: '+JSON.stringify({routeDiagnostics,supabaseRequests,pageErrors:errors}));
  await page.locator('.unified-moderation-admin').waitFor({state:'visible',timeout:30000}).catch(async error=>{throw new Error('Unified admin route did not render. body='+String(await page.locator('body').innerText()).slice(0,1800)+'; pageErrors='+errors.join('; ')+'; cause='+error.message);});
  assert.equal(await page.locator('.unified-moderation-card').count(),2,'one card must represent each pending unified submission');
  const first=page.locator('.unified-moderation-card').filter({hasText:'نشاط موحد للاختبار'});
  assert.ok((await first.innerText()).includes('النشاط المنشور'),'the previous published data must be visible beside the proposal');
  await first.getByRole('button',{name:'اعتماد البيانات والصور معًا'}).click();
  await page.waitForFunction(()=>window.__decisions.length===1);
  const second=page.locator('.unified-moderation-card').filter({hasText:'منتج للاختبار'});
  const reject=second.getByRole('button',{name:'رفض الطلب بالكامل'});
  assert.equal(await reject.isDisabled(),true,'reject must remain disabled without a reason');
  await second.locator('textarea').fill('الصورة لا تخص المنتج المقترح.');
  await reject.click();
  await page.waitForFunction(()=>window.__decisions.length===2);
  const decisions=await page.evaluate(()=>window.__decisions);
  assert.deepEqual(decisions,[{id:submissionA,decision:'approve',reason:''},{id:submissionB,decision:'reject',reason:'الصورة لا تخص المنتج المقترح.'}]);
  await page.waitForSelector('.unified-moderation-admin h2:text("لا توجد طلبات تحتاج إجراء")',{timeout:10000});
  assert.deepEqual(errors,[],'admin unified moderation must not produce browser errors: '+errors.join('; '));
  process.stdout.write('PASS: admin browser reviewed unified activity/product submissions with one atomic decision each and mandatory rejection reason.\\n');
  await context.close();
 }catch(error){process.stderr.write((error&&error.stack)||String(error));process.exitCode=1;}
 finally{if(browser)await browser.close();server.kill('SIGTERM');}
})();
