'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const inbox=fs.readFileSync('n13.js','utf8');
const start=inbox.indexOf('async function notices13(');
const end=inbox.indexOf('async function taxonomy13(',start);
assert.ok(start>=0&&end>start,'real notifications route exists');
const route=inbox.slice(start,end);
const shell=fs.readFileSync('reference-ui.js','utf8');
const account=fs.readFileSync('n02.js','utf8');
const styles=fs.readFileSync('style.css','utf8');
const migration=fs.readFileSync('supabase/migrations/20261226180000_nargis_notification_center_compact_v1.sql','utf8');

test('notification center removes category preferences and keeps only device permission state',()=>{
 assert.doesNotMatch(route,/data-notice-category|notice-pref-list13|حفظ التفضيلات|اختار أنواع التنبيهات/);
 assert.doesNotMatch(route,/كل التحديثات اللي تهمك وتخص حسابك ونشاطك في النرجس|الإشعارات مفعّلة على هذا الجهاز/);
 assert.match(route,/const permission=pushStatus==='on'\?'':/);
 assert.match(route,/الإشعارات غير مفعّلة على هذا الجهاز/);
 assert.match(route,/notification_unread_count_v3/);
 assert.match(route,/منذ '\+minutes\+' دقيقة/);
 assert.match(shell,/return \{role,push_status:deviceStatus\}/);
 assert.doesNotMatch(shell,/deliveryPrefs\)\&\&deliveryPrefs\[0\]\?\.push_enabled===false/);
 const reconcile=shell.slice(shell.indexOf('async function reconcilePushOwnerV1'),shell.indexOf("window.addEventListener('nargis-auth-changed'"));
 assert.doesNotMatch(reconcile,/notification_delivery_preferences_v3|push_enabled/);
});

test('all notification cards are compact, keyboard-accessible full-card actions',()=>{
 for(const required of ['notice-card13','data-notice-kind','data-notice-id','data-notice-destination','nargisSmartNoticeOpen','data-notice-mark-all','mark_all_smart_notices_read_v1']){
  assert.ok(route.includes(required),required);
 }
 assert.doesNotMatch(route,/عرض التفاصيل|تمت القراءة|data-smart-read|data-read13/);
 assert.match(styles,/\.notice-card13:focus-visible/);
 assert.match(styles,/\.notice-list13\{display:grid;gap:8px\}/);
 assert.match(styles,/\.notice-center-head13\{display:grid;gap:4px;padding:0\}/);
 assert.match(styles,/data-app-role="business".*#EA580C/s);
 assert.match(styles,/data-app-role="control".*#1D4ED8/s);
});

test('notification destinations are opened only after a successful read receipt',()=>{
 assert.match(route,/safeLegacyNoticeDestination13\(rawDestination,role\)/);
 assert.match(route,/if\(!\(await window\.nargisSmartNoticeOpen\(id\)\)\)/);
 assert.match(route,/if\(destination&&destination!=='#notices'\)location\.hash=destination/);
 assert.match(route,/location\.hash='#notices\/'\+page12\(raw\)\+'\?'/);
 assert.match(route,/else if\(current\(v\)\)route\(\)/);
});

test('resident and business account menus point to the inbox; admin menu has the same entry',()=>{
 assert.equal((account.match(/<a href="#notices">الإشعارات/g)||[]).length,3);
});

test('bulk read and device permission are wired without changing recipient targeting',()=>{
 assert.match(route,/mark_all_smart_notices_read_v1/);
 assert.match(migration,/n\.recipient_id=auth\.uid\(\)\s+and n\.app_role=p_role/);
 assert.match(migration,/push_role_origin_allowed_v1\(p_role\)/);
 assert.match(migration,/target_area_id is null or p_role='control'/);
 assert.match(migration,/entity_type in \('reply_received','community_posts','reports'\)/);
 assert.match(migration,/entity_type in \('businesses','catalog_items','offers','business_verifications'/);
 assert.match(migration,/return coalesce\(smart_affected,0\)\+coalesce\(account_affected,0\);\s+end \$\$;/);
 assert.match(migration,/from nargis_growth_private\.push_subscriptions_v1 s\s+where s\.user_id=new\.recipient_id and s\.app_role=target_role/);
 assert.doesNotMatch(migration,/coalesce\(p\.push_enabled,true\)|target_category=any\(coalesce\(p\.muted_categories/);
});
