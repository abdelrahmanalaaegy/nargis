'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const read=path=>fs.readFileSync(path,'utf8');
const shell=read('src/main.jsx');
const routes=read('src/business-routes.jsx');
const workspace=read('src/business-photo-workspace.jsx');
const runtime=read('reference-ui.js');

test('every React-owned merchant photo route mounts its workspace and matching shell',()=>{
  assert.ok(shell.includes("hash.startsWith('#photo/business/')"),'the route is intentionally owned by React');
  assert.ok(shell.includes("routeHash.startsWith('#photo/business/')"),'the photo page uses the React merchant layout');
  assert.ok(routes.includes("import('./business-photo-workspace.jsx')"),'the photo workspace is lazy-loaded');
  assert.ok(routes.includes("routeHash.startsWith('#photo/business/')"),'the route is mounted by BusinessRoutes');
  assert.ok(workspace.includes('window.nargisBusinessPhotoData'),'the page loads the owner-scoped photo feed');
  assert.ok(workspace.includes('window.nargisSaveBusinessPhoto'),'the page saves through the existing photo API');
  assert.ok(runtime.includes('window.nargisBusinessPhotoData=async function(id)'), 'the photo read API exists in the shared runtime');
  assert.ok(runtime.includes('window.nargisSaveBusinessPhoto=async function(id,kind,image_b64)'), 'the photo write API exists in the shared runtime');
});
