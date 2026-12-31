const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const workspace=fs.readFileSync('src/business-workspace.jsx','utf8');
const reference=fs.readFileSync('reference-ui.js','utf8');
const backend=fs.readFileSync('backend.js','utf8');
const styles=fs.readFileSync('src/merchant-redesign.css','utf8');

test('business manage data no longer waits for merchant metrics RPC',()=>{
 const start=reference.indexOf('window.nargisBusinessManageFeed=');
 const end=reference.indexOf('window.nargisBusinessMetrics=',start);
 assert.ok(start>=0&&end>start,'manage feed and independent metrics loader exist');
 const feed=reference.slice(start,end);
 assert.doesNotMatch(feed,/merchant_metrics/,'slow analytics RPC must not block business/items/offers');
 assert.match(reference,/window\.nargisBusinessMetrics=async function/);
 assert.match(backend,/business_rating_quality_metrics','merchant_metrics','admin_queue_counts/);
});

test('business activity page does not display unverified interaction counts',()=>{
 assert.match(workspace,/إحصائيات نشاطك/);
 assert.match(workspace,/مشاهدات النشاط/);
 assert.match(workspace,/فتح المنتجات/);
 assert.match(workspace,/ضغطات التواصل/);
 assert.match(workspace,/metrics\.items\.find/);
 assert.doesNotMatch(workspace,/metricsState|metricValue\(key\)/);
 assert.doesNotMatch(workspace,/\['view','مشاهدات'\]/);
});
