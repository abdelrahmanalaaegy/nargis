const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => readFileSync(path.join(__dirname, '..', file), 'utf8');

test('moderation and account audit screens never render internal UUID fields', () => {
  const moderation = read('n06.js');
  const control = read('n18.js');
  const requests = read('n14.js');
  const sections = read('src/admin-sections.jsx');

  assert.doesNotMatch(moderation, /esc\(r\.entity_id\)|esc\(r\.actor_id\)|معرّف العنصر|المنفذ:/);
  assert.doesNotMatch(control, /esc\(r\.target_id\)|dir=["']ltr["'][^>]*>\$\{esc\(r\.target_id\)/);
  assert.doesNotMatch(requests, /معرف مقدم الطلب|معرف المحتوى|JSON\.stringify\(data/);
  assert.doesNotMatch(sections, /row\.actor_id\}\}|row\.section_id\}\}|slice\(0,\s*8\)/);
});

test('resident, business, and admin labels use real content types', () => {
  const notices = read('n13.js');
  const review = read('n07.js');
  const business = read('src/business-workspace.jsx');
  const broadcast = read('src/broadcast-admin.jsx');
  const taxonomy = read('src/taxonomy-review.jsx');
  const ads = read('src/smart-ads-studio.jsx');
  const serviceWorker = read('sw.js');
  const controlAudit = read('n18.js');

  assert.doesNotMatch(notices, /العنصر غير متاح حاليًا|تحديث ['"]\s*\+\s*items\.length\s*\+\s*['"] عنصر/);
  assert.match(notices, /noticeLabels13\[r\.entity_type\]/);
  assert.doesNotMatch(review, /تفاصيل العنصر|تأكيد تغيير حالة العنصر/);
  assert.doesNotMatch(business, /تعديل عنصر|نوع العنصر|عناصر مرتبطة بهذا النشاط/);
  assert.doesNotMatch(broadcast, /Web Push|اختر العنصر المرتبط|اختر العنصر</);
  assert.doesNotMatch(taxonomy, /row\.business_id/);
});

test('account export is readable Arabic text and omits internal IDs', () => {
  const source = read('n14.js');
  assert.match(source, /text\/plain;charset=utf-8/);
  assert.match(source, /بياناتي-النرجس\.txt/);
  assert.doesNotMatch(source, /application\/json|nargis-my-data\.json|JSON\.stringify\(data/);
});

test('shared display sanitizer removes UUIDs and preserves normal Arabic text', () => {
  const source = read('backend.js');
  const start = source.indexOf('function nargisSafeUiText');
  const end = source.indexOf('function nargisClearRequestMaps', start);
  assert.ok(start >= 0 && end > start, 'display sanitizer must exist');
  const fn = source.slice(start, end);
  const safeText = vm.runInNewContext(fn + '; nargisSafeUiText');
  assert.equal(safeText('account · 6637a4e1-1234-4abc-9abc-123456789abc'), '');
  assert.equal(safeText('UUID'), '');
  assert.equal(safeText('نشاط النرجس 1'), 'نشاط النرجس 1');
});

test('comprehensive control history is human-readable and never serializes audit payloads', () => {
  const source = read('n18.js');
  assert.match(source, /admin_grant:'منح صلاحية مدير لـ'/);
  assert.match(source, /'المنفذ غير مسجل'/);
  assert.match(source, /'سجل قديم، تفاصيله غير كاملة'/);
  assert.match(source, /admin_role:'صلاحيات'/);
  assert.equal(source.includes('JSON.stringify(r.before_state'), false);
  assert.equal(source.includes('JSON.stringify(r.after_state'), false);
  assert.equal(source.includes('<summary>before</summary>'), false);
  assert.equal(source.includes('<summary>after</summary>'), false);
});
