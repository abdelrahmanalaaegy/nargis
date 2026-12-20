const test = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

const moduleUrl = pathToFileURL(path.join(process.cwd(), 'scripts/deploy-environment.mjs')).href;
async function loadResolver() {
  return import(moduleUrl);
}
const staging = {
  NARGIS_PHONE_STAGING: '1',
  NARGIS_PHONE_STAGING_URL: 'https://tvjghotcgsdzafnkeudn.supabase.co',
  NARGIS_PHONE_STAGING_KEY: 'sb_publishable_test_key_1234567890'
};

test('Cloudflare main deployment uses the approved NARGIS staging project', async () => {
  const { resolveNargisBuildTarget, assertNargisBuildTarget, NARGIS_STAGING_SUPABASE_URL } = await loadResolver();
  const env = { ...staging, CF_PAGES: '1', CF_PAGES_BRANCH: 'main' };
  const target = resolveNargisBuildTarget(env);
  assert.equal(target.mode, 'staging');
  assert.equal(target.url, NARGIS_STAGING_SUPABASE_URL);
  assert.equal(target.key, staging.NARGIS_PHONE_STAGING_KEY);
  assert.equal(assertNargisBuildTarget(target, env), true);
});

test('Cloudflare preview branches use the same approved staging project', async () => {
  const { resolveNargisBuildTarget } = await loadResolver();
  const target = resolveNargisBuildTarget({ ...staging, CF_PAGES: '1', CF_PAGES_BRANCH: 'fix/admin-mfa' });
  assert.equal(target.mode, 'staging');
  assert.equal(target.url, staging.NARGIS_PHONE_STAGING_URL);
  assert.equal(target.key, staging.NARGIS_PHONE_STAGING_KEY);
});

test('local builds require explicit staging configuration', async () => {
  const { resolveNargisBuildTarget } = await loadResolver();
  assert.throws(() => resolveNargisBuildTarget({}), /staging configuration is required/i);
});

test('all builds reject any Supabase project other than the approved staging project and reject secret keys', async () => {
  const { resolveNargisBuildTarget } = await loadResolver();
  assert.throws(() => resolveNargisBuildTarget({ ...staging, NARGIS_PHONE_STAGING_URL: 'https://bgvexegmjzzwjnovikqx.supabase.co' }), /approved staging project/i);
  assert.throws(() => resolveNargisBuildTarget({ ...staging, NARGIS_PHONE_STAGING_KEY: 'eyJhbGciOiJIUzI1NiJ9.secret.signature' }), /publishable.*key/i);
});

test('production mode is rejected for every NARGIS deployment', async () => {
  const { assertNargisBuildTarget } = await loadResolver();
  assert.throws(
    () => assertNargisBuildTarget({ mode: 'production', url: 'https://bgvexegmjzzwjnovikqx.supabase.co', key: null }, { CF_PAGES: '1', CF_PAGES_BRANCH: 'main' }),
    /restricted to the approved Supabase staging project/i
  );
});
