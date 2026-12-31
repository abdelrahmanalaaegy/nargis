const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');

const read=file=>readFileSync(path.join(__dirname,file),'utf8');
const migration=read('../supabase/migrations/20261230120000_nargis_review_snapshots_v1.sql');
const items=read('../n03.js');
const photos=read('../n09.js');
const admin=read('../n14.js');
const merchantPhotos=read('../src/business-photo-workspace.jsx');
const merchantWorkspace=read('../src/business-workspace.jsx');
const listingPhotos=read('../src/listing-photo-v5.jsx');
const placesUi=read('../src/important-places.jsx');
const placesApi=read('../reference-ui.js');
const activityApi=placesApi;

test('review snapshots are immutable, revision-scoped, and admin-only',()=>{
  assert.match(migration,/create table if not exists public\.moderation_review_snapshots_v1/i);
  assert.match(migration,/alter table public\.moderation_review_snapshots_v1 enable row level security/i);
  assert.match(migration,/moderation_review_snapshots_admin_read_v1[\s\S]*?admin_members/i);
  for(const table of ['businesses','catalog_items','offers','entity_photos','listing_photos_v5']){
    assert.match(migration,new RegExp('on public\\.'+table+'[\\s\\S]*?capture_review_snapshot_v1','i'));
  }
  for(const field of ['before_data','after_data','changed_fields','before_images','after_images']){
    assert.match(migration,new RegExp('\\b'+field+'\\b','i'));
  }
});

test('review snapshots follow established review gates while submitted images require admin approval',()=>{
  assert.match(activityApi,/form\.original_name[\s\S]*?status:'pending'/);
  assert.match(activityApi,/body:editing\?\(\{\.\.\.payload/);
  assert.match(merchantWorkspace,/التعديلات العادية تظهر فورًا للنشاط المعتمد/);
  assert.match(merchantWorkspace,/سيقيّم النظام المنتج تلقائيًا قبل ظهوره للسكان/);
  assert.match(migration,/status='pending'/);
  assert.match(migration,/force_business_photo_pending_v1/);
  assert.match(migration,/status in \('approved','rejected','pending'\)/);
});

test('product and offer review UI renders changed values and photo evidence',()=>{
  assert.match(items,/moderation_review_snapshots_v1/);
  assert.match(items,/reviewSnapshotV1/);
  assert.match(items,/review-snapshot-changes/);
  assert.match(items,/review-snapshot-photos/);
  assert.match(items,/data-review-reason-choice/);
  assert.match(items,/body\.review_reason=reason/);
  assert.match(admin,/href="#review-items">مراجعة المنتجات والعروض/);
});

test('listing photo uploads are held for moderation and surfaced to admins',()=>{
  assert.match(migration,/alter column status set default 'pending'/i);
  assert.match(migration,/status='pending'[\s\S]*?owner_id=\(select auth\.uid\(\)\)/i);
  assert.match(migration,/admin_listing_photo_queue_notice_v1/);
  assert.match(migration,/new\.review_revision,1\)::text/);
  assert.match(migration,/c\.status in \('pending','approved','rejected'\)/);
  assert.match(migration,/o\.status in \('pending','approved','rejected'\)/);
  assert.match(photos,/listingPhotoReviewV1/);
  assert.match(photos,/showPhoto\(el,row\.image_b64,false\)/);
  assert.match(photos,/data-listing-photo-before/);
  assert.match(photos,/before_images/);
  assert.match(photos,/الصورة السابقة للمقارنة/);
  assert.match(photos,/data-listing-photo-decision/);
  assert.match(admin,/listing_photos_v5/);
});

test('business activity photos also require admin approval and expose a repair path',()=>{
  assert.match(migration,/force_business_photo_pending_v1/);
  assert.match(migration,/photos_owner_insert_direct_business_v2/);
  assert.match(migration,/status='pending'/);
  assert.match(migration,/nargis_merchant_rejection_notice_v1 on public/);
  assert.match(merchantPhotos,/سبب رفض الصورة/);
  assert.match(photos,/data-review-photo-before/);
  assert.match(photos,/entity_type:'eq.entity_photos'/);
  assert.match(photos,/entity_type:'eq.listing_photos_v5'/);
  assert.match(placesApi,/body:existing\?\{image_b64,status:'pending',review_reason:null\}/);
  assert.match(merchantPhotos,/ستظهر للسكان بعد اعتماد الإدارة/);
  assert.match(merchantWorkspace,/focusField/);
  assert.match(merchantWorkspace,/public_phone','image'/);
  assert.match(merchantWorkspace,/صورة\/.test\(data\.business\.review_reason\)\?'image'/);
  assert.match(merchantWorkspace,/data-review-photo="cover"/);
  assert.match(merchantWorkspace,/data-review-field="image"/);
  assert.match(listingPhotos,/focusField==='image'/);
});

test('merchant rejection notices can open only validated repair routes and target fields',()=>{
  assert.ok(placesApi.includes("role==='business'&&/^#edit\\/"));
  assert.ok(placesApi.includes("role==='business'&&/^#item\\/"));
  assert.ok(placesApi.includes("role==='business'&&/^#photo\\/business"));
  assert.ok(migration.includes("v_destination := '#edit/'"));
  assert.ok(migration.includes("v_destination := '#item/catalog_items/'"));
  assert.ok(migration.includes("v_destination := '#item/offers/'"));
  assert.ok(migration.includes("v_destination := '#photo/business/'"));
});

test('important places gain a validated Google Maps share URL without dropping legacy coordinates',()=>{
  assert.match(migration,/add column if not exists google_maps_url text/i);
  assert.match(migration,/invalid Google Maps URL/i);
  assert.match(migration,/p_google_maps_url text/i);
  assert.match(migration,/latitude double precision/i);
  assert.match(migration,/longitude double precision/i);
  assert.match(placesUi,/رابط المكان على Google Maps/);
  assert.match(placesApi,/google_maps_url/);
  assert.match(placesApi,/p_google_maps_url/);
  assert.ok(placesApi.includes('maps.app.goo.gl'));
});
