'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');

test('admin compliance feed is an allowlisted read-only RPC',()=>{
 const backend=read('backend.js');
 const start=backend.indexOf('function nargisIsReadOnlyRpc');
 const end=backend.indexOf('function nargisRpcMemoTtl',start);
 assert.ok(start>=0&&end>start);
 const allowlist=backend.slice(start,end);
 const isReadOnly=vm.runInNewContext(allowlist+'; nargisIsReadOnlyRpc');
 assert.equal(isReadOnly('get_my_business_compliance_v1'),true,'merchant compliance RPC must accept cancellable read requests');
 assert.equal(isReadOnly('admin_business_compliance_feed_v1'),true,'admin compliance feed must accept cancellable read requests');
 assert.equal(isReadOnly('delete_business_permanently_v1'),false,'write RPCs must never be marked read-only');
 assert.match(backend,/if\(options\.signal&&!nargisIsReadOnlyRpc\(name\)\)throw Error\('Cancellation is supported only for read-only RPC requests\.'\)/);
});

test('compliance scan runs on a schedule and admin feed is protected and read-only',()=>{
 const sql=read('supabase/migrations/20261225211000_nargis_admin_business_compliance_feed_v1.sql');
 assert.match(sql,/CREATE TABLE IF NOT EXISTS nargis_private\.business_compliance_findings/);
 assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS nargis_private.business_compliance_scan_state'));
 assert.ok(sql.includes('checked_activities'));
 assert.match(sql,/CREATE OR REPLACE FUNCTION nargis_private\.refresh_business_compliance_findings_v1/);
 assert.match(sql,/cron\.schedule\(/);
 assert.ok(sql.includes("'*/15 * * * *'"));
 assert.ok(sql.includes('GRANT EXECUTE ON FUNCTION public.admin_business_compliance_feed_v1() TO authenticated'));
 const start=sql.indexOf('CREATE OR REPLACE FUNCTION public.admin_business_compliance_feed_v1');
 const end=sql.indexOf('$function$;',start);
 assert.ok(start>=0&&end>start,'admin feed function must be present');
 const feed=sql.slice(start,end);
 assert.match(feed,/SECURITY DEFINER/);
 assert.match(feed,/nargis_private\.require_active_session\(\)/);
 assert.match(feed,/nargis_private\.is_account_access_allowed/);
 assert.match(feed,/FROM public\.admin_members/);
 assert.match(feed,/RAISE EXCEPTION 'admin access required'/);
 assert.ok(!/INSERT INTO|UPDATE |DELETE FROM/i.test(feed),'admin feed must not write to business or findings data');
});

test('admin compliance feed reports all expected integrity rules without exposing owner details',()=>{
 const sql=read('supabase/migrations/20261225211000_nargis_admin_business_compliance_feed_v1.sql');
 for(const code of ['duplicate_name','name_too_long','specialty_missing_or_inactive','category_inactive','description_length_invalid','phone_invalid','area_invalid','directory_assignment_missing']){
   assert.ok(sql.includes(code),'missing compliance rule '+code);
 }
 assert.match(sql,/'business_id'/);
 assert.match(sql,/'business_name'/);
 assert.doesNotMatch(sql,/owner_id|contact_phone|email|profile/i);
});

test('admin app exposes a dedicated compliance monitor route and shortcut',()=>{
 const routes=read('src/control-routes.jsx');
 const home=read('src/control-home-workspace.jsx');
 const shell=read('src/main.jsx');
 const component=read('src/business-compliance-review.jsx');
 assert.match(routes,/routeHash==='#business-quality'/);
 assert.match(routes,/BusinessComplianceReview active ready/);
 assert.match(home,/#business-quality/);
 assert.match(shell,/hash==='#business-quality'/);
 assert.match(component,/فحص سلامة بيانات الأنشطة/);
 assert.match(component,/لا يتم تعديل نشاط أو إيقافه تلقائيًا/);
 assert.match(component,/يُحدّث كل 15 دقيقة/);
 assert.match(component,/nargisAdminBusinessComplianceFeed/);
 assert.match(component,/تحديث النتائج/);
 assert.ok(component.includes('feed.checked_activities'));
 assert.ok(component.includes('#moderate/businesses/all/0/'),'compliance findings must open the existing admin moderation route');
});

test('shared legacy runtime exposes only the admin feed helper; merchant screen does not call compliance',()=>{
 const legacy=read('n02.js');
 const merchant=read('src/business-workspace.jsx');
 assert.match(legacy,/window\.nargisAdminBusinessComplianceFeed=async function/);
 assert.match(legacy,/admin_business_compliance_feed_v1/);
 assert.doesNotMatch(merchant,/business-quality-summary|جودة بيانات النشاط|nargisBusinessQualityFeed/);
});

test('admin integrity monitor separates published, pending, rejected and temporarily paused findings',()=>{
 const component=read('src/business-compliance-review.jsx');
 assert.match(component,/statusCounts/);
 assert.match(component,/statusFilter==='approved'/);
 assert.match(component,/statusFilters\.map/);
 assert.match(component,/أعداد الأنشطة حسب الحالة/);
 assert.match(component,/منشورة بها ملاحظات/);
 assert.match(component,/مرفوضة/);
 assert.match(component,/قيد المراجعة/);
 assert.match(component,/موقوفة مؤقتًا/);
 assert.match(component,/كل الحالات/);
 assert.match(component,/إجمالي الملاحظات/);
 assert.match(component,/فتح ملف النشاط في الإدارة واتخاذ الإجراء/);
 assert.match(component,/statusForItem\(item\)!==statusFilter/);
 assert.match(component,/item\.status==='approved'&&item\.paused/);
 assert.match(component,/issueCount/);
});
