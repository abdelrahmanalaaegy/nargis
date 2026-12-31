const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const read = file => readFileSync(path.join(__dirname, '..', file), 'utf8');
const decisionModule = import('../src/merchant-onboarding.js');

test('new or incomplete merchant is routed directly to the profile form', async () => {
  const { merchantProfileRouteDecision } = await decisionModule;
  for (const route of ['#account', '#mine', '#growth', '#business/new']) {
    assert.equal(merchantProfileRouteDecision('incomplete', route), '#profile');
  }
});

test('browser back to account cannot bypass an incomplete profile', async () => {
  const { merchantProfileRouteDecision } = await decisionModule;
  assert.equal(merchantProfileRouteDecision('incomplete', '#account'), '#profile');
  assert.equal(merchantProfileRouteDecision('incomplete', '#profile'), null);
});

test('terms and privacy remain reachable while the profile is incomplete', async () => {
  const { merchantProfileRouteDecision } = await decisionModule;
  assert.equal(merchantProfileRouteDecision('incomplete', '#merchant-terms'), '#profile');
  assert.equal(merchantProfileRouteDecision('incomplete', '#account-requests/0'), '#profile');
  assert.equal(merchantProfileRouteDecision('incomplete', '#merchant-terms', true), null);
  assert.equal(merchantProfileRouteDecision('incomplete', '#account-requests/0', true), null);
});

test('complete merchants reach the dashboard without hijacking other destinations', async () => {
  const { merchantProfileRouteDecision } = await decisionModule;
  assert.equal(merchantProfileRouteDecision('complete', '#profile'), '#mine');
  assert.equal(merchantProfileRouteDecision('complete', '#account'), '#mine');
  assert.equal(merchantProfileRouteDecision('complete', '#profile', true), null);
  assert.equal(merchantProfileRouteDecision('complete', '#account', true), null);
  assert.equal(merchantProfileRouteDecision('complete', '#growth'), null);
  assert.equal(merchantProfileRouteDecision('complete', '#business/new'), null);
  assert.equal(merchantProfileRouteDecision('complete', '#growth', true), null);
  assert.equal(merchantProfileRouteDecision('complete', '#business/new', true), null);
});

test('a resumed incomplete profile redirects away from dashboard routes', async () => {
  const { merchantProfileRouteDecision } = await decisionModule;
  assert.equal(merchantProfileRouteDecision('incomplete', '#merchant-terms'), '#profile');
  assert.equal(merchantProfileRouteDecision('incomplete', '#merchant-terms', true), null);
});

test('legacy merchant home routes profile-required state to the direct form', () => {
  const home = read('src/business-home-workspace.jsx');
  assert.match(home, /feed\.state!=='profile-required'/);
  assert.match(home, /location\.replace\('#profile'\)/);
  assert.doesNotMatch(home, /استكمال البيانات/);
});

test('failed profile verification remains blocked and offers retry', () => {
  const main = read('src/main.jsx');
  assert.match(main, /تعذر التحقق من بيانات حسابك/);
  assert.match(main, /merchantProfile==='error'/);
  assert.match(main, /setMerchantProfileRetry/);
});

test('terms acceptance still requires a saved and freshly re-read matching version', () => {
  const terms = read('src/merchant-terms.jsx');
  assert.match(terms, /saved\?\.state!=='accepted'\|\|saved\.version!==status\.version/);
  assert.match(terms, /fresh\?\.state!=='accepted'\|\|fresh\.version!==status\.version/);
});

test('profile form retains terms, privacy, and sign-out actions', () => {
  const legacy = read('n02.js');
  assert.match(legacy, /merchant-profile-quick-links/);
  assert.match(legacy, /href="#merchant-terms"/);
  assert.match(legacy, /href="#account-requests\/0"/);
  assert.match(legacy, /id="logout-profile"/);
});

test('saving incomplete business details continues to activity creation', () => {
  const legacy = read('n02.js');
  assert.match(legacy, /location\.hash='business\/new'/);
  assert.match(legacy, /nargis-merchant-profile-saved/);
});

test('terms screen removes hidden legacy content from layout and resets route scroll', () => {
  const main = read('src/main.jsx');
  assert.match(main, /legacyMain\.style\.display=.*?'none'/);
  assert.match(main, /window\.scrollTo\(0,0\)/);
  assert.match(main, /merchantTermsGate,merchantProfileLocked,merchantProfileRouting/);
  assert.match(main, /merchantAuth==='guest'\|\|merchantTerms\.state==='required'\|\|merchantTerms\.state==='error'/);
  assert.match(main, /else\{legacyMain\.style\.display='';legacyMain\.style\.visibility=merchantAuth==='checking'/);
});


test('business activity onboarding is one visible form with optional extras', () => {
  const workspace = read('src/business-workspace.jsx');
  assert.doesNotMatch(workspace, /business-step-indicator|hidden={step!==[1-4]}/);
  assert.match(workspace, /business-optional-details/);
  assert.match(workspace, /business-contact-optional/);
  assert.match(workspace, /if\(saving\|\|partialSaved\)return/);
  assert.match(workspace, /name="contact_consent" required/);
  assert.match(workspace, /checked={form\.contact_consent===true}/);
  assert.match(workspace, /public_phone:data\.business\.public_phone\|\|window\.nargisMerchantContactPhone\|\|''/);
  assert.match(workspace, /nameCheck\.status/);
});

test('activity save requires visible public-contact consent and retains duplicate-name protection', () => {
  const runtime = read('reference-ui.js');
  assert.match(runtime, /if\(form\.contact_consent!==true\)/);
  assert.match(runtime, /NARGIS_DUPLICATE_BUSINESS_NAME/);
  assert.match(runtime, /NARGIS_NAME_GUARD_NOT_READY/);
  assert.match(runtime, /check_business_name_available_v1/);
});

test('merchant contact phone is reused from the verified profile without changing auth gates', () => {
  const legacy = read('n02.js');
  assert.match(legacy, /window\.nargisMerchantContactPhone=String\(rows\[0\]\?\.contact_phone\|\|''\)/);
  assert.match(legacy, /window\.nargisMerchantContactPhone=d\.contact_phone/);
  const main = read('src/main.jsx');
  assert.match(main, /nargisMerchantProfileStatus/);
  assert.match(main, /merchantTerms\.state==='accepted'/);
});
