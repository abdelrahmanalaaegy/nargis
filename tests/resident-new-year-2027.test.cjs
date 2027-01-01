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
  assert.match(residentHome, /import ResidentNewYearBanner, \\{ isNewYearCelebrationActive \\} from ['"]\\.\\/resident-new-year\\.jsx['"]/);
  assert.match(residentHome, /<ResidentNewYearBanner\\s*\\/>/);
  assert.match(residentHome, /isNewYearCelebrationActive/);
  assert.match(residentHome, /newYearActive&&visibleSections\\?\\.has\\('offers'\\)/);
  assert.match(residentHome, /setInterval\\(refresh,60_000\\)/);
  assert.doesNotMatch(businessHome, /resident-new-year/);
  assert.doesNotMatch(controlHome, /resident-new-year/);
});

test('New Year banner and welcome use Cairo local dates, not the device timezone', () => {
  assert.ok(component.includes("timeZone: 'Africa/Cairo'"));
  assert.ok(component.includes("date >= '2026-12-28' && date < '2027-01-04'"));
  assert.ok(component.includes("NEW_YEAR_CAMPAIGN_START = Date.parse('2026-12-27T22:00:00.000Z'"));
  assert.ok(component.includes("NEW_YEAR_CAMPAIGN_END = Date.parse('2027-01-03T22:00:00.000Z'"));
  assert.match(component, /if \\(!active\\) return null/);
  assert.match(component, /setInterval\\(refresh, 60_000\\)/);
});

test('New Year visual effects respect reduced-motion preferences', () => {
  assert.match(styles, /prefers-reduced-motion:\\s*reduce/);
  assert.match(styles, /resident-new-year__confetti\\{display:none\\}/);
});

test('welcome eligibility uses Cairo campaign instants for account creation and current time', () => {
  assert.ok(component.includes('createdAt >= NEW_YEAR_CAMPAIGN_START && createdAt < NEW_YEAR_CAMPAIGN_END'));
  assert.ok(component.includes('instant >= NEW_YEAR_CAMPAIGN_START && instant < NEW_YEAR_CAMPAIGN_END'));
  assert.ok(component.includes('window.nargisResidentWelcomeAccount?.()'));
  assert.ok(component.includes('nargis-resident-new-year-welcome-v1:'));
  assert.ok(component.includes("localStorage.setItem(key, 'shown')"));
  assert.ok(component.includes('nargis-auth-session-updated'));
  assert.ok(component.includes('nargis-auth-changed'));
});

test('welcome dialog has accessible semantics, focus management, keyboard trap and Escape dismissal', () => {
  assert.ok(component.includes('role="dialog"'));
  assert.ok(component.includes('aria-modal="true"'));
  assert.ok(component.includes('ref={dialogRef}'));
  assert.ok(component.includes('focusables()[0]?.focus()'));
  assert.ok(component.includes("event.key === 'Escape'"));
  assert.ok(component.includes("event.key !== 'Tab'"));
  assert.ok(component.includes('previousFocus?.isConnected'));
  assert.ok(component.includes('previousFocus.focus()'));
  assert.ok(component.includes('إغلاق نافذة الترحيب'));
  assert.ok(component.includes('ابدأ الاستكشاف'));
  assert.match(styles, /resident-new-year-welcome-backdrop\\{position:fixed/);
  assert.match(styles, /width:min\\(100%,350px\\)/);
});

test('switching to an account that already saw the welcome closes the previous account dialog', () => {
  assert.match(component, /seenInMemory\\.has\\(account\\.id\\)[\\s\\S]*?setWelcomeOpen\\(false\\)/);
  assert.match(component, /localStorage\\.getItem\\(key\\) === 'shown'[\\s\\S]*?setWelcomeOpen\\(false\\)/);
  assert.ok(component.includes('sequence !== checkSequence'));
});
