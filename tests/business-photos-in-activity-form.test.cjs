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
 assert.match(form,/\["cover","صورة الكوفر","1:1"\]/);
 assert.match(form,/\["card","الصورة الخارجية","1:1"\]/);
 assert.match(form,/encodeActivityPhoto\(photoFiles\[kind\],kind\)/);
 assert.match(form,/photos\}\);/);
 assert.match(form,/kind==='cover'\?photoFiles\.card:null/);
 assert.match(form,/الصورة الخارجية هتظهر تلقائيًا داخل صفحة النشاط/);
 assert.match(api,/business\.activity_photos=\{\}/);
 assert.match(api,/photo_kind:'in\.\(card,cover\)'/);
});

test('activity photos publish immediately and ordinary edits do not send approved activities back to review',()=>{
 assert.match(api,/for\(const kind of \['cover','card'\]\)/);
 assert.match(api,/status:'approved'/);
 const photoSave=api.slice(api.indexOf('// Activity photos are saved'),api.indexOf('if(selected.length)'));
 assert.match(photoSave,/select:'id,status,created_at'[\s\S]*?created_at:'eq.'\+existingPhoto\.created_at/);
 assert.doesNotMatch(photoSave,/review_revision/);
 assert.match(photoSave,/NARGIS_BUSINESS_SAVED_PHOTOS_FAILED/);
 assert.match(api,/form\.original_name\|\|''\)===payload\.name[\s\S]*?form\.original_category_id/);
 const save=api.slice(api.indexOf('window.nargisSaveBusiness='),api.indexOf('window.nargisSoftDeleteBusiness='));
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
 assert.match(styles,new RegExp('aspect-ratio:1/1'));
 assert.match(styles,/object-fit:contain/);
 assert.doesNotMatch(styles,/activity-photo-current|activity-photo-upload|activity-photo-controls|activity-photo-crop-hint|activity-photo-blur|activity-photo-editors|activity-photo-separate/);
});
