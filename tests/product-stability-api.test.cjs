const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('reference-ui.js','utf8');
const backendSource=fs.readFileSync('backend.js','utf8');
test('business compliance RPC is registered as a cancellable read-only RPC',()=>{
 const start=backendSource.indexOf('function nargisIsReadOnlyRpc');
 const end=backendSource.indexOf('\nfunction nargisRpcMemoTtl',start);
 assert.ok(start>=0&&end>start,'read-only RPC allowlist must remain discoverable');
 const allowlist=backendSource.slice(start,end);
 assert.match(allowlist,/'get_my_business_compliance_v1'/);
 const isReadOnly=vm.runInNewContext(allowlist+'; nargisIsReadOnlyRpc');
 assert.equal(isReadOnly('get_my_business_compliance_v1'),true);
 assert.equal(isReadOnly('delete_business_permanently_v1'),false);
});

function get(name,api){
 const start=source.indexOf('window.'+name+'=async function');
 const end=source.indexOf('\nwindow.',start+1);
 const window={dispatchEvent:()=>{}};
 vm.runInNewContext(source.slice(start,end<0?source.length:end),{window,api,validId:()=>true,CustomEvent:function(name,init){this.type=name;this.detail=init?.detail;}});
 return window[name];
}
test('offer requires explicit price; zero is valid and excessive previous price is rejected',async()=>{
 let submissions=0;
 const api={
  user:async()=>({id:'owner'}),
  rest:async(table)=>table==='businesses'?[{id:'business',status:'approved'}]:[],
  rpc:async(name,args)=>{submissions++;assert.equal(name,'merchant_create_offer_review_v1');assert.equal(args.p_payload.price,0);return {state:'submitted',entity_id:'offer',request_id:'request-1'};}
 };
 const save=get('nargisSaveBusinessItem',api);
 const form={title:'عرض اليوم',description:'وصف صالح للعرض',starts_at:'2026-12-08T10:00:00Z',ends_at:'2026-12-09T10:00:00Z'};
 for(const price of ['',null,'   '])await assert.rejects(save('offers','business','',{...form,price}),/راجع اسم العرض/);
 await assert.rejects(save('offers','business','',{...form,price:5,old_price:10000000000}),/السعر السابق/);
 assert.equal(submissions,0);
 await save('offers','business','',{...form,price:0});
 assert.equal(submissions,1);
});
test('ad deletion requires administrator and a returned deleted row',async()=>{
 let deletes=0,admin=false,deleted=false;
 const api={user:async()=>({id:'owner'}),rest:async(table,params,options)=>{if(table==='admin_members')return admin?[{user_id:'owner'}]:[];deletes++;assert.equal(options.prefer,'return=representation');return deleted?[{slot:1}]:[]}};
 const remove=get('nargisAdDelete',api);
 await assert.rejects(remove(1),/غير مصرح/);assert.equal(deletes,0);
 admin=true;await assert.rejects(remove(1),/لم يتم حذف الإعلان/);
 deleted=true;assert.equal(await remove(1),true);assert.equal(deletes,2);
});
