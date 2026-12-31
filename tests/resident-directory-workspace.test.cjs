'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const workspace = fs.readFileSync(path.join(__dirname, '../src/resident-directory-workspace.jsx'), 'utf8');
const source = fs.readFileSync(path.join(__dirname, '../reference-ui.js'), 'utf8');

test('resident directory workspace uses the shared request gate and runner', () => {
  assert.match(workspace, /createResidentDirectoryRequestGate/);
  assert.match(workspace, /runResidentDirectoryRequest\(/);
  assert.match(workspace, /fetchPage:\(\{signal\}\)=>window\.nargisDirectoryPage\(\{q,cat,sort,page,area,signal\}\)/);
  assert.match(workspace, /isCurrent:request\.isCurrent/);
  assert.match(workspace, /signal:request\.signal/);
});

test('resident directory publishes base results before completing extras', () => {
  assert.match(workspace, /onBase:\(initial,hasExtras\)=>/);
  assert.match(workspace, /onComplete:complete=>/);
  assert.match(workspace, /extrasState:hasExtras\?'loading':initial\.extrasState/);
  assert.match(workspace, /extrasState:'ready'/);
});

test('resident directory cleanup cancels the timer, gate request, and legacy source epoch', () => {
  assert.match(workspace, /cancelScheduled\(\)/);
  assert.match(workspace, /request\.cancel\(\)/);
  assert.match(workspace, /window\.nargisCancelDirectoryPage\?\.\(\)/);
});

test('directory cursor writes are guarded after each asynchronous source response', () => {
  assert.match(source, /api\.rest\(table,p,\{signal\}\);if\(!stillCurrent\(\)\|\|signal\?\.aborted\)return \[\];rememberDirectoryCursor/);
  assert.match(source, /api\.rest\('community_posts',p,\{signal\}\);if\(!stillCurrent\(\)\|\|signal\?\.aborted\)return \[\];rememberDirectoryCursor/);
  assert.match(source, /api\.rest\('important_places',p,\{public:true,signal\}\);\s*if\(!stillCurrent\(\)\|\|signal\?\.aborted\)return \[\];/);
});

test('extras loader accepts the runner signal and rejects cancelled or stale completion', () => {
  assert.match(source, /const loadExtras=async\(\{signal:extraSignal\}=\{\}\)=>/);
  assert.match(source, /if\(extraSignal\?\.aborted\)return null/);
  assert.match(source, /!stillCurrent\(\)\|\|signal\?\.aborted\|\|extraSignal\?\.aborted/);
});
