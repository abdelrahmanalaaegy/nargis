const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const source=fs.readFileSync('reference-ui.js','utf8');
const route=source.slice(source.indexOf('route=function(){'),source.indexOf('\n};',source.indexOf('route=function(){'))+3);

test('React-owned merchant growth route bypasses the legacy router',()=>{
 const guard=route.indexOf("if(window.nargisReactOwnsRoute?.()){videoMark();return;}");
 const legacy=route.indexOf('videoBeforeRoute();videoDecor();');
 assert.ok(guard>=0,'React ownership guard must exist');
 assert.ok(legacy>guard,'React-owned routes must return before legacy route delegation');
});

test('legacy routing remains available when React does not own the route',()=>{
 assert.match(route,/if\(window\.nargisReactOwnsRoute\?\.\(\)\)\{videoMark\(\);return;\}[\s\S]*videoBeforeRoute\(\);videoDecor\(\);/);
});

test('resident React-owned routes retain their existing early-return handling',()=>{
 assert.match(route,/\['home','directory-ui','offers-ui','maintenance-ui','more'\]/);
 assert.match(route,/else if\(!window\.nargisReactOwnsRoute\?\.\(\)\)fail\(v\);return;/);
});
