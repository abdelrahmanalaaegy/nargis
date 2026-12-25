'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const migration=fs.readFileSync('supabase/migrations/20261221010000_nargis_activity_taxonomy_and_compliance_v1.sql','utf8');
const home=fs.readFileSync('src/resident-catalog-shared.jsx','utf8');
const legacyCategories=fs.readFileSync('app.js','utf8');
const residentHome=fs.readFileSync('src/resident-home-workspace.jsx','utf8');
const residentDirectory=fs.readFileSync('src/resident-directory-workspace.jsx','utf8');
const merchantHome=fs.readFileSync('src/business-home-workspace.jsx','utf8');
const merchantForm=fs.readFileSync('src/business-workspace.jsx','utf8');
const reference=fs.readFileSync('reference-ui.js','utf8');
const homeCss=fs.readFileSync('src/resident-home.css','utf8');
const discoveryCss=fs.readFileSync('src/resident-discovery-v2.css','utf8');
const merchantCss=fs.readFileSync('src/business-experiences-v2.css','utf8');

test('Egyptian Arabic taxonomy retains stable IDs and covers every business directory section',()=>{
 for(const id of ['beauty','car_services','delivery','education','food','games','grocery','health','home_services','homebiz','services','shops']){
  assert.match(migration,new RegExp("WHEN '"+id+"' THEN '"));
  assert.match(home,new RegExp("\\['"+id+"',"));
 }
 assert.match(migration,/UPDATE public\.business_subcategories/);
 assert.match(migration,/INSERT INTO public\.business_subcategories/);
 assert.doesNotMatch(migration,/DELETE FROM public\.(businesses|business_subcategories|categories)/);
});

test('oldest non-deleted activity keeps a duplicate name and only the owner sees correction issues',()=>{
 assert.match(migration,/row_number\(\) OVER \([\s\S]*?ORDER BY b\.created_at ASC,b\.id ASC/);
 assert.match(migration,/c\.duplicate_rank>1 THEN 'duplicate_name'/);
 assert.match(migration,/FROM public\.businesses b\s+WHERE b\.deleted_at IS NULL/);
 assert.match(migration,/oldest non-deleted activity/i);
 assert.match(migration,/c\.owner_id=\(SELECT auth\.uid\(\)\)/);
 assert.match(migration,/name_too_long/);
 assert.match(migration,/specialty_missing_or_inactive/);
 assert.match(migration,/category_inactive/);
 assert.match(migration,/description_length_invalid/);
 assert.match(migration,/phone_invalid/);
 assert.match(migration,/directory_assignment_missing/);
 assert.match(migration,/REVOKE ALL ON FUNCTION public\.get_my_business_compliance_v1\(\) FROM PUBLIC,anon/);
});

test('merchant compliance checks run in the background and are visible only to admin',()=>{
 const background=fs.readFileSync('supabase/migrations/20261225211000_nargis_admin_business_compliance_feed_v1.sql','utf8');
 assert.doesNotMatch(merchantHome,/complianceIssues|compliancePending|complianceError/);
 assert.doesNotMatch(merchantForm,/window\.nargisBusinessQualityFeed|business-quality-summary|جودة بيانات النشاط/);
 assert.match(background,/cron\.schedule\(/);
 assert.match(background,/nargis_private\.refresh_business_compliance_findings_v1/);
 assert.match(background,/public\.admin_business_compliance_feed_v1/);
 assert.match(background,/public\.admin_members/);
 assert.match(merchantForm,/compliance_issues:nameIssue/);
 assert.match(merchantForm,/nameIssue\.includes\('duplicate_name'\)/);
 assert.match(reference,/form\.compliance_issues\.includes\('duplicate_name'\)/);
});
test('resident home and directory use the same canonical categories and consistent artwork boxes',()=>{
 assert.match(home,/Object\.fromEntries\(homeCategories\.map/);
 assert.match(legacyCategories,/\['grocery','بقالة وأكل'/);
 assert.match(legacyCategories,/\['home_services','خدمات للبيت'/);
 assert.match(home,/commerceCategoryIcons/);
 assert.match(residentHome,/homeCategories\.filter/);
 assert.match(residentDirectory,/nargisDirectoryFilters/);
 assert.match(reference,/const videoCats=\[\['','الكل'/);
 assert.match(homeCss,/\.resident-category>span\.resident-category-art\{width:62px;height:58px/);
 assert.match(discoveryCss,/\.commerce-filter-grid \.commerce-art-emoji/);
 assert.match(homeCss,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(merchantCss,/\.merchant-compliance-item>a/);
 const glyphDeclaration=legacyCategories.indexOf('const categoryGlyphs={'),glyphExtension=legacyCategories.indexOf('Object.assign(categoryGlyphs,');
 assert.ok(glyphDeclaration>=0&&glyphExtension>glyphDeclaration,'category glyphs must be extended only after initialization');
 for(const id of ['grocery','beauty','home_services','car_services','games'])assert.match(legacyCategories,new RegExp(id+":'"));
 assert.match(migration,/INSERT INTO public\.business_subcategory_directory_sections/);
 assert.match(migration,/INSERT INTO public\.business_directory_sections\(business_id,section_id\)[\s\S]*?JOIN public\.business_subcategory_directory_sections/);
 assert.match(migration,/c\.area_id IS NULL OR c\.area_id NOT IN \('n1','n2'\)/);
});
