'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');

test('rejected activities are excluded from duplicate ranking but retained for other integrity checks',()=>{
 const migration=read('supabase/migrations/20261227140000_exclude_rejected_business_duplicates.sql');
 const ranked=migration.slice(migration.indexOf('WITH ranked AS'),migration.indexOf('), checked AS'));
 const checked=migration.slice(migration.indexOf('), checked AS'),migration.indexOf('), with_issues AS'));
 assert.match(ranked,/b\.deleted_at IS NULL[\s\S]*b\.status\s*<>\s*'rejected'/);
 assert.match(checked,/FROM public\.businesses b[\s\S]*LEFT JOIN ranked r ON r\.id=b\.id[\s\S]*WHERE b\.deleted_at IS NULL/);
 assert.match(migration,/coalesce\(c\.duplicate_rank,1\)>1/);
 assert.match(migration,/SELECT nargis_private\.refresh_business_compliance_findings_v1\(\)/);
 assert.match(migration,/DELETE FROM nargis_private\.business_compliance_findings f/);
});

test('duplicate audit and triage queries never include rejected activities in duplicate groups',()=>{
 const audit=read('supabase/diagnostics/business-name-duplicates-audit.sql');
 const triage=read('supabase/diagnostics/business-name-duplicate-triage-v1.sql');
 assert.match(audit,/WHERE b\.deleted_at IS NULL\s+AND b\.status\s*<>\s*'rejected'/);
 assert.match(triage,/WHERE b\.deleted_at IS NULL\s+AND b\.status\s*<>\s*'rejected'/);
 assert.doesNotMatch(triage,/rejected_rows/);
});

test('a rejected row cannot make a published row duplicate, while pending and suspended rows still participate',()=>{
 const records=[
  {name:'Alpha',status:'rejected',created:1},
  {name:'Alpha',status:'approved',created:2},
  {name:'Beta',status:'approved',created:1},
  {name:'Beta',status:'pending',created:2},
  {name:'Gamma',status:'approved',created:1},
  {name:'Gamma',status:'suspended',created:2}
 ];
 const eligible=records.filter(row=>row.status!=='rejected');
 const duplicateNames=new Set();
 const seen=new Set();
 for(const row of eligible.sort((a,b)=>a.created-b.created)){
  if(seen.has(row.name))duplicateNames.add(row.name);
  else seen.add(row.name);
 }
 assert.equal(duplicateNames.has('Alpha'),false);
 assert.equal(duplicateNames.has('Beta'),true);
 assert.equal(duplicateNames.has('Gamma'),true);
});
