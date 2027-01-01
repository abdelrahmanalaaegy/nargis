const test = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

const moduleUrl = pathToFileURL(path.join(process.cwd(), 'scripts/deploy-environment.mjs')).href;
async function loadResolver() {
  return import(moduleUrl);
}
const preview = {
  NARGIS_PHONE_STAGING: '1',
  NARGIS_PHONE_STAGING_URL: 'https://ijqwrljyugqqcrhuffzh.supabase.co',
  NARGIS_PHONE_STAGING_KEY: 'sb_publishable_test_key_1234567890'
};
const productionStaging = {
  ...preview,
  NARGIS_PHONE_STAGING_URL: 'https://tvjghotcgsdzafnkeudn.supabase.co'
};

test('Cloudflare main deployment stays on the existing NARGIS database', async () => {
  const { resolveNargisBuildTarget, assertNargisBuildTarget, NARGIS_PRODUCTION_STAGING_SUPABASE_URL } = await loadResolver();
  const env = { ...productionStaging, CF_PAGES: '1', CF_PAGES_BRANCH: 'main' };
  const target = resolveNargisBuildTarget(env);
  assert.equal(target.mode, 'staging');
  assert.equal(target.url, NARGIS_PRODUCTION_STAGING_SUPABASE_URL);
  assert.equal(target.key, productionStaging.NARGIS_PHONE_STAGING_KEY);
  assert.equal(assertNargisBuildTarget(target, env), true);
});

test('Cloudflare preview branches use only the isolated preview project', async () => {
  const { resolveNargisBuildTarget, assertNargisBuildTarget, NARGIS_PREVIEW_SUPABASE_URL } = await loadResolver();
  const env = { ...preview, CF_PAGES: '1', CF_PAGES_BRANCH: 'fix/resident-mobile-media-reliability-20270101' };
  const target = resolveNargisBuildTarget(env);
  assert.equal(target.mode, 'staging');
  assert.equal(target.url, NARGIS_PREVIEW_SUPABASE_URL);
  assert.equal(target.key, preview.NARGIS_PHONE_STAGING_KEY);
  assert.equal(assertNargisBuildTarget(target, env), true);
});

test('local builds default to the isolated preview project', async () => {
  const { resolveNargisBuildTarget } = await loadResolver();
  const target = resolveNargisBuildTarget(preview);
  assert.equal(target.url, preview.NARGIS_PHONE_STAGING_URL);
});

test('main rejects preview database and preview rejects the existing NARGIS database', async () => {
  const { resolveNargisBuildTarget } = await loadResolver();
  assert.throws(
    () => resolveNargisBuildTarget({ ...preview, CF_PAGES: '1', CF_PAGES_BRANCH: 'main' }),
    /isolated Supabase project assigned/i
  );
  assert.throws(
    () => resolveNargisBuildTarget({ ...productionStaging, CF_PAGES: '1', CF_PAGES_BRANCH: 'fix/admin-mfa' }),
    /isolated Supabase project assigned/i
  );
});

test('all builds reject unknown Supabase projects and secret keys', async () => {
  const { resolveNargisBuildTarget } = await loadResolver();
  assert.throws(() => resolveNargisBuildTarget({ ...preview, NARGIS_PHONE_STAGING_URL: 'https://bgvexegmjzzwjnovikqx.supabase.co' }), /isolated Supabase project/i);
  assert.throws(() => resolveNargisBuildTarget({ ...preview, NARGIS_PHONE_STAGING_KEY: 'eyJhbGciOiJIUzI1NiJ9.secret.signature' }), /publishable.*key/i);
});

test('production mode is rejected for every NARGIS deployment', async () => {
  const { assertNargisBuildTarget } = await loadResolver();
  assert.throws(
    () => assertNargisBuildTarget({ mode: 'production', url: 'https://bgvexegmjzzwjnovikqx.supabase.co', key: null }, { CF_PAGES: '1', CF_PAGES_BRANCH: 'main' }),
    /restricted to their isolated Supabase staging project/i
  );
});

test('CI validation builds may retain the configured target without changing Pages preview routing', async () => {
  const { resolveNargisBuildTarget } = await loadResolver();
  const target = resolveNargisBuildTarget({ ...productionStaging, CI: 'true' });
  assert.equal(target.url, productionStaging.NARGIS_PHONE_STAGING_URL);
  assert.throws(
    () => resolveNargisBuildTarget({ ...productionStaging, CF_PAGES: '1', CF_PAGES_BRANCH: 'fix/admin-mfa', CI: 'true' }),
    /isolated Supabase project assigned/i
  );
});
