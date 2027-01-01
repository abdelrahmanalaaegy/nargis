const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const component = readFileSync(path.join(root, 'src/resident-new-year.jsx'), 'utf8');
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
  assert.ok(!component.includes('isNewYearWelcomeEligible'));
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

test('welcome is independent of authentication and is shown once per browser', () => {
  assert.ok(component.includes("window.localStorage.getItem('nargis-resident-new-year-welcome-v2')"));
  assert.ok(component.includes("window.localStorage.setItem('nargis-resident-new-year-welcome-v2', 'shown')"));
  assert.ok(!component.includes('nargisResidentWelcomeAccount'));
  assert.ok(!component.includes('account?.id'));
  assert.ok(component.includes('let welcomeAttemptedInMemory = false;'));
  assert.ok(component.includes('if (!active || welcomeAttemptedInMemory) return undefined;'));
});

test('campaign expiry is shared by the banner and the welcome dialog', () => {
  assert.ok(component.includes('{welcomeOpen && active ? ('));
});


