const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const migration = fs.readFileSync(
  'supabase/migrations/20261223170000_nargis_smart_ad_delivery_rls_fastpath_v2.sql',
  'utf8'
);

test('smart-ad delivery uses one hardened SECURITY DEFINER eligibility check', () => {
  assert.match(migration, /function nargis_ads_private\.is_campaign_public_v2\(p_campaign_id uuid\)/);
  assert.match(migration, /security definer[\s\S]*?set search_path=''[\s\S]*?set row_security=off/i);
  for (const condition of [
    /c\.enabled/,
    /c\.approval_status='approved'/,
    /c\.payment_status='confirmed'/,
    /c\.starts_at<=now\(\)/,
    /c\.ends_at>now\(\)/,
    /nargis_public_lookup\.visible_business_ids/,
    /i\.status='approved'[\s\S]*?i\.available/,
    /o\.status='approved'[\s\S]*?o\.starts_at<=now\(\)[\s\S]*?o\.ends_at>now\(\)/,
    /p\.status='approved'[\s\S]*?not p\.closed[\s\S]*?p\.expires_at>now\(\)/
  ]) assert.match(migration, condition);
});

test('campaign and creative public reads share the fast eligibility helper', () => {
  assert.match(migration, /create policy ad_campaign_public_fast_v2[\s\S]*?using\(nargis_ads_private\.is_campaign_public_v2\(id\)\)/);
  assert.match(migration, /create policy ad_creative_public_fast_v2[\s\S]*?using\(nargis_ads_private\.is_campaign_public_v2\(campaign_id\)\)/);
  assert.match(migration, /create policy ad_campaigns_v1_read_authenticated_fast_v2[\s\S]*?admin_members/);
  assert.match(migration, /create policy ad_creatives_v1_read_authenticated_fast_v2[\s\S]*?admin_members/);
});

test('legacy permissive generic policies are removed from ad inventory', () => {
  for (const table of ['ad_campaigns_v1', 'ad_creatives_v1']) {
    assert.match(migration, new RegExp('drop policy if exists nargis_business_not_deleted_anon_v1 on public\\.' + table));
    assert.match(migration, new RegExp('drop policy if exists nargis_business_not_deleted_auth_v1 on public\\.' + table));
  }
});


test('resident listing-photo reads avoid recursive policies and preserve owner/admin access', () => {
  assert.match(migration, /function nargis_ads_private\\.can_read_listing_photo_v2\\(p_photo_id uuid\\)/);
  assert.match(migration, /can_read_listing_photo_v2[\\s\\S]*?security definer[\\s\\S]*?set search_path=''[\\s\\S]*?set row_security=off/i);
  assert.match(migration, /join nargis_public_lookup\\.visible_business_ids v on v\\.business_id=c\\.business_id/);
  assert.match(migration, /join nargis_public_lookup\\.visible_business_ids v on v\\.business_id=o\\.business_id/);
  assert.match(migration, /b\\.owner_id=\\(select auth\\.uid\\(\\)\\)/);
  assert.match(migration, /create policy listing_photo_public_fast_v2[\\s\\S]*?can_read_listing_photo_v2\\(id\\)/);
  assert.match(migration, /create policy listing_photos_v5_read_authenticated_fast_v2[\\s\\S]*?can_read_listing_photo_v2\\(id\\)/);
  assert.match(migration, /drop policy if exists nargis_listing_photo_deleted_business_guard_anon_v1 on public\\.listing_photos_v5/);
  assert.match(migration, /drop policy if exists nargis_listing_photo_deleted_business_guard_auth_v1 on public\\.listing_photos_v5/);
});
