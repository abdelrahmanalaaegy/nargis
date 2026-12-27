// Resolve CSS attached to an entry's eagerly imported Rollup chunk graph.
// Dynamic imports are intentionally excluded: their CSS is not needed for first paint.
export function collectStaticCssAssets(bundle, entryFileName) {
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
  return [...css].sort();
}
