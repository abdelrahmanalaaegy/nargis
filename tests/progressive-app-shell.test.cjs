'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('resident, business and admin HTML reveal the React root independently of legacy boot', () => {
  for (const file of ['index.html', 'business.html', 'control.html']) {
    const html = read(file);
    assert.match(html, /body\\[data-react-shell-ready\\] #root\\{visibility:visible!important\\}/, file);
    assert.match(html, /#boot-splash:not\\(\\[data-failed\\]\\).*#boot-resume:not\\(\\[data-failed\\]\\)/, file);
    assert.match(html, /body\\[data-booting\\] #root,body\\[data-booting\\] #main\\{visibility:hidden!important\\}/, file);
  }
});

test('React announces shell mount before the legacy runtime loader effect', () => {
  const source = read('src/main.jsx');
  const mount = source.indexOf("new Event('nargis-react-shell-ready')");
  const loader = source.indexOf('const load = async () =>');
  assert.notEqual(mount, -1);
  assert.notEqual(loader, -1);
  assert.ok(mount < loader, 'React shell signal must be registered before legacy loading starts');
  assert.match(source, /setLegacyReady\\(true\\)[\\s\\S]*nargis-boot-ready/);
});

test('startup reveals only the React root and preserves the legacy failure/retry path', () => {
  const startup = read('startup.js');
  assert.match(startup, /nargis-react-shell-ready/);
  assert.match(startup, /data-react-shell-ready/);
  assert.match(startup, /window\\.addEventListener\\('nargis-boot-failed',fail\\)/);
  assert.match(startup, /function fail\\(\\)[\\s\\S]*retry\\.hidden=false/);
  assert.match(startup, /nargis-boot-ready/);
});
