'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=path=>fs.readFileSync(path,'utf8');
const form=read('n04.js');
const moderation=read('n07.js');
const controlHome=read('src/control-home-workspace.jsx');
const roles=read('scripts/n29-roles.js');
const intents=read('n13.js');
const migration=read('supabase/migrations/20261224200000_nargis_community_news_approval_v1.sql');
const workflow=read('.github/workflows/nargis-taxonomy-compliance.yml');

test('news submissions are proposals with a required source and optional reviewed image',()=>{
  assert.match(form,/const news=kind==='news'/);
  assert.match(form,/لن يظهر الخبر للناس إلا بعد اعتماده/);
  assert.match(form,/name='source' required minlength='3'/);
  assert.match(form,/d.source=d.source\?\.trim\(\)\|\|null/);
  assert.match(form,/source is required|مصدرًا واضحًا للخبر/);
  assert.match(form,/name='news_image' type='file' accept='image\/\*'/);
  assert.match(form,/إرسال الخبر للمراجعة/);
  assert.match(form,/ملاحظة الإدارة: \$\{esc\(p\.review_reason\)\}/);
  assert.match(form,/review_revision,review_reason/);
  assert.match(form,/اقتراح خبر/);
  assert.match(form,/الأخبار المعتمدة من إدارة النرجس فقط/);
  assert.match(form,/body=id\?\{\.\.\.d,status:adminNews\?'approved':'pending'\}:news\?\{\.\.\.d,status:adminNews\?'approved':'pending'\}:d/);
  assert.match(form,/compressPhoto\(imageFile\)/);
  assert.match(form,/post_id:id,image_b64,status:'pending'/);
});

test('public news feeds still show only approved posts',()=>{
  assert.match(form,/status:'eq\.approved'/);
  assert.match(form,/kind:'in\.\('\+types\.join\(','\)\+'\)'/);
});

test('admins get a dedicated news queue with revision-safe moderation and photo visibility',()=>{
  assert.match(moderation,/rawQuery==='news'/);
  assert.match(moderation,/params\.kind='eq\.news'/);
  assert.match(moderation,/#moderate\/community_posts\/pending\/0\/news/);
  assert.match(moderation,/review_revision/);
  assert.match(moderation,/photoDataURL\(photo\.image_b64\)/);
  assert.match(moderation,/#photo-review\/0\/pending/);
  assert.match(controlHome,/#moderate\/community_posts\/pending\/0\/news/);
  assert.match(controlHome,/#admin-news-create/);
  assert.match(moderation,/page==='admin-news-create'/);
  assert.match(roles,/'admin-news-create'/);
  assert.match(intents,/k==='admin-news-create'\)return p\.length===1/);
  assert.match(form,/adminNews/);
  assert.match(form,/adminNews\?'تم نشر الخبر الإداري، لكن تعذر إرفاق الصورة/);
  assert.match(form,/adminNews\?'إنشاء خبر إداري':'اقتراح خبر'/);
  assert.match(form,/adminNews\?'admin-center':'my-posts'/);
  assert.match(form,/مدة ظهور الخبر: '\+postLifetime16\(kind\)/);
  assert.match(form,/href='#admin-center'>‹ الإدارة/);
  assert.match(form,/status:adminNews\?'approved':'pending'/);
});

test('database forces member news inserts and edits back to pending without changing other post types',()=>{
  assert.match(migration,/tg_table_name = 'community_posts'[\s\S]*?new\.kind = 'news'[\s\S]*?new\.status := 'pending'/);
  assert.match(migration,/news source is required/);
  assert.match(migration,/old\.kind = 'news' and new\.kind is distinct from old\.kind/);
  assert.match(migration,/if new\.kind = 'news' then[\s\S]*?new\.status := 'pending'/);
  assert.match(migration,/kind = 'news'[\s\S]*?status = 'pending'/);
  assert.doesNotMatch(migration,/update public\.community_posts/i);
});

test('community photos are also held for review and the isolated PostgreSQL test runs in CI',()=>{
  assert.match(migration,/new\.status := case when new\.post_id is not null then 'pending' else 'approved' end/);
  assert.match(migration,/if new\.post_id is not null then[\s\S]*?new\.status := 'pending'/);
  assert.match(workflow,/tests\/sql\/community-news-approval-v1\.test\.sql/);
});
