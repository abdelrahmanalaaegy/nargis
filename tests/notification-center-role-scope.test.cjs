'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const source=fs.readFileSync('n13.js','utf8');
const countMigration=fs.readFileSync('supabase/migrations/20261226162131_nargis_unified_notifications_v3.sql','utf8');

test('notification center scopes legacy inbox rows to the active app role',()=>{
 assert.match(source,/const legacyNoticeTypes=role==='resident'\?\['reply_received','community_posts','reports'\]:role==='business'\?\['businesses','catalog_items','offers','business_verifications','loyalty_programs','group_campaigns','request_replies','entity_photos'\]:\[\]/);
 assert.match(source,/entity_type:'in\.\('\+legacyNoticeTypes\.join\(','\)\+'\)'/);
 assert.match(source,/legacyNoticeTypes\.length\?api\.rest\('account_notices'/);
 assert.ok(source.includes(".catch(()=>[]):Promise.resolve([])"));
 assert.match(source,/Promise\.resolve\(\[\]\)/);
 assert.match(countMigration,/entity_type in \('reply_received','community_posts','reports'\)/);
 assert.match(countMigration,/entity_type in \('businesses','catalog_items','offers','business_verifications',\s*'loyalty_programs','group_campaigns','request_replies','entity_photos'\)/);
});
