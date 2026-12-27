const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const read=file=>fs.readFileSync(path.join(process.cwd(),file),'utf8');
const migration=read('supabase/migrations/20261227160000_nargis_merchant_terms_acceptance_v1.sql');
const sqlAssertions=read('tests/sql/merchant-terms-acceptance-assertions.sql');
const businessUi=read('src/merchant-terms.jsx');
const adminUi=read('src/merchant-terms-admin.jsx');
const main=read('src/main.jsx');
const businessRoutes=read('src/business-routes.jsx');
const controlRoutes=read('src/control-routes.jsx');
const settings=read('n02.js');
const backend=read('backend.js');

const exactTerms=[
 'النرجس دليل يعرض الأنشطة، وليس طرفًا في أي بيع أو خدمة بين التاجر والعميل.',
 'التاجر مسؤول عن صحة بياناته وصوره وأسعاره وتراخيصه، وعن حقه في نشرها.',
 'التاجر موافق أن المستخدمين يقيّموا نشاطه، والتقييم رأي صاحبه وليس رأي النرجس.',
 'السكان يرون التقييم العددي فقط، والتعليقات المكتوبة تظهر للإدارة وصاحب النشاط فقط.',
 'من حق التاجر الإبلاغ عن تقييم مسيء أو كاذب، والإدارة تراجعه ولها إخفاؤه أو حذفه. الإعلانات المدفوعة لا تغيّر التقييم.',
 'للإدارة إيقاف أو حذف أي نشاط أو محتوى مخالف.',
 'التاجر يقدر يطلب حذف نشاطه وبياناته.',
 'الشكاوى تقدم للإدارة أولًا لمحاولة حلها وديًا، وده لا يلغي أي حق قانوني. ويسري القانون المصري.'
];

test('merchant terms migration preserves the existing owner relationship and account deletion behavior',()=>{
 assert.match(migration,/CREATE TABLE IF NOT EXISTS nargis_private\.merchant_terms_acceptances/);
 assert.match(migration,/REFERENCES auth\.users\(id\) ON DELETE CASCADE/);
 assert.doesNotMatch(migration,/ALTER\s+TABLE\s+public\.businesses\s+ALTER\s+COLUMN\s+owner_id/i);
 assert.doesNotMatch(migration,/businesses_owner_id_fkey|ON DELETE SET NULL/i);
 assert.doesNotMatch(migration,/owner_id\s+DROP\s+NOT\s+NULL/i);
});

test('the accepted terms text is stored verbatim and the 14-day period starts at migration application',()=>{
 for(const clause of exactTerms)assert.ok(migration.includes(clause),`Missing exact clause: ${clause}`);
 assert.match(migration,/grace_period_days\s+integer\s+NOT NULL DEFAULT 14/);
 assert.match(migration,/effective_at\s+timestamptz\s+NOT NULL DEFAULT now\(\)/);
 assert.match(migration,/Start the grace period when this migration is first applied/);
});

test('acceptance is versioned, timestamped, owner-scoped, and exposed only through guarded RPCs',()=>{
 assert.match(migration,/PRIMARY KEY \(user_id, terms_version\)/);
 assert.match(migration,/CREATE OR REPLACE FUNCTION public\.merchant_terms_status_v1/);
 assert.match(migration,/CREATE OR REPLACE FUNCTION public\.accept_business_terms_v1/);
 assert.match(migration,/CREATE OR REPLACE FUNCTION public\.admin_merchant_terms_feed_v1/);
 assert.match(migration,/admin access required/);
 assert.match(migration,/REVOKE ALL ON TABLE nargis_private\.merchant_terms_versions[\s\S]*FROM PUBLIC, anon, authenticated/);
});

test('existing businesses remain visible during grace, then hide from public readers until accepted',()=>{
 assert.match(migration,/now\(\) < v\.effective_at \+ make_interval\(days => v\.grace_period_days\)/);
 assert.match(migration,/nargis_merchant_terms_public_read_anon_v1/);
 assert.match(migration,/nargis_merchant_terms_public_read_authenticated_v1/);
 assert.match(migration,/nargis_public_lookup\.business_not_deleted/);
 assert.match(migration,/CREATE OR REPLACE VIEW nargis_public_lookup\.visible_business_ids/);
 assert.match(migration,/nargis_rating_internal\.business_rating_summary/);
 assert.doesNotMatch(migration,/CREATE OR REPLACE FUNCTION nargis_rating_internal\.business_rating_public_comments/); // Written-comment privacy belongs to PR2.
 assert.match(migration,/merchant_terms_public_visible_v1\(b\.owner_id\)/);
 assert.match(migration,/Fail closed: no configured current version means no public visibility/);
 assert.match(migration,/SELECT EXISTS \([\s\S]*?FROM nargis_private\.merchant_terms_versions v[\s\S]*?WHERE v\.is_current[\s\S]*?now\(\) < v\.effective_at/);
 assert.doesNotMatch(migration,/SELECT NOT EXISTS \([\s\S]*?merchant_terms_versions WHERE is_current/);
 assert.match(migration,/nargis_merchant_terms_insert_guard_v1/);
 assert.match(migration,/nargis_merchant_terms_update_guard_v1/);
 assert.match(migration,/nargis_business_not_deleted_anon_v1 ON public\.ad_campaigns_v1/);
 assert.match(migration,/nargis_business_not_deleted_auth_v1 ON public\.ad_campaigns_v1/);
 assert.match(migration,/nargis_listing_photo_deleted_business_guard_anon_v1 ON public\.listing_photos_v5/);
 assert.match(migration,/nargis_listing_photo_deleted_business_guard_auth_v1 ON public\.listing_photos_v5/);
});

test('public visibility fails closed when no current terms version is configured',()=>{
 assert.match(migration,/Fail closed: no configured current version means no public visibility/);
 assert.match(sqlAssertions,/No configured current terms version must fail closed for every public surface/);
 assert.match(sqlAssertions,/UPDATE nargis_private\.merchant_terms_versions SET is_current=false WHERE is_current/);
 assert.match(sqlAssertions,/no current terms version must hide all public business rows/);
 assert.match(sqlAssertions,/no current terms version must fail closed in related-content lookup/);
 assert.match(sqlAssertions,/no current terms version must fail closed in visible_business_ids/);
 assert.match(sqlAssertions,/no current terms version must fail closed in public rating summaries/);
});

test('merchant grace-period copy uses the server-configured duration',()=>{
 assert.match(businessUi,/status\?\.grace_period_days/);
 assert.doesNotMatch(businessUi,/ظاهرة لمدة 14 يومًا/);
});

test('merchant app blocks entry until a checked acceptance is confirmed by the server',()=>{
 assert.match(main,/merchantTermsGate/);
 assert.match(main,/window\.nargisMerchantTermsStatus/);
 assert.match(main,/window\.nargisMerchantTermsStatus\?\.\(\)/);
 assert.match(businessUi,/checked=\{checked\}/);
 assert.match(businessUi,/disabled=\{!checked\|\|busy\}/);
 assert.match(businessUi,/window\.nargisAcceptMerchantTerms\?\./);
 assert.match(businessUi,/window\.nargisMerchantTermsStatus\?\./);
 assert.match(settings,/href="#merchant-terms">شروط وأحكام التجار/);
 assert.match(businessRoutes,/routeHash==='#merchant-terms'/);
});

test('administration can view accepted and non-accepted merchant lists',()=>{
 assert.match(adminUi,/window\.nargisAdminMerchantTermsFeed/);
 assert.match(adminUi,/\['all','accepted','pending'\]/);
 assert.match(adminUi,/filter==='accepted'\?item\.accepted:!item\.accepted/);
 assert.match(controlRoutes,/routeHash==='#merchant-terms-admin'/);
 assert.match(read('src/control-home-workspace.jsx'),/موافقات التجار/);
 assert.match(read('scripts/n29-roles.js'),/merchant-terms-admin/);
});

test('terms read RPCs are treated as read-only and role APIs are split correctly',async()=>{
 assert.match(backend,/merchant_terms_status_v1/);
 assert.match(backend,/admin_merchant_terms_feed_v1/);
 const {splitLegacy}=await import('../scripts/legacy-role-split.mjs');
 const files=['backend.js','app.js','n02.js','n03.js','n04.js','n05.js','n06.js','n07.js','demo.js','n09.js','n12.js','n13.js','n14.js','n15.js','n16.js','n18.js','reference-ui.js','notices-v52.js','video-ui05.js','n29-roles.js'];
 const runtime=files.map(file=>read(file==='n29-roles.js'?'scripts/n29-roles.js':file)).join('\n;\n');
 const split=splitLegacy(runtime);
 assert.match(split.business,/window\.nargisMerchantTermsStatus=/);
 assert.match(split.business,/window\.nargisAcceptMerchantTerms=/);
 assert.doesNotMatch(split.resident,/window\.nargisMerchantTermsStatus=/);
 assert.match(split.common,/window\.nargisAdminMerchantTermsFeed=/);
});
