const {test,before}=require('node:test');
const assert=require('node:assert/strict');
const React=require('react');
const {createRoot}=require('react-dom/client');
const {act}=React;
const {JSDOM}=require('jsdom');
let createResidentStoreCardCache,useResidentStoreCardSnapshot;
before(async()=>{
 ({createResidentStoreCardCache}=await import('../src/resident-store-card-cache.js'));
 ({useResidentStoreCardSnapshot}=await import('../src/use-resident-store-card-snapshot.js'));
});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
function setupDom(){
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://nargis.test/'});
 global.window=dom.window;global.document=dom.window.document;
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:dom.window.navigator});
 return dom;
}
function snapshotOf(card){
 if(!card)return null;
 return {state:'partial',business:{id:card.id,name:card.name},photoCover:card.photo?.src||null,items:[],offers:[],extrasState:'loading'};
}
function Harness({id,cache,onRender}){
 const [result]=useResidentStoreCardSnapshot(id,{getSnapshot:snapshotOfCache,subscribe:cache.subscribe});
 onRender(result);
 return React.createElement('output',{'data-testid':'result'},JSON.stringify(result));
}
function snapshotOfCache(id){return snapshotOf(activeCache.get(id));}
let activeCache;
test('React mount subscribes to a related activity and repaints when its delayed approved photo resolves',async()=>{
 const dom=setupDom();let resolvePhoto;const cache=createResidentStoreCardCache({loadPhoto:()=>new Promise(resolve=>{resolvePhoto=resolve;})});
 activeCache=cache;cache.remember({id:'a',name:'نشاط أ'});await Promise.resolve();
 const root=createRoot(document.getElementById('root'));let rendered;
 await act(async()=>{root.render(React.createElement(Harness,{id:'a',cache,onRender:value=>{rendered=value;}}));});
 assert.equal(rendered.business.id,'a');assert.equal(rendered.photoCover,null);
 await act(async()=>{resolvePhoto('approved-a.jpg');await new Promise(resolve=>setImmediate(resolve));});
 assert.equal(rendered.photoCover,'approved-a.jpg');
 assert.match(document.querySelector('output').textContent,/approved-a.jpg/);
 await act(async()=>root.unmount());dom.window.close();
});
test('React route switch never paints the previous activity and ignores its late photo response',async()=>{
 const dom=setupDom();const resolvers={};const cache=createResidentStoreCardCache({loadPhoto:id=>new Promise(resolve=>{resolvers[id]=resolve;})});
 activeCache=cache;cache.remember({id:'a',name:'نشاط أ'});cache.remember({id:'b',name:'نشاط ب'});await Promise.resolve();
 const root=createRoot(document.getElementById('root'));let rendered;
 await act(async()=>root.render(React.createElement(Harness,{id:'a',cache,onRender:value=>{rendered=value;}})));
 assert.equal(rendered.business.id,'a');
 await act(async()=>root.render(React.createElement(Harness,{id:'b',cache,onRender:value=>{rendered=value;}})));
 assert.equal(rendered.business.id,'b');
 await act(async()=>{resolvers.a('late-a.jpg');await new Promise(resolve=>setImmediate(resolve));});
 assert.equal(rendered.business.id,'b');assert.notEqual(rendered.photoCover,'late-a.jpg');
 await act(async()=>{resolvers.b('approved-b.jpg');await new Promise(resolve=>setImmediate(resolve));});
 assert.equal(rendered.photoCover,'approved-b.jpg');
 await act(async()=>root.unmount());dom.window.close();
});
test('React unmount unsubscribes the route listener before a delayed photo response',async()=>{
 const dom=setupDom();let resolvePhoto;const cache=createResidentStoreCardCache({loadPhoto:()=>new Promise(resolve=>{resolvePhoto=resolve;})});
 activeCache=cache;cache.remember({id:'unmount',name:'نشاط'});await Promise.resolve();
 const root=createRoot(document.getElementById('root'));let renders=0;
 await act(async()=>root.render(React.createElement(Harness,{id:'unmount',cache,onRender:()=>{renders++;}})));
 const beforeUnmount=renders;
 await act(async()=>root.unmount());
 resolvePhoto('after-unmount.jpg');await new Promise(resolve=>setImmediate(resolve));
 assert.equal(renders,beforeUnmount);
 assert.equal(cache.get('unmount').photo.src,'after-unmount.jpg');
 dom.window.close();
});
