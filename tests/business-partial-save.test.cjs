'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const backend=fs.readFileSync('reference-ui.js','utf8');
const form=fs.readFileSync('src/business-workspace.jsx','utf8');
const migration=fs.readFileSync('supabase/migrations/20270101090000_nargis_unified_content_review_v1.sql','utf8');

test('new business data, directory assignments, and photos are submitted in one transaction',()=>{
 const save=backend.slice(backend.indexOf('window.nargisSaveBusiness='),backend.indexOf('window.nargisMerchantTermsStatus='));
 assert.match(save,/payload\.directory_section_ids=selected/);
 assert.match(save,/merchant_create_business_review_v1/);
 assert.match(save,/p_payload:payload,p_assets:form\.photos\|\|\{\}/);
 assert.doesNotMatch(save,/save_business_directory_sections/);
 assert.doesNotMatch(save,/api\.rest\('entity_photos'[\s\S]*?method:'POST'/);
 assert.match(migration,/insert into public\.businesses\([\s\S]*?status/);
 assert.match(migration,/v_result:=public\.merchant_submit_content_review_v1\([\s\S]*?'business',v_business,p_payload,p_assets/);
});

test('business edits use optimistic revision checks and preserve the published row until approval',()=>{
 const save=backend.slice(backend.indexOf('window.nargisSaveBusiness='),backend.indexOf('window.nargisMerchantTermsStatus='));
 assert.match(save,/if\(editing\)[\s\S]*?merchant_submit_content_review_v1/);
 assert.match(save,/p_expected_revision:Number\(currentBusiness\.review_revision\)/);
 assert.match(save,/p_payload:payload,p_assets:form\.photos\|\|\{\}/);
 assert.match(migration,/content_review_requests_one_pending_entity_idx/);
 assert.match(migration,/payload=payload\|\|p_payload,assets=assets\|\|p_assets/);
 assert.match(migration,/if p_decision='approved' then[\s\S]*?update public\.businesses set/);
 assert.match(migration,/if b\.status='pending' then update public\.businesses set status='rejected'/);
});

test('atomic submission removes the old partial-save recovery branch from the merchant form',()=>{
 assert.doesNotMatch(form,/partialSaved|NARGIS_BUSINESS_SAVED_DIRECTORY_SECTIONS_FAILED|NARGIS_BUSINESS_SAVED_PHOTOS_FAILED/);
 assert.match(form,/saved\?\.review_request_id\?/);
 assert.match(form,/النسخة المنشورة كما هي حتى اعتماد الطلب/);
});
