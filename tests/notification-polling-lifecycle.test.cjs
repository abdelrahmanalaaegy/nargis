'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const source = fs.readFileSync('src/main.jsx', 'utf8');
const bell = source.slice(source.indexOf('function NotificationBell'), source.indexOf('function AppShell'));

test('unread count stays synchronized while the inbox is open', () => {
  assert.match(bell, /const isNotice=hash=>\/\^#notices\(\?:\[\/?\?\]\|\$\)\/\.test\(hash\)/);
  assert.match(bell, /if\(!live\|\|document\.visibilityState==='hidden'\)return/);
  assert.match(bell, /refresh\(\);timer=setInterval\(refresh,20000\)/);
  assert.match(bell, /window\.addEventListener\('nargis-notices-changed',refresh\)/);
  assert.match(bell, /document\.addEventListener\('visibilitychange',refresh\)/);
  assert.match(bell, /window\.nargisUnreadCountV3\(\)/);
  assert.match(bell, /99\+/);
  assert.match(bell, /\},\[ready\]\)/);
});

test('authentication changes reset the badge and merchant nav receives the count', () => {
  assert.match(bell, /window\.addEventListener\('nargis-auth-changed',authChanged\)/);
  assert.match(bell, /onCountChange\?\.\(0\);refresh\(\)/);
  assert.match(bell, /if\(timer\)clearInterval\(timer\)/);
  assert.match(bell, /removeEventListener\('nargis-auth-changed',authChanged\)/);
  assert.match(source, /onCountChange=\{setUnreadCount\}/);
  assert.match(source, /href==='#notices'&&unreadCount>0/);
});
