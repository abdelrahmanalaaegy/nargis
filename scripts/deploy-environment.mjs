export const NARGIS_PRODUCTION_STAGING_SUPABASE_URL = 'https://tvjghotcgsdzafnkeudn.supabase.co';
export const NARGIS_PREVIEW_SUPABASE_URL = 'https://ijqwrljyugqqcrhuffzh.supabase.co';

function stagingTarget(env) {
  const url = String(env.NARGIS_PHONE_STAGING_URL || '');
  const key = String(env.NARGIS_PHONE_STAGING_KEY || '');
  const onCloudflarePages = env.CF_PAGES === '1';
  const branch = String(env.CF_PAGES_BRANCH || '');
  if (env.NARGIS_PHONE_STAGING !== '1') {
    throw new Error('The approved NARGIS staging configuration is required');
  }
  if (onCloudflarePages && !branch) {
    throw new Error('Cloudflare Pages branch identity is required');
  }
  const expectedUrl = onCloudflarePages && branch === 'main'
    ? NARGIS_PRODUCTION_STAGING_SUPABASE_URL
    : NARGIS_PREVIEW_SUPABASE_URL;
  if (url !== expectedUrl) {
    throw new Error('NARGIS builds must target the isolated Supabase project assigned to this deployment environment');
  }
  if (!/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(key)) {
    throw new Error('A public publishable Supabase key is required');
  }
  return Object.freeze({ mode: 'staging', url, key });
}

export function resolveNargisBuildTarget(env = process.env) {
  return stagingTarget(env);
}

export function assertNargisBuildTarget(target, env = process.env) {
  const onCloudflarePages = env.CF_PAGES === '1';
  const branch = String(env.CF_PAGES_BRANCH || '');
  const expectedUrl = onCloudflarePages && branch === 'main'
    ? NARGIS_PRODUCTION_STAGING_SUPABASE_URL
    : NARGIS_PREVIEW_SUPABASE_URL;
  if (target?.mode !== 'staging' || target.url !== expectedUrl ||
      !/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(String(target.key || ''))) {
    throw new Error('NARGIS deployments are restricted to their isolated Supabase staging project');
  }
  if (onCloudflarePages && !branch) {
    throw new Error('Cloudflare Pages branch identity is required');
  }
  return true;
}
