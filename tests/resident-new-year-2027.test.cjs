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
  assert.match(component, /year === 2026 && month === 11 && day >= 28/);
  assert.match(component, /year === 2027 && month === 0 && day <= 3/);
  assert.match(component, /if \(!active\) return null/);
  assert.match(component, /setInterval\(refresh, 60_000\)/);
});

test('New Year visual effects respect reduced-motion preferences', () => {
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(styles, /resident-new-year__confetti\{display:none\}/);
});
