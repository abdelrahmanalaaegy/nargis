const test = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

const moduleUrl = pathToFileURL(path.join(process.cwd(), 'scripts/deploy-environment.mjs')).href;
async function loadResolver() {
  return import(moduleUrl);
}
const production = {
  NARGIS_PHONE_STAGING: '1',
  NARGIS_PHONE_STAGING_URL: 'https://tvjghotcgsdzafnkeudn.supabase.co',
  NARGIS_PHONE_STAGING_KEY: 'sb_publishable_test_key_1234567890'
};
const preview = {
  NARGIS_PHONE_STAGING: '1',
  NARGIS_PHONE_STAGING_URL: 'https://jbizwwctnxdygiwfaqgk.supabase.co',
  NARGIS_PHONE_STAGING_KEY: 'sb_publishable_test_key_1234567890'
};

test('Cloudflare main deployment remains pinned to the existing approved project', async () => {
  const { resolveNargisBuildTarget, assertNargisBuildTarget, NARGIS_STAGING_SUPABASE_URL } = await loadResolver();
  const env = { ...production, CF_PAGES: '1', CF_PAGES_BRANCH: 'main' };
  const target = resolveNargisBuildTarget(env);
  assert.equal(target.mode, 'staging');
  assert.equal(target.url, NARGIS_STAGING_SUPABASE_URL);
  assert.equal(target.key, production.NARGIS_PHONE_STAGING_KEY);
  assert.equal(assertNargisBuildTarget(target, env), true);
});

test('Cloudflare Preview branches use only the isolated test project', async () => {
  const { resolveNargisBuildTarget, assertNargisBuildTarget, NARGIS_PREVIEW_SUPABASE_URL } = await loadResolver();
  const env = { ...preview, CF_PAGES: '1', CF_PAGES_BRANCH: 'feat/unified-content-review-v1' };
  const target = resolveNargisBuildTarget(env);
  assert.equal(target.url, NARGIS_PREVIEW_SUPABASE_URL);
  assert.equal(target.url, preview.NARGIS_PHONE_STAGING_URL);
  assert.equal(assertNargisBuildTarget(target, env), true);
});

test('Preview rejects the Production project even when explicitly configured', async () => {
  const { resolveNargisBuildTarget } = await loadResolver();
  assert.throws(
    () => resolveNargisBuildTarget({ ...production, CF_PAGES: '1', CF_PAGES_BRANCH: 'feat/unified-content-review-v1' }),
    /approved staging project for this environment/i
  );
});

test('main rejects the isolated Preview project', async () => {
  const { resolveNargisBuildTarget } = await loadResolver();
  assert.throws(
    () => resolveNargisBuildTarget({ ...preview, CF_PAGES: '1', CF_PAGES_BRANCH: 'main' }),
    /approved staging project for this environment/i
  );
});

test('local builds require explicit existing staging configuration', async () => {
  const { resolveNargisBuildTarget } = await loadResolver();
  assert.throws(() => resolveNargisBuildTarget({}), /staging configuration is required/i);
});

test('all environments reject secret keys', async () => {
  const { resolveNargisBuildTarget } = await loadResolver();
  assert.throws(
    () => resolveNargisBuildTarget({ ...preview, CF_PAGES: '1', CF_PAGES_BRANCH: 'feat/unified-content-review-v1', NARGIS_PHONE_STAGING_KEY: 'eyJhbGciOiJIUzI1NiJ9.secret.signature' }),
    /publishable.*key/i
  );
});

test('Production target assertion cannot accept Preview project', async () => {
  const { assertNargisBuildTarget } = await loadResolver();
  assert.throws(
    () => assertNargisBuildTarget({ mode: 'staging', url: preview.NARGIS_PHONE_STAGING_URL, key: preview.NARGIS_PHONE_STAGING_KEY }, { CF_PAGES: '1', CF_PAGES_BRANCH: 'main' }),
    /restricted to the approved Supabase project/i
  );
});
