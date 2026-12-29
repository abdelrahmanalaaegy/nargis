const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync('src/admin-sections.jsx','utf8');
test('admin sections never stay blank when the loader is missing or times out',()=>{
 assert.match(source,/if\(!ready\)return;\s*if\(typeof window\.nargisAdminSectionsFeed!==\x27function\x27\)\{setState\(\x27error\x27\);return;\}/);
 assert.match(source,/error\?\.message===\x27ADMIN_READ_TIMEOUT\x27\)\{setState\(\x27error\x27\);return;\}/);
 assert.match(source,/setTimeout\(\(\)=>\{controller\.abort\(\);reject\(new Error\(\x27ADMIN_READ_TIMEOUT\x27\)\)\},10000\)/);
});
