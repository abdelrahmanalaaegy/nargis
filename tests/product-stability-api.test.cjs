const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('reference-ui.js','utf8');
const backendSource=fs.readFileSync('backend.js','utf8');
test('business compliance RPC is registered as a cancellable read-only RPC',()=>{
 const match=backendSource.match(/function nargisIsReadOnlyRpc\\(name\\)\\{return \\[.*?\\]\\.includes\\(name\\);\\}/);
 assert.ok(match,'read-only RPC allowlist must remain discoverable');
 const isReadOnly=vm.runInNewContext('('+match[0]+'; nargisIsReadOnlyRpc)');
 assert.equal(isReadOnly('get_my_business_compliance_v1'),true);
 assert.equal(isReadOnly('delete_business_permanently_v1'),false);
});

function get(name,api){
 const start=source.indexOf('window.'+name+'=async function');
 const end=source.indexOf('\nwindow.',start+1);
 const window={};
 vm.runInNewContext(source.slice(start,end<0?source.length:end),{window,api,validId:()=>true});
 return window[name];
}
test('offer requires explicit price; zero is valid and excessive previous price is rejected',async()=>{
 let writes=0;
 const api={user:async()=>({id:'owner'}),rest:async(table,params,options)=>{if(options){writes++;return [{id:'offer'}]}return [{id:'business',status:'approved'}]}};
 const save=get('nargisSaveBusinessItem',api);
 const form={title:'عرض اليوم',description:'وصف صالح للعرض',starts_at:'2026-12-08T10:00:00Z',ends_at:'2026-12-09T10:00:00Z'};
 for(const price of ['',null,'   '])await assert.rejects(save('offers','business','',{...form,price}),/راجع اسم العرض/);
 await assert.rejects(save('offers','business','',{...form,price:5,old_price:10000000000}),/السعر السابق/);
 assert.equal(writes,0);
 await save('offers','business','',{...form,price:0});
 assert.equal(writes,1);
});
test('ad deletion requires administrator and a returned deleted row',async()=>{
 let deletes=0,admin=false,deleted=false;
 const api={user:async()=>({id:'owner'}),rest:async(table,params,options)=>{if(table==='admin_members')return admin?[{user_id:'owner'}]:[];deletes++;assert.equal(options.prefer,'return=representation');return deleted?[{slot:1}]:[]}};
 const remove=get('nargisAdDelete',api);
 await assert.rejects(remove(1),/غير مصرح/);assert.equal(deletes,0);
 admin=true;await assert.rejects(remove(1),/لم يتم حذف الإعلان/);
 deleted=true;assert.equal(await remove(1),true);assert.equal(deletes,2);
});
