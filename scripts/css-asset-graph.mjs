// Resolve CSS attached to an entry's eagerly imported Rollup/Vite chunk graph.
// Dynamic imports are excluded except the business redesign stylesheet, which
// main.jsx requests immediately when the business app role boots.
export function collectStaticCssAssets(bundle, entryFileName, role) {
  const visited = new Set();
  const css = new Set();
  const visit = fileName => {
    if (visited.has(fileName)) return;
    visited.add(fileName);
    const chunk = bundle[fileName];
    if (!chunk || chunk.type !== 'chunk') return;
    for (const asset of chunk.viteMetadata?.importedCss || []) css.add(asset);
    for (const dependency of chunk.imports || []) visit(dependency);
  };
  visit(entryFileName);
  if (role === 'business') {
    for (const [fileName, asset] of Object.entries(bundle)) {
      if (asset.type === 'asset' && /merchant-redesign/i.test(fileName + ' ' + (asset.name || '')) && /\.css$/i.test(fileName)) css.add(fileName);
    }
  }
  return [...css].map(fileName => fileName.replace(/^build\\//, '')).sort();
}
