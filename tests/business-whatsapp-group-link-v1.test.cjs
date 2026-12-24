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
test('public business cards expose the saved group link safely',()=>{
 const details=read('n12.js'),cards=read('n02.js');
 assert.match(details,/businessWhatsAppGroupAction12/);
 assert.match(details,/url\.hostname!=='chat\.whatsapp\.com'/);
 assert.match(cards,/businessWhatsAppGroupAction12\(b\)/);
 const resident=read('src/resident-store-workspace.jsx');
 assert.match(resident,/whatsapp_group:'جروب واتساب'/);
 assert.match(resident,/url\\.hostname!=='chat\\.whatsapp\\.com'/);
});
