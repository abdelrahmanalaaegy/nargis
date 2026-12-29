'use strict';

const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');

const origin='http://127.0.0.1:4177';
const supabaseHost='tvjghotcgsdzafnkeudn.supabase.co';
const userId='00000000-0000-4000-8000-000000000093';
const businessId='10000000-0000-4000-8000-000000000093';
const offerId='20000000-0000-4000-8000-000000000093';
const png='iVBORw0KGgoAAAANSUhEUgAAAHgAAAB4CAIAAAC2BqGFAAAB1UlEQVR42u3duVEDQRAFUOgaC5tIsFEixIFBEMRBIigm2STAylDtHN3zvgsl/X60RkeVlue3168n6Z9AABq0gAYNWkBXSjvPKU+1poo6eMPXG1Yx/lufceuynP6hAbKk9pEnsqj+8T2yoPbhU7K4/sFpsrD2sYlMf0DMpj2vrgP/+rjlzr3LtzUB7T3NGR+ejIu879+tvocm/BQTs3Rkxho3NudI117jGLjfZkCFpA7wFd6Znw9IlstKMDtIAGDRoBaNACGjTo87L+tyonTmSjHR2gBfQ20JWeD8+dxUanPTpqLPXpU9hoT4agy58ePfrb6ORHR96l7tQ80jXOqOzoqPKqI9dSd20bqdsn6hkFZkjRMMpMsni3KDbPsq2i5FQL9onCsy3VJMpPuEiH2GTO6ffe5k47+NsYE//Asc9DeO7DaP5ljQestutH/2NxorgrondfcNf4f1DKf63Y+u17plcd+wQ0aNACGjRoBKBBC2jQoAU0aAG9ag4/j75c4dho0AIaNGgBDVoO8gdpp5aPD1MPGgAAAABJRU5ErkJggg==';
const server=spawn('npm',['run','preview','--','--host','127.0.0.1','--port','4177','--strictPort'],{stdio:'ignore',env:process.env});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function waitForServer(){
 for(let i=0;i<80;i++){
  try{const response=await fetch(origin+'/business.html');if(response.ok)return;}catch{}
  await sleep(250);
 }
 throw new Error('Local NARGIS preview did not start.');
}

(async()=>{
 let browser;
 try{
  await waitForServer();
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await context.addInitScript(({userId,businessId,offerId})=>{
   localStorage.setItem('nargis-demo','false');
   const claims=btoa(JSON.stringify({iss:'https://tvjghotcgsdzafnkeudn.supabase.co/auth/v1',ref:'tvjghotcgsdzafnkeudn',sub:userId,session_id:'92000000-0000-4000-8000-000000000093'}));
   const session={access_token:'e30.'+claims+'.synthetic-signature',refresh_token:'synthetic-offer-photo-retry',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:userId,email:'offer-retry@example.invalid'}};
   localStorage.setItem('nargis-session-v2',JSON.stringify(session));
   localStorage.setItem('nargis-session-v2:tvjghotcgsdzafnkeudn',JSON.stringify(session));
   window.__offerSaveCalls=0;
   window.__offerPhotoAttempts=0;
   window.__offerId=offerId;
   const defineMock=(name,getter,setter)=>Object.defineProperty(window,name,{configurable:true,get:getter,set:setter});
   let actualFormData,actualSaveItem,actualSavePhoto;
   window.__mockOfferFormData=async()=>({
    state:'ready',
    business:{id:businessId,name:'نشاط اختبار العرض',status:'approved',owner_id:userId,deleted_at:null},
    item:{title:'',description:'',price:'10',old_price:'',starts_at:new Date(Date.now()-60000).toISOString(),ends_at:new Date(Date.now()+86400000).toISOString(),until_sold_out:false}
   });
   window.__mockSaveOffer=async()=>{window.__offerSaveCalls++;return {id:offerId,status:'pending'};};
   window.__mockSaveOfferPhoto=async()=>{window.__offerPhotoAttempts++;if(window.__offerPhotoAttempts===1)throw new Error('simulated first photo upload failure');return {id:'photo-retry-success'};};
   defineMock('nargisBusinessItemFormData',()=>window.__mockOfferFormData||actualFormData,fn=>{actualFormData=fn;});
   defineMock('nargisSaveBusinessItem',()=>window.__mockSaveOffer||actualSaveItem,fn=>{actualSaveItem=fn;});
   defineMock('nargisSaveListingPhotoV5',()=>window.__mockSaveOfferPhoto||actualSavePhoto,fn=>{actualSavePhoto=fn;});
  },{userId,businessId,offerId});

  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.hostname.endsWith('.supabase.co')){
    const path=url.pathname;
    const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS','access-control-allow-headers':'*'};
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
    if(path==='/auth/v1/user')return route.fulfill({status:200,contentType:'application/json',headers,body:JSON.stringify({id:userId,email:'offer-retry@example.invalid'})});
    if(path==='/rest/v1/profiles')return route.fulfill({status:200,contentType:'application/json',headers,body:JSON.stringify([{id:userId,display_name:'تاجر اختبار',area_id:'n1',contact_phone:'01012345678',building_number:'12'}])});
    if(path==='/rest/v1/rpc/merchant_terms_status_v1')return route.fulfill({status:200,contentType:'application/json',headers,body:JSON.stringify({state:'accepted',version:'2026-12-27-v1',terms:['شروط اختبارية'],effective_at:'2026-12-27T00:00:00.000Z',grace_deadline:'2027-01-10T00:00:00.000Z',accepted_at:'2026-12-27T00:00:00.000Z'})});
    if(path==='/rest/v1/rpc/v5_admin_access_status')return route.fulfill({status:200,contentType:'application/json',headers,body:JSON.stringify('none')});
    return route.fulfill({status:200,contentType:'application/json',headers,body:'[]'});
   }
   if(url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com')return route.abort();
   return route.continue();
  });

  await page.goto(origin+'/business.html#item/offers/'+businessId,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>document.body.dataset.merchantAuth==='authenticated',null,{timeout:15000});
  await page.waitForFunction(()=>document.body.hasAttribute('data-react-shell-ready'),null,{timeout:15000});
  await page.locator('.business-form-card').waitFor({state:'visible',timeout:15000});
  const form=page.locator('.business-form-card').last();
  await form.locator('.field input').nth(0).fill('عرض تجريبي');
  await form.locator('.field textarea').fill('وصف مختصر لاختبار إعادة رفع الصورة');
  await form.locator('input[type="number"]').first().fill('10');
  await form.locator('input[type="file"]').setInputFiles({name:'offer.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await form.getByRole('button',{name:'حفظ العرض'}).click();

  await page.getByText('تم حفظ بيانات العرض، لكن الصورة لم تُحفظ',{exact:false}).waitFor({state:'visible',timeout:20000});
  const first=await page.evaluate(()=>({offerSaves:window.__offerSaveCalls,photoAttempts:window.__offerPhotoAttempts,submitDisabled:document.querySelector('.business-form-card button[type="submit"]')?.disabled}));
  assert.deepEqual(first,{offerSaves:1,photoAttempts:1,submitDisabled:true},'first submit must save one offer and preserve a photo-only retry state');
  const retry=page.getByRole('button',{name:'إعادة حفظ الصورة فقط'});
  assert.equal(await retry.count(),1,'photo-only retry action must be visible after upload failure');
  await retry.click();
  await page.waitForFunction(expected=>location.hash==='#manage/'+expected,businessId,{timeout:20000});
  const final=await page.evaluate(()=>({offerSaves:window.__offerSaveCalls,photoAttempts:window.__offerPhotoAttempts,hash:location.hash}));
  assert.equal(final.offerSaves,1,'retry must never submit the offer a second time');
  assert.equal(final.photoAttempts,2,'retry must attempt the photo upload exactly once more');
  assert.equal(final.hash,'#manage/'+businessId,'successful photo retry must return to the business offer list');
  assert.equal(await retry.count(),0,'successful photo retry must clear the retry action');
  assert.deepEqual(errors,[],'offer photo retry must not produce browser runtime errors: '+errors.join('; '));
  process.stdout.write('PASS: offer save occurs once; failed photo upload retries independently and succeeds without duplicate offer submission.\\n');
  await context.close();
 }catch(error){
  process.stderr.write((error&&error.stack)||String(error));
  process.exitCode=1;
 }finally{
  if(browser)await browser.close();
  server.kill('SIGTERM');
 }
})();
