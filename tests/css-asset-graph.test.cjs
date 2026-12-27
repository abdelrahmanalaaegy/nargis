'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

test('initial CSS metrics include CSS from static imports but exclude dynamic route CSS', async () => {
  const { collectStaticCssAssets } = await import('../scripts/css-asset-graph.mjs');
  const bundle = {
    'resident.js': { type: 'chunk', imports: ['shared.js'], dynamicImports: ['resident-route.js'], viteMetadata: { importedCss: new Set(['resident.css']) } },
    'shared.js': { type: 'chunk', imports: ['resident.js'], dynamicImports: [], viteMetadata: { importedCss: new Set(['shared.css', 'resident.css']) } },
    'resident-route.js': { type: 'chunk', imports: [], dynamicImports: [], viteMetadata: { importedCss: new Set(['resident-route.css']) } }
  };
  assert.deepEqual(collectStaticCssAssets(bundle, 'resident.js'), ['resident.css', 'shared.css']);
});

test('initial CSS metrics tolerate chunks without CSS metadata', async () => {
  const { collectStaticCssAssets } = await import('../scripts/css-asset-graph.mjs');
  const bundle = { 'resident.js': { type: 'chunk', imports: [], dynamicImports: [] } };
  assert.deepEqual(collectStaticCssAssets(bundle, 'resident.js'), []);
});
