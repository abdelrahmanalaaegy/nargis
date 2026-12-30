'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=path=>fs.readFileSync(path,'utf8');
const media=read('src/resident-square-media.jsx');
const main=read('src/main.jsx');
const listing=read('src/listing-photo-v5.jsx');
const store=read('src/resident-store-workspace.jsx');
const cards=read('src/resident-catalog-shared.jsx');
const css=read('src/commerce-v4.css');
const relatedCss=read('src/resident-related-cards.css');

test('activity cards, store details and listing photos share one square media component',()=>{
 assert.match(media,/forwardRef/);
 assert.match(media,/resident-square-media/);
 assert.match(main,/ResidentSquareMedia ref=\{card\}/);
 assert.match(listing,/ResidentSquareMedia ref=\{ref\}/);
 assert.match(store,/ResidentSquareMedia className=\{.*resident-store-photo-stack/);
});

test('square images and category fallbacks fill the frame, contain, and stay centered',()=>{
 assert.match(css,/\.shell \.resident-square-media[\s\S]*aspect-ratio:1\/1/);
 assert.match(css,/resident-square-media>img[\s\S]*width:100%[\s\S]*height:100%/);
 assert.match(css,/max-height:none!important/);
 assert.match(css,/object-fit:contain!important;object-position:center center!important/);
 assert.match(css,/\.shell \.resident-square-media>\.lock-category-image/);
 assert.match(css,/\.shell \.resident-store-hero \.resident-square-media>\.resident-store-photo\{[\s\S]*height:100%!important[\s\S]*object-position:center center!important/);
});

test('store favorite and share actions are outside the image frame',()=>{
 const frameEnd=store.indexOf('</ResidentSquareMedia>');
 const actions=store.indexOf('<div className="commerce-store-cover-actions">');
 assert.ok(frameEnd>=0&&actions>frameEnd);
 assert.match(css,/\.commerce-store-cover-actions\{[\s\S]*position:static!important/);
});

test('directory favorite control is rendered in the actions row, not over the photo',()=>{
 const cover=cards.indexOf('<div className="lock-card-cover">');
 const coverEnd=cards.indexOf('</div>',cover);
 const favorite=cards.indexOf('className={\'lock-favorite\'',coverEnd);
 assert.ok(cover>=0&&coverEnd>cover&&favorite>coverEnd);
 assert.match(cards,/\{\(!row\.demo\|\|links\)\?\<div className="lock-card-actions"/);
 assert.match(css,/\.shell \.lock-card-actions \.lock-favorite\{[\s\S]*position:static!important/);
 assert.match(relatedCss,/resident-related-favorite\{position:absolute/);
 assert.match(css,/\.shell \.resident-related-favorite\{[\s\S]*position:static!important/);
});

test('real stored photo cases are covered by 360px and 390px Preview screenshot capture',()=>{
 const script=read('scripts/capture-resident-photo-previews.sh');
 for(const id of [
  '281d1c48-585c-4268-b5af-7ddbbb6baf12',
  'f337bea2-8e60-4fd9-b4db-5228096fa99b',
  'f7b3e3a6-ec4f-4318-8c97-b56cea3a454f',
  'b23cfd6a-f2c3-4b19-a67f-d552becd6fd8',
  'e95c87e0-a99e-4e71-845c-1578cdd114f0'
 ]) assert.ok(script.includes(id),id);
 assert.match(script,/360 800/);
 assert.match(script,/390 844/);
 assert.match(script,/--full-page/);
 assert.match(script,/resident-square-media/);
 assert.match(script,/\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\/);
});
