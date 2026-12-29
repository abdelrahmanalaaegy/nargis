'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const backend = fs.readFileSync('backend.js', 'utf8');
const allowlist = backend.match(/function nargisIsReadOnlyRpc\(name\)\{return \[([^\]]+)\]/)?.[1] || '';

test('verified read-only RPCs are classified as idempotent reads', () => {
  for (const rpc of [
    'admin_catalog_archive_feed_v1',
    'admin_taxonomy_review_feed_v1',
    'merchant_ad_campaigns_v1',
    'get_business_directory_sections',
    'v5_admin_access_list',
    'push_public_key_v1',
    'notification_unread_count_v3',
  ]) {
    assert.match(allowlist, new RegExp(`'${rpc}'`), `${rpc} must be explicitly classified as read-only`);
  }
  for (const rpc of ['admin_taxonomy_review_decision_v1','admin_catalog_archive_decide_v1']) {
    assert.doesNotMatch(allowlist, new RegExp(`'${rpc}'`), `${rpc} must never be classified as read-only`);
  }
});
