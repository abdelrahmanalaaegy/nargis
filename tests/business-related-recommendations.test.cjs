const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const runtime=fs.readFileSync('reference-ui.js','utf8');
const backend=fs.readFileSync('backend.js','utf8');
const workspace=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
const css=fs.readFileSync('src/resident-discovery-v2.css','utf8');
const relatedCss=fs.readFileSync('src/resident-related-cards.css','utf8');
const splitter=fs.readFileSync('scripts/legacy-role-split.mjs','utf8');
const migration=fs.readFileSync('supabase/migrations/20261226011710_business_related_recommendations.sql','utf8');
const dedupeMigration=fs.readFileSync('supabase/migrations/20261226050000_business_recommendation_deduplication_v1.sql','utf8');

test('business detail page loads related activities and hides empty or failed recommendations',()=>{
 assert.match(workspace,/nargisResidentRelatedBusinesses\(result\.business\.id/);
 assert.match(workspace,/relatedBusinesses\.state==='ready'&&relatedRows\.length>0/);
 assert.match(workspace,/<h2>قد تهمك<\/h2>/);
 assert.match(workspace,/أنشطة مشابهة أو خدمات مكملة لهذا النشاط/);
 assert.doesNotMatch(workspace,/match_reason/);
 assert.match(workspace,/AbortController/);
 assert.match(workspace,/encodeURIComponent\(id\)/);
 assert.match(workspace,/resident-related-cards\.css/);
 assert.match(relatedCss,/resident-related-grid/);
 assert.match(relatedCss,/@media\(max-width:420px\)/);
});

test('recommendation feed is a resident-owned read-only RPC with bounded output',()=>{
 assert.match(runtime,/window\.nargisResidentRelatedBusinesses=async function/);
 assert.match(runtime,/api\.rpc\('business_related_recommendations_v1'/);
 assert.match(runtime,/slice\(0,10\)/);
 assert.match(backend,/business_related_recommendations_v1/);
 assert.match(splitter,/nargisResidentRelatedBusinesses/);
 assert.match(migration,/returns table/);
 assert.match(migration,/security definer/);
 assert.match(migration,/grant execute on function public\.business_related_recommendations_v1\(uuid\) to anon,authenticated/);
});

test('recommendations use exact subcategory and explicitly curated complements, never proximity alone',()=>{
 assert.match(migration,/target\.subcategory_id=source\.subcategory_id/);
 assert.match(migration,/business_recommendation_relations/);
 assert.match(migration,/source_sub\.enabled=true/);
 assert.match(migration,/sub\.category_id=target\.category_id and sub\.enabled=true/);
 assert.match(migration,/relationship_type text not null default 'complementary'/);
 assert.match(migration,/target\.area_id=source\.area_id/);
 assert.match(migration,/relation\.relationship_type='similar'/);
 assert.match(migration,/case when target\.subcategory_id=source\.subcategory_id then 0 when relation\.relationship_type='similar' then 1 else 2 end/);
 assert.match(migration,/relation\.source_subcategory_id=target\.subcategory_id/);
 assert.match(migration,/order by candidates\.recommendation_tier,candidates\.area_priority,candidates\.recommendation_priority/);
 assert.doesNotMatch(migration,/earthdistance|st_dwithin|similarity\(/i);
 for(const name of ['سوبر ماركت وبقالة','ألبان وجبن','خضار وفاكهة','جزارة ولحوم','فراخ ودواجن','عطارة وتوابل','مخابز ومخبوزات','مطاعم','كافيهات','عيادات طبية','معامل تحاليل','مراكز صيانة عربيات','ميكانيكا عربيات','كوافير حريمي','تنظيف بيوت ومكاتب','حضانة أطفال','أكاديميات رياضية','موبايلات وإكسسوارات'])assert.ok(migration.includes(name));
});

test('only published, available activities can be recommended and source is excluded',()=>{
 assert.match(migration,/target\.status='approved'/);
 assert.match(migration,/target\.paused=false/);
 assert.match(migration,/target\.deleted_at is null/);
 assert.match(dedupeMigration,/target\.mall_place_id is null/);
 assert.match(migration,/target\.id<>source\.id/);
 assert.match(migration,/b\.status='approved'/);
 assert.match(migration,/b\.paused=false/);
 assert.match(migration,/b\.deleted_at is null/);
});

test('overlapping relationship rules return each business once and prefer the strongest reason',()=>{
 assert.match(dedupeMigration,/select distinct on \(candidate\.id\)/);
 assert.match(dedupeMigration,/order by deduplicated\.recommendation_tier/);
 assert.match(dedupeMigration,/business_recommendation_similar_active_pair_uidx/);
 assert.match(dedupeMigration,/least\(source_subcategory_id,\s*target_subcategory_id\)/);
 assert.match(dedupeMigration,/greatest\(source_subcategory_id,\s*target_subcategory_id\)/);
 assert.match(dedupeMigration,/or relation\.id is not null/);
 assert.doesNotMatch(dedupeMigration,/or relation\.target_subcategory_id is not null/);
 assert.match(dedupeMigration,/relation\.relationship_type='similar'[\s\S]*relation\.source_subcategory_id=target\.subcategory_id[\s\S]*relation\.target_subcategory_id=source\.subcategory_id/);
});

test('similar relation writes serialize by canonical unordered specialty pair before row locks',()=>{
 const fn=dedupeMigration.slice(dedupeMigration.indexOf("create or replace function nargis_private.business_recommendation_admin_save_v1"));
 const lock=fn.indexOf('pg_advisory_xact_lock(hashtextextended(');
 const rowLock=fn.indexOf('for update');
 assert.ok(lock>=0,'similar writes must take a transaction-scoped pair lock');
 assert.ok(rowLock>lock,'pair lock must be acquired before any relation row lock');
 assert.match(fn,/least\(p_source_subcategory_id,p_target_subcategory_id\)::text[\s\S]*greatest\(p_source_subcategory_id,p_target_subcategory_id\)::text/);
});

test('overlap fixture keeps complementary direction separate from symmetric similar relation',()=>{
 const assertions=fs.readFileSync('tests/sql/business-related-recommendations-assertions.sql','utf8');
 assert.match(assertions,/values\(v_bakery,v_dairy,'complementary',20,true\)/);
 assert.match(assertions,/business_related_recommendations_v1\('00000000-0000-0000-0000-000000000009'\)[\s\S]*where id='00000000-0000-0000-0000-000000000003'[\s\S]*overlapping similar and complementary rules must not duplicate/);
 assert.match(assertions,/strongest matching reason must win when multiple rules match/);
 assert.match(assertions,/reverse similar matching must remain available independently/);
});

test('resident related-business suggestions are limited to activities outside malls',()=>{
 const storeUi=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 const referenceUi=fs.readFileSync('reference-ui.js','utf8');
 assert.match(storeUi,/result\.business\.mall_place_id\|\|typeof window\.nargisResidentRelatedBusinesses/);
 assert.match(storeUi,/!result\.business\.mall_place_id&&relatedBusinesses\.state==='ready'/);
 assert.match(referenceUi,/concat\('mall_place_id'\)/);
});

 
test('mall activities are not loaded or presented as visitable before confirmed operation',()=>{
 const places=fs.readFileSync('src/important-places.jsx','utf8');
 assert.match(runtime,/mall\.operational_status==='operating'\?await api\.rest\('businesses'/);
 assert.match(runtime,/is_visit_ready:mall\.operational_status==='operating'/);
 assert.match(places,/mall\.operational_status==='operating'\?/);
 assert.match(places,/المول غير مفتوح للزيارة حاليًا/);
 assert.match(places,/لن نعرض أنشطة المول كأماكن متاحة للزيارة/);
});

 
test('resident mall directory is independent from legacy important-place mall rows',()=>{
 const places=fs.readFileSync('src/important-places.jsx','utf8');
 assert.match(runtime,/category:'neq\.mall'/);
 assert.match(places,/r\.category!=='mall'/);
 assert.match(places,/rows\.filter\(r=>r\.category!=='mall'&&\(selectedCategory==='all'\|\|r\.category===selectedCategory\)/,'ordinary category results must exclude legacy mall rows and match the selected category');
 assert.match(places,/selectedCategory==='mall'\?<MallRecommendations/,'mall results must load through the dedicated mall component');
});

 
test('resident general and section directories exclude unapproved, paused, deleted and mall-linked businesses',()=>{
 assert.match(runtime,/params\.status='eq\.approved';params\.paused='eq\.false';params\.deleted_at='is\.null';params\.mall_place_id='is\.null'/);
 assert.match(runtime,/'businesses\.status':'eq\.approved','businesses\.paused':'eq\.false','businesses\.deleted_at':'is\.null','businesses\.mall_place_id':'is\.null'/);
 assert.match(runtime,/mall_place_id:'is\.null',select:'id,name,area_id,category_id,public_phone'/);
});

 
test('public catalog search and offer feeds only expose approved listings from active, approved non-mall businesses',()=>{
 assert.match(runtime,/p\.status='eq\.approved';p\['businesses\.status'\]='eq\.approved';p\['businesses\.paused'\]='eq\.false';p\['businesses\.deleted_at'\]='is\.null';p\['businesses\.mall_place_id'\]='is\.null';p\.limit='25'/);
 assert.match(runtime,/params\.status='eq\.approved';params\['businesses\.status'\]='eq\.approved';params\['businesses\.paused'\]='eq\.false';params\['businesses\.deleted_at'\]='is\.null';params\['businesses\.mall_place_id'\]='is\.null'/);
 assert.match(runtime,/business_id:'eq\.'\+id,status:'eq\.approved'/);
 assert.match(runtime,/p\.id='eq\.'\+id;p\.status='eq\.approved';p\['businesses\.status'\]='eq\.approved';p\['businesses\.paused'\]='eq\.false';p\['businesses\.deleted_at'\]='is\.null'/);
});

test('resident favorites exclude deleted businesses as well as unapproved and paused businesses',()=>{
 assert.match(runtime,/'businesses\.status':'eq\.approved','businesses\.paused':'eq\.false','businesses\.deleted_at':'is\.null'/);
});

test('resident recommendations use the only explicitly anonymous read-only RPC',()=>{
 const backend=fs.readFileSync('backend.js','utf8');
 const referenceUi=fs.readFileSync('reference-ui.js','utf8');
 assert.match(backend,/function nargisIsPublicReadRpc\(name\)\{return name==='business_related_recommendations_v1';\}/);
 assert.match(backend,/const publicRead=options\.public===true&&nargisIsPublicReadRpc\(name\)/);
 assert.match(backend,/if\(options\.public===true&&!nargisIsPublicReadRpc\(name\)\)/);
 assert.match(referenceUi,/api\.rpc\('business_related_recommendations_v1',[\s\S]*\{signal,public:true\}\)/);
});


test('resident favorites and direct listing details both exclude mall-linked businesses',()=>{
 const favoriteStart=runtime.indexOf('window.nargisFavoriteBusinessIds=async function');
 const favoriteEnd=runtime.indexOf('window.nargisRoleHomeFeed=',favoriteStart);
 const favoriteQuery=runtime.slice(favoriteStart,favoriteEnd);
 assert.match(favoriteQuery,/'businesses\.mall_place_id':'is\.null'/);
 const listingStart=runtime.indexOf('window.nargisListingData=async function');
 const listingEnd=runtime.indexOf('window.nargisAdsRead=',listingStart);
 const listingQuery=runtime.slice(listingStart,listingEnd);
 assert.match(listingQuery,/p\['businesses\.mall_place_id'\]='is\.null'/);
});


test('resident related suggestions load isolated compact RTL cards on the activity route',()=>{
 const storeUi=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 const relatedCss=fs.readFileSync('src/resident-related-cards.css','utf8');
 assert.match(storeUi,/resident-related-cards\.css/);
 assert.match(storeUi,/function ResidentRelatedCard/);
 assert.match(storeUi,/relatedRows\.map\(\(row,index\)=>/);
 assert.match(storeUi,/slice\(0,10\)/);
 assert.match(storeUi,/relatedFavoriteState\.markSaved/);
 assert.match(storeUi,/filter\(item=>String\(item\?\.id\)!==String\(result\.business\?\.id\)\)/);
 assert.doesNotMatch(storeUi,/ResidentApprovedBusinessCard|resident-related-match-reason|match_reason:item\.match_reason/);
 assert.match(relatedCss,/flex:0 0 128px/);
 assert.match(relatedCss,/aspect-ratio:1\/1/);
 assert.match(relatedCss,/object-fit:cover/);
 assert.match(relatedCss,/overflow-x:auto/);
 assert.match(relatedCss,/scrollbar-width:none/);
 assert.match(relatedCss,/scroll-snap-type:x mandatory/);
 assert.match(relatedCss,/direction:rtl/);
 assert.match(relatedCss,/resident-related-favorite/);
});

test('resident activity and product photos use a bounded closeable viewer',()=>{
 const storeUi=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 const navigation=fs.readFileSync('src/smart-navigation.jsx','utf8');
 const viewer=fs.readFileSync('src/resident-image-viewer.jsx','utf8');
 const css=fs.readFileSync('src/resident-image-viewer.css','utf8');
 assert.match(storeUi,/ResidentImageViewer/);
 assert.match(storeUi,/resident-store-photo.*role="button"/);
 assert.match(navigation,/ResidentImageViewer/);
 assert.match(navigation,/onOpen=\{src=>setOpenImage/);
 assert.match(viewer,/role="dialog" aria-modal="true"/);
 assert.match(viewer,/aria-label="إغلاق الصورة"/);
 const listingPhoto=fs.readFileSync('src/listing-photo-v5.jsx','utf8');
 assert.match(listingPhoto,/role=\{onOpen\?'button'/);
 assert.match(listingPhoto,/onKeyDown=\{onOpen\?keydown/);
 assert.match(viewer,/event\.key==='Escape'/);
 assert.match(css,/position:fixed/);
 assert.match(css,/overflow:hidden/);
 assert.match(css,/max-width:100%/);
 assert.match(css,/max-height:100%/);
 assert.match(css,/object-fit:contain/);
});

test('recommendation scoring is weighted, explainable and restricted to Nargis 1 and 2',()=>{
 const migration=fs.readFileSync('supabase/migrations/20261227120000_business_related_recommendations_scoring_and_area_scope.sql','utf8');
 assert.match(migration,/b\\.area_id in \\('n1','n2'\\)/);
 assert.match(migration,/target\\.area_id in \\('n1','n2'\\)/);
 assert.match(migration,/1000\\.0/);
 assert.match(migration,/800\\.0/);
 assert.match(migration,/600\\.0 - \\(best_match\\.priority \\* 0\\.1\\)/);
 assert.match(migration,/area_score/);
 assert.match(migration,/profile_score/);
 assert.match(migration,/freshness_score/);
 assert.match(migration,/interval '30 days'/);
 assert.match(migration,/interval '90 days'/);
 assert.match(migration,/interval '180 days'/);
 assert.match(migration,/limit 10/);
 assert.match(migration,/revoke all on function nargis_private\\.business_related_recommendations_v1\\(uuid\\) from public,anon,authenticated/);
 assert.match(migration,/create or replace function public\\.business_related_recommendations_v1[\\s\\S]*security definer[\\s\\S]*set search_path=''/);
 assert.match(migration,/grant execute on function public\\.business_related_recommendations_v1\\(uuid\\) to anon,authenticated/);
});
