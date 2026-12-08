const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=file=>fs.readFileSync(file,'utf8');
const uuid='a7c880df-7fb8-4c80-bb84-d0b6cf4edc01';

function expose(source,name,context={}){
  const expression=new RegExp(`window\\.${name}=async function\\([^)]*\\)\\{[\\s\\S]*?\\n\\};`);
  const declaration=source.match(expression)?.[0];
  assert.ok(declaration,`${name} implementation exists`);
  const sandbox=vm.createContext({window:{},...context});
  vm.runInContext(declaration,sandbox);
  return sandbox.window[name];
}

test('home ads use exactly three RLS protected slots and bounded media types',()=>{
  const sql=read('supabase/migrations/20261207225517_nargis_smart_home_ad_slots.sql');
  assert.match(sql,/slot between 1 and 3/);
  assert.match(sql,/media_b64[\s\S]*2000000/);
  assert.match(sql,/enable row level security/i);
  assert.match(sql,/admin_members/);
  assert.match(sql,/starts_at <= now\(\) and ends_at > now\(\)/);
  assert.match(sql,/target_kind in \('business','product','offer','post','external'\)/);
});

test('public ad feed requests only active slots and filters corrupt slot numbers',async()=>{
  const source=read('reference-ui.js'),calls=[];
  const feed=expose(source,'nargisHomeAdsFeed',{api:{rest:async(table,params)=>{calls.push({table,params});return [
    {slot:1,title:'نشاط',media_type:'image/webp',media_b64:'YWJj',target_kind:'business',target_value:uuid},
    {slot:4,title:'غير صالح',media_type:'image/webp',media_b64:'YWJj',target_kind:'business',target_value:uuid}
  ];}}});
  const rows=await feed();
  assert.equal(rows.length,1);
  assert.equal(calls[0].table,'home_ad_slots');
  assert.equal(calls[0].params.enabled,'eq.true');
  assert.equal(calls[0].params.order,'slot.asc');
  assert.equal(calls[0].params.limit,'3');
});

test('ad target resolver opens only published entities and uses real detail routes',async()=>{
  const source=read('reference-ui.js'),calls=[];
  const resolve=expose(source,'nargisResolveHomeAdTarget',{
    validId:value=>/^[0-9a-f-]{36}$/i.test(value),
    api:{rest:async(table,params)=>{calls.push({table,params});return [{id:uuid,business_id:uuid}];}}
  });
  assert.equal(await resolve({target_kind:'business',target_value:uuid}),`#store/${uuid}`);
  assert.equal(await resolve({target_kind:'product',target_value:uuid}),`#store/${uuid}/0/0/item/${uuid}`);
  assert.equal(await resolve({target_kind:'offer',target_value:uuid}),`#store/${uuid}/0/0/offer/${uuid}`);
  assert.equal(await resolve({target_kind:'post',target_value:uuid}),`#post/${uuid}`);
  assert.equal(calls[0].params.status,'eq.approved');
  assert.equal(calls[1].params.available,'eq.true');
  assert.equal(calls[2].params.ends_at.startsWith('gt.'),true);
  assert.equal(await resolve({target_kind:'external',target_value:'javascript:alert(1)'}),'');
  assert.equal(await resolve({target_kind:'product',target_value:'bad-id'}),'');
});

test('admin ad editor exposes the three fixed positions and supported motion formats',()=>{
  const app=read('src/main.jsx');
  assert.match(app,/إدارة 3 مواضع ثابتة/);
  assert.match(app,/image\/gif,video\/mp4/);
  assert.match(app,/window\.nargisSaveHomeAd\(payload\)/);
  assert.match(app,/target_kind==='external'/);
  assert.match(app,/selectedItem/);
  assert.match(app,/selectedOffer/);
});
