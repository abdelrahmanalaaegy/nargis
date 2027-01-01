'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const home=fs.readFileSync('src/control-home-workspace.jsx','utf8');
const routes=fs.readFileSync('src/control-routes.jsx','utf8');
const legacy=fs.readFileSync('n07.js','utf8');
const css=fs.readFileSync('src/role-experiences-v2.css','utf8');
const migration=fs.readFileSync('supabase/migrations/20261227011207_admin_global_search_v1.sql','utf8');

test('admin dashboard uses one unified activity-and-offer review queue plus the remaining moderation queues',()=>{
  assert.ok(home.includes('.filter(item=>item.count>0)'));
  assert.ok(home.includes('مفيش حاجة محتاجة إجراء دلوقتي'));
  const expected=[
    '#content-reviews-admin',
    '#moderate/community_posts/all/0',
    '#moderate/request_replies/all/0',
    '#moderate/business_verifications/pending/0',
    '#moderate/reports/pending/0',
    '#request-admin/moderation_appeals/pending/0',
    '#request-admin/account_requests/pending/0',
    '#photo-review/0/pending',
    '#moderate/loyalty_programs/pending/0',
    '#moderate/group_campaigns/pending/0'
  ];
  for(const href of expected)assert.ok(routes.includes(href),'missing queue: '+href);
  assert.ok(home.includes("'#content-reviews-admin','مراجعة المحتوى الموحدة'"));
  assert.doesNotMatch(routes,/#moderate\\/catalog_items/);
});

test('admin home global search submits to the protected result route',()=>{
  assert.ok(home.includes('control-global-search'));
  assert.ok(home.includes('#admin-search/'));
  assert.ok(legacy.includes("api.rpc('admin_global_search_v1',{p_query:query})"));
  assert.ok(legacy.includes("if(page==='admin-search')"));
  assert.ok(legacy.includes('if(!await needAdmin(v))return'));
  assert.ok(css.includes('.admin-global-search-result07'));
});

test('global search database function requires an active admin session and is not callable by anon',()=>{
  for(const fragment of [
    'nargis_private.require_active_session()',
    'nargis_private.is_account_access_allowed(v_user, v_session)',
    'public.admin_members',
    'security definer',
    'revoke all on function public.admin_global_search_v1(text) from public, anon',
    'grant execute on function public.admin_global_search_v1(text) to authenticated',
    'limit 50',
    'pg_trgm'
  ])assert.ok(migration.toLowerCase().includes(fragment.toLowerCase()),'missing SQL guard: '+fragment);
});
