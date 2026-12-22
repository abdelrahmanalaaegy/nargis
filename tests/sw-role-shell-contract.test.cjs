const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');

test('each role service worker installs the Pages entry document actually published as index.html',()=>{
 const sw=read('sw.js');
 assert.match(sw,/const ROLE_HTML='\.\/index\.html';/);
 assert.doesNotMatch(sw,/const ROLE_HTML=runtimeRole===/);
 assert.match(sw,/const SHELL=\[\s*'\.\/',ROLE_HTML,/);
 assert.match(sw,/await c\.addAll\(\[\.\.\.SHELL/);
});

test('role-specific manifests remain selected independently of the shared entry filename',()=>{
 const sw=read('sw.js');
 assert.match(sw,/runtimeRole==='business'\?'\.\/business\.webmanifest'/);
 assert.match(sw,/runtimeRole==='control'\?'\.\/control\.webmanifest'/);
 assert.match(sw,/ROLE_MANIFEST/);
});

test('the published Pages entry documents are role-specific builds copied to index.html',()=>{
 const vite=read('vite.config.js');
 assert.match(vite,/\['business','business\.html'\]/);
 assert.match(vite,/\['control','control\.html'\]/);
 assert.match(vite,/\['resident','index\.html'\]/);
});
