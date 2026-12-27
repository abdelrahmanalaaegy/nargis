'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const styles = fs.readFileSync(path.join(root, 'src/resident-related-cards.css'), 'utf8');
const store = fs.readFileSync(path.join(root, 'src/resident-store-workspace.jsx'), 'utf8');
const routes = fs.readFileSync(path.join(root, 'src/main.jsx'), 'utf8');
const navigation = fs.readFileSync(path.join(root, 'src/vibrant-v2.css'), 'utf8');

test('resident related rail is pushed to the bottom of the activity page above fixed navigation', () => {
  assert.match(store, /import\s+['"]\.\/resident-related-cards\.css['"]/);
  assert.match(store, /className="resident-section resident-related-section"/);
  assert.match(routes, /className="resident-route-stage" style=\{\{display:residentStylesReady\?'contents':'none'\}\}/);
  assert.match(navigation, /#nav\s*\{[^}]*position:\s*fixed/s);
  assert.match(styles, /#root\s+\.shell:has\(\.resident-store\)\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;[^}]*min-height:\s*100dvh/s);
  assert.match(styles, /#root\s+\.shell:has\(\.resident-store\)\s*\{[^}]*padding-bottom:\s*0!important/s, 'the shell must cancel its generic bottom padding');

  assert.match(styles, /#root\s+\.shell:has\(\.resident-store\)>\.resident-route-stage\s*\{[^}]*display:\s*flex!important;[^}]*flex:\s*1\s+0\s+auto;[^}]*flex-direction:\s*column/s);
  assert.match(styles, /#root\s+\.shell:has\(\.resident-store\)\s+\.resident-store\s*\{[^}]*display:\s*flex;[^}]*flex:\s*1\s+0\s+auto;[^}]*padding-bottom:\s*calc\(92px\s*\+\s*env\(safe-area-inset-bottom,\s*0px\)\)/s);
  assert.match(styles, /#root\s+\.shell:has\(\.resident-store\)\s+\.resident-related-section\s*\{[^}]*margin-top:\s*auto;[^}]*margin-bottom:\s*0/s);
  assert.doesNotMatch(styles, /#main:has\(\.resident-related-section\)/);
});
