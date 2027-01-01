'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const form=fs.readFileSync('src/business-workspace.jsx','utf8');
const api=fs.readFileSync('reference-ui.js','utf8');
const routes=fs.readFileSync('src/business-routes.jsx','utf8');
const shell=fs.readFileSync('src/main.jsx','utf8');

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

test('activity data and both photo kinds enter the same moderation submission',()=>{
 const save=api.slice(api.indexOf('window.nargisSaveBusiness='),api.indexOf('window.nargisMerchantTermsStatus'));
 assert.match(save,/for\(const kind of \['cover','card'\]\)/);
 assert.match(save,/nargisSubmitModerationV1\('businesses',targetId\|\|null,targetBusinessId\|\|null,payload,\{\.\.\.\(form\.moderation_photos\|\|\{\}\),\.\.\.photos\},form\.moderation_group_id\|\|null\)/);
 assert.match(api,/p_proposed_data:proposedData,p_proposed_photos:normalized/);
 assert.doesNotMatch(save,/api\.rest\('entity_photos'/);
 assert.doesNotMatch(save,/api\.rest\('businesses'.*method:/s);
 assert.match(form,/photos\}\);/);
});

test('legacy standalone activity photo routes return to the unified business edit form',()=>{
 assert.doesNotMatch(routes,/const BusinessPhotoWorkspace=React\.lazy/);
 assert.match(routes,/routeHash\.startsWith\('#photo\/business\/'\).*BusinessForm key=\{'business-photo-unified:'/s);
 assert.match(routes,/routeHash\.split\('\/'\)\[2\]/);
 assert.match(api,/window\.nargisSubmitModerationV1=async function/);
});

test('dedicated business photo workspace stylesheet contains only active component styles',()=>{
 const styles=fs.readFileSync('src/business-photo-workspace.css','utf8');
 assert.match(styles,/\.activity-photo-slot/);
 assert.match(styles,/\.activity-photo-file-picker/);
 assert.match(styles,/\.activity-photo-source/);
 assert.doesNotMatch(styles,/activity-photo-current|activity-photo-upload|activity-photo-controls|activity-photo-crop-hint|activity-photo-blur|activity-photo-editors|activity-photo-separate/);
});
