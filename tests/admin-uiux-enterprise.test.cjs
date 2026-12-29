// Regression checks for the Admin-only presentation refactor.
// These checks protect the existing data and authorization boundaries while
// verifying that the new UI affordances remain attached to the same handlers.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const css=fs.readFileSync('src/control-experiences-v2.css','utf8');
const moderation=fs.readFileSync('n07.js','utf8');
const accounts=fs.readFileSync('n18.js','utf8');
const audit=fs.readFileSync('n06.js','utf8');
const reviewRules=fs.readFileSync('n14.js','utf8');
const dashboard=fs.readFileSync('src/control-home-workspace.jsx','utf8');

test('Admin visual system is scoped and reserves full-width safe navigation space',()=>{
  assert.match(css,/body\[data-app-role="control"\]/);
  assert.match(css,/body\[data-app-role="control"\] #nav\s*\{[\s\S]*?width:100%/);
  assert.match(css,/padding-bottom:calc\(112px \+ env\(safe-area-inset-bottom\)\)/);
  assert.match(css,/--admin-bg:#F8FAFC/);
  assert.match(css,/--admin-primary:#1D4ED8/);
  assert.match(css,/--admin-line:#E2E8F0/);
  assert.match(css,/flex-wrap:nowrap/);
  assert.match(css,/overflow-x:auto/);
  assert.match(css,/font-variant-numeric:tabular-nums/);
});

test('Moderation cards collapse details and collect required reasons in a contextual sheet',()=>{
  assert.match(moderation,/moderation-details07/);
  assert.match(moderation,/moderation-reason-sheet07/);
  assert.match(moderation,/data-pending-status|pendingStatus/);
  assert.match(moderation,/reviewReason14\(article,next\)/);
  assert.match(moderation,/write05\(table,\{status:next,review_reason:reason\}/);
  assert.match(moderation,/aria-busy/);
  assert.match(moderation,/تم حفظ قرار المراجعة/);
  assert.match(moderation,/review_revision:'eq.'\+row\.review_revision/);
  assert.match(reviewRules,/value\.length<5\|\|value\.length>500/);
});

test('Account and business action sheets keep the original control handlers',()=>{
  assert.match(accounts,/admin_accounts_control_v2/);
  assert.match(accounts,/nargis-superadmin-auth-control/);
  assert.match(accounts,/set_admin_role_v1/);
  assert.match(accounts,/admin_businesses_control_v1/);
  assert.match(accounts,/set_business_control_v1/);
  assert.match(accounts,/admin_control_audit_v1/);
  assert.match(accounts,/controlAuditStateLabel18/);
  assert.match(accounts,/account-action-sheet18/);
  assert.match(accounts,/business-action-sheet18/);
  assert.match(accounts,/aria-busy/);
  assert.ok(accounts.includes("business-action-sheet18').forEach"));
  assert.match(accounts,/data-close-account-actions/);
  assert.match(accounts,/account-action-group18/);
  assert.match(accounts,/account-scope-note18/);
  assert.match(accounts,/const controlLocked=r\.protected\|\|r\.is_super_admin\|\|r\.is_admin/);
});

test('Admin dashboard does not repeat the app logo or product name inside the page',()=>{
  assert.doesNotMatch(dashboard,/branding\.name|control-symbol\.webp/);
  assert.match(dashboard,/لوحة المراجعة/);
});

test('Moderation audit remains read-only and uses the existing audit source',()=>{
  assert.match(audit,/api\.rest\('moderation_audit',params\)/);
  assert.match(audit,/new_status='eq\.'\+filter/);
  assert.match(audit,/سجل تغييرات الحالة · للقراءة فقط/);
  assert.match(audit,/previous_status/);
  assert.match(audit,/new_status/);
  assert.match(audit,/dir="ltr"/);
});


test('Account action buttons use compact scoped sizing while preserving usable touch targets',()=>{
  assert.match(css,/account-card18__footer \.btn\{[\s\S]*?min-height:40px[\s\S]*?font-size:12px/);
  assert.match(css,/dialog\.account-action-sheet18 \.account-action18 \.btn[\s\S]*?min-height:40px/);
  assert.match(css,/@media\(max-width:420px\)[\s\S]*?account-card18__footer[\s\S]*?flex-direction:row/);
});

test('Business duplicates stay intact while moderation, counters, filters, and photo actions remain clear',()=>{
  const photos=fs.readFileSync('n09.js','utf8');
  const exactPhoto=fs.readFileSync('n15.js','utf8');
  assert.match(accounts,/businessControlRows18\(rows\.slice\(0,25\)\)/);
  assert.match(accounts,/account-duplicate-group18/);
  assert.match(accounts,/سجلات مستقلة بالاسم والبريد نفسيهما/);
  assert.match(accounts,/حالة النشر:/);
  assert.match(accounts,/adminPaused\?'resume':'pause'/);
  assert.match(css,/control-queue>strong\{[^}]*font-size:26px/);
  assert.match(css,/position:static!important;top:auto!important/);
  assert.match(photos,/approved:'اعتماد',rejected:'رفض',suspended:'إيقاف'/);
  assert.match(exactPhoto,/t==='entity_photos'\?\(\{approved:'اعتماد',rejected:'رفض',suspended:'إيقاف'\}/);
});


test('Admin RTL text keeps complete leading/trailing glyphs and wraps without collisions',()=>{
  assert.ok(css.includes('#main :is(h1,h2,h3,h4,p,li,dt,dd,label,legend,summary,.notice,.muted)'));
  assert.ok(css.includes('#main :is(.btn,button,a)'));
  for (const rule of ['text-indent:0;','overflow:visible;','overflow-wrap:anywhere;','line-height:1.55;','padding-inline:2px;','min-width:0;','max-width:100%;','line-height:1.45;','white-space:normal;']) {
    assert.ok(css.includes(rule), 'missing RTL text safety rule: ' + rule);
  }
});

test('Admin Arabic text remains readable in narrow layouts without clipping or forced single-line controls',()=>{
  assert.match(css,/body\[data-app-role="control"\] #main\s*\{[\s\S]*?direction:\s*rtl/);
  assert.match(css,/text-overflow:\s*clip/);
  assert.match(css,/white-space:\s*normal/);
  assert.match(css,/overflow-wrap:\s*anywhere/);
  assert.match(css,/@media \(max-width: 420px\)[\s\S]*?account-card18__identity\s*\{[\s\S]*?flex-wrap:\s*wrap/);
  assert.match(css,/account-card18__footer > \.btn\s*\{[\s\S]*?width:\s*100%/);
});
