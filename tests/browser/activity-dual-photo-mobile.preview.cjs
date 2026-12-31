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
  window.__NARGIS_TEST_DIAGNOSTICS__=true;
  window.__nargisDirectoryPageCalls=[];
  if(role==='business')localStorage.setItem('nargis-session-v2:tvjghotcgsdzafnkeudn',JSON.stringify({access_token:'local-photo-preview-token',refresh_token:'local-photo-preview-refresh',expires_at:Date.now()+3600000,user:{id:userId}}));
  window.__savedActivityPhotos=[];
  window.__savedDedicatedPhotos=[];
  window.__mockBusinessPhotoData=async()=>({state:'ready',business:{id:businessId},approved:{cover:{id:'saved-cover',src:pngUrl},card:{id:'saved-card',src:pngUrl}},pending:{}});
  window.__mockSaveBusinessPhoto=async(id,kind,image_b64)=>{window.__savedDedicatedPhotos.push({kind,image_b64});return {id:'saved-'+kind,status:'approved',photo_kind:kind};};
  window.__mockBusinessFormData=async()=>({state:'ready',categories:[['shops','متاجر']],specialties:[{id:'specialty-1',category_id:'shops',name:'ملابس',group:'التخصصات'}],directorySections:[],directoryMap:[],modes:{contact:'تواصل'},business:{name:'نشاط معاينة الصور',category_id:'shops',subcategory_id:'specialty-1',area_id:'n1',description:'وصف نشاط معاينة الصور يساعد الجيران على فهم الخدمة.',public_location:'',hours_text:'',service_mode:'contact',public_phone:'01012345678',social_links:{},contact_consent:true,directory_section_ids:['shops'],activity_photos:{},complianceIssues:[]}});
  window.__mockSaveBusiness=async(id,form)=>{window.__savedActivityPhotos=Object.entries(form.photos||{}).map(([kind,image_b64])=>({kind,image_b64}));return {id:businessId,status:'approved'};};
  let realBusinessData,realBusinessSave,realBusinessPhotoData,realBusinessPhotoSave,realStoreData,realDirectoryPage,realDirectoryFilters,realDirectorySpecialties,realDirectorySelection,realApprovedPhoto,realRatings,realFavorites,realMerchantCheck,realPublicComments;
  const defineMock=(name,getter,setter)=>Object.defineProperty(window,name,{configurable:true,get:getter,set:setter});
  defineMock('nargisBusinessFormData',()=>window.__mockBusinessFormData||realBusinessData,fn=>{realBusinessData=fn;});
  defineMock('nargisSaveBusiness',()=>window.__mockSaveBusiness||realBusinessSave,fn=>{realBusinessSave=fn;});
  defineMock('nargisBusinessPhotoData',()=>window.__mockBusinessPhotoData||realBusinessPhotoData,fn=>{realBusinessPhotoData=fn;});
  defineMock('nargisSaveBusinessPhoto',()=>window.__mockSaveBusinessPhoto||realBusinessPhotoSave,fn=>{realBusinessPhotoSave=fn;});
  window.__mockResidentStoreData=async()=>({state:'ready',business:{id:businessId,name:'نشاط معاينة الصور',status:'approved',paused:false,category_id:'shops',area_id:'n1',description:'وصف النشاط يظهر هنا بشكل طبيعي.',public_location:'',hours_text:'',social_links:[]},photoCover:pngUrl,photoCoverLegacy:false,availabilityText:'',items:[],offers:[],hasMoreItems:false,hasMoreOffers:false,itemPage:0,offerPage:0});
  defineMock('nargisResidentStoreData',()=>window.__mockResidentStoreData||realStoreData,fn=>{realStoreData=fn;});
  window.__mockDirectoryPage=async()=>({state:'ready',items:[{id:businessId,name:'نشاط معاينة الصور',area:'النرجس',category:'متاجر',demo:false,publicPhone:null}],listings:[],posts:[],hasMore:false,demo:false});
  window.__mockDirectoryFilters=async()=>[];window.__mockDirectorySpecialties=async()=>[];window.__mockDirectorySelection=()=>null;
  window.__mockApprovedPhoto=async()=>({src:pngUrl,legacy:false});window.__mockRatings=async()=>({});window.__mockFavorites=async()=>({ids:[],signedOut:true});
  defineMock('nargisDirectoryPage',()=>{
    const fn=window.__mockDirectoryPage||realDirectoryPage;
    if(typeof fn!=='function')return fn;
    return async options=>{
     const entry={phase:'called',options:{q:options?.q||'',cat:options?.cat||'',sort:options?.sort||'auto',page:options?.page||0,area:options?.area||'all'}};
     window.__nargisDirectoryPageCalls.push(entry);
     try{const result=await fn(options);entry.phase='resolved';entry.result={state:result?.state||null,items:Array.isArray(result?.items)?result.items.length:null,hasMore:result?.hasMore??null};return result;}
     catch(error){entry.phase='rejected';entry.error=String(error?.stack||error);throw error;}
    };
   },fn=>{realDirectoryPage=fn;});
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
async function collectResidentDiagnostics(page,stage,consoleErrors,requestFailures){
 const state=await page.evaluate(()=>({
  shell:window.__nargisResidentShellDiagnostics||null,
  role:document.body.dataset.appRole||null,
  bodyAttributes:{booting:document.body.hasAttribute('data-booting'),reactShellReady:document.body.hasAttribute('data-react-shell-ready')},
  hash:location.hash,
  directoryPageType:typeof window.nargisDirectoryPage,
  directoryCalls:window.__nargisDirectoryPageCalls||[],
  directoryMounted:!!document.querySelector('.resident-directory'),
  directoryText:(document.querySelector('.resident-directory')?.innerText||'').slice(0,1200),
  routeStageText:(document.querySelector('.resident-route-stage')?.innerText||'').slice(0,600),
  resultGridCount:document.querySelectorAll('.resident-directory .directory-result-grid').length,
  cardCount:document.querySelectorAll('.resident-directory .resident-business-card').length,
  discoveryResources:performance.getEntriesByType('resource').map(x=>x.name).filter(x=>/resident-discovery-v2|resident-directory-workspace/.test(x))
 }));
 return {stage,state,consoleErrors:[...consoleErrors],requestFailures:[...requestFailures]};
}

async function interceptSupabase(page){
 const blocked=[];
 page.on('request',request=>{const url=new URL(request.url());if(url.hostname===supabaseHost&&!['GET','OPTIONS'].includes(request.method()))blocked.push({method:request.method(),path:url.pathname});});
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com')return route.abort();
  if(!url.hostname.endsWith('.supabase.co'))return route.continue();
  if(url.hostname!==supabaseHost)return route.abort();
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*'}});
  if(request.method()==='POST'&&url.pathname==='/rest/v1/rpc/merchant_terms_status_v1')return route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({ state: 'accepted', version: '2026-12-27-v1', terms: ['شروط اختبارية'], effective_at: '2026-12-27T00:00:00.000Z', grace_deadline: '2027-01-10T00:00:00.000Z', accepted_at: '2026-12-27T00:00:00.000Z' })});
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
  await page.goto(origin+'/business.html#edit/'+businessId,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>document.body.hasAttribute('data-react-shell-ready'),null,{timeout:15000});
  await signalBootReady(page);
  await page.locator('.business-optional-details > summary').click();
  await page.locator('.business-form-step[data-step="3"]').waitFor({state:'visible',timeout:10000});
  await page.waitForSelector('.business-form-page .business-activity-photos',{timeout:20000});
  const fields=page.locator('.business-activity-photo-field');
  assert.equal(await fields.count(),2,'the activity form must expose exactly two photo fields');
  const labels=await fields.allInnerTexts();
  assert.ok(labels[0].includes('صورة الكوفر')&&labels[0].includes('1:1'),'cover label must show its square size');
  assert.ok(labels[1].includes('صورة النشاط في البحث')&&labels[1].includes('1:1'),'search card label must show its square size');
  const widePng=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=120;canvas.height=60;const ctx=canvas.getContext('2d');ctx.fillStyle='#ff0000';ctx.fillRect(0,0,120,60);return canvas.toDataURL('image/png').split(',')[1];});
  const inputs=page.locator('.business-activity-photo-field input[type=file]');
  await inputs.nth(0).setInputFiles({name:'cover.png',mimeType:'image/png',buffer:Buffer.from(widePng,'base64')});
  await inputs.nth(1).setInputFiles({name:'card.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await page.waitForFunction(()=>[...document.querySelectorAll('.business-activity-photo-field input[type=file]')].every(input=>input.files?.length===1),null,{timeout:10000});
  await fields.nth(0).getByRole('button',{name:'إلغاء اختيار الصورة'}).click();
  assert.equal(await inputs.nth(0).evaluate(input=>input.files?.length||0),0,'canceling a local selection must clear the file input');
  await inputs.nth(0).setInputFiles({name:'cover.png',mimeType:'image/png',buffer:Buffer.from(widePng,'base64')});
  await page.waitForFunction(()=>document.querySelectorAll('.business-activity-photo-preview img').length===2,null,{timeout:10000});
  await page.screenshot({path:path.join(output,'activity-photo-direct-publish-390x844.png'),fullPage:true});
  await page.getByRole('button',{name:'حفظ التعديلات'}).click();
  await page.waitForFunction(()=>window.__savedActivityPhotos.length===2,null,{timeout:10000});
  const saved=await page.evaluate(()=>window.__savedActivityPhotos);
  assert.deepEqual(saved.map(x=>x.kind),['cover','card']);
  for(const row of saved){assert.ok(row.image_b64.startsWith('UklGR'),'uploads must be WebP');assert.ok(row.image_b64.length<=128000,'compressed WebP must fit the current database limit');}
  const dimensions=await page.evaluate(async rows=>Promise.all(rows.map(async row=>{const bytes=Uint8Array.from(atob(row.image_b64),ch=>ch.charCodeAt(0));const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/webp'}));const size={kind:row.kind,width:bitmap.width,height:bitmap.height};if(row.kind==='cover'){const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);size.topPixel=[...ctx.getImageData(600,100,1,1).data];size.centerPixel=[...ctx.getImageData(600,600,1,1).data];}bitmap.close();return size;})),saved);
  assert.deepEqual(dimensions.map(({kind,width,height})=>({kind,width,height})),[{kind:'cover',width:1200,height:1200},{kind:'card',width:800,height:800}],'both activity WebP outputs must use square 1:1 dimensions');
  const coverPixels=dimensions.find(row=>row.kind==='cover');
  assert.ok(coverPixels.topPixel[0]>230&&coverPixels.topPixel[1]>230&&coverPixels.topPixel[2]>230,'wide source must keep a neutral square margin instead of being cropped');
  assert.ok(coverPixels.centerPixel[0]>200&&coverPixels.centerPixel[1]<80&&coverPixels.centerPixel[2]<80,'the full source image must remain visible in the square output');
  assertNoPhotoWrites(blocked);
  process.stdout.write('ACTIVITY PHOTO FORM '+JSON.stringify({mobileViewport:'390x844',photoFields:2,coverRatio:'1:1',cardRatio:'1:1',webpUploads:saved.length,fullWideImagePreserved:true,integratedInEditForm:true,supabasePhotoWritesBlocked:true})+'\\n');

  await page.goto(origin+'/business.html#photo/business/'+businessId,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>document.body.hasAttribute('data-react-shell-ready'),null,{timeout:15000});
  await signalBootReady(page);
  const photoSlots=page.locator('.activity-photo-slot');
  await photoSlots.first().waitFor({state:'visible',timeout:20000});
  const dedicatedInput=photoSlots.first().locator('input[type=file]');
  const savedPhotoSrc=await photoSlots.first().locator('.activity-photo-source').getAttribute('src');
  await dedicatedInput.setInputFiles({name:'wide-cover.png',mimeType:'image/png',buffer:Buffer.from(widePng,'base64')});
  await page.waitForFunction(()=>document.querySelector('.activity-photo-stage img')?.src.startsWith('blob:'),null,{timeout:10000});
  await photoSlots.first().getByRole('button',{name:'إلغاء اختيار الصورة'}).click();
  await page.waitForFunction(expected=>document.querySelector('.activity-photo-slot .activity-photo-source')?.getAttribute('src')===expected,savedPhotoSrc,{timeout:10000});
  assert.equal(await photoSlots.first().locator('.activity-photo-source').getAttribute('src'),savedPhotoSrc,'cancel must restore the saved image in the dedicated photo route');
  await dedicatedInput.setInputFiles({name:'wide-cover.png',mimeType:'image/png',buffer:Buffer.from(widePng,'base64')});
  await photoSlots.first().getByRole('button',{name:'تعديل'}).click();
  await page.waitForFunction(()=>window.__savedDedicatedPhotos.length===1,null,{timeout:10000});
  const dedicated=await page.evaluate(()=>window.__savedDedicatedPhotos[0]);
  const dedicatedDimensions=await page.evaluate(async row=>{const bytes=Uint8Array.from(atob(row.image_b64),ch=>ch.charCodeAt(0));const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/webp'}));const result={width:bitmap.width,height:bitmap.height};bitmap.close();return result;},dedicated);
  assert.deepEqual(dedicatedDimensions,{width:1200,height:1200},'dedicated photo workspace must save a square 1:1 cover');
  assertNoPhotoWrites(blocked);
  await context.close();

  const cardContext=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await installMocks(cardContext,'resident');
  const cardPage=await cardContext.newPage(),cardBlocked=await interceptSupabase(cardPage);
   const cardConsoleErrors=[],cardRequestFailures=[];
   cardPage.on('pageerror',error=>cardConsoleErrors.push(String(error?.stack||error)));
   cardPage.on('console',message=>{if(message.type()==='error')cardConsoleErrors.push(message.text());});
   cardPage.on('requestfailed',request=>cardRequestFailures.push({url:request.url(),failure:request.failure()?.errorText||'unknown'}));
  await cardPage.goto(origin+'/index.html#directory-ui',{waitUntil:'domcontentloaded',timeout:60000});
  await cardPage.waitForFunction(()=>document.body.hasAttribute('data-react-shell-ready'),null,{timeout:15000});
  await signalBootReady(cardPage);
  try{
    await cardPage.waitForSelector('.resident-business-card .resident-business-photo',{timeout:20000});
   }catch(error){
    const diagnostics=await collectResidentDiagnostics(cardPage,'activity-card-before-photo-selector',cardConsoleErrors,cardRequestFailures);
    process.stderr.write('ACTIVITY CARD DIAGNOSTICS '+JSON.stringify(diagnostics)+'\\n');
    throw error;
   }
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
  assert.ok(Math.abs(cover.width/cover.height-1)<.03,'activity detail cover must render square at 1:1');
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
