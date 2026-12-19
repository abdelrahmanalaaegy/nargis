'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const source = fs.readFileSync('src/main.jsx', 'utf8');
const bell = source.slice(source.indexOf('function NotificationBell'), source.indexOf('function AppShell'));

test('unread polling is paused while the notification center is open or the page is hidden', () => {
  assert.match(bell, /const open=isNotice\(routeHash\)/);
  assert.match(bell, /if\(!live\|\|open\|\|document\.visibilityState==='hidden'/);
  assert.match(bell, /if\(!open\)\{/);
  assert.match(bell, /document\.addEventListener\('visibilitychange',resume\)/);
  assert.ok(bell.indexOf("document.addEventListener('visibilitychange',resume)") < bell.indexOf("if(!open){"));
  assert.match(bell, /document\.removeEventListener\('visibilitychange',resume\)/);
  assert.doesNotMatch(bell, /setInterval\(/);
});

test('polling uses bounded timers and preserves auth, focus and manual retry recovery', () => {
  assert.match(bell, /timer=setTimeout\(/);
  assert.match(bell, /clearTimeout\(timer\)/);
  assert.match(bell, /window\.addEventListener\('nargis-auth-changed',authChanged\)/);
  assert.match(bell, /window\.addEventListener\('focus',resume\)/);
  assert.match(bell, /const resume=\(\)=>\{[\s\S]*?clearTimer\(\)/);
  assert.match(bell, /const noticesChanged=\(\)=>\{if\(!pollState\.current\.stopped\)\{clearTimer\(\)/);
  assert.match(bell, /window\.addEventListener\('nargis-notices-retry',manualRetry\)/);
  assert.match(bell, /stopped&&!open/);
  assert.match(bell, /aria-label="إعادة محاولة تحديث الإشعارات"/);
});

test('polling backs off 60, 120, 240, then 300 seconds and resets after a fast success', async () => {
  const { nextNotificationPollDelay } = await import('../src/notification-polling.js');
  assert.equal(nextNotificationPollDelay(60000, 4000, false), 120000);
  assert.equal(nextNotificationPollDelay(120000, 5000, false), 240000);
  assert.equal(nextNotificationPollDelay(240000, 7000, true), 300000);
  assert.equal(nextNotificationPollDelay(300000, 2000, false), 60000);
});

test('polling stops after three consecutive failures', async () => {
  const { shouldStopNotificationPolling } = await import('../src/notification-polling.js');
  assert.equal(shouldStopNotificationPolling(1), false);
  assert.equal(shouldStopNotificationPolling(2), false);
  assert.equal(shouldStopNotificationPolling(3), true);
});
