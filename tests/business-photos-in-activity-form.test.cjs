'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const form=fs.readFileSync('src/business-workspace.jsx','utf8');
const api=fs.readFileSync('reference-ui.js','utf8');
const routes=fs.readFileSync('src/business-routes.jsx','utf8');
const shell=fs.readFileSync('src/main.jsx','utf8');
const reviewMigration=fs.readFileSync('supabase/migrations/20270101090000_nargis_unified_content_review_v1.sql','utf8');

test('cover and search image inputs are part of the business create/edit form',()=>{
 assert.match(form,/business-activity-photos/);
 assert.match(form,/width:1200,height:1200/);
 assert.match(form,/width:800,height:800/);
 assert.match(form,/مقاس مربع 1:1/);
 assert.match(form,/ActivityPhotoField kind="cover"/);
 assert.match(form,/ActivityPhotoField kind="card"/);
 assert.match(form,/إلغاء اختيار الصورة/);
 assert.match(form,/useActivityPhotoPreview/);
 assert.match(form,/encodeActivityPhoto\(photoFiles\[kind\],kind\)/);
 assert.match(form,/photos\}\);/);
 assert.match(api,/business\.activity_photos=\{\}/);
 assert.match(api,/photo_kind:'in\.\(card,cover\)'/);
});

test('activity photos are staged with activity changes and published only after one approval',()=>{
 const save=api.slice(api.indexOf('window.nargisSaveBusiness='),api.indexOf('window.nargisMerchantTermsStatus='));
 assert.match(save,/merchant_submit_content_review_v1/);
 assert.match(save,/p_assets:form\.photos\|\|\{\}/);
 assert.match(save,/merchant_create_business_review_v1/);
 assert.doesNotMatch(save,/api\.rest\('entity_photos'[\s\S]*?method:'POST'/);
 assert.match(reviewMigration,/insert into public\.entity_photos\(business_id,photo_kind,image_b64,status\)/);
 assert.match(reviewMigration,/update public\.entity_photos set image_b64=r\.assets->>v_kind,status='approved'/);
 assert.match(reviewMigration,/if p_decision='approved' then[\s\S]*?update public\.businesses set/);
 assert.match(api,/const unchangedName=editing&&String\(form\.original_name\|\|''\)\.trim\(\)===payload\.name/);
 assert.doesNotMatch(save,/body:editing\?\{\.\.\.payload,status:'pending'\}/);
});

test('business management keeps photo upload separate while the dedicated photo route remains mounted',()=>{
 assert.doesNotMatch(form,/href=\{\x60#photo\/business\//);
 assert.match(form,/href=\{\x60#edit\/\$\{encodeURIComponent\(businessId\)\}\x60\}/);
 assert.match(routes,/routeHash\.startsWith\('#edit\/'\)/);
 assert.match(routes,/const BusinessPhotoWorkspace=React\.lazy\(/);
 assert.match(routes,/routeHash\.startsWith\('#photo\/business\/'\)/);
 assert.match(shell,/hash\.startsWith\('#photo\/business\/'\)/);
 assert.match(shell,/routeHash\.startsWith\('#photo\/business\/'\)/);
 assert.match(api,/window\.nargisBusinessPhotoData=async function\(id\)/);
 assert.match(api,/window\.nargisSaveBusinessPhoto=async function\(id,kind,image_b64\)/);
});

test('dedicated business photo workspace stylesheet contains only active component styles',()=>{
 const styles=fs.readFileSync('src/business-photo-workspace.css','utf8');
 assert.match(styles,/\.activity-photo-slot/);
 assert.match(styles,/\.activity-photo-file-picker/);
 assert.match(styles,/\.activity-photo-source/);
 assert.doesNotMatch(styles,/activity-photo-current|activity-photo-upload|activity-photo-controls|activity-photo-crop-hint|activity-photo-blur|activity-photo-editors|activity-photo-separate/);
});
