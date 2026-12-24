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
 assert.match(runtime,/important_place_save_v1/);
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
test('admin UI supports image compression and recurring visit schedule',()=>{
 assert.match(ui,/compressImage/);
 assert.match(ui,/image\/jpeg,image\/png,image\/webp/);
 assert.match(ui,/جدول المرور أو المواعيد المتغيرة/);
 assert.match(ui,/إضافة موعد/);
 assert.match(ui,/image_data_url:row\.has_image&&image_data_url===null\?null/,'failed image preview must preserve the existing image');
});
