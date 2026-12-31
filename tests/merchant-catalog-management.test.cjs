const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const runtime=fs.readFileSync('reference-ui.js','utf8');
const workspace=fs.readFileSync('src/business-workspace.jsx','utf8');
const photos=fs.readFileSync('src/listing-photo-v5.jsx','utf8');
const migration=fs.readFileSync('supabase/migrations/20261223204234_nargis_merchant_catalog_management_v1.sql','utf8');
const softDeleteMigration=fs.readFileSync('supabase/migrations/20261223205140_nargis_catalog_item_soft_delete_v1.sql','utf8');
const autoModerationMigration=fs.readFileSync('supabase/migrations/20261223190000_nargis_catalog_auto_moderation_v1.sql','utf8');
const rejectedPhotoOwnerMigration=fs.readFileSync('supabase/migrations/20261224100000_nargis_rejected_catalog_photo_owner_access_v1.sql','utf8');
const merchantWriteGrantsMigration=fs.readFileSync('supabase/migrations/20261224110000_nargis_catalog_merchant_write_grants_v1.sql','utf8');
const photoOwnerPolicyMigration=fs.readFileSync('supabase/migrations/20261224120000_nargis_listing_photo_owner_policy_definer_v1.sql','utf8');

test('merchant edits preserve the existing catalog publication state',()=>{
 assert.match(runtime,/window\.nargisSubmitModerationV1\(type,itemId\|\|null,businessId,payload,photos\)/);
 assert.match(migration,/preserve_catalog_item_owner_status/);
 assert.match(migration,/new\.status := old\.status/);
 assert.match(migration,/status in \('pending','approved'\)/);
 assert.match(runtime,/p_entity_type:entityType,p_entity_id:entityId\|\|null,p_business_id:businessId\|\|null/);
});

test('merchant product removal is owner-scoped, confirmed, and preserves linked reports',()=>{
 assert.match(runtime,/window\.nargisDeleteBusinessItem=async function/);
 assert.match(runtime,/owner_id:'eq\.'\+user\.id/);
 assert.match(runtime,/method:'PATCH',body:\{available:false,merchant_deleted_at:new Date\(\)\.toISOString\(\)\},prefer:'return=minimal'/);
 assert.match(runtime,/select:'id',id:'eq.'\+itemId,business_id:'eq.'\+businessId,merchant_deleted_at:'is.null',admin_deleted_at:'is.null',limit:'1'\},\{forceRefresh:true\}/);
 assert.match(workspace,/حذف المنتج/);
 assert.match(workspace,/window\.confirm\('حذف المنتج من قائمة نشاطك/);
 assert.match(softDeleteMigration,/merchant_deleted_at timestamptz/);
 assert.match(softDeleteMigration,/revoke delete on public\.catalog_items from authenticated/);
 assert.match(softDeleteMigration,/drop policy if exists catalog_items_owner_delete/);
});

test('listing photos can be replaced or removed by their owning merchant',()=>{
 assert.match(runtime,/window\.nargisDeleteListingPhotoV5=async function/);
 assert.match(runtime,/endpoint:'\/rest\/v1\/listing_photos_v5'/);
 assert.match(migration,/listing_photo_owner_delete_v5/);
 assert.match(photos,/حذف الصورة/);
 assert.match(photos,/window\.nargisDeleteListingPhotoV5\(kind,id\)/);
 assert.doesNotMatch(workspace,/ListingPhotoEditor key=\{type\+itemId\} kind="product" id=\{itemId\}/);
 assert.match(workspace,/itemId\?null:<><label className="field">صورة المنتج/);
});

test('product image preparation fits the whole image and compresses locally without external services',()=>{
 assert.match(photos,/const sizes=\[1200,960,800,640\]/);
 assert.match(photos,/file\.size>20\*1024\*1024/);
 assert.match(photos,/heic\|heif/);
 assert.match(photos,/Math\.min\(\(size-padding\*2\)\/width,\(size-padding\*2\)\/height\)/);
 assert.match(photos,/\['image\/webp','image\/jpeg'\]/);
 assert.match(photos,/canvas\.toBlob/);
 assert.match(photos,/blob\.size>96000/);
 assert.doesNotMatch(photos,/fetch\(|https?:\/\//);
});

test('pending products can receive a photo without becoming public before approval',()=>{
 assert.match(workspace,/صورة المنتج/);
 assert.match(workspace,/nargisSaveBusinessItem\(type,businessId,itemId,item,preparedPhoto\?\{image:preparedPhoto\}:\{\}\)/);
 assert.match(workspace,/تم إرسال بيانات المنتج وصورته معًا للمراجعة/);
 assert.match(migration,/c\.status in \('pending','approved'\)/);
 assert.match(softDeleteMigration,/c\.merchant_deleted_at is null/);
});


test('catalog moderation is decided server-side rather than trusted from the merchant payload',()=>{
 assert.match(autoModerationMigration,/create trigger zzzz_catalog_item_auto_review_v1/);
 assert.match(autoModerationMigration,/new\.status:=v_decision/);
 assert.match(autoModerationMigration,/status in \('pending','approved','rejected'\)/);
 assert.match(autoModerationMigration,/review_reason_code/);
 assert.match(autoModerationMigration,/drop policy if exists nargis_deep_update_auth/);
 assert.match(autoModerationMigration,/status in \('pending','approved','rejected'\)/);
 assert.match(autoModerationMigration,/catalog_item_auto_review_audit/);
 assert.match(autoModerationMigration,/possible_duplicate/);
 assert.match(autoModerationMigration,/prohibited_content/);
 assert.match(autoModerationMigration,/invalid_fields/);
 assert.match(autoModerationMigration,/char_length\(btrim\(coalesce\(new\.name,''\)\)\)/);
 assert.match(autoModerationMigration,/status <> 'rejected'/);
});

test('merchant cannot expose a pending or rejected product photo to the public',()=>{
 assert.match(autoModerationMigration,/c\.status in \('pending','approved','rejected'\)/);
 assert.match(autoModerationMigration,/public photo reader additionally requires the parent catalog item to be approved/);
});

test('merchant product photo editor has a visible contain preview and no technical guidance paragraph',()=>{
 assert.match(photos,/listing-photo-preview-frame-v5/);
 assert.match(photos,/listing-photo-preview-v5/);
 assert.match(runtime,/body:old\?\{image_b64:data,status:'pending',review_reason:null\}:\{\[key\]:id,image_b64:data,status:'pending'\}/);
 assert.doesNotMatch(photos,/استخدم صورة حقيقية تملك حق نشرها/);
});

test('photo writes avoid same-statement RETURNING and verify the committed owner-visible state',()=>{
 const saveStart=runtime.indexOf('window.nargisSaveListingPhotoV5=async function');
 const saveEnd=runtime.indexOf('\n};',saveStart)+3;
 assert.ok(saveStart>=0&&saveEnd>saveStart);
 const save=runtime.slice(saveStart,saveEnd);
 assert.ok(save.includes("prefer:'return=minimal'"));
 assert.ok(save.includes('const saved=await window.nargisListingPhotoV5(kind,id,true,{forceRefresh:true})'));
 assert.ok(!save.includes('return=representation'));
 const readStart=runtime.indexOf('window.nargisListingPhotoV5=async function');
 assert.ok(runtime.slice(readStart,readStart+180).includes('{signal,forceRefresh=false}'));
 const removeStart=runtime.indexOf('window.nargisDeleteListingPhotoV5=async function');
 const removeEnd=runtime.indexOf('\n};',removeStart)+3;
 assert.ok(removeStart>=0&&removeEnd>removeStart);
 const remove=runtime.slice(removeStart,removeEnd);
 assert.ok(remove.includes("method:'DELETE',prefer:'return=minimal'"));
 assert.ok(remove.includes('const remaining=await window.nargisListingPhotoV5(kind,id,true,{forceRefresh:true})'));
 assert.ok(!remove.includes('return=representation'));
 assert.ok(!remove.includes('nargis-data-cache-invalidated'));
});
test('photo save and delete execute minimal writes then verify with an uncached owner read',async()=>{
 const extract=name=>{
  const start=runtime.indexOf('window.'+name+'=async function');
  const end=runtime.indexOf('\n};',start)+3;
  assert.ok(start>=0&&end>start,`missing ${name}`);
  return runtime.slice(start,end);
 };
 const writes=[];
 let reads=0;
 const windowMock={nargisListingPhotoV5:async()=>{
  reads++;
  if(reads===1)return null;
  return {id:'photo-1',status:'pending',revision:2};
 }};
 const api={hasSession:()=>true,rest:async(...args)=>{writes.push(args);}};
 const compile=source=>new Function('window','api','listingPhotoKeyV5','validId','demoOn','photoDataURL',source+';return window;');
 const helpers=[()=> 'catalog_id',()=>true,()=>false,value=>'data:image/webp;base64,'+value];
 const saveWindow=compile(extract('nargisSaveListingPhotoV5'))(windowMock,api,...helpers);
 const saved=await saveWindow.nargisSaveListingPhotoV5('product','item-1','data:image/webp;base64,AAAA');
 assert.equal(saved.id,'photo-1');
 assert.equal(writes[0][2].method,'POST');
 assert.equal(writes[0][2].prefer,'return=minimal');
 assert.equal(reads,2);
 assert.equal(writes.length,1);

 writes.length=0;reads=0;
 windowMock.nargisListingPhotoV5=async()=>{
  reads++;
  return reads===1?{id:'photo-1',revision:2,status:'approved'}:null;
 };
 const deleteWindow=compile(extract('nargisDeleteListingPhotoV5'))(windowMock,api,...helpers);
 assert.equal(await deleteWindow.nargisDeleteListingPhotoV5('product','item-1'),true);
 assert.equal(writes[0][2].method,'DELETE');
 assert.equal(writes[0][2].prefer,'return=minimal');
 assert.equal(reads,2);
 assert.equal(writes.length,1);
});

test('merchant sees automated moderation status and reasons in product management',()=>{
 assert.match(workspace,/سيقيّم النظام المنتج تلقائيًا قبل ظهوره للسكان/);
 assert.match(workspace,/item\.review_reason/);
 assert.match(workspace,/سبب القرار:/);
 assert.match(workspace,/قيد التقييم الآلي/);
 assert.match(workspace,/حفظ المنتج/);
});

test('all substantive merchant edits are re-evaluated by server rules',()=>{
 assert.match(autoModerationMigration,/old\.status in \('approved','pending','rejected'\)/);
 assert.doesNotMatch(autoModerationMigration,/and new\.status='pending'/);
 assert.match(autoModerationMigration,/new\.description is distinct from old\.description/);
 assert.match(autoModerationMigration,/Re-check every substantive merchant edit/);
});

test('merchant data queries include automated review reasons',()=>{
 assert.match(runtime,/review_reason,review_reason_code/);
 assert.match(runtime,/review_reason/);
});


test('authenticated merchants have SQL privileges needed by the owner-scoped catalog and photo RLS policies',()=>{
 assert.match(merchantWriteGrantsMigration,/grant insert, update on public\.catalog_items to authenticated/i);
 assert.match(merchantWriteGrantsMigration,/grant insert, update on public\.listing_photos_v5 to authenticated/i);
});

test('owners can correct photos on rejected products without public exposure',()=>{
 assert.match(rejectedPhotoOwnerMigration,/c\.status in \('pending','approved','rejected'\)/);
 assert.match(rejectedPhotoOwnerMigration,/c\.merchant_deleted_at is null/);
 assert.match(rejectedPhotoOwnerMigration,/b\.owner_id=\(select auth\.uid\(\)\)/);
 assert.match(rejectedPhotoOwnerMigration,/status='approved'/);
});


test('listing photo owner checks run through a narrowly scoped definer predicate',()=>{
 assert.ok(photoOwnerPolicyMigration.includes('create or replace function nargis_private.can_manage_listing_photo_parent_v1'));
 assert.ok(photoOwnerPolicyMigration.includes('security definer'));
 assert.ok(photoOwnerPolicyMigration.includes("set row_security to 'off'"));
 assert.ok(photoOwnerPolicyMigration.includes('num_nonnulls(p_catalog_id,p_offer_id)=1'));
 assert.ok(photoOwnerPolicyMigration.includes("c.status in ('pending','approved','rejected')"));
 assert.ok(photoOwnerPolicyMigration.includes('b.owner_id=(select auth.uid())'));
 assert.ok(photoOwnerPolicyMigration.includes('grant execute on function nargis_private.can_manage_listing_photo_parent_v1(uuid,uuid) to authenticated'));
 assert.ok(photoOwnerPolicyMigration.includes('nargis_private.can_manage_listing_photo_parent_v1(catalog_id,offer_id)'));
 assert.ok(photoOwnerPolicyMigration.includes('review_reason is null'));
});

test('merchant product soft-delete avoids RETURNING rows hidden by owner read policy and verifies disappearance',()=>{
 const start=runtime.indexOf('window.nargisDeleteBusinessItem=async function');
 const end=runtime.indexOf('\n};',start)+3;
 const remove=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(remove,/prefer:'return=minimal'/);
 assert.doesNotMatch(remove,/return=representation/);
 assert.match(remove,/const \[item\]=await api\.rest\('catalog_items'/);
 assert.match(remove,/const remaining=await api\.rest\('catalog_items'/);
 assert.match(remove,/merchant_deleted_at:'is\.null'/);
});


test('merchant offer form selects, previews, and saves a photo with the offer in one submit',()=>{
 assert.match(workspace,/offer-photo-inline-v1/);
 assert.match(workspace,/offerPhotoInputRef/);
 assert.match(workspace,/prepareSquareListingPhoto\(offerPhotoFile\)/);
 assert.match(workspace,/nargisSaveBusinessItem\(type,businessId,itemId,item,preparedPhoto\?\{image:preparedPhoto\}:\{\}\)/);
 assert.match(workspace,/صورة العرض/);
 assert.match(workspace,/nargisSaveBusinessItem\(type,businessId,itemId,item,preparedPhoto\?\{image:preparedPhoto\}:\{\}\)/);
 assert.doesNotMatch(workspace,/إعادة حفظ الصورة فقط/);
 assert.doesNotMatch(workspace,/nargisSaveListingPhotoV5\('offer',savedItemId,prepared\)/);
 assert.doesNotMatch(workspace,/type==='offers'&&itemId&&item\.status==='approved'\?<ListingPhotoEditor/);
});

test('offer data and its optional photo are submitted in one moderation request',()=>{
 const submit=workspace.slice(workspace.indexOf('const submit=async e=>'),workspace.indexOf('const changeOfferState=async(row,action)=>'));
 assert.match(submit,/nargisSaveBusinessItem\(type,businessId,itemId,item,preparedPhoto\?\{image:preparedPhoto\}:\{\}\)/);
 assert.doesNotMatch(submit,/nargisSaveListingPhotoV5/);
 assert.doesNotMatch(workspace,/const retryOfferPhoto=async/);
});

test('pending offer photo owner policy does not change public offer-photo visibility',()=>{
 const offerPhotoMigration=fs.readFileSync('supabase/migrations/20261228150718_nargis_offer_photo_pending_owner_v1.sql','utf8');
 assert.match(offerPhotoMigration,/o\.status in \('pending','approved','rejected'\)/);
 assert.match(offerPhotoMigration,/b\.owner_id=\(select auth\.uid\(\)\)/);
 assert.match(offerPhotoMigration,/revoke all on function .* from public, anon/);
 assert.match(offerPhotoMigration,/grant execute on function .* to authenticated/);
 assert.match(offerPhotoMigration,/c\.admin_deleted_at is null/);
 assert.doesNotMatch(offerPhotoMigration,/drop policy if exists listing_photo_public_v5/);
 assert.match(fs.readFileSync('tests/sql/merchant-offer-photo-v1-fixture.sql','utf8'),/admin_deleted_at timestamptz/);
 assert.match(fs.readFileSync('tests/sql/merchant-offer-photo-v1-assertions.sql','utf8'),/admin-archived catalog item/);
 assert.match(offerPhotoMigration,/listing_photo_insert_v5/);
 assert.match(offerPhotoMigration,/listing_photo_update_v5/);
});


test('offer copy limits are enforced without blocking legacy offer maintenance',()=>{
 const migration=fs.readFileSync('supabase/migrations/20261228150718_nargis_offer_photo_pending_owner_v1.sql','utf8');
 const assertions=fs.readFileSync('tests/sql/merchant-offer-photo-v1-assertions.sql','utf8');
 const fixture=fs.readFileSync('tests/sql/merchant-offer-photo-v1-fixture.sql','utf8');
 assert.match(migration,/enforce_merchant_offer_copy_limits_v1/);
 assert.match(migration,/char_length\(trim\(new.title\)\) not between 2 and 50/);
 assert.match(migration,/char_length\(new.description\) not between 5 and 140/);
 assert.match(assertions,/repeat\('x',51\)/);
 assert.match(assertions,/repeat\('x',141\)/);
 assert.match(assertions,/UPDATE public\.offers SET starts_at/);
  assert.match(assertions,/updated_rows <> 1/);
  assert.match(assertions,/20000000-0000-0000-0000-000000000006/);
  assert.match(fixture,/offers_ends_at_check CHECK \(ends_at > starts_at\)/);
  assert.match(fixture,/20000000-0000-0000-0000-000000000006/);
 assert.match(fixture,/repeat\('L',60\)/);
 assert.match(fixture,/repeat\('D',150\)/);
});

test('merchant offer title and description have compact character limits and card clamps',()=>{
 assert.match(workspace,/maxLength=\{type==='offers'\?50:100\}/);
 assert.match(workspace,/e\.target\.value\.slice\(0,type==='offers'\?50:100\)/);
 assert.match(workspace,/maxLength=\{type==='offers'\?140:500\}/);
 assert.match(workspace,/e\.target\.value\.slice\(0,type==='offers'\?140:500\)/);
 assert.match(workspace,/managed-offer-item/);
 assert.match(fs.readFileSync('src/merchant-redesign.css','utf8'),/managed-offer-item>div:nth-child\(2\)>p[\s\S]*?-webkit-line-clamp:3/);
 assert.match(fs.readFileSync('src/merchant-redesign.css','utf8'),/managed-offer-item>div:nth-child\(2\)>b[\s\S]*?-webkit-line-clamp:2/);
});
