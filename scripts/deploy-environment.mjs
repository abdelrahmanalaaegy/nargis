// IMPORTANT: the project ref contains “staging”, but this is the live NARGIS database
// used by Resident, Business and Admin. Do not treat it as disposable test staging.
// Cloudflare retains the NARGIS_PHONE_STAGING_* variable names for compatibility;
// those variables must continue pointing to this live project.
export const NARGIS_LIVE_SUPABASE_URL = 'https://tvjghotcgsdzafnkeudn.supabase.co';

function stagingTarget(env) {
  const url = String(env.NARGIS_PHONE_STAGING_URL || '');
  const key = String(env.NARGIS_PHONE_STAGING_KEY || '');
  if (env.NARGIS_PHONE_STAGING !== '1') {
    throw new Error('The approved NARGIS Supabase staging configuration is required');
  }
  if (url !== NARGIS_LIVE_SUPABASE_URL) {
    throw new Error('NARGIS builds must target the approved staging project');
  }
  if (!/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(key)) {
    throw new Error('A public publishable Supabase key is required');
  }
  return Object.freeze({ mode: 'staging', url, key });
}

export function resolveNargisBuildTarget(env = process.env) {
  const onCloudflarePages = env.CF_PAGES === '1';
  const branch = String(env.CF_PAGES_BRANCH || '');

  // All NARGIS app environments, including the main deployment, use staging.
  // This is deliberately independent of any production project or project secret.
  if (onCloudflarePages && branch === 'main') return stagingTarget(env);

  // Preview and local builds are also isolated to the same approved staging project.
  return stagingTarget(env);
}

export function assertNargisBuildTarget(target, env = process.env) {
  if (target?.mode !== 'staging' ||
      target.url !== NARGIS_LIVE_SUPABASE_URL ||
      !/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(String(target.key || ''))) {
    throw new Error('NARGIS deployments are restricted to the approved Supabase staging project');
  }
  if (env.CF_PAGES === '1' && !env.CF_PAGES_BRANCH) {
    throw new Error('Cloudflare Pages branch identity is required');
  }
  return true;
}
