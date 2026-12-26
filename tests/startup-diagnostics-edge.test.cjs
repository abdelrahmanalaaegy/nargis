'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
const {webcrypto}=require('node:crypto');

const source=fs.readFileSync('supabase/functions/nargis-startup-diagnostics-v1/index.ts','utf8');

function loadHandler(){
 let handler;
 vm.runInNewContext(stripTypeScriptTypes(source),{
  Deno:{serve:fn=>{handler=fn}},
  Request,Response,URL,TextDecoder,ReadableStream,
  crypto:webcrypto,
  console:{log(){}}
 });
 assert.equal(typeof handler,'function');
 return handler;
}

test('startup diagnostics rejects chunked request bodies over 32 KiB without trusting content-length',async()=>{
 const handler=loadHandler();
 const chunks=[new TextEncoder().encode('x'.repeat(18000)),new TextEncoder().encode('x'.repeat(18000))];
 const body=new ReadableStream({start(controller){for(const chunk of chunks)controller.enqueue(chunk);controller.close();}});
 const request=new Request('https://fixture.invalid',{
  method:'POST',
  headers:{origin:'https://elnargis.pages.dev'},
  body,
  duplex:'half'
 });
 assert.equal(request.headers.get('content-length'),null);
 const response=await handler(request);
 assert.equal(response.status,413);
 assert.equal((await response.json()).error,'payload_too_large');
});

test('startup diagnostics accepts a bounded valid event batch',async()=>{
 const handler=loadHandler();
 const request=new Request('https://fixture.invalid',{
  method:'POST',
  headers:{origin:'https://elnargis.pages.dev','content-type':'application/json'},
  body:JSON.stringify({events:[{role:'resident',type:'boot-timeout',page:'/'}]})
 });
 const response=await handler(request);
 assert.equal(response.status,200);
 assert.equal((await response.json()).accepted,1);
});
