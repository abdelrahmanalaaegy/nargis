const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const form=fs.readFileSync('src/business-workspace.jsx','utf8');
const runtime=fs.readFileSync('reference-ui.js','utf8');
const backend=fs.readFileSync('backend.js','utf8');
const places=fs.readFileSync('src/important-places.jsx','utf8');
const admin=fs.readFileSync('src/mall-admin-panel.jsx','utf8');
const migration=fs.readFileSync('supabase/migrations/20261226011700_dynamic_commercial_venues_and_mall_link.sql','utf8');

test('merchant mall selection is a dynamic optional dropdown, not a hard-coded list',()=>{
 assert.match(form,/name="mall_place_id"/);
 assert.match(form,/config\.mallOptions\.map/);
 assert.match(form,/المول مش موجود؟ اقترح إضافته/);
 assert.match(runtime,/api\.rpc\('mall_directory_options_v1'/);
 assert.match(runtime,/mall_place_id:form\.mall_place_id\|\|null/);
 assert.match(runtime,/nargisMallSuggestionSubmit/);
 assert.doesNotMatch(form,/الحياة|اللؤلؤة|جولدن بلازا/);
 assert.doesNotMatch(form,/mallSuggestion\.trim\(\),form\.public_location/,'merchant street address must never be assumed to be the mall address');
});

test('mall suggestions require admin approval before entering the merchant dropdown',()=>{
 assert.match(migration,/commercial_venue_suggestions/);
 assert.match(migration,/status text not null default 'pending'/);
 assert.match(migration,/mall_suggestion_decide_v1/);
 for(const mall of ['الحياة','اللؤلؤة','طيبة','جولدن بلازا','المعز'])assert.ok(migration.includes(mall), 'seed the five malls provided by the user');
 assert.match(migration,/admin membership required/);
 assert.match(migration,/mall_directory_options_v1/);
 assert.match(migration,/is_approved=true and v\.is_active=true/);
 assert.match(admin,/اقتراحات التجار/);
 assert.match(admin,/اعتماد/);
});

test('mall operational states are independent and closed/cancelled malls are excluded',()=>{
 for(const value of ['unknown','operating','under_construction','opening_soon','temporarily_closed','closed','cancelled'])assert.ok(migration.includes("'"+value+"'"));
 assert.ok(migration.includes("operational_status not in ('temporarily_closed','closed','cancelled')"));
 assert.ok(migration.includes("create policy commercial_venues_public_read_v1 on public.commercial_venues for select to anon,authenticated using(is_approved=true and is_active=true and operational_status not in ('temporarily_closed','closed','cancelled'))"));
 assert.match(admin,/تحت الإنشاء/);
});

test('merchant-to-mall association is persisted with a foreign key and exposed to residents',()=>{
 assert.match(migration,/mall_place_id uuid null references public\.commercial_venues/);
 assert.match(migration,/grant insert\(mall_place_id\),update\(mall_place_id\) on public\.businesses/);
 assert.match(migration,/grant select\(mall_place_id\) on public\.businesses/);
 assert.match(runtime,/mall_place_id:'eq.'\+mall\.id/);
 assert.ok(runtime.includes("paused:'eq.false',deleted_at:'is.null'"));
 assert.match(places,/قد تهمك/);
 assert.match(places,/MallRecommendations/);
});

test('mall directory read RPCs are registered as safe read-only requests',()=>{
 assert.match(backend,/mall_directory_options_v1/);
 assert.match(backend,/mall_admin_feed_v1/);
});

 
test('resident mall cards never expose linked activities until the mall is confirmed operating',()=>{
 assert.match(runtime,/mall\.operational_status==='operating'\?await api\.rest\('businesses'/);
 assert.match(runtime,/is_visit_ready:mall\.operational_status==='operating'/);
 assert.match(places,/mall\.operational_status==='operating'\?/);
 assert.match(places,/المول غير مفتوح للزيارة حاليًا/);
 assert.match(places,/لن نعرض أنشطة المول كأماكن متاحة للزيارة/);
});
 
test('legacy mall rows are excluded from the resident important-places feed',()=>{
 assert.match(runtime,/category:'neq\.mall'/);
 assert.match(places,/r\.category!=='mall'/);
 assert.match(places,/rows\.filter\(r=>r\.category!=='mall'&&\(selectedCategory==='all'\|\|r\.category===selectedCategory\)/,'ordinary category results must exclude legacy mall rows and match the selected category');
});

 
test('new important-place entries cannot create malls outside the dedicated mall directory',()=>{
 assert.match(places,/categories\.filter\(x=>form\.id\|\|x\[0\]!=='mall'\)/);
 assert.doesNotMatch(places,/category:'mall',name:/,'new legacy place forms must not default to mall records');
});
