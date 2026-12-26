'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const source=fs.readFileSync('n13.js','utf8');
const start=source.indexOf('async function notices13(');
const end=source.indexOf('async function taxonomy13(',start);
assert.ok(start>=0&&end>start,'real notifications route exists');
const route=source.slice(start,end);

test('notification inbox exposes real device and category preference controls',()=>{
 for(const required of ['notice-settings13','data-notice-category','notice-push-enable13','nargisNoticePreferencesSave','nargisEnablePush','push_enabled','reviews','التقييمات والردود']){
  assert.ok(route.includes(required),required);
 }
});

test('notification inbox keeps personalized and account notifications visible',()=>{
 for(const required of ['window.nargisSmartInbox(u,false,sp*50)','window.nargisRoleTasksV51(u)','account_notices','رسائل النرجس','تحتاج إجراءك','مقروء','غير مقروء','data-smart-read','data-read13']){
  assert.ok(route.includes(required),required);
 }
});

test('notification inbox copy describes relevant updates, not preference selection',()=>{
 assert.match(route,/كل التحديثات اللي تهمك وتخص حسابك ونشاطك في النرجس/);
 assert.match(route,/السماح بإرسال الإشعارات إلى أجهزتك/);
 assert.match(route,/تحميل إشعارات أقدم/);
 assert.match(route,/الإشعارات الأحدث/);
 assert.doesNotMatch(route,/اختر تنبيهات العروض|التخصصات \(بدون اختيار/);
});
