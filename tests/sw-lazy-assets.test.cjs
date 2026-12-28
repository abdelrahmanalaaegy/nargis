'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const sw=fs.readFileSync('sw.js','utf8');

test('service worker installation does not precache optional artwork or editorial photos',()=>{
 const shell=sw.match(/const SHELL=\[([\s\S]*?)\];/);
 assert.ok(shell,'shell asset list exists');
 assert.doesNotMatch(shell[1],/\.\/(?:assets\/(?:hd|visual-lock)|assets\/editorial-)/);
 assert.match(sw,/await c\.addAll\(\[\.\.\.SHELL/);
 assert.match(sw,/const CACHE='nargis-shell-react-vite-v4'/);
 assert.match(sw,/const ROLE_NOTIFICATION_ICON=runtimeRole==='business'\?/);
 assert.match(shell[1],/ROLE_NOTIFICATION_ICON/);
 assert.doesNotMatch(shell[1],/install-v2-512/);
 assert.doesNotMatch(shell[1],/assets\/brand\/(?:resident|business|control)-install-v2-192/);
});

test('optional images are cached only after an actual successful request',()=>{
 const start=sw.indexOf('async function runtimeImageResponse(');
 const end=sw.indexOf('// Cache only versioned, build-generated JavaScript chunks',start);
 assert.ok(start>=0&&end>start);
 const handler=sw.slice(start,end);
 assert.match(handler,/await c\.match\(request\)/);
 assert.match(handler,/await fetch\(request\)/);
 assert.match(handler,/response\.ok/);
 assert.ok(handler.includes('image\\/'),'image content type is checked');
 assert.match(handler,/await c\.put\(request,response\.clone\(\)\)/);
 assert.match(sw,/u\.pathname\.includes\('\/assets\/'\)/);
});

test('failed optional image requests do not reject service worker installation',()=>{
 const installStart=sw.indexOf("self.addEventListener('install'");
 const installEnd=sw.indexOf("self.addEventListener('activate'",installStart);
 const install=sw.slice(installStart,installEnd);
 assert.doesNotMatch(install,/runtimeImageResponse/);
 assert.match(install,/c\.addAll/);
});

test('high-density image failures fetch the lazy low-density fallback before failing',()=>{
 const start=sw.indexOf('async function hdImageResponse(');
 const end=sw.indexOf('// Cache same-origin images only after',start);
 assert.ok(start>=0&&end>start);
 const handler=sw.slice(start,end);
 assert.match(handler,/c\.match\(fallback\)/);
 assert.match(handler,/fetch\(fallback\)/);
 assert.match(handler,/response\.ok/);
});

function serviceWorkerFunction(name,nextMarker,globals){
 const start=sw.indexOf('async function '+name+'(');
 const end=sw.indexOf(nextMarker,start);
 assert.ok(start>=0&&end>start,name+' function exists');
 return vm.runInNewContext('('+sw.slice(start,end).trim()+')',globals);
}
function imageResponse(label){
 return {label,ok:true,status:200,redirected:false,headers:{get:()=> 'image/webp'},clone(){return this;}};
}

test('optional image loads from network when opening Cache Storage fails',async()=>{
 const request={url:'https://example.test/assets/optional.webp'};
 const expected=imageResponse('network-image');
 const calls=[];
 const handler=serviceWorkerFunction('runtimeImageResponse','// Cache only versioned, build-generated JavaScript chunks',{
  caches:{open:async()=>{throw new Error('storage unavailable');}},
  fetch:async value=>{calls.push(value);return expected;}
 });
 const result=await handler(request);
 assert.equal(result,expected);
 assert.deepEqual(calls,[request]);
});

test('high-density image falls back to network when Cache Storage fails',async()=>{
 const request={url:'https://example.test/assets/editorial-hero-960.webp'};
 const fallback='/assets/editorial-hero-640.webp';
 const expected=imageResponse('fallback-image');
 const calls=[];
 const handler=serviceWorkerFunction('hdImageResponse','// Cache same-origin images only after',{
  caches:{open:async()=>{throw new Error('storage unavailable');}},
  fetch:async value=>{
   calls.push(value);
   if(value===request)throw new Error('high-density request failed');
   if(value===fallback)return expected;
   throw new Error('unexpected request');
  }
 });
 const result=await handler(request,fallback);
 assert.equal(result,expected);
 assert.deepEqual(calls,[request,fallback]);
});
