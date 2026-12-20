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
  NARGIS_PHONE_STAGING_URL: 'https://aaaaaaaaaaaaaaaaaaaa.supabase.co',
  NARGIS_PHONE_STAGING_KEY: 'sb_publishable_test_key_1234567890'
};

test('Cloudflare main always selects production even if staging variables are present', async () => {
  const { resolveNargisBuildTarget, assertNargisBuildTarget, PRODUCTION_SUPABASE_URL } = await loadResolver();
  const env = { ...staging, NARGIS_PHONE_STAGING_URL: 'https://tvjghotcgsdzafnkeudn.supabase.co', CF_PAGES: '1', CF_PAGES_BRANCH: 'main' };
  const target = resolveNargisBuildTarget(env);
  assert.equal(target.mode, 'production');
  assert.equal(target.url, PRODUCTION_SUPABASE_URL);
  assert.equal(target.key, staging.NARGIS_PHONE_STAGING_KEY);
  assert.equal(assertNargisBuildTarget(target, env), true);
});

test('Cloudflare preview branches require and select isolated staging', async () => {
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

test('staging cannot point to the production project or use a secret key', async () => {
  const { resolveNargisBuildTarget } = await loadResolver();
  assert.throws(() => resolveNargisBuildTarget({ ...staging, NARGIS_PHONE_STAGING_URL: 'https://tvjghotcgsdzafnkeudn.supabase.co' }), /shared backend forbidden/i);
  assert.throws(() => resolveNargisBuildTarget({ ...staging, NARGIS_PHONE_STAGING_KEY: 'eyJhbGciOiJIUzI1NiJ9.secret.signature' }), /publishable key/i);
});

test('production target is rejected outside the Cloudflare main branch', async () => {
  const { assertNargisBuildTarget, PRODUCTION_SUPABASE_URL } = await loadResolver();
  assert.throws(
    () => assertNargisBuildTarget({ mode: 'production', url: PRODUCTION_SUPABASE_URL, key: 'sb_publishable_test_key_1234567890' }, { CF_PAGES: '1', CF_PAGES_BRANCH: 'fix/unsafe' }),
    /only permitted for the Cloudflare Pages main branch/i
  );
});


test('Cloudflare main rejects a mismatched or missing production project key', async () => {
  const { resolveNargisBuildTarget } = await loadResolver();
  assert.throws(() => resolveNargisBuildTarget({ CF_PAGES: '1', CF_PAGES_BRANCH: 'main' }), /approved project/i);
  assert.throws(() => resolveNargisBuildTarget({
    CF_PAGES: '1', CF_PAGES_BRANCH: 'main',
    NARGIS_PHONE_STAGING_URL: 'https://tvjghotcgsdzafnkeudn.supabase.co',
    NARGIS_PHONE_STAGING_KEY: 'eyJhbGciOiJIUzI1NiJ9.secret.signature'
  }), /publishable key/i);
});
