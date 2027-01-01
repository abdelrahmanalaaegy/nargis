export const NARGIS_STAGING_SUPABASE_URL = 'https://tvjghotcgsdzafnkeudn.supabase.co';
export const NARGIS_PREVIEW_SUPABASE_URL = 'https://jbizwwctnxdygiwfaqgk.supabase.co';

function stagingTarget(env, approvedUrl) {
  const url = String(env.NARGIS_PHONE_STAGING_URL || '');
  const key = String(env.NARGIS_PHONE_STAGING_KEY || '');
  if (env.NARGIS_PHONE_STAGING !== '1') {
    throw new Error('The approved NARGIS Supabase staging configuration is required');
  }
  if (url !== approvedUrl) {
    throw new Error('NARGIS builds must target the approved staging project for this environment');
  }
  if (!/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(key)) {
    throw new Error('A public publishable Supabase key is required');
  }
  return Object.freeze({ mode: 'staging', url, key });
}

export function resolveNargisBuildTarget(env = process.env) {
  const onCloudflarePages = env.CF_PAGES === '1';
  const branch = String(env.CF_PAGES_BRANCH || '');

  // Production's main branch remains pinned to its existing approved project.
  if (onCloudflarePages && branch === 'main') {
    return stagingTarget(env, NARGIS_STAGING_SUPABASE_URL);
  }

  // Every non-main Cloudflare branch is isolated to the dedicated Preview project.
  if (onCloudflarePages) {
    if (!branch) throw new Error('Cloudflare Pages branch identity is required');
    return stagingTarget(env, NARGIS_PREVIEW_SUPABASE_URL);
  }

  // Local builds retain the existing explicitly configured staging target.
  return stagingTarget(env, NARGIS_STAGING_SUPABASE_URL);
}

export function assertNargisBuildTarget(target, env = process.env) {
  const expectedUrl = env.CF_PAGES === '1'
    ? (env.CF_PAGES_BRANCH === 'main' ? NARGIS_STAGING_SUPABASE_URL : NARGIS_PREVIEW_SUPABASE_URL)
    : NARGIS_STAGING_SUPABASE_URL;
  if (target?.mode !== 'staging' ||
      target.url !== expectedUrl ||
      !/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(String(target.key || ''))) {
    throw new Error('NARGIS deployments are restricted to the approved Supabase project for this environment');
  }
  if (env.CF_PAGES === '1' && !env.CF_PAGES_BRANCH) {
    throw new Error('Cloudflare Pages branch identity is required');
  }
  return true;
}
