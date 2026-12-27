'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const styles = fs.readFileSync(path.join(root, 'src/resident-related-cards.css'), 'utf8');
const store = fs.readFileSync(path.join(root, 'src/resident-store-workspace.jsx'), 'utf8');

test('resident related rail reserves bottom-nav space on the rendered React shell', () => {
  assert.match(store, /import\s+['"]\.\/resident-related-cards\.css['"]/);
  assert.match(styles, /body:has\(#main:not\(\[hidden\]\)\)\s+#root\s+\.shell:has\(\.resident-store\)\s*\{[^}]*padding-bottom:\s*calc\(73px\s*\+\s*env\(safe-area-inset-bottom,\s*0px\)\)/s);
  assert.doesNotMatch(styles, /#main:has\(\.resident-related-section\)/);
});
