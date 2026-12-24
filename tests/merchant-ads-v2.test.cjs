const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const sql=read('supabase/migrations/20261222180000_nargis_merchant_ads_lifecycle_v2.sql');
const quote=read('supabase/migrations/20261222180100_nargis_merchant_ad_price_quote_v2.sql');
const expiry=read('supabase/migrations/20261222180200_nargis_merchant_ad_expiry_state_v2.sql');
const intent=read('supabase/migrations/20261223112111_nargis_merchant_ad_intent_and_all_placements_v2.sql');
const a06=read('supabase/migrations/20261222180300_nargis_a06_business_ads_v2.sql');
const merchant=read('src/merchant-ads-v2.jsx');
const admin=read('src/admin-merchant-ads-v2.jsx');
const routes=read('src/control-routes.jsx');
const businessRoutes=read('src/business-routes.jsx');
const bridge=read('reference-ui.js');

test('merchant journey uses the single new screen and server price quote',()=>{
 assert.match(businessRoutes,/import\('\.\/merchant-ads-v2\.jsx'\)/);
 assert.match(merchant,/nargisMerchantAdsV2Price\(placements,days\)/);
 assert.match(bridge,/merchant_ad_price_v2/);
 assert.doesNotMatch(merchant,/recommendPackage|needs_design/);
});

test('pricing is calculated from enabled placement prices inside PostgreSQL',()=>{
 assert.match(quote,/sum\(price_per_day\)\*p_duration_days/i);
 assert.match(quote,/placement unavailable/i);
 assert.match(quote,/grant execute on function public\.merchant_ad_price_v2/i);
 assert.doesNotMatch(merchant,/reduce\([^)]*price_per_day/i);
});

test('request creation is authenticated, owner-bound, validated and idempotent',()=>{
 assert.match(sql,/unique\(requester_id,idempotency_key\)/i);
 assert.match(sql,/b\.owner_id=uid and b\.status='approved' and not b\.paused/i);
 assert.match(sql,/on conflict\(requester_id,idempotency_key\) do nothing/i);
 assert.match(sql,/create or replace function public\.create_merchant_ad_request_v2/i);
 assert.match(sql,/revoke all on public\.ad_placement_pricing_v2,public\.ad_payment_settings_v2,public\.ad_merchant_requests_v2 from public,anon,authenticated/i);
});

test('transfer proof has no direct table access and is returned only through owner/admin RPC',()=>{
 assert.match(sql,/proof_b64 text not null/i);
 assert.match(sql,/revoke all on public\.ad_placement_pricing_v2,public\.ad_payment_settings_v2,public\.ad_merchant_requests_v2 from public,anon,authenticated/i);
 assert.match(sql,/r\.requester_id=uid/i);
 assert.match(sql,/exists\(select 1 from public\.admin_members where user_id=uid\)/i);
 assert.match(admin,/إثبات التحويل · خاص/);
});

test('admin decision is serialized, rejects require a reason, and approval publishes atomically',()=>{
 assert.match(sql,/where id=p_id for update/i);
 assert.match(sql,/status<>'pending'/i);
 assert.match(sql,/rejection reason required/i);
 assert.match(sql,/insert into public\.ad_campaigns_v1/i);
 assert.match(sql,/true,'approved','confirmed'/i);
 assert.match(sql,/insert into public\.ad_creatives_v1/i);
 assert.match(sql,/insert into public\.ad_bookings_v1/i);
 assert.match(sql,/decided_at=start_time/i);
 assert.match(admin,/قبول ونشر الإعلان/);
});

test('A06 supports business ads alongside offer-targeted campaigns',()=>{
 const engine=read('src/ads-engine-v1.js');
 assert.match(a06,/A06/);
 assert.match(a06,/when 'A06' then 'صفحة العروض'/);
 assert.match(a06,/A06.*A07/);
 assert.match(engine,/offer','business/);
 assert.match(engine,/c.target_kind==='business'/);
 assert.match(merchant,/A06:'صفحة العروض'/);
 assert.match(admin,/A06:'صفحة العروض'/);
 assert.match(admin,/A06 تقبل إعلان النشاط العادي/);
});

test('duration begins at approval and merchant status becomes expired automatically',()=>{
 assert.match(sql,/start_time timestamptz:=now\(\)/i);
 assert.match(sql,/make_interval\(days=>r\.duration_days\)/i);
 assert.match(expiry,/c\.ends_at<=now\(\) then 'expired'/i);
 assert.match(merchant,/expired:'انتهى'/);
});

test('legacy ad routes and request history remain accessible without being deleted',()=>{
 assert.match(routes,/routeHash==='#ads-admin'\|\|routeHash==='#growth-admin'/);
 assert.match(bridge,/window\.nargisMerchantAdsV2Read=async function\(admin=false,\{signal\}=\{\}\)/);
 assert.match(bridge,/api\.rest\('ad_requests_v1'[\s\S]*?requester_id:'eq\.'\+user\.id/);
 assert.doesNotMatch(bridge,/window\.nargisGrowthRead\s*=|merchant_ad_campaigns_v1/);
 assert.doesNotMatch(merchant,/طلبات محفوظة من النظام السابق|legacyRequests|LegacyRequestCard/);
 assert.match(admin,/طلبات محفوظة من النظام السابق/);
 assert.doesNotMatch(sql,/delete from public\.ad_requests_v1/i);
});

test('admin hub exposes only one entry from the admin home shortcuts',()=>{
 const home=read('src/control-home-workspace.jsx');
 assert.match(home,/\['#growth-admin','مركز الإعلانات','megaphone'\]/);
 assert.doesNotMatch(home,/\['#ads-admin','إدارة الإعلانات'/);
});

test('ad screens have bounded reads and writes with retryable Arabic errors, and preserve proof framing',()=>{
 assert.match(bridge,/NARGIS_ADS_READ_TIMEOUT/);
 assert.match(bridge,/NARGIS_AD_SUBMIT_TIMEOUT/);
 assert.match(bridge,/NARGIS_AD_DECISION_TIMEOUT/);
 assert.match(merchant,/استغرق تحميل بيانات الإعلان أكثر من 12 ثانية/);
 assert.match(merchant,/canvasFitBlob\(proof\)/);
 assert.match(merchant,/السعر غير محدد/);
 assert.match(merchant,/لا يمكن حساب إجمالي صحيح/);
 assert.match(admin,/استغرق تحميل مركز الإعلانات أكثر من 12 ثانية/);
});


test('merchant price quote is explicitly allowlisted as a cancellable read-only RPC',()=>{
 const backend=read('backend.js');
 assert.match(backend,/function nargisIsReadOnlyRpc\(name\)\{return \[[^\]]*merchant_ad_price_v2/);
 assert.match(merchant,/السعر غير محدد/);
 assert.match(merchant,/!paymentReady/);
 assert.match(merchant,/ResidentPlacementPreview/);
});
test('merchant placement preview reuses resident context and stays above the placement list',()=>{
 const residentPreview=read('src/ads-preview.jsx');
 assert.match(merchant,/import \{PlacementPreview as ResidentPlacementPreview\} from '\.\/ads-preview\.jsx'/);
 assert.match(merchant,/function MerchantPlacementPreview/);
 assert.match(merchant,/معاينة مباشرة/);
 assert.match(merchant,/merchant-placement-tabs/);
 assert.match(merchant,/merchant-secondary-toggle/);
 assert.match(merchant,/showSecondaryPlacements/);
 assert.ok(merchant.indexOf('merchant-placement-picker')<merchant.indexOf('merchant-placement-selected-details'));
 assert.match(merchant,/primaryPlacements\.map\(item=><button/);
 assert.match(merchant,/setPreviewPlacement\(item\.id\)/);
 assert.match(merchant,/showContextInput=\{false\}/);
 assert.equal((merchant.match(/<CampaignCreative\b/g)||[]).length,1,'the uploaded image must appear once in the crop step');
 assert.match(residentPreview,/contextual&&showContextInput/);
 assert.doesNotMatch(merchant,/merchant-ad-device|merchant-ad-preview-wrap|إطار الهاتف للتوضيح فقط/);
 assert.match(merchant,/merchant-file-picker/);
 assert.doesNotMatch(merchant,/merchant-zoom-control|setZoom|zoom/);
 assert.match(merchant,/1200 × 480/);
 assert.match(merchant,/frameBounds:rect/);
});
test('merchant legacy request history is hidden while new ad history remains visible',()=>{
 assert.match(merchant,/طلبات الإعلانات الممولة/);
 assert.doesNotMatch(merchant,/legacyPackage|legacyGoal|LegacyRequestCard|legacyRequests/);
});

test('merchant ad write RPCs use bounded request timeouts without unsupported cancellation signals',()=>{
 assert.match(bridge,/api\.rpc\('update_merchant_ad_settings_v2',[\s\S]{0,260}\{timeoutMs:20000,diagnosticScope:'merchant-ad-settings'\}/);
 assert.match(bridge,/api\.rpc\('decide_merchant_ad_request_v2',[\s\S]{0,260}\{timeoutMs:20000,diagnosticScope:'merchant-ad-review'\}/);
 assert.match(bridge,/api\.rpc\('create_merchant_ad_request_v2',[\s\S]{0,700}\{timeoutMs:20000,diagnosticScope:'merchant-ad-submit'\}/);
 assert.doesNotMatch(bridge,/api\.rpc\('(update_merchant_ad_settings_v2|decide_merchant_ad_request_v2|create_merchant_ad_request_v2)'[\s\S]{0,700}\{signal:/);
 assert.match(read('backend.js'),/if\(options\.signal&&!nargisIsReadOnlyRpc\(name\)\)throw Error\('Cancellation is supported only for read-only RPC requests\.'\)/);
});

test('merchant ad advisor classifies intent, recommends relevant placements, and recalculates without a manual action',()=>{
 assert.match(merchant,/id:'brand',label:'تعريف بالبراند'/);
 assert.match(merchant,/id:'product',label:'منتج معين'/);
 assert.match(merchant,/id:'offer',label:'عرض أو خصم'/);
 assert.match(merchant,/id:'service',label:'خدمة'/);
 assert.match(merchant,/offer:\{primary:\['A06'\]/);
 assert.match(merchant,/ad_kind:adKind/);
 assert.match(merchant,/window\.nargisMerchantAdsV2Price\(placements,days\)/);
 assert.match(merchant,/priceRequestRef\.current/);
 assert.doesNotMatch(merchant,/إعادة الحساب<\/button>/);
 assert.doesNotMatch(merchant,/priceRevision/);
 assert.doesNotMatch(merchant,/type="checkbox"/);
 assert.match(merchant,/onClick=\{\(\)=>setPreviewPlacement\(item\.id\)\}/);
 assert.match(merchant,/أضف هذا الموضع للترويج/);
 assert.match(merchant,/أضف موضعًا ترويجيًا آخر/);
 assert.match(merchant,/معاينة صورتك/);
 assert.match(merchant,/CampaignCreative title=\{title\|\|'عنوان إعلانك'\}/);
 assert.match(intent,/cardinality\(p_placements\)>10/);
 assert.match(intent,/array\['A01','A02','A03','A04','A05','A06','A07','A08','A09','A10'\]/);
 assert.match(intent,/ad_kind text not null default 'brand'/);
 assert.match(intent,/'ad_kind',r\.ad_kind/);
});


test('sponsored ad lifecycle supports owner cancellation and admin pause, resume, and terminal cancellation',()=>{
 const lifecycle=read('supabase/migrations/20261224120000_nargis_sponsored_ad_lifecycle_controls_v1.sql');
 assert.match(lifecycle,/status in \('pending','approved','rejected','expired','cancelled'\)/i);
 assert.match(lifecycle,/where id=p_id and requester_id=uid for update/i);
 assert.match(lifecycle,/b\.owner_id=uid/i);
 assert.match(lifecycle,/exists\(select 1 from public\.admin_members where user_id=uid\)/i);
 assert.match(lifecycle,/campaign is terminal|cancelled campaign is terminal/i);
 assert.match(lifecycle,/admin_pause/);
 assert.match(lifecycle,/admin_resume/);
 assert.match(lifecycle,/admin_cancel/);
 assert.match(lifecycle,/ad_lifecycle_audit_v2/);
 assert.match(lifecycle,/c\.lifecycle_status='active' and c\.enabled/i);
 assert.match(lifecycle,/campaign_ends_at/);
 const guardFix=read('supabase/migrations/20261224170000_nargis_sponsored_ad_paused_cancel_guard_fix_v1.sql');
 assert.match(guardFix,/action not in \('admin_resume','admin_cancel','owner_cancel_campaign'\)/i);
 const nullGuard=read('supabase/migrations/20261224173000_nargis_sponsored_ad_admin_action_null_guard_v1.sql');
 assert.match(nullGuard,/p_action is null or p_action not in/i);
 const eligibility=read('supabase/migrations/20261224174000_nargis_sponsored_ad_resume_eligibility_guard_v1.sql');
 assert.match(eligibility,/approval_status is distinct from 'approved'/i);
 assert.match(eligibility,/payment_status is distinct from 'confirmed'/i);
 assert.match(eligibility,/ends_at is null or c\.ends_at<=now\(\)/i);
 const legacyBackfill=read('supabase/migrations/20261224175000_nargis_sponsored_ad_legacy_pause_backfill_v1.sql');
 assert.match(legacyBackfill,/enabled=false/i);
 assert.match(legacyBackfill,/lifecycle_status='paused'/i);
 const readCompat=read('supabase/migrations/20261224180000_nargis_sponsored_ad_admin_read_payload_compat_v1.sql');
 assert.match(readCompat,/to_jsonb\(c\)/i);
 assert.match(readCompat,/jsonb_agg\(to_jsonb\(cr\)\)/i);
 assert.match(readCompat,/jsonb_agg\(to_jsonb\(b\)\)/i);
 const readAcl=read('supabase/migrations/20261224181000_nargis_sponsored_ad_admin_read_acl_v1.sql');
 assert.match(readAcl,/not exists\(select 1 from public\.admin_members where user_id=auth\.uid\(\)\)/i);
 const sessionGuards=read('supabase/migrations/20261224182000_nargis_sponsored_ad_active_session_guards_v1.sql');
 assert.equal((sessionGuards.match(/perform nargis_private\.require_active_session\(\)/g)||[]).length,4);
 assert.doesNotMatch(lifecycle,/delete from public\.(ad_campaigns_v1|ad_bookings_v1|ad_daily_stats_v1)/i);
 assert.match(read('reference-ui.js'),/admin_merchant_ad_campaign_action_v2/);
 assert.match(read('reference-ui.js'),/cancel_merchant_ad_request_v2/);
 assert.match(read('reference-ui.js'),/cancel_merchant_ad_campaign_v2/);
 assert.match(merchant,/إلغاء طلب الإعلان/);
 assert.match(merchant,/إلغاء الحملة نهائيًا/);
 assert.match(read('src/smart-ads-studio.jsx'),/إعادة التشغيل/);
 assert.match(read('src/smart-ads-studio.jsx'),/إلغاء نهائي/);
});
