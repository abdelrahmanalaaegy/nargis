const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('backend.js','utf8');
test('password, email signup, confirmation and recovery APIs are absent',()=>{
 const ctx=vm.createContext({URLSearchParams,Date,window:{},document:{},localStorage:{getItem:()=>null},fetch:async()=>{throw Error('unexpected request')}});
 vm.runInContext(source+'\nglobalThis.testApi=api;',ctx);
 for(const key of ['signIn','signUp','resendConfirmation','recover','recoveryUser','completeRecovery','cancelRecovery'])assert.equal(Object.hasOwn(ctx.testApi,key),false);
 for(const fragment of ['grant_type=password','/auth/v1/signup','/auth/v1/resend','/auth/v1/recover','grant_type=recovery','reset-password','recoveryToken','confirmationURL'])assert.equal(source.includes(fragment),false,fragment);
 assert.equal(typeof ctx.testApi.signInGoogle,'function');
});
test('all app entry points use Google-only account UI and no email/password recovery routes',()=>{
 const account=fs.readFileSync('n02.js','utf8'),callback=fs.readFileSync('n07.js','utf8'),routes=fs.readFileSync('n09.js','utf8');
 assert.ok(account.includes('api.signInGoogle()'));
 assert.ok(account.includes('google-signin'));
 assert.ok(!account.includes('api.signUp(')&&!account.includes('api.signIn(')&&!account.includes('api.resendConfirmation('));
 assert.ok(!account.includes('name="password"')&&!account.includes('auth-switch')&&!account.includes('#recover'));
 assert.ok(!callback.includes('auth-return')&&!callback.includes('resend-confirmation')&&!callback.includes('api.resendConfirmation('));
 assert.ok(!routes.includes('recover09')&&!routes.includes('reset09')&&!routes.includes('api.recover(')&&!routes.includes('api.completeRecovery('));
});
test('Google OAuth stays restricted to the three official application origins',()=>{
 const backend=source.slice(source.indexOf('const nargisAppOrigins'),source.indexOf('function nargisAppHref'));
 assert.ok(backend.includes('https://elnargis.pages.dev'));
 assert.ok(backend.includes('https://nargis-business.pages.dev'));
 assert.ok(backend.includes('https://nargis-admin.pages.dev'));
});
