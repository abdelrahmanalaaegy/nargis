const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

const css = readFileSync(new URL('../src/commerce-v4.css', import.meta.url), 'utf8');
const offers = readFileSync(new URL('../src/resident-offers.jsx', import.meta.url), 'utf8');

test('resident offer cards keep the ListingPhoto component as their photo source', () => {
  assert.match(offers, /<ListingPhoto\\s+kind="offer"[^>]*className="offer-card-photo"/);
});

test('resident offer photo frame and its clickable wrapper are square', () => {
  assert.match(css, /\.shell \.resident-offers \.offer-card>a\\{[^}]*aspect-ratio:1\\/1/);
  assert.match(css, /\.shell \.resident-offers \.offer-card-photo\\.listing-photo-v5\\{[^}]*aspect-ratio:1\\/1/);
  assert.doesNotMatch(css, /\.offer-card-photo\\.listing-photo-v5\\{[^}]*aspect-ratio:16\\/10/);
});

test('resident offer source images use contain rather than crop', () => {
  assert.match(css, /\.shell \.resident-offers \.offer-card-photo\\.listing-photo-v5>img\\{[^}]*object-fit:contain/);
  assert.doesNotMatch(css, /\.shell \.resident-offers \.offer-card-photo\\.listing-photo-v5>img\\{[^}]*object-fit:cover/);
});

test('offer photo sizing does not change unrelated activity or product media rules', () => {
  assert.match(css, /\.ux-listing-cover>\.listing-photo-v5\\{width:100%;aspect-ratio:508\\/320\\}/);
  assert.match(css, /\.resident-store-item-icon>\.listing-photo-v5\\{width:100%;height:100%\\}/);
});
