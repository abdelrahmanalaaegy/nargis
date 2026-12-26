'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const migration=fs.readFileSync('supabase/migrations/20261226162131_nargis_unified_notifications_v3.sql','utf8');
const adminQueueMigration=fs.readFileSync('supabase/migrations/20261226162517_nargis_admin_catalog_notification_events_v1.sql','utf8');
const ratingMigration=fs.readFileSync('supabase/migrations/20261226162758_nargis_business_rating_notifications_v1.sql','utf8');
const runtime=fs.readFileSync('reference-ui.js','utf8');
const inbox=fs.readFileSync('n13.js','utf8');
const onboarding=fs.readFileSync('src/onboarding-offers.jsx','utf8');
const shell=fs.readFileSync('src/main.jsx','utf8');
const worker=fs.readFileSync('supabase/functions/nargis-smart-push-v1/index.ts','utf8');
const sw=fs.readFileSync('sw.js','utf8');
const deliveryMigration=fs.readFileSync('supabase/migrations/20261226180000_nargis_notification_center_compact_v1.sql','utf8');

test('control app is a first-class authenticated push and inbox role',()=>{
 assert.match(migration,/app_role in \('resident','business','control'\)/);
 assert.match(migration,/p_role='control' and not exists\(select 1 from public\.admin_members/);
 assert.match(runtime,/\['resident','business','control'\]/);
 assert.match(runtime,/window\.nargisSmartInbox=async function/);
 assert.match(runtime,/window\.nargisSmartNoticeOpen=async function/);
 assert.match(onboarding,/\['resident','business','control'\]/);
 assert.match(shell,/PushOffer role=\{role\}/);
});

test('reading the in-app notice does not cancel device delivery',()=>{
 const start=migration.indexOf('create or replace function public.push_worker_claim_v1');
 const end=migration.indexOf('revoke all on function public.push_worker_claim_v1',start);
 assert.ok(start>=0&&end>start);
 const claim=migration.slice(start,end);
 assert.doesNotMatch(claim,/is_read/);
 assert.match(claim,/state='leased'/);
 assert.match(claim,/attempts<8/);
 assert.match(migration,/check \(attempts between 0 and 8\)/);
});

test('notification delivery keeps area and recipient guards without category preference filtering',()=>{
 assert.match(migration,/target_area_id text/);
 assert.match(migration,/cancel_stale_area_push_v3/);
 assert.match(migration,/push_job_area_current_v3/);
 assert.match(migration,/'target_area_id',case when target_area in/);
 assert.match(migration,/notification_delivery_preferences_v3/);
 assert.match(deliveryMigration,/s\.user_id=new\.recipient_id and s\.app_role=target_role/);
 assert.match(deliveryMigration,/s\.user_id=new\.recipient_id and s\.app_role=new\.app_role/);
 assert.match(deliveryMigration,/recipient_user_id',new\\.recipient_id/);
 assert.match(deliveryMigration,/recipient_role',new\\.app_role/);
 assert.match(deliveryMigration,/recipient_user_id',s\\.user_id/);
 assert.match(deliveryMigration,/recipient_role',s\\.app_role/);
 assert.doesNotMatch(deliveryMigration,/coalesce\(p\.push_enabled,true\)|target_category=any\(coalesce\(p\.muted_categories/);
});

test('new moderation and report queue events are persisted only for control recipients',()=>{
 assert.match(migration,/admin_queue_notice_v3/);
 assert.match(migration,/personal_interest_notice_v3/);
 assert.match(migration,/loyalty_event_notice_v3/);
 assert.match(migration,/group_member_notice_v3/);
 assert.match(migration,/merchant_ad_request_notice_v3/);
 assert.match(migration,/group_buying/);
 assert.match(migration,/admin\.user_id,'control'/);
 assert.match(migration,/nargis_admin_queue_notice_v3 after insert or update of status on public\.reports/);
 assert.match(migration,/nargis_admin_queue_notice_v3 after insert or update of status on public\.businesses/);
});

test('compact inbox, device permission, and safe admin destinations are wired',()=>{
 assert.match(inbox,/notice-card13/);
 assert.doesNotMatch(inbox,/notice-settings13|data-notice-category/);
 assert.match(inbox,/window\.nargisEnablePush/);
 assert.ok(worker.includes('request-admin')&&worker.includes('moderation_appeals')&&worker.includes('account_requests'));
 assert.ok(worker.includes('catalog_items')&&worker.includes('offers')&&worker.includes('entity_photos')&&worker.includes('photo-review'));
 assert.ok(sw.includes('catalog_items')&&sw.includes('offers')&&sw.includes('entity_photos')&&sw.includes('photo-review'));
 assert.match(adminQueueMigration,/nargis_admin_queue_notice_v3 after insert or update of status on public\.catalog_items/);
 assert.match(adminQueueMigration,/nargis_admin_queue_notice_v3 after insert or update of status on public\.offers/);
 assert.match(adminQueueMigration,/nargis_admin_queue_notice_v3 after insert or update of status on public\.entity_photos/);
 assert.match(adminQueueMigration,/منتج جديد يحتاج المراجعة/);
 assert.match(adminQueueMigration,/صورة جديدة تحتاج المراجعة/);
 assert.ok(ratingMigration.includes("'rating:'||p_business_id::text"));
 assert.match(ratingMigration,/rating-reply:/);
 assert.ok(ratingMigration.includes("'reviews'"));
 assert.match(ratingMigration,/notification_delivery_preferences_v3_categories_check/);
 assert.match(worker,/TTL:604800/);
 assert.ok(sw.includes('request-admin')&&sw.includes('moderation_appeals')&&sw.includes('account_requests'));
 assert.ok(sw.includes('#loyalty')&&sw.includes('#my-groups')&&sw.includes('#merchant05'));
});

test('app origins cannot cross-register or read another app role',()=>{
 assert.match(migration,/push_role_origin_allowed_v1/);
 assert.match(migration,/push_role_member_allowed_v1/);
 assert.match(migration,/substring\(n\.event_key from '\^request:/);
 assert.match(migration,/where endpoint=p_endpoint and user_id=uid and app_role=p_role/);
 assert.match(migration,/v_record_id:=new\.business_id::text/);
 assert.match(migration,/elnargis\.pages\.dev/);
 assert.match(migration,/nargis-business\.pages\.dev/);
 assert.match(migration,/nargis-admin\.pages\.dev/);
 assert.match(migration,/notification_delivery_preferences_v3_update[\s\S]*push_role_origin_allowed_v1/);
 assert.match(migration,/alter policy smart_notice_mark_v1[\s\S]*push_role_origin_allowed_v1/);
 assert.match(migration,/notification_unread_count_v3[\s\S]*security definer[\s\S]*n\.target_area_id/);
});

test('device registration is verified and stale account endpoints can be revoked',()=>{
 assert.match(migration,/push_registration_status_v1/);
 assert.match(migration,/delete from nargis_growth_private\.push_subscriptions_v1 where endpoint=p_endpoint/);
 assert.match(runtime,/pushEndpointKeyV1/);
 assert.match(runtime,/reconcilePushOwnerV1/);
 assert.match(runtime,/window\.addEventListener\('online'/);
});

test('sign-out tries server-side subscription removal before local unsubscribe',()=>{
 const start=runtime.indexOf('window.nargisDisablePush=async function');
 const end=runtime.indexOf("window.addEventListener('nargis-auth-changed'",start);
 const disable=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.ok(disable.indexOf('sub.unsubscribe()')<disable.indexOf("api.rpc('push_register_v1'"));
 assert.match(disable,/pushIdentityClearV1\(\)/);
 assert.match(disable,/localDetached/);
});
