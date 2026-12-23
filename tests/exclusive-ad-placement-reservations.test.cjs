const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const sql=read('supabase/migrations/20261223160000_nargis_exclusive_ad_placement_reservations_v1.sql');
const merchant=read('src/merchant-ads-v2.jsx');
const admin=read('src/admin-merchant-ads-v2.jsx');

test('function definitions are terminated before the next DDL statement',()=>{
 assert.match(sql,/end \\$function\\$;\\s*CREATE OR REPLACE FUNCTION nargis_ads_private\\.decide_merchant_ad_request_v2/i);
 assert.match(sql,/end \\$function\\$;\\s*CREATE OR REPLACE FUNCTION nargis_ads_private\\.merchant_ad_price_v2/i);
});

test('exclusive placements are serialized and checked on both submit and approval',()=>{
 assert.match(sql,/order by p\.placement_id for update/gi);
 assert.match(sql,/merchant_ad_placement_conflicts_v2\(p_placements,p_duration_days,null\)/i);
 assert.match(sql,/merchant_ad_placement_conflicts_v2\(r\.placements,r\.duration_days,p_id\)/i);
 assert.match(sql,/guard_exclusive_campaign_placement_v2/);
 assert.match(sql,/route it through the same reservation-aware implementation/);
 assert.match(sql,/p_business_id,p_idempotency_key,p_title,'brand',p_placements/);
 assert.match(sql,/exclusive placement unavailable at approval/i);
});

test('shared placements remain available while exclusive reservations expire after 24 hours',()=>{
 assert.match(sql,/p\.rotation_mode='exclusive'/i);
 assert.match(sql,/reservation_expires_at>now\(\)/i);
 assert.match(sql,/now\(\)\+interval '24 hours'/i);
 assert.match(sql,/c\.starts_at<now\(\)\+make_interval\(days=>p_duration_days\)/i);
});

test('idempotent retries do not conflict with their own active reservation',()=>{
 const lock=sql.indexOf('order by p.placement_id for update');
 const retry=sql.indexOf('Return an idempotent retry');
 const conflict=sql.indexOf('conflicts:=nargis_ads_private.merchant_ad_placement_conflicts_v2(p_placements');
 assert.ok(lock>=0&&retry>lock&&conflict>retry);
 assert.match(sql,/Return an idempotent retry before evaluating its own existing reservation/);
 assert.match(sql,/existing\.id,'status',existing\.status/);
});

test('merchant sees plain-language placement type, competition, and reservation expiry',()=>{
 assert.match(merchant,/مكان مشترك/);
 assert.match(merchant,/مكان حصري/);
 assert.match(merchant,/الموضع الحصري لم يعد متاحًا/);
 assert.match(merchant,/المكان محجوز مؤقتًا لطلبك حتى/);
 assert.match(merchant,/انتهى الحجز المؤقت للمكان/);
 assert.match(merchant,/price\?\.available!==false/);
});
