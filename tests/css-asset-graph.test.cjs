'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

test('initial CSS includes eager static imports but excludes unrelated dynamic route CSS', async () => {
  const { collectStaticCssAssets } = await import('../scripts/css-asset-graph.mjs');
  const bundle = {
    'resident.js': { type: 'chunk', imports: ['shared.js'], dynamicImports: ['resident-route.js'], viteMetadata: { importedCss: new Set(['build/resident.css']) } },
    'shared.js': { type: 'chunk', imports: ['resident.js'], dynamicImports: [], viteMetadata: { importedCss: new Set(['build/shared.css', 'build/resident.css']) } },
    'resident-route.js': { type: 'chunk', imports: [], dynamicImports: [], viteMetadata: { importedCss: new Set(['resident-route.css']) } },
    'build/merchant-redesign-abc.css': { type: 'asset', name: 'merchant-redesign.css' }
  };
  assert.deepEqual(collectStaticCssAssets(bundle, 'resident.js', 'resident'), ['build/resident.css', 'build/shared.css']);
});

test('business initial CSS includes its eagerly requested redesign stylesheet', async () => {
  const { collectStaticCssAssets } = await import('../scripts/css-asset-graph.mjs');
  const bundle = {
    'business.js': { type: 'chunk', imports: [], dynamicImports: ['merchant-redesign.js'], viteMetadata: { importedCss: new Set(['build/business-base.css']) } },
    'build/merchant-redesign-abc.css': { type: 'asset', name: 'merchant-redesign.css' },
    'build/other-route.css': { type: 'asset', name: 'other-route.css' }
  };
  assert.deepEqual(collectStaticCssAssets(bundle, 'business.js', 'business'), ['build/business-base.css', 'merchant-redesign-abc.css']);
});

test('initial CSS metrics tolerate chunks without CSS metadata', async () => {
  const { collectStaticCssAssets } = await import('../scripts/css-asset-graph.mjs');
  const bundle = { 'resident.js': { type: 'chunk', imports: [], dynamicImports: [] } };
  assert.deepEqual(collectStaticCssAssets(bundle, 'resident.js', 'resident'), []);
});
