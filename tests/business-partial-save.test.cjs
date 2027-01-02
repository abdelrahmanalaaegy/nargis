'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const backend=fs.readFileSync('reference-ui.js','utf8');
const form=fs.readFileSync('src/business-workspace.jsx','utf8');
const migration=fs.readFileSync('supabase/migrations/20261211140249_nargis_central_sections_v1.sql','utf8');

test('business data, directory placement, and activity photos stay in one pending submission until approval',()=>{
 const saved=backend.slice(backend.indexOf('window.nargisSaveBusiness='),backend.indexOf('window.nargisMerchantTermsStatus'));
 assert.match(saved,/directory_section_ids/);
  assert.match(saved,/nargisSubmitModerationV1\('businesses',targetId\|\|null,targetBusinessId\|\|null,payload,\{\.\.\.\(form\.moderation_photos\|\|\{\}\),\.\.\.photos\},form\.moderation_group_id\|\|null\)/);
 assert.doesNotMatch(saved,/save_business_directory_sections/);
 assert.match(backend,/p_proposed_data:proposedData,p_proposed_photos:normalized/);
 assert.match(migration,/save_business_directory_sections\([\s\S]*?\) returns integer/);
});

test('business form prevents duplicate submission after a confirmed partial save',()=>{
 assert.match(form,/partialSaved/);
 assert.match(form,/error\?\.code==='NARGIS_BUSINESS_SAVED_DIRECTORY_SECTIONS_FAILED'/);
 assert.match(form,/disabled=\{saving\|\|partialSaved(?:\|\|[^}]*)?\}/);
 assert.match(form,/العودة لأنشطتي دون إعادة الإرسال/);
});
