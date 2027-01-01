const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const migration=fs.readFileSync('supabase/migrations/20261226020723_nargis_important_places_active_session_guards_v1.sql','utf8');

test('all important-places and mall write/admin RPCs require an active session before membership checks or side effects',()=>{
 const names=[
  'important_places_admin_feed_v1',
  'important_place_save_v1',
  'mall_suggestion_submit_v1',
  'mall_admin_feed_v1',
  'mall_admin_save_v1',
  'mall_suggestion_decide_v1',
  'check_business_name_available_v1'
 ];
 for(const name of names){
  const escaped=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const match=migration.match(new RegExp('CREATE OR REPLACE FUNCTION public\\.'+escaped+'\\([\\s\\S]*?\\$function\\$;','i'));
  assert.ok(match,name+' definition must be present');
  const body=match[0];
  const guard=body.indexOf('PERFORM nargis_private.require_active_session();');
  assert.ok(guard>=0,name+' must require an active session');
  const firstIdentityCheck=body.indexOf('auth.uid()');
  assert.ok(firstIdentityCheck<0||guard<firstIdentityCheck,name+' must guard before checking identity');
 }
});

test('public mall directory options remain untouched while inactive place image reads are guarded',()=>{
 assert.equal(migration.includes('CREATE OR REPLACE FUNCTION public.mall_directory_options_v1'),false);
 assert.equal(migration.includes('CREATE OR REPLACE FUNCTION public.important_place_image_v1'),true);
});


test('inactive important-place images require a live session while active public images stay readable',()=>{
 const start=migration.indexOf('CREATE OR REPLACE FUNCTION public.important_place_image_v1');
 assert.ok(start>=0);
 const body=migration.slice(start,migration.indexOf('$function$;',start)+10);
 const guard=body.indexOf('PERFORM nargis_private.require_active_session();');
 const imageRead=body.indexOf('SELECT p.image_data_url');
 assert.ok(guard>=0&&imageRead>guard);
 assert.match(body,/p\.is_active = true/);
});

test('Google Maps save RPC requires an active session before admin membership checks',()=>{
 const googleMapsMigration=fs.readFileSync('supabase/migrations/20270102090000_nargis_important_places_google_maps_v2.sql','utf8');
 const normalized=googleMapsMigration.toLowerCase();
 const start=normalized.indexOf('create or replace function public.important_place_save_v2');
 const end=normalized.indexOf('$function$;',start);
 assert.ok(start>=0&&end>start);
 const body=normalized.slice(start,end);
 const guard=body.indexOf('perform nargis_private.require_active_session();');
 const identity=body.indexOf('auth.uid()');
 assert.ok(guard>=0&&(identity<0||guard<identity));
});
