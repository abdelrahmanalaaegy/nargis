'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=path=>fs.readFileSync(path,'utf8');
test('business form accepts only official WhatsApp group invite links',()=>{
 const source=read('reference-ui.js');
 assert.match(source,/whatsapp_group:\['chat\.whatsapp\.com'\]/);
 assert.match(source,/url\.hostname!=='chat\.whatsapp\.com'/);
 assert.match(source,/key==='whatsapp_group'/);
 assert.match(source,/social_links:normalizeBusinessSocialLinks\(form\.social_links\)/);
});
test('merchant UI captures an optional WhatsApp group invite link',()=>{
 const source=read('src/business-workspace.jsx');
 assert.match(source,/رابط جروب واتساب/);
 assert.match(source,/https:\/\/chat\.whatsapp\.com/);
 assert.match(source,/form\.social_links\?\.whatsapp_group/);
});
test('public business pages expose the saved group link safely',()=>{
 const details=read('n12.js'),cards=read('n02.js');
 assert.match(details,/businessWhatsAppGroupAction12/);
 assert.match(details,/url\.hostname!=='chat\.whatsapp\.com'/);
 assert.match(cards,/businessWhatsAppGroupAction12\(b\)/);
 const resident=read('src/resident-store-workspace.jsx');
 assert.match(resident,/whatsapp_group:'جروب واتساب'/);
 assert.match(resident,/url\.hostname!=='chat\.whatsapp\.com'/);
});

test('merchant contact requires explicit consent and accepts an optional second WhatsApp number',()=>{
 const form=read('src/business-workspace.jsx'),runtime=read('reference-ui.js'),backend=read('backend.js'),cards=read('n02.js');
 assert.match(form,/contact_consent:false/);
 assert.match(form,/name="contact_consent" required/);
 assert.match(form,/أوافق على ظهور رقم التواصل/);
 assert.match(form,/name="whatsapp_phone"/);
 assert.match(form,/form\.social_links\?\.whatsapp_phone/);
 assert.match(runtime,/contact_consent:false/);
 assert.match(runtime,/form\.contact_consent!==true/);
 assert.match(runtime,/contact_consent:form\.contact_consent===true/);
 assert.match(runtime,/source\.whatsapp_phone/);
 assert.match(runtime,/result\.whatsapp_phone=whatsappPhone/);
 assert.match(backend,/function nargisPublicContactLinks\(value,whatsappValue=''/);
 assert.match(cards,/contact\.whatsappAlternate/);
 assert.match(cards,/واتساب إضافي/);
});

test('merchant optional place, hours and social groups use matching collapsed accordions',()=>{
 const form=read('src/business-workspace.jsx'),styles=read('src/business-experiences-v2.css');
 assert.equal((form.match(/business-form-accordion/g)||[]).length,1);
 assert.match(form,/<details className="ux-fold business-social-fields business-form-accordion">/);
 assert.match(form,/<section className="business-form-address">/);
 assert.match(form,/data-step="3"/);
 assert.match(form,/إرسال النشاط للمراجعة/);
 assert.match(styles,/\.business-form-accordion>summary:after/);
});

test('resident store details expose the optional alternate WhatsApp action',()=>{
 const store=read('src/resident-store-workspace.jsx');
 assert.match(store,/result\.business\?\.social_links\?\.whatsapp_phone/);
 assert.match(store,/publicContact\.whatsappAlternate/);
});
