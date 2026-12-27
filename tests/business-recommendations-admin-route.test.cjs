const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const places=fs.readFileSync('src/important-places.jsx','utf8');
const routes=fs.readFileSync('src/control-routes.jsx','utf8');
const home=fs.readFileSync('src/control-home-workspace.jsx','utf8');
const roleGuard=fs.readFileSync('scripts/n29-roles.js','utf8');
const page=fs.readFileSync('src/business-recommendations-admin.jsx','utf8');
const panel=fs.readFileSync('src/business-recommendation-admin-panel.jsx','utf8');
const runtime=fs.readFileSync('reference-ui.js','utf8');

test('activity relations are removed from Important Places and have a dedicated admin route',()=>{
  assert.doesNotMatch(places,/BusinessRecommendationAdminPanel|business-recommendation-admin-panel/);
  assert.match(routes,/routeHash==='#business-recommendations-admin'/);
  assert.match(routes,/import\('\.\/business-recommendations-admin\.jsx'\)/);
  assert.match(home,/#business-recommendations-admin/);
  assert.match(home,/علاقات الأنشطة والترشيحات/);
  assert.match(roleGuard,/'business-recommendations-admin'/);
  assert.match(page,/<h1>علاقات الأنشطة والترشيحات الذكية<\/h1>/);
  assert.match(page,/BusinessRecommendationAdminPanel ready=\{ready\}/);
});

test('standalone relations page preserves manual relation management and existing backend RPCs',()=>{
  assert.match(panel,/nargisBusinessRecommendationAdminFeed/);
  assert.match(panel,/nargisBusinessRecommendationAdminSave/);
  assert.match(panel,/نشاط مشابه/);
  assert.match(panel,/خدمة مكملة/);
  assert.match(panel,/تفعيل العلاقة في الترشيحات/);
  assert.match(runtime,/business_recommendation_admin_feed_v1/);
  assert.match(runtime,/business_recommendation_admin_save_v1/);
});
