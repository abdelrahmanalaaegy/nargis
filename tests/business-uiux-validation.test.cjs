const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('business form validates both steps and blocks silent submission', () => {
  const source = read('src/business-workspace.jsx');
  assert.match(source, /noValidate/);
  assert.match(source,/\[1,2,3,4\]\.reduce\(/);
  assert.match(source,/for\(let stepNumber=1;stepNumber<=4;stepNumber\+\+\)/);
  assert.match(source,/collectStepErrors\(stepNumber\)/);
  assert.match(source, /focusValidationError/);
  assert.match(source, /scrollIntoView\?\.\(\{behavior:'smooth',block:'center'\}\)/);
  assert.match(source, /business-validation-summary/);
  assert.match(source, /aria-invalid=/);
  assert.match(source, /business-field-error/);
});
test('business social links are named and forced to LTR', () => {
  const source = read('src/business-workspace.jsx');
  for (const name of ['facebook','instagram','tiktok','youtube','website','whatsapp_group']) assert.match(source, new RegExp('name="'+name+'"'));
  assert.equal((source.match(/dir="ltr"/g)||[]).length, 6);
});
test('business category selection is a compact searchable sheet', () => {
  const source = read('src/business-specialty-picker.jsx');
  assert.match(source, /business-category-sheet/);
  assert.match(source, /type="search"/);
  assert.match(source, /business-category-sheet-option/);
  assert.doesNotMatch(source, /business-category-guide-grid/);
});
test('business home is a concise activity launcher with direct activity entry', () => {
  const source = read('src/business-home-workspace.jsx');
  assert.match(source, /أهلاً بيك/);
  assert.match(source, /اختار نشاطك وكمّل شغلك من مكان واحد/);
  assert.match(source, /href=\{`#manage\/\$\{encodeURIComponent\(b\.id\)\}`\}/);
  assert.doesNotMatch(source, /encodeURIComponent\(target\)/);
  assert.match(source, /اسم مشابه لنشاط آخر/);
  assert.match(source, /merchant-home-business/);
  assert.match(source, /id:'paused'/);
  assert.match(source, /id:'deleted'/);
  assert.match(source, /إضافة أول نشاط/);
  assert.doesNotMatch(source, /التقييمات والجودة|حذف النشاط نهائيًا|إدارة النسخة الأساسية|تحتاج متابعة/);
  assert.doesNotMatch(source, /merchant-stats|merchant-compliance/);
});

test('activity management is organized into four clear tabs and sensitive actions live in settings', () => {
  const source = read('src/business-workspace.jsx');
  assert.match(source, /business-activity-tabs/);
  for (const key of ['overview','products','offers','settings']) assert.match(source, new RegExp("\\['"+key+"'"));
  assert.match(source, /activeTab==='settings'&&<section className="business-settings-panel"/);
  assert.match(source, /حذف النشاط نهائيًا/);
  assert.match(source, /permanentDeleteName\.trim\(\)!==String\(data\.business\?\.name\|\|''\)/);
  assert.match(source, /activeTab==='overview'&&!deleted&&data\.business\?\.status==='approved'/);
  assert.match(source, /التقييمات والجودة/);
  assert.match(source, /settingsView==='main'/);
  assert.match(source, /settingsView==='visibility'/);
  assert.match(source, /settingsView==='delete'/);
  assert.doesNotMatch(source, /nargisBusinessQualityFeed|business-quality-summary|جودة بيانات النشاط/);
  assert.match(source, /nargisBusinessMetrics/);
  assert.match(source, /مشاهدات النشاط/);
  assert.match(source, /فتح المنتجات/);
  assert.match(source, /ضغطات التواصل/);
  assert.match(source, /آخر 30 يومًا/);
  assert.match(source, /setActiveTab\('overview'\);[\s\S]*?setSettingsView\('main'\);[\s\S]*?\},\[businessId,mode\]\)/);
  assert.match(source, /التقييمات والجودة/);
  assert.match(source, /ظهور النشاط/);
  assert.match(source, /حذف النشاط نهائيًا/);
  assert.doesNotMatch(source, /لا توجد إحصائيات موثوقة متاحة حاليًا/);
  assert.doesNotMatch(source, /إدارة النشاط/);
  assert.doesNotMatch(source, /merchant-danger-zone/);
});
test('business tools avoid duplicate status and product shortcuts and open loyalty and group-buy forms on dedicated screens',()=>{
  const business=read('src/business-workspace.jsx');
  const merchant=read('n05.js');
  const tools=business.slice(business.indexOf('aria-label="أدوات النشاط"'),business.indexOf('aria-label="أدوات النشاط"')+1100);
  assert.doesNotMatch(tools,/الحالة والمواعيد|#business-life/);
  assert.ok(!tools.includes('<span>المنتجات</span>')&&!tools.includes('#catalog-tools'));
  assert.match(tools,/طلبات الجيران/);
  assert.match(tools,/التوثيق والولاء/);
  assert.ok(merchant.includes('href="#merchant-program/loyalty_programs/${id}"'));
  assert.ok(merchant.includes('href="#merchant-program/group_campaigns/${id}"'));
  assert.match(merchant,/async function merchantProgram05/);
  assert.match(merchant,/id="merchant-loyalty-form"/);
  assert.match(merchant,/id="merchant-group-form"/);
  assert.match(merchant,/bindForm05\('merchant-loyalty-form','loyalty_programs'/);
  assert.match(merchant,/bindForm05\('merchant-group-form','group_campaigns'/);
  assert.doesNotMatch(merchant.slice(merchant.indexOf('async function merchant05'),merchant.indexOf('async function merchantProgram05')),/id="loyalty-form"|id="group-form"/);
});
test('saving a new product keeps the form ready for the next product and preserves photo editing', () => {
  const source = read('src/business-workspace.jsx');
  const formStart = source.indexOf('export function BusinessForm');
  const managerStart = source.indexOf('export function BusinessManage');
  const formSource = source.slice(formStart, managerStart);
  const managerSource = source.slice(managerStart);
  assert.doesNotMatch(formSource, /const \[savedItemId,setSavedItemId\]/);
  assert.match(managerSource, /const \[savedItemId,setSavedItemId\]=useState\(''\)/);
  assert.match(managerSource, /const \[savedItemStatus,setSavedItemStatus\]=useState\(''\)/);
  assert.match(source, /!itemId&&type==='catalog_items'/);
  assert.match(source, /setSavedItemId\(saved\?\.id\|\|''\)/);
  assert.match(source, /setItem\(\{name:'',title:'',kind:'product'/);
  assert.match(source, /أضف المنتج التالي مباشرة/);
  assert.match(source, /productPhotoFile/);
  assert.match(source, /prepareSquareListingPhoto\(productPhotoFile\)/);
  assert.match(source, /nargisSaveBusinessItem\(type,businessId,itemId,item,preparedPhoto\?\{image:preparedPhoto\}:\{\}\)/);
  assert.doesNotMatch(source, /ListingPhotoEditor key=\{\'saved-\'\+savedItemId\}/);
});
test('activity tabs and controls retain spacing on narrow screens', () => {
  const css = read('src/merchant-redesign.css');
  assert.match(css, /\.business-activity-tabs/);
  assert.match(css, /gap:12px/);
  assert.match(css, /@media\(max-width:420px\)/);
  assert.match(css, /overflow-wrap:anywhere/);
  assert.match(css, /merchant-home-business/);
  assert.match(css, /business-settings-detail/);
  assert.doesNotMatch(css, /business-quality-summary|business-quality-retry/);
});


test('activity primary actions stay equal-width and aligned across mobile breakpoints', () => {
  const css = read('src/merchant-redesign.css');
  const layout = css.slice(css.lastIndexOf('/* Activity CTA alignment:'));
  assert.match(layout, /\.business-manage-actions\s*\{[\s\S]*?display:grid;[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(layout, /\.business-manage-actions\s*>\s*a\.btn\s*\{[\s\S]*?width:100% !important;[\s\S]*?min-height:48px;[\s\S]*?text-align:center;/);
  assert.match(layout, /@media\(max-width:420px\)\s*\{[\s\S]*?grid-template-columns:minmax\(0,1fr\);[\s\S]*?\.business-manage-actions\s*>\s*a\.btn\s*\{[\s\S]*?width:100% !important;[\s\S]*?max-width:none !important;/);
});

test('mobile visual test scopes Supabase traffic tracking across business management assertions', () => {
  const source = read('tests/browser/human-readable-ui.mobile.cjs');
  const declaration = source.indexOf("const supabaseTraffic = { requests: [], blockedWrites: [], forbiddenHosts: [] };");
  const businessBranch = source.indexOf("if (role === 'business')");
  assert.ok(declaration >= 0 && declaration < businessBranch, 'traffic tracker must be declared before the business-only branch');
  assert.match(source, /supabaseTraffic\.requests\.some\(item => item\.method === 'GET' && item\.path === '\/rest\/v1\/offers'\)/);
});


test('product and offer form headers use the approved light surface without decorative gradients', () => {
  const css = read('src/merchant-redesign.css');
  const start = css.lastIndexOf('/* Keep product and offer form headers aligned');
  assert.ok(start >= 0, 'scoped form-header override must exist');
  const rules = css.slice(start);
  assert.match(rules, /:is\(\.business-form-page,\.business-manage-page\) \.business-form-heading\s*\{[\s\S]*?background:#fff !important;[\s\S]*?background-image:none !important;/);
  assert.match(rules, /\.business-form-heading::before,[\s\S]*?\.business-form-heading::after\s*\{[\s\S]*?content:none !important;/);
  assert.match(rules, /\.business-form-heading h1\s*\{[\s\S]*?color:var\(--merchant-ink\);/);
});


test('activity header exposes one primary action and a visually secondary offer action', () => {
  const css = read('src/merchant-redesign.css');
  const start = css.lastIndexOf('/* The activity header has one primary action');
  assert.ok(start >= 0, 'secondary offer action override must exist');
  const rules = css.slice(start);
  assert.match(rules, /a\.business-offer-cta\s*\{[\s\S]*?background:#fff !important;[\s\S]*?border:1px solid var\(--merchant-orange\) !important;[\s\S]*?color:var\(--merchant-orange-deep\) !important;/);
});
