const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const component = readFileSync(path.join(root, 'src/resident-new-year.jsx'), 'utf8');
const styles = readFileSync(path.join(root, 'src/resident-new-year.css'), 'utf8');
const residentHome = readFileSync(path.join(root, 'src/resident-home-workspace.jsx'), 'utf8');
const businessHome = readFileSync(path.join(root, 'src/business-home-workspace.jsx'), 'utf8');
const controlHome = readFileSync(path.join(root, 'src/control-home-workspace.jsx'), 'utf8');

test('New Year fireworks are rendered as a decorative overlay on the resident home page', () => {
  assert.ok(residentHome.includes("import ResidentNewYearFireworks, { isNewYearCelebrationActive } from './resident-new-year.jsx'"));
  assert.ok(residentHome.includes('<ResidentNewYearFireworks active={newYearActive}/>'));
  assert.ok(residentHome.indexOf('<ResidentNewYearFireworks') > residentHome.indexOf('<footer className="resident-home-footer">'));
  assert.ok(residentHome.includes('isNewYearCelebrationActive'));
  assert.ok(residentHome.includes('setInterval(refresh,60_000)'));
  assert.ok(!residentHome.includes('<ResidentNewYearBanner'));
  assert.ok(!businessHome.includes('resident-new-year'));
  assert.ok(!controlHome.includes('resident-new-year'));
});

test('Fireworks are scattered through the full home page without blocking activity interactions', () => {
  assert.ok(component.includes('Array.from({ length: 9 }'));
  assert.ok(styles.includes('.resident-new-year-fireworks{position:absolute'));
  assert.ok(styles.includes('inset:0'));
  assert.ok(styles.includes('pointer-events:none'));
  assert.ok(styles.includes('.resident-home{position:relative}'));
  for (let index = 1; index <= 9; index++) assert.ok(styles.includes('.resident-new-year-firework--' + index));
});

test('New Year fireworks use Cairo local dates and the agreed campaign window', () => {
  assert.ok(component.includes("timeZone: 'Africa/Cairo'"));
  assert.ok(component.includes("date >= '2026-12-28' && date < '2027-01-04'"));
  assert.ok(component.includes("NEW_YEAR_CAMPAIGN_START = Date.parse('2026-12-27T22:00:00.000Z'"));
  assert.ok(component.includes("NEW_YEAR_CAMPAIGN_END = Date.parse('2027-01-03T22:00:00.000Z'"));
});

test('Fireworks respect reduced-motion preferences and remain decorative', () => {
  assert.ok(styles.includes('prefers-reduced-motion:reduce'));
  assert.ok(styles.includes('.resident-new-year-firework{animation:none;opacity:.24'));
  assert.ok(component.includes('aria-hidden="true"'));
});

test('New Year fireworks contain no welcome dialog, modal, or per-device dismissal state', () => {
  assert.ok(!component.includes('role="dialog"'));
  assert.ok(!component.includes('localStorage'));
  assert.ok(!component.includes('welcomeOpen'));
  assert.ok(!component.includes('nargisResidentWelcomeAccount'));
});
