const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const runtime=fs.readFileSync('reference-ui.js','utf8');
const legacy=fs.readFileSync('n03.js','utf8');
const workspace=fs.readFileSync('src/business-workspace.jsx','utf8');
const resident=fs.readFileSync('src/resident-offers.jsx','utf8');
const migration=fs.readFileSync('supabase/migrations/20261228150729_nargis_merchant_offer_controls_v1.sql','utf8');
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
 assert.match(workflow,/Verify merchant offer details and image enter one unified submission/);
});

test('merchant offer lifecycle CI applies the migrations in sequence on isolated PostgreSQL',()=>{
 const workflow=fs.readFileSync('.github/workflows/merchant-offer-photo-v1.yml','utf8');
 assert.match(workflow,/supabase\/postgres:17/);
 assert.match(workflow,/20261228150718_nargis_offer_photo_pending_owner_v1\.sql/);
 assert.match(workflow,/20261228150729_nargis_merchant_offer_controls_v1\.sql/);
 assert.match(workflow,/merchant-offer-controls-v1-assertions\.sql/);
});

test('legacy merchant management hides deleted offers and blocks direct editing',()=>{
 const start=legacy.indexOf('function merchantOfferCanEditV1(offer){');
 const end=legacy.indexOf('function itemCards',start);
 assert.ok(start>=0&&end>start,'legacy offer lifecycle helpers must exist');
 const helpers=vm.runInNewContext(legacy.slice(start,end)+';({merchantOfferCanEditV1,merchantOfferScheduleV1})');
 assert.equal(helpers.merchantOfferCanEditV1({status:'approved',merchant_deleted_at:null}),true);
 assert.equal(helpers.merchantOfferCanEditV1({status:'approved',merchant_deleted_at:null,merchant_enabled:false}),true,'paused offers remain editable by their owner');
 assert.equal(helpers.merchantOfferCanEditV1({status:'approved',merchant_deleted_at:'2026-12-28T00:00:00Z'}),false);
 assert.equal(helpers.merchantOfferCanEditV1({status:'suspended',merchant_deleted_at:null}),false);
 assert.match(legacy,/type==='offers'\?\{merchant_deleted_at:'is\.null'\}/);
 assert.match(legacy,/offer\?!merchantOfferCanEditV1\(x\)/);
 assert.match(legacy,/manage&&\(offer\?merchantOfferCanEditV1\(x\)/);
});

test('legacy until-sold-out offer edits preserve a null end date without changing the mode',()=>{
 const start=legacy.indexOf('function merchantOfferCanEditV1(offer){');
 const end=legacy.indexOf('function itemCards',start);
 const helpers=vm.runInNewContext(legacy.slice(start,end)+';({merchantOfferScheduleV1})');
 assert.deepEqual({...helpers.merchantOfferScheduleV1(true,'2026-12-28T10:00','')},{starts_at:'2026-12-28T10:00:00.000Z',ends_at:null,until_sold_out:true});
 assert.deepEqual({...helpers.merchantOfferScheduleV1(false,'2026-12-28T10:00','2026-12-29T10:00')},{starts_at:'2026-12-28T10:00:00.000Z',ends_at:'2026-12-29T10:00:00.000Z',until_sold_out:false});
 assert.equal(helpers.merchantOfferScheduleV1(false,'2026-12-28T10:00','2026-12-27T10:00'),null);
 assert.match(legacy,/name="until_sold_out" type="checkbox"/);
 assert.match(legacy,/end\.disabled=until\.checked/);
 assert.match(legacy,/Object\.assign\(d,schedule\)/);
});

test('new authenticated merchants can insert both offer end modes and legacy offer copy limits match the database',()=>{
 assert.match(migration,/grant insert \(business_id, title, description, price, old_price, starts_at, ends_at, until_sold_out\)\s+on public\.offers to authenticated/i);
 assert.match(assertions,/assert_owner_offer_insert_modes/);
 assert.match(assertions,/finite-duration offer/);
 assert.match(assertions,/until-sold-out offer/);
 assert.match(fixture,/id uuid PRIMARY KEY DEFAULT gen_random_uuid\(\)/);
 assert.match(legacy,/maxlength="\$\{offer\?50:100\}"/);
 assert.match(legacy,/maxlength="\$\{offer\?140:500\}"/);
 assert.match(legacy,/length>50[\s\S]*length<5[\s\S]*length>140/);
 assert.match(runtime,/title\.length>50\|\|description\.length<5\|\|description\.length>140/);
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
