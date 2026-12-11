import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const base='http://127.0.0.1:4179/tests/visual/admin-sections-preview.html';
const browser=await chromium.launch({headless:true});
try{
  const page=await browser.newPage({viewport:{width:1440,height:1100},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const response=await page.goto(base,{waitUntil:'networkidle'});
  assert.equal(response.status(),200,'preview harness must load');
  await page.getByRole('heading',{name:'إدارة أقسام التطبيق'}).waitFor();
  await page.getByText('17',{exact:true}).waitFor();
  assert.equal(await page.locator('.admin-section-card').count(),17,'all 17 sections render');
  const games=page.locator('.admin-section-card').filter({has:page.getByRole('heading',{name:'الألعاب'})});
  assert.equal(await games.count(),1,'games directory is visible');
  const hide=games.getByRole('button',{name:'إخفاء القسم'});
  await hide.focus();
  assert.equal(await hide.evaluate(el=>document.activeElement===el),true,'toggle is keyboard focusable');
  await hide.click();
  await page.getByText('تم إخفاء القسم مؤقتًا من التطبيقات.').waitFor();
  await games.getByText('مخفي مؤقتًا',{exact:true}).waitFor();
  await games.getByRole('button',{name:'إظهار القسم'}).waitFor();
  await page.getByText(/admin-demo/).waitFor();
  assert.equal(errors.length,0,'no uncaught browser errors: '+errors.join('; '));
  fs.mkdirSync('/tmp/nargis-admin-preview',{recursive:true});
  await page.screenshot({path:'/tmp/nargis-admin-preview/desktop.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});
  await page.reload({waitUntil:'networkidle'});
  await page.getByRole('heading',{name:'إدارة أقسام التطبيق'}).waitFor();
  assert.equal(await page.locator('.admin-section-card').count(),17,'mobile layout renders all sections');
  const overflow=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth}));
  assert.ok(overflow.scroll<=overflow.viewport+1,'no horizontal overflow on mobile: '+JSON.stringify(overflow));
  await page.screenshot({path:'/tmp/nargis-admin-preview/mobile.png',fullPage:true});
  console.log('PASS: desktop render, all 17 sections, keyboard focus, hide/show state, audit actor, mobile layout, no horizontal overflow.');
}finally{await browser.close();}
