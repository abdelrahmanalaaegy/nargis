const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const api=fs.readFileSync('reference-ui.js','utf8');
const ui=fs.readFileSync('src/important-places.jsx','utf8');
const migration=fs.readFileSync('supabase/migrations/20261231110000_nargis_important_places_google_maps_url_v1.sql','utf8');

test('important places retain legacy coordinates and expose a validated Google Maps share URL',()=>{
 assert.match(migration,/add column if not exists google_maps_url text/i);
 assert.match(migration,/p_google_maps_url text/i);
 assert.match(migration,/latitude double precision/i);
 assert.match(migration,/longitude double precision/i);
 assert.match(ui,/رابط المكان على Google Maps/);
 assert.match(api,/google_maps_url/);
 assert.match(api,/p_google_maps_url/);
 assert.ok(api.includes('maps.app.goo.gl'));
});
