const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('backend.js','utf8');
function client(){
 const calls=[],store=new Map(),ctx=vm.createContext({URLSearchParams,Date,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},fetch:async(url,o)=>{calls.push({url,...o});return {ok:true,status:200,text:async()=>JSON.stringify({access_token:'local-test',refresh_token:'local-refresh',expires_in:3600,user:{phone:'201012345678'}})}}});
 vm.runInContext(source+'\nglobalThis.testApi=api;globalThis.normalizePhone=nargisEgyptianMobile;',ctx);
 return {ctx,calls,store};
}
test('only 11 ASCII Egyptian mobile digits accepted',async()=>{
 const {ctx,calls}=client();
 for(const p of ['010','011','012','015'])assert.equal(ctx.normalizePhone(p+'12345678'),'+20'+p.slice(1)+'12345678');
 for(const p of ['01312345678','01412345678','01612345678','01712345678','٠١٠١٢٣٤٥٦٧٨','۰۱۰۱۲۳۴۵۶۷۸','0101234567','010123456789','+201012345678','201012345678','010 12345678','01012345678\n',' 01012345678','0101234567a',null,1012345678]){
   assert.throws(()=>ctx.normalizePhone(p));await assert.rejects(ctx.testApi.signUpPhone(p,'test-password'));await assert.rejects(ctx.testApi.signInPhone(p,'test-password'));
 }
 assert.equal(calls.length,0);
});
test('native phone password auth uses canonical number and saves session',async()=>{
 const {ctx,calls,store}=client();
 assert.equal(await ctx.testApi.signUpPhone('01012345678','test-password'),true);
 assert.deepEqual(JSON.parse(calls[0].body),{phone:'+201012345678',password:'test-password'});
 assert.match(calls[0].url,/\/auth\/v1\/signup$/);
 await ctx.testApi.signInPhone('01012345678','test-password');
 assert.match(calls[1].url,/grant_type=password/);
 assert.equal(JSON.parse(calls[1].body).phone,'+201012345678');
 assert.equal(ctx.testApi.hasSession(),true);
 assert.ok(store.has('nargis-session-v2'));
});
test('email form and recovery are shared across the three apps; owner invitation remains explicit',()=>{
 const account=fs.readFileSync('n02.js','utf8'),role=fs.readFileSync('scripts/n29-roles.js','utf8'),recover=fs.readFileSync('n09.js','utf8');
 const auth=account.slice(account.indexOf('async function account(v)'),account.indexOf('const [p,admin]'));
 assert.ok(auth.includes('name="email" type="email"'));
 assert.ok(auth.includes('api.signUp(d.email.trim(),d.password)'));
 assert.ok(auth.includes('api.signIn(d.email.trim(),d.password)'));
 assert.ok(!auth.includes('api.signInPhone')&&!auth.includes('api.signUpPhone')&&!auth.includes('name="phone"'));
 const reset=recover.slice(recover.indexOf('function recover09(v)'),recover.indexOf('async function reset09(v)'));
 assert.ok(reset.includes('id="recover-form"')&&reset.includes('api.recover('));
 assert.ok(!reset.includes('phone-recovery-form'));
 assert.ok(role.includes('claim_first_admin')&&!role.includes('phone-recovery-admin'));
});
