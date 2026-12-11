'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('resident, business and admin HTML reveal the React root independently of legacy boot', () => {
  for (const file of ['index.html', 'business.html', 'control.html']) {
    const html = read(file);
    assert.ok(html.includes('body[data-react-shell-ready] #root{visibility:visible!important}'), file);
    assert.ok(html.includes('html body[data-react-shell-ready][data-booting] #boot-splash:not([data-failed]),html body[data-react-shell-ready][data-booting] #boot-resume:not([data-failed])'), file);
    assert.ok(html.includes('body[data-booting] #root,body[data-booting] #main{visibility:hidden!important}'), file);
  }
});

test('React announces shell mount before the legacy runtime loader effect', () => {
  const source = read('src/main.jsx');
  const mount = source.indexOf("new Event('nargis-react-shell-ready')");
  const loader = source.indexOf('const load = async () =>');
  assert.notEqual(mount, -1);
  assert.notEqual(loader, -1);
  assert.ok(mount < loader, 'React shell signal must be registered before legacy loading starts');
  assert.ok(source.indexOf('setLegacyReady(true)') < source.indexOf("new Event('nargis-boot-ready')"));
});

test('startup reveals only the React root and preserves the legacy failure/retry path', () => {
  const startup = read('startup.js');
  assert.ok(startup.includes("nargis-react-shell-ready"));
  assert.ok(startup.includes("data-react-shell-ready"));
  assert.ok(startup.includes("window.addEventListener('nargis-boot-failed',fail)"));
  assert.ok(startup.includes('retry.hidden=false'));
  assert.ok(startup.includes("nargis-boot-ready"));
});
