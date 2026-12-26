const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const backend=fs.readFileSync('backend.js','utf8'),account=fs.readFileSync('n02.js','utf8');
test('duplicate phone constraint is preserved as a non-sensitive error field',()=>{
 assert.match(backend,/e\.code==='23505'&&typeof data\?\.message==='string'/);
 assert.match(backend,/unique constraint/);
 assert.match(backend,/e\.constraint=match\[1\]/);
});
test('profile screen gives a specific message only for the phone unique constraint',()=>{
 assert.match(account,/error\?\.code==='23505'&&error\?\.constraint==='profiles_contact_phone_unique'/);
 assert.match(account,/رقم الموبايل ده مرتبط بحساب آخر/);
 assert.match(account,/تعذر حفظ الحساب\. حاول مرة أخرى\./);
});
test('duplicate phone guard remains a database constraint and normal profile save path',()=>{
 assert.match(account,/api\.rest\('profiles',existing\.length\?/);
 assert.match(backend,/profiles_contact_phone_unique/);
});
