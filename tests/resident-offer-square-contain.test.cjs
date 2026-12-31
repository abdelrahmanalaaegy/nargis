const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

const css = readFileSync('src/commerce-v4.css', 'utf8');
const offers = readFileSync('src/resident-offers.jsx', 'utf8');

test('resident offer cards keep ListingPhoto as their photo source', () => {
  assert.ok(offers.includes('kind="offer"'));
  assert.ok(offers.includes('className="offer-card-photo"'));
});

test('resident offer photo frame and clickable wrapper are square', () => {
  assert.ok(css.includes('.shell .resident-offers .offer-card>a{display:block;align-self:start;width:100%;aspect-ratio:1/1;'));
  assert.ok(css.includes('.shell .resident-offers .offer-card-photo.listing-photo-v5{display:grid;width:100%;height:auto;min-height:0;aspect-ratio:1/1;'));
  const legacyRule = css.indexOf('.offer-card-photo.listing-photo-v5{width:100%;aspect-ratio:16/10}');
  const squareOverride = css.lastIndexOf('.shell .resident-offers .offer-card-photo.listing-photo-v5{');
  assert.ok(legacyRule >= 0 && squareOverride > legacyRule, 'the scoped 1:1 rule must override the legacy 16:10 rule');
});

test('resident offer images use contain rather than cover', () => {
  assert.ok(css.includes('.shell .resident-offers .offer-card-photo.listing-photo-v5>img{width:100%;height:100%;object-fit:contain}'));
});

test('offer photo rules leave unrelated activity and product media rules unchanged', () => {
  assert.ok(css.includes('.ux-listing-cover>.listing-photo-v5{width:100%;aspect-ratio:508/320}'));
  assert.ok(css.includes('.resident-store-item-icon>.listing-photo-v5{width:100%;height:100%}'));
});
