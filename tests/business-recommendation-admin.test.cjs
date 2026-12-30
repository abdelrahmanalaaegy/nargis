const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const runtime=fs.readFileSync('reference-ui.js','utf8');
const backend=fs.readFileSync('backend.js','utf8');
const splitter=fs.readFileSync('scripts/legacy-role-split.mjs','utf8');
const panel=fs.readFileSync('src/business-recommendation-admin-panel.jsx','utf8');
const places=fs.readFileSync('src/important-places.jsx','utf8');
const adminPage=fs.readFileSync('src/business-recommendations-admin.jsx','utf8');
const adminRoutes=fs.readFileSync('src/control-routes.jsx','utf8');
const adminHome=fs.readFileSync('src/control-home-workspace.jsx','utf8');
const roleGuard=fs.readFileSync('scripts/n29-roles.js','utf8');
const css=fs.readFileSync('src/important-places.css','utf8');
const migration=fs.readFileSync('supabase/migrations/20261226011717_business_recommendation_admin.sql','utf8');
const dedupeMigration=fs.readFileSync('supabase/migrations/20261226050000_business_recommendation_deduplication_v1.sql','utf8');

test('admin relationship manager is mounted in the control app and exports its runtime actions',()=>{
 assert.doesNotMatch(places,/BusinessRecommendationAdminPanel|business-recommendation-admin-panel/);
 assert.match(adminPage,/BusinessRecommendationAdminPanel ready=\{ready\}/);
 assert.match(adminRoutes,/routeHash==='#business-recommendations-admin'/);
 assert.match(adminHome,/#business-recommendations-admin/);
 assert.match(roleGuard,/'business-recommendations-admin'/);
 assert.match(panel,/nargisBusinessRecommendationAdminFeed/);
 assert.match(panel,/nargisBusinessRecommendationAdminSave/);
 assert.match(panel,/relationship_type/);
 assert.match(panel,/is_active/);
 assert.match(panel,/priority/);
 assert.match(panel,/nargis-auth-changed/);
 assert.match(splitter,/nargisBusinessRecommendationAdminFeed/);
 assert.match(splitter,/nargisBusinessRecommendationAdminSave/);
 assert.match(css,/business-recommendation-admin/);
 assert.match(css,/@media\(max-width:520px\)/);
});

test('admin feed and writes are authenticated, admin-guarded, and not exposed as direct table access',()=>{
 assert.match(runtime,/window\.nargisBusinessRecommendationAdminFeed=async function/);
 assert.match(runtime,/api\.rpc\('business_recommendation_admin_feed_v1'/);
 assert.match(runtime,/window\.nargisBusinessRecommendationAdminSave=async function/);
 assert.match(runtime,/api\.rpc\('business_recommendation_admin_save_v1'/);
 assert.match(backend,/business_recommendation_admin_feed_v1/);
 assert.match(migration,/auth\.uid\(\) is null or not exists\(select 1 from public\.admin_members/);
 assert.match(migration,/security invoker/);
 assert.match(migration,/'enabled',s\.enabled/);
 assert.doesNotMatch(migration,/business_subcategories s where s\.enabled=true/);
 assert.match(migration,/nargis_private\.business_recommendation_admin_feed_v1/);
 assert.match(migration,/nargis_private\.business_recommendation_admin_save_v1/);
 assert.match(migration,/revoke all on function public\.business_recommendation_admin_feed_v1\(\) from public,anon/);
 assert.match(migration,/revoke all on function public\.business_recommendation_admin_save_v1\(uuid,uuid,uuid,text,integer,boolean\) from public,anon/);
});

test('admin can manage explicit similar and complementary relationships without deleting audit history',()=>{
 assert.match(migration,/relationship_type text/);
 assert.match(migration,/priority integer/);
 assert.match(migration,/is_active boolean/);
 assert.match(migration,/on conflict\(source_subcategory_id,target_subcategory_id\) do update/);
 assert.match(migration,/where id=p_id returning id into v_id/);
 assert.match(panel,/تفعيل العلاقة في الترشيحات/);
 assert.match(panel,/تعديل/);
 assert.doesNotMatch(panel,/حذف/);
});

test('similar relationships are bidirectional and cannot be duplicated in reverse',()=>{
 assert.match(panel,/form\.relationship_type==='similar'/);
 assert.match(panel,/row\.source_subcategory_id===form\.target_subcategory_id/);
 assert.match(dedupeMigration,/relation\.relationship_type='similar'/);
 assert.match(dedupeMigration,/business_recommendation_similar_active_pair_uidx/);
 assert.match(dedupeMigration,/relation\.id is distinct from p_id/);
 assert.match(dedupeMigration,/return jsonb_build_object\('state','saved','id',v_id\)/);
});


test('admin duplicate guard ignores inactive historical rows but still blocks active duplicates',()=>{
 assert.match(panel,/row\.is_active===true&&row\.id!==form\.id/);
 assert.match(panel,/const duplicate=data\.relations\.find\(row=>row\.is_active===true/);
 assert.match(dedupeMigration,/business_recommendation_similar_active_pair_uidx/);
});
