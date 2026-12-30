'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const workspace=fs.readFileSync('src/resident-directory-workspace.jsx','utf8');

test('resident directory uses the shared cancellable request lifecycle',()=>{
 assert.match(workspace,/createResidentDirectoryRequestGate/);
 assert.match(workspace,/scheduleResidentDirectoryRequest/);
 assert.match(workspace,/runResidentDirectoryRequest/);
 assert.match(workspace,/request\.cancel\(\)/);
 assert.match(workspace,/window\.nargisCancelDirectoryPage\?\.\(\)/);
});

test('resident directory keeps the previous page visible during refresh and preserves its query label',()=>{
 assert.match(workspace,/setResult\(old=>old\.state==='ready'\s*\?\{\.\.\.old,refreshing:true,refreshError:false\}/);
 assert.match(workspace,/const displayedQuery=result\.state==='ready'&&typeof result\.queryKey==='string'\?result\.queryKey:q/);
 assert.match(workspace,/directory-refresh-status-background/);
});

test('resident directory merges later pages and shows extra loading inside the existing results',()=>{
 assert.match(workspace,/mergeResidentDirectoryPage\(result,/);
 assert.match(workspace,/result\.scopeKey===scopeKey&&Number\(result\.page\)===page/);
 assert.match(workspace,/result\.state==='ready'&&result\.extrasState==='loading'\?\s*<p className="directory-refresh-status directory-refresh-status-background"/);
 assert.match(workspace,/disabled=\{result\.refreshing\|\|result\.extrasState==='loading'\}/);
});

test('resident directory cache is bounded and invalidated on data or auth changes',()=>{
 assert.match(workspace,/RESIDENT_DIRECTORY_CACHE_TTL_MS=30000,RESIDENT_DIRECTORY_CACHE_MAX=8/);
 assert.match(workspace,/nargis-data-cache-invalidated/);
 assert.match(workspace,/nargis-auth-changed/);
 assert.match(workspace,/nargis-demo-change/);
 assert.match(workspace,/rememberResidentDirectoryResult\(requestKey/);
});
