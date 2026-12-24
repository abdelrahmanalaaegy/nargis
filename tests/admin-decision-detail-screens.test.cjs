const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const taxonomy=fs.readFileSync('src/taxonomy-review.jsx','utf8');
const archive=fs.readFileSync('src/admin-catalog-archive.jsx','utf8');
const routes=fs.readFileSync('src/control-routes.jsx','utf8');
const taxonomyCss=fs.readFileSync('src/taxonomy-review.css','utf8');
const archiveCss=fs.readFileSync('src/admin-catalog-archive.css','utf8');

test('taxonomy list opens an independent activity decision route and preserves filters',()=>{
  assert.match(taxonomy,/window\.location\.hash='#taxonomy\/item\/'/);
  assert.match(taxonomy,/href=\{\s*'#taxonomy\/list\/'\s*\+/);
  assert.match(taxonomy,/detailId&&<section className="taxonomy-review-detail"/);
  assert.match(taxonomy,/!detailId&&<section className="taxonomy-review-list"/);
  assert.match(taxonomy,/taxonomy-review-workspace.*detail-only/);
  assert.match(taxonomyCss,/taxonomy-review-workspace\.detail-only/);
});

test('archive list opens an independent product decision route and preserves filters',()=>{
  assert.match(archive,/window\.location\.hash='#catalog-archive\/item\/'/);
  assert.match(archive,/href=\{\s*'#catalog-archive\/list\/'\s*\+/);
  assert.match(archive,/detailId&&<section className="admin-catalog-archive-detail"/);
  assert.match(archive,/!detailId&&<section className="admin-catalog-archive-list"/);
  assert.match(archive,/admin-catalog-archive-layout.*detail-only/);
  assert.match(archiveCss,/admin-catalog-archive-layout\.detail-only/);
});

test('control router recognizes both list and item detail routes',()=>{
  assert.match(routes,/routeHash\.startsWith\('#taxonomy\/'\)/);
  assert.match(routes,/routeHash\.startsWith\('#catalog-archive\/'\)/);
  assert.match(routes,/routeHash\}\s*<TaxonomyReview ready=\{legacyReady\} routeHash=\{routeHash\}/);
  assert.match(routes,/routeHash\}\s*<AdminCatalogArchive ready=\{legacyReady\} routeHash=\{routeHash\}/);
});

test('manual activity taxonomy editor uses secured category options and an audited revision-safe update',()=>{\n  const ui=fs.readFileSync('src/taxonomy-review.jsx','utf8');\n  const runtime=fs.readFileSync('reference-ui.js','utf8');\n  const migration=fs.readFileSync('supabase/migrations/20261224190000_nargis_admin_taxonomy_manual_change_v1.sql','utf8');\n  assert.match(ui,/تغيير القسم والتخصص/);\n  assert.match(ui,/taxonomyOptions\\.specialties\\.filter/);\n  assert.match(ui,/nargisTaxonomyManualUpdate/);\n  assert.match(runtime,/admin_taxonomy_options_v1/);\n  assert.match(runtime,/admin_business_taxonomy_manual_update_v1/);\n  assert.match(migration,/nargis_private\\.business_taxonomy_admin_change_audit/);\n  assert.match(migration,/FOR UPDATE/);\n  assert.match(migration,/v_queue\\.snapshot_revision<>p_expected_revision/);\n  assert.match(migration,/GRANT EXECUTE ON FUNCTION public\\.admin_business_taxonomy_manual_update_v1/);\n});\n\ntest('decision APIs and mandatory audit reasons remain intact',()=>{
  assert.match(taxonomy,/nargisTaxonomyReviewDecision/);
  assert.match(taxonomy,/سبب القرار — مطلوب للتوثيق/);
  assert.match(taxonomy,/expected_revision:selected\.review_revision/);
  assert.match(archive,/nargisAdminCatalogArchiveDecision/);
  assert.match(archive,/سبب الأرشفة — مطلوب للتوثيق/);
  assert.match(archive,/سبب الاستعادة — مطلوب للتوثيق/);
  assert.match(archive,/expected_revision:selected\.review_revision/);
});
