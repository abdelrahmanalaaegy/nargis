const {test,before}=require('node:test');
const assert=require('node:assert/strict');
const React=require('react');
const {createRoot}=require('react-dom/client');
const {act}=React;
const {useEffect}=React;
const {JSDOM}=require('jsdom');
let createResidentStoreCardCache,mergeResidentStoreResult,useResidentStoreCardSnapshot;
before(async()=>{
 ({createResidentStoreCardCache,mergeResidentStoreResult}=await import('../src/resident-store-card-cache.js'));
 ({useResidentStoreCardSnapshot}=await import('../src/use-resident-store-card-snapshot.js'));
});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
function setupDom(){
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://nargis.test/'});
 global.window=dom.window;global.document=dom.window.document;
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:dom.window.navigator});
 return dom;
}
let activeCache;
function makeSnapshot(cache,id){
 const card=cache.get(id);if(!card)return null;
 return {state:'partial',business:{id:card.id,name:card.name},photoCover:card.photo?.src||null,photoCoverLegacy:false,_residentCardSnapshotPhoto:!!card.photo,items:[],offers:[],extrasState:'loading'};
}
function getSnapshot(id){return makeSnapshot(activeCache,id);}
function Harness({id,cache,ready,onRender}){
 const [result,setSnapshotResult]=useResidentStoreCardSnapshot(id,{getSnapshot,subscribe:cache.subscribe});
 const setResult=next=>setSnapshotResult(previous=>typeof next==='function'?next(previous):mergeResidentStoreResult(previous,next));
 useEffect(()=>{
  if(!ready)return;
  setResult({state:'ready',business:{id,name:'الاسم الكامل',public_location:'موقع النشاط'},items:[{id:'item-1'}],offers:[{id:'offer-1'}],extrasState:'ready',photoCover:null});
 },[ready,id]);
 onRender(result);
 return React.createElement('output',{'data-testid':'result'},JSON.stringify(result));
}
test('React cache clear removes a partial card snapshot and its cached photo',async()=>{
 const dom=setupDom();const cache=createResidentStoreCardCache({loadPhoto:async()=>'cached-photo.jpg'});activeCache=cache;
 cache.remember({id:'partial',name:'ملخص مؤقت'});await new Promise(resolve=>setImmediate(resolve));
 const root=createRoot(document.getElementById('root'));let rendered;
 await act(async()=>root.render(React.createElement(Harness,{id:'partial',cache,onRender:value=>{rendered=value;}})));
 assert.equal(rendered.state,'partial');assert.equal(rendered.photoCover,'cached-photo.jpg');
 await act(async()=>cache.clear());
 assert.equal(rendered.state,'loading');assert.equal(rendered.business,undefined);
 await act(async()=>root.unmount());dom.window.close();
});
test('React cache clear removes cached photo but preserves fully loaded activity details',async()=>{
 const dom=setupDom();const cache=createResidentStoreCardCache({loadPhoto:async()=>'cached-photo.jpg'});activeCache=cache;
 cache.remember({id:'ready',name:'ملخص مؤقت'});await new Promise(resolve=>setImmediate(resolve));
 const root=createRoot(document.getElementById('root'));let rendered;
 await act(async()=>root.render(React.createElement(Harness,{id:'ready',cache,ready:false,onRender:value=>{rendered=value;}})));
 assert.equal(rendered.photoCover,'cached-photo.jpg');
 await act(async()=>root.render(React.createElement(Harness,{id:'ready',cache,ready:true,onRender:value=>{rendered=value;}})));
 assert.equal(rendered.state,'ready');assert.equal(rendered.business.name,'الاسم الكامل');assert.equal(rendered.photoCover,'cached-photo.jpg');
 assert.equal(rendered.items[0].id,'item-1');assert.equal(rendered.offers[0].id,'offer-1');
 await act(async()=>cache.clear());
 assert.equal(rendered.state,'ready');assert.equal(rendered.business.name,'الاسم الكامل');
 assert.equal(rendered.business.public_location,'موقع النشاط');assert.equal(rendered.items[0].id,'item-1');
 assert.equal(rendered.offers[0].id,'offer-1');assert.equal(rendered.extrasState,'ready');
 assert.equal(rendered.photoCover,null);assert.equal(rendered._residentCardSnapshotPhoto,false);
 await act(async()=>root.unmount());dom.window.close();
});
