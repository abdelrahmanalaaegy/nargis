'use strict';

const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {mkdirSync}=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

const origin='http://127.0.0.1:4175';
const supabaseHost='tvjghotcgsdzafnkeudn.supabase.co';
const userId='00000000-0000-4000-8000-000000000091';
const businessId='00000000-0000-4000-8000-000000000092';
const png='iVBORw0KGgoAAAANSUhEUgAAAHgAAAB4CAIAAAC2BqGFAAAB1UlEQVR42u3duVEDQRAFUOgaC5tIsFEixIFBEMRBIigm2STAylDtHN3zvgsl/X60RkeVlue3168n6Z9AABq0gAYNWkBXSjv6we87nEdyudpoRwdoAQ1aQIMGLaBBC2jQoAU0aAE9Ly1Fy5fvn/u/cPv8AN1F9v7vL+jeshPfuZGluFsl36PbXEG8lSRecMGjvPKU+1poo6eMPXG1Yx/lufceuynP6hAbKk9pEnsqj+8T2yoPbhU7K4/sFpsrD2sYlMf0DMpj2vrgP/+rjlzr3LtzUB7T3NGR+ejIu879+tvocm/BQTs3Rkxho3NudI117jGLjfZkCFpA7wFd6Znw9IlstKMDtIAGDRoBaNACGjTo87L+tyonTmSjHR2gBfQ20JWeD8+dxUanPTpqLPXpU9hoT4agy58ePfrb6ORHR96l7tQ80jXOqOzoqPKqI9dSd20bqdsn6hkFZkjRMMpMsni3KDbPsq2i5FQL9onCsy3VJMpPuEiH2GTO6ffe5k47+NsYE//Asc9DeO7DaP5ljQestutH/2NxorgrondfcNf4f1DKf63Y+u17plcd+wQ0aNACGjRoBKBBC2jQoAU0aAG9ag4/j75c4dho0AIaNGgBDVoO8gdpp5aPD1MPGgAAAABJRU5ErkJggg==';
const pngUrl='data:image/png;base64,'+png;
const server=spawn('npm',['run','preview','--','--host','127.0.0.1','--port','4175','--strictPort'],{stdio:'ignore',env:process.env});
const output=path.join(process.cwd(),'artifacts','mobile');
mkdirSync(output,{recursive:true});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function waitForServer(){for(let i=0;i<80;i++){try{const r=await fetch(origin+'/business.html');if(r.ok)return;}catch{}await sleep(250);}throw new Error('Local NARGIS preview did not start.');}
async function signalBootReady(page){await page.evaluate(()=>window.dispatchEvent(new Event('nargis-boot-ready')));await page.waitForFunction(()=>!document.body.hasAttribute('data-booting'),null,{timeout:10000});}
async function installMocks(context,role){
 await context.addInitScript(({role,userId,businessId,pngUrl})=>{
  localStorage.setItem('nargis-demo','false');
  if(role==='business')localStorage.setItem('nargis-session-v2',JSON.stringify({access_token:'local-photo-preview-token',refresh_token:'local-photo-preview-refresh',expires_at:Date.now()+3600000,user:{id:userId}}));
  window.__savedActivityPhotos=[];
  window.__failCoverOnce=false;
  window.__mockBusinessPhotoData=async()=>{
   const pending={};
   for(const row of window.__savedActivityPhotos)pending[row.kind]={id:'pending-'+row.kind,src:pngUrl,legacy:false,status:'pending'};
   return {state:'ready',business:{id:businessId,name:'نشاط معاينة الصور',status:'approved'},approved:{legacy:{id:'legacy-photo',src:pngUrl,legacy:true,status:'approved'}},pending};
  };
  window.__mockSaveBusinessPhoto=async(id,kind,image_b64)=>{
   if(kind==='cover'&&!window.__failCoverOnce){window.__failCoverOnce=true;throw new Error('تعذر رفع صورة الغلاف — فشل تجريبي للاختبار');}
   window.__savedActivityPhotos.push({kind,image_b64});
   return {id:'pending-'+kind,status:'pending',photo_kind:kind};
  };
  let realBusinessData,realBusinessSave,realStoreData,realDirectoryPage,realDirectoryFilters,realDirectorySpecialties,realDirectorySelection,realApprovedPhoto,realRatings,realFavorites,realMerchantCheck,realPublicComments;
  const defineMock=(name,getter,setter)=>Object.defineProperty(window,name,{configurable:true,get:getter,set:setter});
  defineMock('nargisBusinessPhotoData',()=>window.__mockBusinessPhotoData||realBusinessData,fn=>{realBusinessData=fn;});
  defineMock('nargisSaveBusinessPhoto',()=>window.__mockSaveBusinessPhoto||realBusinessSave,fn=>{realBusinessSave=fn;});
  window.__mockResidentStoreData=async()=>({state:'ready',business:{id:businessId,name:'نشاط معاينة الصور',status:'approved',paused:false,category_id:'shops',area_id:'n1',description:'وصف النشاط يظهر هنا بشكل طبيعي.',public_location:'',hours_text:'',social_links:[]},photoCover:pngUrl,photoCoverLegacy:false,availabilityText:'',items:[],offers:[],hasMoreItems:false,hasMoreOffers:false,itemPage:0,offerPage:0});
  defineMock('nargisResidentStoreData',()=>window.__mockResidentStoreData||realStoreData,fn=>{realStoreData=fn;});
  window.__mockDirectoryPage=async()=>({state:'ready',items:[{id:businessId,name:'نشاط معاينة الصور',area:'النرجس',category:'متاجر',demo:false,publicPhone:null}],listings:[],posts:[],hasMore:false,demo:false});
  window.__mockDirectoryFilters=async()=>[];window.__mockDirectorySpecialties=async()=>[];window.__mockDirectorySelection=()=>null;
  window.__mockApprovedPhoto=async()=>({src:pngUrl,legacy:false});window.__mockRatings=async()=>({});window.__mockFavorites=async()=>({ids:[],signedOut:true});
  defineMock('nargisDirectoryPage',()=>window.__mockDirectoryPage||realDirectoryPage,fn=>{realDirectoryPage=fn;});
  defineMock('nargisDirectoryFilters',()=>window.__mockDirectoryFilters||realDirectoryFilters,fn=>{realDirectoryFilters=fn;});
  defineMock('nargisDirectorySpecialties',()=>window.__mockDirectorySpecialties||realDirectorySpecialties,fn=>{realDirectorySpecialties=fn;});
  defineMock('nargisDirectorySelection',()=>window.__mockDirectorySelection||realDirectorySelection,fn=>{realDirectorySelection=fn;});
  defineMock('nargisApprovedBusinessPhoto',()=>window.__mockApprovedPhoto||realApprovedPhoto,fn=>{realApprovedPhoto=fn;});
  defineMock('nargisRatingSummaries',()=>window.__mockRatings||realRatings,fn=>{realRatings=fn;});
  defineMock('nargisFavoriteBusinessIds',()=>window.__mockFavorites||realFavorites,fn=>{realFavorites=fn;});
  defineMock('nargisMerchantSessionCheck',()=>async()=>true,fn=>{realMerchantCheck=fn;});
  window.__mockPublicRatingComments=async()=>[];
  defineMock('nargisPublicRatingComments',()=>window.__mockPublicRatingComments||realPublicComments,fn=>{realPublicComments=fn;});
 },{role,userId,businessId,pngUrl});
}
function assertNoPhotoWrites(attempts){assert.ok(attempts.every(item=>!item.path.includes('/rest/v1/entity_photos')),'activity photo uploads must stay mocked and never reach Supabase');}
async function interceptSupabase(page){
 const blocked=[];
 page.on('request',request=>{const url=new URL(request.url());if(url.hostname===supabaseHost&&!['GET','OPTIONS'].includes(request.method()))blocked.push({method:request.method(),path:url.pathname});});
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com')return route.abort();
  if(!url.hostname.endsWith('.supabase.co'))return route.continue();
  if(url.hostname!==supabaseHost)return route.abort();
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET,OPTIONS','access-control-allow-headers':'*'}});
  if(request.method()!=='GET')return route.fulfill({status:405,contentType:'application/json',body:JSON.stringify({message:'All writes are blocked in this local preview test.'})});
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,OPTIONS','access-control-allow-headers':'*'};
  if(url.pathname==='/auth/v1/user')return route.fulfill({status:200,contentType:'application/json',headers,body:JSON.stringify({id:userId})});
  if(url.pathname==='/rest/v1/profiles')return route.fulfill({status:200,contentType:'application/json',headers,body:JSON.stringify([{display_name:'معاينة محلية',contact_phone:'01000000000',area_id:'n1',building_number:'1'}])});
  if(url.pathname==='/rest/v1/businesses')return route.fulfill({status:200,contentType:'application/json',headers,body:JSON.stringify([{id:businessId,name:'نشاط معاينة الصور',status:'approved',category_id:'shops',area_id:'n1',paused:false}])});
  return route.fulfill({status:200,contentType:'application/json',headers,body:'[]'});
 });
 return blocked;
}
(async()=>{
 let browser;
 try{
  await waitForServer();
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await installMocks(context,'business');
  const page=await context.newPage(),blocked=await interceptSupabase(page);
  await page.goto(origin+'/business.html#photo/business/'+businessId,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>document.body.hasAttribute('data-react-shell-ready'),null,{timeout:15000});
  await signalBootReady(page);
  await page.waitForSelector('.business-photo-page',{timeout:20000});
  await page.locator('.activity-photo-single input').setInputFiles({name:'activity.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await page.waitForFunction(()=>document.querySelectorAll('.activity-photo-stage').length===2,null,{timeout:10000});
  await page.waitForFunction(()=>{const images=[...document.querySelectorAll('.activity-photo-source')];return images.length===2&&images.every(img=>img.complete&&img.naturalWidth>0);},null,{timeout:10000});
  assert.equal(await page.locator('.activity-photo-single input').evaluate(el=>el.files?.[0]?.name),'activity.png','the selected image should remain in the one-image picker');
  const pickerText=await page.locator('.activity-photo-single').innerText();
  assert.ok(pickerText.includes('activity.png')&&!pickerText.includes('Choose File'),'photo picker labels should be Arabic, not browser-native English');
  const stages=await page.locator('.activity-photo-stage').evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();return {width:r.width,height:r.height,ratio:r.width/r.height};}));
  assert.ok(Math.abs(stages[0].ratio-1)<.03,'card crop preview must be square');
  assert.ok(Math.abs(stages[1].ratio-4/3)<.03,'cover crop preview must be 4:3');
  await page.screenshot({path:path.join(output,'activity-photo-crop-390x844.png'),fullPage:true});
  await page.locator('.activity-photo-slot').nth(0).screenshot({path:path.join(output,'activity-photo-card-square-390x844.png')});
  await page.locator('.activity-photo-slot').nth(1).screenshot({path:path.join(output,'activity-photo-cover-4x3-390x844.png')});
  await page.locator('.activity-photo-slot').nth(1).getByRole('button',{name:'إظهار الصورة كاملة'}).click();
  await page.waitForFunction(()=>document.querySelectorAll('.activity-photo-stage.is-full').length===1);
  await page.locator('.activity-photo-slot').nth(1).screenshot({path:path.join(output,'activity-photo-full-image-blur-4x3-390x844.png')});
  await page.screenshot({path:path.join(output,'activity-photo-full-image-blur-390x844.png'),fullPage:true});
  await page.locator('.activity-photo-upload .business-submit').click();
  await page.getByRole('button',{name:'إعادة محاولة رفع الصور المتعثرة'}).waitFor({timeout:10000});
  assert.deepEqual(await page.evaluate(()=>window.__savedActivityPhotos.map(x=>x.kind)),['card'],'card should succeed while the simulated cover failure remains retryable');
  await page.locator('.activity-photo-upload .business-submit').click();
  await page.waitForFunction(()=>window.__savedActivityPhotos.length===2,null,{timeout:10000});
  const saved=await page.evaluate(()=>window.__savedActivityPhotos);
  assert.deepEqual(saved.map(x=>x.kind),['card','cover']);
  for(const row of saved){assert.ok(row.image_b64.startsWith('UklGR'),'uploads must be WebP');assert.ok(row.image_b64.length<=128000,'compressed WebP must fit the current database limit');}
  const dimensions=await page.evaluate(async rows=>Promise.all(rows.map(async row=>{const bytes=Uint8Array.from(atob(row.image_b64),ch=>ch.charCodeAt(0));const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/webp'}));const size={kind:row.kind,width:bitmap.width,height:bitmap.height};bitmap.close();return size;})),saved);
  assert.deepEqual(dimensions,[{kind:'card',width:800,height:800},{kind:'cover',width:1200,height:900}],'the two WebP outputs must use the exact target dimensions');
  assert.equal(await page.locator('.activity-photo-current-grid em').count(),2,'the previous approved image must remain visible while both new images are pending');
  assertNoPhotoWrites(blocked);
  process.stdout.write('ACTIVITY PHOTO CROP '+JSON.stringify({mobileViewport:'390x844',cardRatio:stages[0].ratio,coverRatio:stages[1].ratio,webpUploads:saved.length,retryRecovered:true,legacyApprovedImageRetained:true,supabasePhotoWritesBlocked:true})+'\n');
  await context.close();

  const cardContext=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await installMocks(cardContext,'resident');
  const cardPage=await cardContext.newPage(),cardBlocked=await interceptSupabase(cardPage);
  await cardPage.goto(origin+'/index.html#directory-ui',{waitUntil:'domcontentloaded',timeout:60000});
  await cardPage.waitForFunction(()=>document.body.hasAttribute('data-react-shell-ready'),null,{timeout:15000});
  await signalBootReady(cardPage);
  await cardPage.waitForSelector('.resident-business-card .resident-business-photo',{timeout:20000});
  const cardBox=await cardPage.locator('.lock-card-cover').first().boundingBox();
  assert.ok(Math.abs(cardBox.width/cardBox.height-1)<.03,'resident listing card photo must be square');
  await cardPage.screenshot({path:path.join(output,'activity-photo-card-live-390x844.png'),fullPage:true});
  assertNoPhotoWrites(cardBlocked);
  process.stdout.write('ACTIVITY CARD MOBILE '+JSON.stringify({mobileViewport:'390x844',cardRatio:cardBox.width/cardBox.height,supabaseWritesBlocked:true})+'\\n');
  await cardContext.close();

  const resident=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await installMocks(resident,'resident');
  const residentPage=await resident.newPage(),residentBlocked=await interceptSupabase(residentPage);
  await residentPage.goto(origin+'/index.html#store/'+businessId,{waitUntil:'domcontentloaded',timeout:60000});
  await residentPage.waitForFunction(()=>document.body.hasAttribute('data-react-shell-ready'),null,{timeout:15000});
  await signalBootReady(residentPage);
  await residentPage.waitForSelector('.resident-store-hero .resident-store-photo',{timeout:20000});
  const cover=await residentPage.locator('.resident-store-hero .resident-store-photo').boundingBox();
  assert.ok(Math.abs(cover.width/cover.height-4/3)<.04,'activity detail cover must render at 4:3');
  assert.equal(await residentPage.locator('.resident-store-meta').count(),0,'empty purple metadata strip must not render');
  assert.equal(await residentPage.locator('.resident-section-head span').count(),0,'unexplained item count must not render');
  await residentPage.screenshot({path:path.join(output,'activity-detail-page-390x844.png')});
  await residentPage.screenshot({path:path.join(output,'activity-detail-page-full-390x844.png'),fullPage:true});
  assertNoPhotoWrites(residentBlocked);
  process.stdout.write('ACTIVITY DETAIL MOBILE '+JSON.stringify({mobileViewport:'390x844',coverRatio:cover.width/cover.height,emptyMetadataHidden:true,itemCountHidden:true,supabaseWritesBlocked:true})+'\n');
  await resident.close();
 }finally{
  if(browser)await browser.close();
  server.kill('SIGTERM');
 }
})().catch(error=>{process.stderr.write(String(error.stack||error)+'\n');process.exitCode=1;});
