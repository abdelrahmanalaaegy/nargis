'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('route chunk boundary records and displays sanitized render failure details',()=>{
 const source=fs.readFileSync('src/main.jsx','utf8');
 assert.match(source,/componentDidCatch\(error,info\)/);
 assert.match(source,/nargisRecordStartupDiagnostic\?\.\('route-chunk-error'/);
 assert.match(source,/componentStack/);
 assert.match(source,/errorStack/);
 assert.match(source,/resident-diagnostic-details/);
 assert.match(source,/تفاصيل الخطأ لإرسالها للدعم/);
 assert.match(source,/recorded\.message/);
 assert.match(source,/recorded\.componentStack/);
 assert.match(source,/recorded\.errorStack/);
});
test('startup diagnostics allow bounded stacks and redact personal data and URL parameters',()=>{
 const source=fs.readFileSync('startup.js','utf8');
 assert.match(source,/redacted-url-params/);
 assert.match(source,/componentStack','errorStack/);
 assert.match(source,/1800/);
 assert.match(source,/\[email\]/);
 assert.match(source,/\[phone\]/);
 assert.match(source,/\[credential\]/);
});
