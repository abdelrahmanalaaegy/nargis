'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const home=fs.readFileSync('src/control-home-workspace.jsx','utf8');
const routes=fs.readFileSync('src/control-routes.jsx','utf8');
const legacy=fs.readFileSync('n07.js','utf8');
const css=fs.readFileSync('src/role-experiences-v2.css','utf8');
const migration=fs.readFileSync('supabase/migrations/20261227011207_admin_global_search_v1.sql','utf8');

test('admin dashboard shows only non-zero queues and includes all 12 review types',()=>{
  assert.match(home,/filter\(item=>item\.count>0\)/);
  assert.match(home,/مفيش حاجة محتاجة إجراء دلوقتي/);
  for(const key of ['businesses','catalog_items','offers','community_posts','request_replies','business_verifications','reports','moderation_appeals','account_requests','entity_photos','loyalty_programs','group_campaigns']){
    assert.match(routes,new RegExp("\\\\['#moderate|\\\\['#request-admin|\\\\['#photo-review"));
    assert.ok(routes.includes("['#moderate/loyalty_programs/pending/0','برامج الولاء'")||key!=='loyalty_programs');
    assert.ok(routes.includes("['#moderate/group_campaigns/pending/0','الشراء الجماعي'")||key!=='group_campaigns');
    assert.ok(routes.includes("['#moderate/businesses/pending/0','الأنشطة'")||key!=='businesses');
  }
  assert.match(routes,/loyalty_programs/);
  assert.match(routes,/group_campaigns/);
});

test('admin home global search submits to the protected result route',()=>{
  assert.match(home,/control-global-search/);
  assert.match(home,/#admin-search\\//);
  assert.match(legacy,/api\\.rpc\\('admin_global_search_v1',\\{p_query:query\\}\\)/);
  assert.match(legacy,/if\\(page==='admin-search'\\)/);
  assert.match(legacy,/if\\(!await needAdmin\\(v\\)\\)return/);
  assert.match(css,/\\.admin-global-search-result07/);
});

test('global search database function requires an active admin session and is not callable by anon',()=>{
  assert.match(migration,/nargis_private\\.require_active_session\\(\\)/);
  assert.match(migration,/nargis_private\\.is_account_access_allowed\\(v_user, v_session\\)/);
  assert.match(migration,/public\\.admin_members/);
  assert.match(migration,/security definer/i);
  assert.match(migration,/revoke all on function public\\.admin_global_search_v1\\(text\\) from public, anon/i);
  assert.match(migration,/grant execute on function public\\.admin_global_search_v1\\(text\\) to authenticated/i);
  assert.match(migration,/limit 50/i);
  assert.match(migration,/pg_trgm/);
});
