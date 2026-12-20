export const PRODUCTION_SUPABASE_URL = 'https://tvjghotcgsdzafnkeudn.supabase.co';

export function resolveNargisBuildTarget(env = process.env) {
  const onCloudflarePages = env.CF_PAGES === '1';
  const branch = String(env.CF_PAGES_BRANCH || '');

  // Production must be selected by the hosting platform's branch identity,
  // never by a user-defined staging flag that may exist in both environments.
  if (onCloudflarePages && branch === 'main') {
    const url = String(env.NARGIS_PHONE_STAGING_URL || '');
    const key = String(env.NARGIS_PHONE_STAGING_KEY || '');
    if (url !== PRODUCTION_SUPABASE_URL) {
      throw new Error('Production Supabase URL must match the approved project');
    }
    if (!/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(key)) {
      throw new Error('A public publishable key is required for the production build');
    }
    return Object.freeze({ mode: 'production', url, key });
  }

  const url = String(env.NARGIS_PHONE_STAGING_URL || '');
  const key = String(env.NARGIS_PHONE_STAGING_KEY || '');
  if (env.NARGIS_PHONE_STAGING !== '1') {
    throw new Error('Isolated Supabase staging configuration is required for preview and local builds');
  }
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url) || url === PRODUCTION_SUPABASE_URL) {
    throw new Error('Dedicated Supabase staging URL required; shared backend forbidden');
  }
  if (!/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(key)) {
    throw new Error('A public publishable key is required; secret keys are forbidden');
  }
  return Object.freeze({ mode: 'staging', url, key });
}

export function assertNargisBuildTarget(target, env = process.env) {
  const isProductionPagesBuild = env.CF_PAGES === '1' && env.CF_PAGES_BRANCH === 'main';
  if (target?.mode === 'production' && (!isProductionPagesBuild || target.url !== PRODUCTION_SUPABASE_URL || !/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(String(target.key || '')))) {
    throw new Error('Production backend is only permitted for the Cloudflare Pages main branch with the approved project and publishable key');
  }
  if (target?.mode === 'staging' && (!target.url || !target.key || target.url === PRODUCTION_SUPABASE_URL)) {
    throw new Error('Incomplete isolated staging backend configuration');
  }
  if (!target || !['production', 'staging'].includes(target.mode)) {
    throw new Error('Unknown NARGIS deployment target');
  }
  return true;
}
