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

test('New Year banner is mounted only in the resident home route', () => {
  assert.match(residentHome, /import ResidentNewYearBanner, \{ isNewYearCelebrationActive \} from ['"]\.\/resident-new-year\.jsx['"]/);
  assert.match(residentHome, /<ResidentNewYearBanner\s*\/>/);
  assert.match(residentHome, /isNewYearCelebrationActive/);
  assert.match(residentHome, /newYearActive&&visibleSections\?\.has\('offers'\)/);
  assert.match(residentHome, /setInterval\(refresh,60_000\)/);
  assert.doesNotMatch(businessHome, /resident-new-year/);
  assert.doesNotMatch(controlHome, /resident-new-year/);
});

test('New Year banner is automatically limited to Dec 28, 2026 through Jan 3, 2027', () => {
  assert.ok(component.includes("timeZone: 'Africa/Cairo'"));
  assert.ok(component.includes("date >= '2026-12-28' && date < '2027-01-04'"));
  assert.match(component, /if \(!active\) return null/);
  assert.match(component, /setInterval\(refresh, 60_000\)/);
});

test('New Year visual effects respect reduced-motion preferences', () => {
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(styles, /resident-new-year__confetti\{display:none\}/);
});

test('New Year welcome is limited to accounts created during the shared campaign window', () => {
  assert.match(component, /function isNewYearWelcomeEligible\(account, now = new Date\(\)\)/);
  assert.match(component, /new Date\(2026, 11, 28, 0, 0, 0, 0\)/);
  assert.match(component, /new Date\(2027, 0, 4, 0, 0, 0, 0\)/);
  assert.match(component, /isNewYearCelebrationActive\(now\)/);
  assert.match(component, /window\.nargisResidentWelcomeAccount\?\.\(\)/);
  assert.match(component, /nargis-resident-new-year-welcome-v1:/);
  assert.match(component, /localStorage\.setItem\(key, 'shown'\)/);
  assert.match(component, /nargis-auth-session-updated/);
  assert.match(component, /nargis-auth-changed/);
});

test('New Year welcome is a dismissible compact dialog and does not block home navigation', () => {
  assert.match(component, /role="dialog"/);
  assert.match(component, /aria-modal="true"/);
  assert.match(component, /إغلاق نافذة الترحيب/);
  assert.match(component, /ابدأ الاستكشاف/);
  assert.match(styles, /resident-new-year-welcome-backdrop\{position:fixed/);
  assert.match(styles, /width:min\(100%,350px\)/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
});


test('Cairo campaign boundaries are timezone-stable at both midnight edges', () => {
  assert.ok(component.includes("timeZone: 'Africa/Cairo'"));
  assert.ok(component.includes("NEW_YEAR_CAMPAIGN_START = Date.parse('2026-12-27T22:00:00.000Z'"));
  assert.ok(component.includes("NEW_YEAR_CAMPAIGN_END = Date.parse('2027-01-03T22:00:00.000Z'"));
  assert.ok(component.includes('createdAt >= NEW_YEAR_CAMPAIGN_START && createdAt < NEW_YEAR_CAMPAIGN_END'));
  assert.ok(component.includes('instant >= NEW_YEAR_CAMPAIGN_START && instant < NEW_YEAR_CAMPAIGN_END'));
});

test('welcome dialog manages focus and supports keyboard dismissal', () => {
  assert.ok(component.includes('previousFocus?.isConnected) previousFocus.focus()'));
  assert.ok(component.includes('firstFocus?.focus()'));
  assert.ok(component.includes("event.key === 'Escape'"));
  assert.ok(component.includes("event.key !== 'Tab'"));
  assert.ok(component.includes('dialogRef'));
});

test('account changes re-check one-time state and stale session responses are ignored', () => {
  assert.match(component, /seenInMemory\.has\(account\.id\)[\s\S]*?setWelcomeOpen\(false\)/);
  assert.match(component, /localStorage\.getItem\(key\) === 'shown'[\s\S]*?setWelcomeOpen\(false\)/);
  assert.ok(component.includes('sequence !== checkSequence'));
});
