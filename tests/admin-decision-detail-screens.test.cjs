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

test('decision APIs and mandatory audit reasons remain intact',()=>{
  assert.match(taxonomy,/nargisTaxonomyReviewDecision/);
  assert.match(taxonomy,/سبب القرار — مطلوب للتوثيق/);
  assert.match(taxonomy,/expected_revision:selected\.review_revision/);
  assert.match(archive,/nargisAdminCatalogArchiveDecision/);
  assert.match(archive,/سبب الأرشفة — مطلوب للتوثيق/);
  assert.match(archive,/سبب الاستعادة — مطلوب للتوثيق/);
  assert.match(archive,/expected_revision:selected\.review_revision/);
});
