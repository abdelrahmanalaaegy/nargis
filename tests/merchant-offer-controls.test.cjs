const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const runtime=fs.readFileSync('reference-ui.js','utf8');
const legacy=fs.readFileSync('n03.js','utf8');
const workspace=fs.readFileSync('src/business-workspace.jsx','utf8');
const resident=fs.readFileSync('src/resident-offers.jsx','utf8');
const migration=fs.readFileSync('supabase/migrations/20261228010000_nargis_merchant_offer_controls_v1.sql','utf8');
const assertions=fs.readFileSync('tests/sql/merchant-offer-controls-v1-assertions.sql','utf8');
const fixture=fs.readFileSync('tests/sql/merchant-offer-photo-v1-fixture.sql','utf8');
const seed=fs.readFileSync('tests/sql/merchant-offer-controls-v1-seed.sql','utf8');
const adminModeration=fs.readFileSync('n07.js','utf8');

test('merchant expiry reminders exclude paused, deleted, until-sold-out, and deleted-business offers',()=>{
 const start=runtime.indexOf("const offers=await api.rest('offers'");
 const end=runtime.indexOf('return offers.filter',start);
 assert.ok(start>=0&&end>start,'merchant expiry reminder query must exist');
 const query=runtime.slice(start,end);
 assert.match(query,/merchant_enabled:'eq.true'/);
 assert.match(query,/merchant_deleted_at:'is.null'/);
 assert.match(query,/until_sold_out:'eq.false'/);
 assert.match(query,/businesses\.deleted_at/);
 assert.match(query,/merchant_enabled,merchant_deleted_at,until_sold_out/);
});

test('merchant offer lifecycle is separate from moderation and owner-scoped',()=>{
 assert.match(fixture,/ALTER TABLE public\.offers ENABLE ROW LEVEL SECURITY/);
 assert.match(fixture,/CREATE POLICY offers_owner_read/);
 assert.match(runtime,/window\.nargisSetBusinessOfferState=async function/);
 assert.match(runtime,/merchant_deleted_at:'is\.null'/);
 assert.match(runtime,/business_id:'eq\.'\+businessId/);
 assert.match(migration,/new\.status := old\.status/);
 assert.match(migration,/security definer[\s\S]*set row_security = 'off'/);
 assert.match(assertions,/admin could not update offer moderation status/);
 assert.match(migration,/old\.merchant_deleted_at is not null/);
 assert.match(migration,/create policy offers_owner_update/);
 assert.match(migration,/merchant_deleted_at is null/);
 assert.match(assertions,/merchant changed the moderation decision/);
});

test('until-sold-out offers have no expiry and remain discoverable until paused or deleted',()=>{
 assert.match(runtime,/untilSoldOut=form\.until_sold_out===true/);
 assert.match(runtime,/ends_at:untilSoldOut\?null:end\.toISOString\(\)/);
 assert.match(legacy,/lifecycleFilter='or\(until_sold_out\.eq\.true,ends_at\.gt\.'\+offerNow\+'\)'/);
 assert.match(runtime,/params.merchant_enabled='eq.true'/);
 assert.match(runtime,/params.merchant_deleted_at='is.null'/);
 assert.doesNotMatch(legacy,/p\.ends_at='gt\.'/);
 assert.match(migration,/alter column ends_at drop not null/);
 assert.match(migration,/until_sold_out or ends_at > now\(\)/);
 assert.match(workspace,/العرض مستمر حتى نفاد الكمية/);
 assert.match(workspace,/disabled=\{item\.until_sold_out\}/);
 assert.match(resident,/حتى نفاد الكمية/);
 assert.match(assertions,/enabled until-sold-out offer is not publicly visible/);
});

test('merchant pause and soft delete also hide the public offer photo',()=>{
 assert.match(migration,/merchant_enabled\s+and merchant_deleted_at is null/);
 assert.match(migration,/drop policy if exists listing_photo_public_v5/);
 assert.match(migration,/o\.merchant_deleted_at is null/);
 assert.match(workspace,/إيقاف العرض/);
 assert.match(workspace,/تشغيل العرض/);
 assert.match(workspace,/حذف العرض/);
 assert.match(workspace,/disabled=\{Boolean\(offerActionId\)\}/);
 assert.match(runtime,/businessManageFeedCache\.delete\(user\.id\+'\|'\+businessId\)/);
 assert.match(assertions,/paused offer photo is publicly visible/);
 assert.match(assertions,/deleted offer photo is publicly visible/);
});

test('offer lifecycle SQL fixture preserves the original date check and valid raw photo payload',()=>{
 assert.match(fixture,/offers_ends_at_check CHECK \(ends_at > starts_at\)/);
 assert.match(seed,/UklGRlIAAABXRUJQVlA4/);
 assert.doesNotMatch(seed,/data:image\//);
 assert.match(assertions,/offers\.ends_at must be nullable/);
 assert.match(assertions,/IS DISTINCT FROM/);
});

test('merchant offer photo retry has a real browser acceptance test wired into App Shell CI',()=>{
 const workflow=fs.readFileSync('.github/workflows/progressive-app-shell.yml','utf8');
 assert.match(workflow,/merchant-offer-photo-retry\.browser\.cjs/);
 assert.match(workflow,/Verify merchant offer save and photo-only retry/);
});

test('merchant offer lifecycle CI applies the migrations in sequence on isolated PostgreSQL',()=>{
 const workflow=fs.readFileSync('.github/workflows/merchant-offer-photo-v1.yml','utf8');
 assert.match(workflow,/supabase\/postgres:17/);
 assert.match(workflow,/20261228000000_nargis_offer_photo_pending_owner_v1\.sql/);
 assert.match(workflow,/20261228010000_nargis_merchant_offer_controls_v1\.sql/);
 assert.match(workflow,/merchant-offer-controls-v1-assertions\.sql/);
});

test('admin offer merchant state helper returns the correct lifecycle label for each real state',()=>{
 const start=adminModeration.indexOf('function offerMerchantState07(row){');
 const end=adminModeration.indexOf('\nfunction moderationSpec',start);
 assert.ok(start>=0&&end>start,'offerMerchantState07 implementation must be present');
 const evaluate= vm.runInNewContext(adminModeration.slice(start,end)+'; offerMerchantState07');
 const now=Date.now();
 const cases=[
  [{merchant_deleted_at:new Date(now).toISOString(),merchant_enabled:false,until_sold_out:true},'حذفه التاجر'],
  [{merchant_enabled:false,until_sold_out:true},'أوقفه التاجر'],
  [{merchant_enabled:true,until_sold_out:true,ends_at:new Date(now-86400000).toISOString()},'حتى نفاد الكمية'],
  [{merchant_enabled:true,until_sold_out:false,ends_at:new Date(now-86400000).toISOString()},'انتهى تاريخ العرض'],
  [{merchant_enabled:true,until_sold_out:false,ends_at:new Date(now+86400000).toISOString()},'مفعّل لدى التاجر'],
  [{merchant_enabled:true,until_sold_out:false,ends_at:null},'مفعّل لدى التاجر']
 ];
 for(const [row,expected] of cases)assert.equal(evaluate(row),expected);
});

test('admin offer moderation shows merchant lifecycle state separately from moderation',()=>{
 assert.match(adminModeration,/merchant_enabled,merchant_deleted_at,until_sold_out/);
 assert.match(adminModeration,/function offerMerchantState07/);
 assert.match(adminModeration,/حالة التاجر:/);
 assert.match(adminModeration,/حذفه التاجر/);
 assert.match(adminModeration,/أوقفه التاجر/);
 assert.match(adminModeration,/حتى نفاد الكمية/);
 assert.match(adminModeration,/انتهى تاريخ العرض/);
 assert.match(adminModeration,/return 'مفعّل لدى التاجر'/);
});
