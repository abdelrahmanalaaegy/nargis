'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const reference = fs.readFileSync('reference-ui.js', 'utf8');
const workspace = fs.readFileSync('src/business-workspace.jsx', 'utf8');

test('successful merchant metrics values are displayed as their real totals', async () => {
  const { merchantMetricTotal, captureMerchantMetrics } = await import('../src/merchant-metrics-state.js');
  const result = await captureMerchantMetrics(async () => ({ state: 'ready', rows: [{ event: 'view', total: 7 }] }));
  assert.equal(result.state, 'ready');
  assert.equal(merchantMetricTotal(result.state, result.rows, 'view'), 7);
  assert.equal(merchantMetricTotal('ready', [{ event: 'view', total: null }], 'view'), null);
  assert.equal(merchantMetricTotal('ready', [{ event: 'view' }], 'view'), null);
  assert.equal(merchantMetricTotal('ready', [{ event: 'view', total: -1 }], 'view'), null);
});

test('an empty successful merchant metrics result is a real zero', async () => {
  const { merchantMetricTotal, captureMerchantMetrics } = await import('../src/merchant-metrics-state.js');
  const result = await captureMerchantMetrics(async () => ({ state: 'ready', rows: [] }));
  assert.equal(result.state, 'ready');
  assert.equal(merchantMetricTotal(result.state, result.rows, 'view'), 0);
  assert.equal(merchantMetricTotal('ready', [{ event: 'contact', total: 0 }], 'view'), 0);
});

test('a failed merchant metrics request is unavailable, never zero', async () => {
  const { merchantMetricTotal, captureMerchantMetrics } = await import('../src/merchant-metrics-state.js');
  const result = await captureMerchantMetrics(async () => ({ state: 'error', rows: [] }));
  assert.equal(result.state, 'error');
  assert.equal(merchantMetricTotal(result.state, result.rows, 'view'), null);
});

test('a timed-out merchant metrics request is caught and unavailable, never zero', async () => {
  const { merchantMetricTotal, captureMerchantMetrics } = await import('../src/merchant-metrics-state.js');
  const timeout = Object.assign(new Error('request timeout'), { code: 'NARGIS_TIMEOUT' });
  const result = await captureMerchantMetrics(async () => { throw timeout; });
  assert.equal(result.state, 'error');
  assert.equal(merchantMetricTotal(result.state, result.rows, 'view'), null);
});

test('the runtime preserves metrics failure state and exposes an explicit metrics-only retry', () => {
  assert.match(reference, /metricsResult\.state/);
  assert.match(reference, /window\.nargisMerchantMetrics=async function/);
  assert.match(reference, /window\.nargisMerchantMetrics\(id\)/);
  assert.match(reference, /metrics:metricsResult\.rows/);
  assert.doesNotMatch(reference, /api\.rpc\('merchant_metrics',\{p_business:id\}\)\.catch\(\(\)=>null\)/);
  assert.match(workspace, /تعذر تحميل الإحصاءات/);
  assert.match(workspace, /onClick=\{\(\)=>setMetricsAttempt\(value=>value\+1\)\}/);
  assert.match(workspace, /captureMerchantMetrics\(\(\)=>window\.nargisMerchantMetrics\?\.\(businessId\)\)/);
  assert.match(workspace, /جاري تحميل الإحصاءات/);
  assert.match(workspace, /merchantMetricTotal\(data\.metricsState,data\.metrics,event\)/);
});
