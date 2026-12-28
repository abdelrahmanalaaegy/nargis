import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const component = readFileSync(new URL('../src/resident-new-year.jsx', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../src/resident-new-year.css', import.meta.url), 'utf8');
const residentHome = readFileSync(new URL('../src/resident-home-workspace.jsx', import.meta.url), 'utf8');
const businessHome = readFileSync(new URL('../src/business-home-workspace.jsx', import.meta.url), 'utf8');
const controlHome = readFileSync(new URL('../src/control-home-workspace.jsx', import.meta.url), 'utf8');

test('New Year banner is mounted only in the resident home route', () => {
  assert.match(residentHome, /import ResidentNewYearBanner from ['"]\.\/resident-new-year\.jsx['"]/);
  assert.match(residentHome, /<ResidentNewYearBanner\s*\/>/);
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
