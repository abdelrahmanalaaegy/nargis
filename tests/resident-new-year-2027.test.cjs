const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const component = readFileSync(path.join(root, 'src/resident-new-year.jsx'), 'utf8');
const backend = readFileSync(path.join(root, 'backend.js'), 'utf8');
const styles = readFileSync(path.join(root, 'src/resident-new-year.css'), 'utf8');
const residentHome = readFileSync(path.join(root, 'src/resident-home-workspace.jsx'), 'utf8');
const businessHome = readFileSync(path.join(root, 'src/business-home-workspace.jsx'), 'utf8');
const controlHome = readFileSync(path.join(root, 'src/control-home-workspace.jsx'), 'utf8');

test('New Year banner is mounted only in the resident home route', () => {
  assert.ok(residentHome.includes("import ResidentNewYearBanner, { isNewYearCelebrationActive } from './resident-new-year.jsx'"));
  assert.ok(residentHome.includes('<ResidentNewYearBanner'));
  assert.ok(residentHome.includes('isNewYearCelebrationActive'));
  assert.ok(residentHome.includes("newYearActive&&visibleSections?.has('offers')"));
  assert.ok(residentHome.includes('setInterval(refresh,60_000)'));
  assert.ok(!businessHome.includes('resident-new-year'));
  assert.ok(!controlHome.includes('resident-new-year'));
});

test('New Year banner and welcome use Cairo local dates, not the device timezone', () => {
  assert.ok(component.includes("timeZone: 'Africa/Cairo'"));
  assert.ok(component.includes("date >= '2026-12-28' && date < '2027-01-04'"));
  assert.ok(component.includes("NEW_YEAR_CAMPAIGN_START = Date.parse('2026-12-27T22:00:00.000Z'"));
  assert.ok(component.includes("NEW_YEAR_CAMPAIGN_END = Date.parse('2027-01-03T22:00:00.000Z'"));
  assert.ok(component.includes('createdAt >= NEW_YEAR_CAMPAIGN_START && createdAt < NEW_YEAR_CAMPAIGN_END'));
  assert.ok(component.includes('instant >= NEW_YEAR_CAMPAIGN_START && instant < NEW_YEAR_CAMPAIGN_END'));
});

test('New Year visual effects respect reduced-motion preferences', () => {
  assert.ok(styles.includes('prefers-reduced-motion:reduce'));
  assert.ok(styles.includes('.resident-new-year__confetti{display:none}'));
});

test('welcome dialog manages focus and supports keyboard dismissal', () => {
  assert.ok(component.includes('ref={dialogRef}'));
  assert.ok(component.includes('tabIndex={-1}'));
  assert.ok(component.includes('focusables()[0]?.focus()'));
  assert.ok(component.includes("event.key === 'Escape'"));
  assert.ok(component.includes("event.key !== 'Tab'"));
  assert.ok(component.includes('previousFocus?.isConnected'));
  assert.ok(component.includes('previousFocus.focus()'));
  assert.ok(component.includes('إغلاق نافذة الترحيب'));
  assert.ok(component.includes('ابدأ الاستكشاف'));
  assert.ok(styles.includes('.resident-new-year-welcome-backdrop{position:fixed'));
  assert.ok(styles.includes('width:min(100%,350px)'));
});

test('switching to an account that already saw the welcome closes the previous account dialog', () => {
  assert.ok(component.includes('if (seenInMemory.has(account.id)) {\n          setWelcomeOpen(false);'));
  assert.ok(component.includes("if (window.localStorage.getItem(key) === 'shown') {\n            seenInMemory.add(account.id);\n            setWelcomeOpen(false);"));
  assert.ok(component.includes('sequence !== checkSequence'));
});

test('campaign expiry is shared by the banner and the welcome dialog', () => {
  assert.ok(component.includes('if (!isNewYearCelebrationActive()) {\n        setWelcomeOpen(false);'));
  assert.ok(component.includes('isNewYearWelcomeEligible(account)'));
});


test('resident welcome account bridge maps the active session user and fails closed', async () => {
  const start = backend.indexOf('window.nargisResidentWelcomeAccount=async()=>');
  assert.ok(start >= 0, 'backend must expose the resident welcome account bridge');
  const end = backend.indexOf('window.nargisRequestErrorMessage', start);
  assert.ok(end > start, 'backend bridge assignment must be complete');
  const bridgeSource = backend.slice(start, end).trim();
  let receivedOptions = null;
  const sandbox = {
    window: {},
    api: {
      sessionUser: async options => {
        receivedOptions = options;
        return { id: 'resident-session-user', created_at: '2026-12-31T20:00:00.000Z', email: 'private@example.test' };
      }
    }
  };
  vm.runInNewContext(bridgeSource, sandbox);
  assert.deepEqual(JSON.parse(JSON.stringify(await sandbox.window.nargisResidentWelcomeAccount())), {
    id: 'resident-session-user', createdAt: '2026-12-31T20:00:00.000Z'
  });
  assert.deepEqual(JSON.parse(JSON.stringify(receivedOptions)), { timeoutMs: 2600, diagnosticScope: 'resident-new-year-welcome' });

  sandbox.api.sessionUser = async () => null;
  assert.equal(await sandbox.window.nargisResidentWelcomeAccount(), null);
  sandbox.api.sessionUser = async () => ({ id: 'resident-session-user' });
  assert.equal(await sandbox.window.nargisResidentWelcomeAccount(), null);
});
