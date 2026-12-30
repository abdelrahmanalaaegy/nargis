import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { merchantProfileRouteDecision } from '../src/merchant-onboarding.js';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('new or incomplete merchant is routed directly to the profile form', () => {
  assert.equal(merchantProfileRouteDecision('incomplete', '#account'), '#profile');
  assert.equal(merchantProfileRouteDecision('incomplete', '#mine'), '#profile');
  assert.equal(merchantProfileRouteDecision('incomplete', '#growth'), '#profile');
  assert.equal(merchantProfileRouteDecision('incomplete', '#business/new'), '#profile');
});

test('browser back to account cannot bypass an incomplete profile', () => {
  assert.equal(merchantProfileRouteDecision('incomplete', '#account'), '#profile');
  assert.equal(merchantProfileRouteDecision('incomplete', '#profile'), null);
});

test('terms and privacy remain reachable while the profile is incomplete', () => {
  assert.equal(merchantProfileRouteDecision('incomplete', '#merchant-terms'), null);
  assert.equal(merchantProfileRouteDecision('incomplete', '#account-requests/0'), null);
});

test('complete merchants reach the dashboard without hijacking other destinations', () => {
  assert.equal(merchantProfileRouteDecision('complete', '#profile'), '#mine');
  assert.equal(merchantProfileRouteDecision('complete', '#account'), '#mine');
  assert.equal(merchantProfileRouteDecision('complete', '#growth'), null);
  assert.equal(merchantProfileRouteDecision('complete', '#business/new'), null);
});

test('failed profile verification does not route to the account menu or dashboard', () => {
  assert.equal(merchantProfileRouteDecision('error', '#account'), null);
  const main = await read('../src/main.jsx');
  assert.match(main, /تعذر التحقق من بيانات حسابك/);
  assert.match(main, /merchantProfile==='error'/);
});

test('terms acceptance still requires a saved and freshly re-read matching version', async () => {
  const terms = await read('../src/merchant-terms.jsx');
  assert.match(terms, /saved\?\.state!=='accepted'\|\|saved\.version!==status\.version/);
  assert.match(terms, /fresh\?\.state!=='accepted'\|\|fresh\.version!==status\.version/);
});

test('profile form retains terms, privacy, and sign-out actions', async () => {
  const legacy = await read('../n02.js');
  assert.match(legacy, /merchant-profile-quick-links/);
  assert.match(legacy, /href="#merchant-terms"/);
  assert.match(legacy, /href="#account-requests\/0"/);
  assert.match(legacy, /id="logout"/);
});

test('saving incomplete business details continues to activity creation', async () => {
  const legacy = await read('../n02.js');
  assert.match(legacy, /location\.hash='business\/new'/);
  assert.match(legacy, /nargis-merchant-profile-saved/);
});

test('terms screen removes hidden legacy content from document layout and resets route scroll', async () => {
  const main = await read('../src/main.jsx');
  assert.match(main, /legacyMain\.style\.display=.*?'none'/);
  assert.match(main, /window\.scrollTo\(0,0\)/);
});
