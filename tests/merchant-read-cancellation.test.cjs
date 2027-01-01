'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const backend=fs.readFileSync('backend.js','utf8');
const reference=fs.readFileSync('reference-ui.js','utf8');
const growth=fs.readFileSync('src/growth-v1.jsx','utf8');
const growthAdmin=fs.readFileSync('src/growth-admin.jsx','utf8');
const growthCommon=fs.readFileSync('src/growth-common.jsx','utf8');
const business=fs.readFileSync('src/business-workspace.jsx','utf8');
const ads=fs.readFileSync('src/ads-admin.jsx','utf8');
const migration=fs.readFileSync('supabase/migrations/20261210054007_nargis_merchant_growth_v2.sql','utf8');

test('only SQL-verified merchant demand RPC is eligible for cancellation',()=>{
 assert.match(migration,/create function nargis_growth_private\.merchant_demand_v2[\s\S]*?returns jsonb language plpgsql stable security definer/);
 assert.match(migration,/owner_id=auth\.uid\(\)[\s\S]*?status='approved'[\s\S]*?not paused/);
 assert.match(backend,/merchant_demand_v2/);
 assert.doesNotMatch(backend,/merchant_search_interest_v2/);
 assert.match(backend,/nargisIsReadOnlyRpc\(name\).*'business_rating_quality_metrics','merchant_metrics'/);
 assert.match(reference,/nargisMerchantDemand=async function\(id,\{signal\}=\{\}\)/);
 assert.match(reference,/merchant_demand_v2[\s\S]*?\{signal\}/);
 assert.match(growth,/nargisMerchantDemand\(business,\{signal:controller\.signal\}\)/);
 assert.match(reference,/nargisMerchantSearchInterest=async function\(id\)/);
 assert.doesNotMatch(growth,/nargisMerchantSearchInterest\(business,\{signal/);
});

test('merchant business form reads propagate AbortSignal through REST and verified directory RPC',()=>{
 assert.match(reference,/nargisBusinessFormData=async function\(id='',\{signal,submissionId=''\}=\{\}\)/);
 assert.match(reference,/get_business_directory_sections[\s\S]*?\{signal\}/);
 assert.match(business,/nargisBusinessFormData\(editId,\{signal:controller\.signal,submissionId\}\)/);
 assert.match(business,/return\(\)=>\{cancelled=true;controller\.abort\(\);\}/);
});

test('admin ad-target and unified ads reads abort on route changes',()=>{
 assert.match(reference,/nargisAdTargets=async function\(kind,\{signal\}=\{\}\)/);
 assert.match(ads,/nargisAdTargets\(row\.target_kind,\{signal:controller\.signal\}\)/);
 assert.match(reference,/nargisMerchantAdsV2Read=async function\(admin=false,\{signal\}=\{\}\)/);
 assert.match(reference,/signal\?\.addEventListener\('abort',abortExternal/);
 assert.match(reference,/api\.rpc\('merchant_ad_form_v2',[\s\S]*?signal:controller\.signal/);
 assert.match(reference,/api\.rpc\('merchant_ad_requests_v2',[\s\S]*?signal:controller\.signal/);
 assert.match(backend,/function nargisIsReadOnlyRpc\(name\)\{return \[[\s\S]*?'merchant_ad_form_v2','merchant_ad_requests_v2'[\s\S]*?\]\.includes\(name\);\}/);
 assert.match(reference,/api\.rest\('ad_requests_v1',[\s\S]*?signal:controller\.signal/);
 assert.doesNotMatch(reference,/nargisGrowthRead\s*=|merchant_ad_campaigns_v1/);
 assert.match(growthCommon,/const controller=new AbortController/);
 assert.match(growthCommon,/controller\.abort\(\)/);
});
