'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');

test('admin compliance feed is an allowlisted read-only RPC',()=>{
 const backend=read('backend.js');
 const start=backend.indexOf('function nargisIsReadOnlyRpc');
 const end=backend.indexOf('\\nfunction nargisRpcMemoTtl',start);
 assert.ok(start>=0&&end>start);
 const list=backend.slice(start,end);
 assert.match(list,/'admin_business_compliance_feed_v1'/);
});

test('admin compliance feed enforces active admin membership and is read-only',()=>{
 const sql=read('supabase/migrations/20261225211000_nargis_admin_business_compliance_feed_v1.sql');
 assert.match(sql,/SECURITY DEFINER/);
 assert.match(sql,/nargis_private\.require_active_session\(\)/);
 assert.match(sql,/nargis_private\.is_account_access_allowed/);
 assert.match(sql,/FROM public\.admin_members/);
 assert.match(sql,/RAISE EXCEPTION 'admin access required'/);
 assert.match(sql,/GRANT EXECUTE ON FUNCTION public\.admin_business_compliance_feed_v1\(\) TO authenticated/);
 assert.doesNotMatch(sql,/\\b(?:INSERT INTO|UPDATE public\\.|DELETE FROM)\\b/i);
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
 assert.match(component,/nargisAdminBusinessComplianceFeed/);
});

test('shared legacy runtime exposes only the admin feed helper; merchant screen does not call compliance',()=>{
 const legacy=read('n02.js');
 const merchant=read('src/business-workspace.jsx');
 assert.match(legacy,/window\.nargisAdminBusinessComplianceFeed=async function/);
 assert.match(legacy,/admin_business_compliance_feed_v1/);
 assert.doesNotMatch(merchant,/business-quality-summary|جودة بيانات النشاط|nargisBusinessQualityFeed/);
});
