const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const resident=fs.readFileSync('src/resident-home-workspace.jsx','utf8');
const residentRoutes=fs.readFileSync('src/resident-routes.jsx','utf8');
const adminRoutes=fs.readFileSync('src/control-routes.jsx','utf8');
const adminHome=fs.readFileSync('src/control-home-workspace.jsx','utf8');
const roleGuard=fs.readFileSync('scripts/n29-roles.js','utf8');
const runtime=fs.readFileSync('reference-ui.js','utf8');
const migration=fs.readFileSync('supabase/migrations/20261224210000_nargis_important_places_admin_v1.sql','utf8');
const ui=fs.readFileSync('src/important-places.jsx','utf8');

test('resident home links to important places next to community request entry',()=>{
 assert.match(resident,/community-important-places[^]*href="#important-places"/);
 assert.match(resident,/أماكن تهمك/);
 assert.match(residentRoutes,/routeHash==='#important-places'/);
});
test('important places admin is exposed only in the control route and protected route allowlist',()=>{
 assert.match(adminRoutes,/routeHash==='#important-places-admin'/);
 assert.match(adminHome,/#important-places-admin/);
 assert.match(roleGuard,/'important-places-admin'/);
 assert.match(runtime,/important_places_admin_feed_v1/);
 assert.match(runtime,/important_place_save_v2/);
});
test('public API returns active places only and admin mutation is validated',()=>{
 assert.match(runtime,/is_active:'eq\.true'/);
 assert.match(runtime,/public:true,signal/);
 assert.match(fs.readFileSync('backend.js','utf8'),/publicReadTables=new Set\(\['important_places'/);
 assert.match(runtime,/place\.category/);
 assert.match(runtime,/place\.schedule/);
 assert.match(migration,/important_places_public_read_v1/);
 assert.match(migration,/using \(is_active = true\)/);
});
test('database requires admin membership for place management and preserves schedules/images',()=>{
 assert.match(migration,/admin membership required/);
 assert.match(migration,/important_places_admin_feed_v1/);
 assert.match(migration,/important_place_save_v1/);
 assert.match(migration,/jsonb_typeof\(schedule\) = 'array'/);
 assert.match(migration,/image_data_url/);
 assert.match(migration,/p_image_data_url in \('','__REMOVE_IMAGE__'\)/,'empty image input must normalize to removal rather than violate the image constraint');
});
test('admin feed uses the protected membership-checking RPC without direct admin_members reads',()=>{
 const start=runtime.indexOf('window.nargisImportantPlacesAdminFeed=async function');
 const end=runtime.indexOf('window.nargisImportantPlaceSave=async function',start);
 const feed=runtime.slice(start,end);
 const backend=fs.readFileSync('backend.js','utf8');
 assert.ok(start>=0&&end>start,'admin feed function must exist');
 assert.equal(feed.includes("api.rest('admin_members'"),false,'admin feed must not read protected membership table directly');
 assert.ok(feed.includes("api.rpc('important_places_admin_feed_v1'"),'feed must rely on the protected membership-checking RPC');
 assert.ok(feed.includes("'42501'"),'non-admin database rejection must map to unauthorized state');
 assert.ok(backend.includes("function nargisIsReadOnlyRpc(name){return ['important_places_admin_feed_v1'"),'feed RPC must be treated as a cancellable read');
});

test('admin UI supports image compression and recurring visit schedule',()=>{
 assert.match(ui,/compressImage/);
 assert.match(ui,/image\/jpeg,image\/png,image\/webp/);
 assert.match(ui,/جدول المرور أو المواعيد المتغيرة/);
 assert.match(ui,/إضافة موعد/);
 assert.match(ui,/image_data_url:row\.has_image&&image_data_url===null\?null/,'failed image preview must preserve the existing image');
});

test('resident important places opens a dedicated screen per category and keeps results off the category landing screen',()=>{
 assert.doesNotMatch(ui,/nargisOpenDirectory|openSmartSearch/,'important places must never navigate into the merchant directory');
 assert.match(ui,/selectedCategory===null\?/,'the landing screen must be distinct from a selected category screen');
 assert.match(ui,/onClick=\{\(\)=>openCategory\(id\)\}/,'each category card must open its own screen');
 assert.match(ui,/const backToCategories=\(\)=>\{setSelectedCategory\(null\)/,'category screen must provide working back navigation');
 assert.match(ui,/selectedCategory==='mall'\?\<MallRecommendations/,'malls must retain their dedicated recommendations feed');
 assert.match(ui,/rows\.filter\(r=>r\.category!=='mall'&&\(selectedCategory==='all'\|\|r\.category===selectedCategory\)/,'ordinary category screens must show only matching approved places; malls remain separate');
 assert.match(ui,/setSubmittedQuery\(query\.trim\(\)\)/,'search must apply inside the selected category');
 assert.match(ui,/إدارة النرجس ضمن التصنيف ده/,'category screen must clarify that entries are admin-approved');
});

test('saving a place normalizes the admin row and preserves its image for immediate follow-up edits',async()=>{
 const {compactImportantPlaceAdminRow}=await import('../src/important-place-admin-utils.js');
 const image='data:image/webp;base64,AA==';
 const saved={id:'place-1',name:'صيدلية تجريبية',image_data_url:image,is_active:true};
 const compact=compactImportantPlaceAdminRow(saved);
 assert.equal(compact.has_image,true,'saved image must remain discoverable after save');
 assert.equal(Object.hasOwn(compact,'image_data_url'),false,'large image data must not be retained in the admin list');
 assert.equal(compact.id,saved.id);
 const withoutImage=compactImportantPlaceAdminRow({...saved,image_data_url:null});
 assert.equal(withoutImage.has_image,false,'places without images must remain marked as image-free');
 const adminUi=fs.readFileSync('src/important-places.jsx','utf8');
 assert.match(adminUi,/const compact=compactImportantPlaceAdminRow\(saved\);setRows\(old=>\[compact,/,'normal save must normalize rows before storing them');
 assert.match(adminUi,/row\.has_image\?await window\.nargisImportantPlaceImage\(row\.id\)/,'the next edit must reload the saved image based on the normalized flag');
});

test('editing a place keeps its stored image when preview retrieval fails and removes it only on explicit request',async()=>{
 const {compactImportantPlaceAdminRow}=await import('../src/important-place-admin-utils.js');
 const migration=fs.readFileSync('supabase/migrations/20261224210000_nargis_important_places_admin_v1.sql','utf8');
 const adminUi=fs.readFileSync('src/important-places.jsx','utf8');
 const existing={id:'place-2',has_image:true,image_data_url:null};
 const compact=compactImportantPlaceAdminRow(existing);
 assert.equal(compact.has_image,true,'missing image payload must not erase the existing image flag');
 assert.match(adminUi,/image_data_url:row\.has_image&&image_data_url===null\?null/,'failed preview retrieval must send null, not an empty removal value');
 assert.match(migration,/when p_image_data_url is null then image_data_url/,'null image input during update must preserve the database image');
 assert.match(migration,/when p_image_data_url in \('','__REMOVE_IMAGE__'\) then null/,'only an explicit empty/removal sentinel may delete the image');
});


test('admin important places starts with category tiles and scopes the list and add action to the selected category',()=>{
 assert.match(ui,/selectedCategory===null\?<section className="important-place-admin-categories"/,'admin landing must show category navigation, not a flat places list');
 assert.match(ui,/categories\.map\(\(\[id,label,icon\]\)=>\{const count=rows\.filter\(row=>row\.category===id\)\.length/,'each category tile must show its real record count');
 assert.match(ui,/setForm\(\{\.\.\.blank\(\),category:selectedCategory\}\)/,'new places must inherit the category they are being added to');
 assert.match(ui,/const visible=rows\.filter\(r=>\(showInactive\|\|r\.is_active\)&&r\.category===selectedCategory\)/,'the category list must not leak records from other categories');
 assert.doesNotMatch(ui,/important-place-admin-toolbar/,'the old global add toolbar must not return');
});

test('admin place records open a dedicated details screen with edit and visibility actions',()=>{
 assert.match(ui,/onClick=\{\(\)=>setSelectedPlace\(row\)\}/,'clicking a record must open its own detail view');
 assert.match(ui,/function AdminPlaceDetails/);
 assert.match(ui,/onEdit=\{\(\)=>editRow\(selectedPlace\)\}/);
 assert.match(ui,/onToggle=\{\(\)=>toggleRow\(selectedPlace\)\}/);
 assert.match(ui,/important-place-admin-detail-card/);
 assert.match(ui,/جدول المرور أو المواعيد/);
 assert.match(ui,/window\.nargisImportantPlaceSave/,'existing save workflow must remain in use');
});

test('mall administration is nested in its own category and mall records have a dedicated detail view',()=>{
 assert.match(ui,/selectedCategory==='mall'\?<MallAdminPanel ready=\{ready\}\//);
 const mallAdmin=fs.readFileSync('src/mall-admin-panel.jsx','utf8');
 assert.match(mallAdmin,/selectedVenue\?<section className="mall-admin-detail"/);
 assert.match(mallAdmin,/setSelectedVenue\(row\)/);
 assert.match(mallAdmin,/إضافة مول/);
 assert.match(mallAdmin,/window\.nargisMallAdminSave/);
 assert.match(mallAdmin,/window\.nargisMallSuggestionDecision/);
});

test('important places use validated Google Maps links instead of coordinates',()=>{
 assert.match(runtime,/google_maps_url/);
 assert.match(runtime,/important_place_save_v2/);
 assert.match(runtime,/maps\\.app\\.goo\\.gl/);
 assert.doesNotMatch(runtime,/p_latitude:place\\.latitude/);
 assert.doesNotMatch(runtime,/p_longitude:place\\.longitude/);
 assert.match(ui,/رابط الموقع على Google Maps/);
 assert.doesNotMatch(ui,/خط العرض|خط الطول/);
});

test('Google Maps save RPC validates the link and keeps the existing admin-only write guard',()=>{
 const migration=fs.readFileSync('supabase/migrations/20270102090000_nargis_important_places_google_maps_v2.sql','utf8');
 assert.ok(migration.includes('add column if not exists google_maps_url'));
 assert.ok(migration.includes('require_active_session'));
 assert.ok(migration.includes('google_maps_url !~*'));
 assert.ok(runtime.includes('p_google_maps_url:mapsUrl||null'));
});
