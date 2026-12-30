'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const main = fs.readFileSync('src/main.jsx', 'utf8');
const directory = fs.readFileSync('src/resident-directory-workspace.jsx', 'utf8');
const store = fs.readFileSync('src/resident-store-workspace.jsx', 'utf8');
const referenceUi = fs.readFileSync('reference-ui.js', 'utf8');
const merchantRuntime = fs.readFileSync('n05.js', 'utf8');
const routes = ['src/resident-routes.jsx', 'src/business-routes.jsx', 'src/control-routes.jsx']
  .map(file => fs.readFileSync(file, 'utf8'));

test('offscreen category artwork uses native lazy loading and async decoding', () => {
  assert.match(main, /function ReferenceCategoryArt\([\s\S]*?loading="lazy" decoding="async"/);
  assert.match(main, /loading="lazy" decoding="async"\/>/);
});

test('directory search remains debounced and results remain paginated', () => {
  assert.match(directory, /scheduleResidentDirectoryRequest\(/);
  assert.match(directory, /runResidentDirectoryRequest\(/);
  assert.match(directory, /fetchPage:\(\)=>window\.nargisDirectoryPage\(\{q,cat,sort,page,area,signal:request\.signal\}\)/);
  assert.match(directory, /const delay=q\.trim\(\)&&q!==previousQuery\.current\?400:0/);
  assert.match(directory, /result\.hasMore/);
});

test('all three role route trees retain route-level lazy loading', () => {
  for (const source of routes) assert.match(source, /React\.lazy|import\(/);
});

test('resident search fans out independent result sources concurrently', () => {
  assert.match(referenceUi, /const shopsPromise=businessCursor===false\?Promise\.resolve\(\[\]\):videoDirectoryRows/);
  assert.match(referenceUi, /const secondaryPromise=Promise\.all\(\[listingQuery\('catalog_items','products'\),listingQuery\('offers','offers'\),postQuery\(\),placesQuery\(\)\]\)/);
  assert.match(referenceUi, /const shops=await shopsPromise/);
  assert.match(referenceUi, /const loadExtras=async/);
  assert.match(referenceUi, /extrasState:'loading',loadExtras/);
  assert.match(directory, /onBase:\(initial,hasExtras\)=>/);
  assert.match(directory, /onComplete:\(complete\)=>/);
  assert.match(directory, /fetchPage:\(\)=>window\.nargisDirectoryPage/);
  assert.match(directory, /onBase:\(initial,hasExtras\)=>/);
  assert.match(directory, /onComplete:\(complete\)=>/);
  assert.match(directory, /fetchPage:\(\)=>window\.nargisDirectoryPage/);
  assert.match(directory, /result\.extrasState==='loading'/);
  assert.match(directory, /result\.extrasState==='error'/);
});

test('resident activity paints its business shell before secondary data resolves', () => {
  assert.match(referenceUi, /const loadExtras=async/);
  assert.match(store, /task\.basePromise\.then\(data=>/);
  assert.match(store, /task\.completePromise\.then\(data=>/);
  assert.match(store, /const \{loadExtras,\.\.\.base\}=data/);
  assert.match(store, /const extras=typeof loadExtras==='function'\?await loadExtras\(\):\{\}/);
  assert.match(store, /result\.extrasState==='loading'/);
  const start = referenceUi.indexOf('window.nargisResidentStoreData=async function');
  const end = referenceUi.indexOf('// Restore the approved loyalty workflow', start);
  assert.ok(start >= 0 && end > start);
  const loaders = referenceUi.slice(start, end);
  assert.doesNotMatch(loaders, /select:'\*'/);
  assert.match(loaders, /const photoPromise=card\?\.photo\?Promise\.resolve\(card\.photo\):typeof window\.nargisApprovedBusinessPhoto==='function'\?window\.nargisApprovedBusinessPhoto\(id,\{signal\}\):Promise\.resolve\(null\)/);
  assert.match(loaders, /const \[items,offers,photo,availability\]=await Promise\.all\(/);
  assert.match(loaders, /businesses!inner\(id\)/);
});

test('review and merchant reads use explicit column lists', () => {
  assert.match(merchantRuntime, /reviewFields05\[t\]/);
  assert.match(merchantRuntime, /business_verifications',\{select:'business_id,status'/);
  assert.match(merchantRuntime, /loyalty_programs',\{select:'id,reward,target,status'/);
  assert.doesNotMatch(merchantRuntime, /select:'\*'/);
});
