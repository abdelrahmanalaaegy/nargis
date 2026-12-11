const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const backend=fs.readFileSync('backend.js','utf8'),app=fs.readFileSync('src/main.jsx','utf8'),ratings=fs.readFileSync('src/ratings.jsx','utf8'),sql=fs.readFileSync('supabase/v5/008_quality_feedback.sql','utf8'),baseSql=fs.readFileSync('supabase/migrations/20261209002808_private_store_rating_feedback.sql','utf8');
test('rating summary exposes only aggregate stars, private feedback never enters public response',()=>{
 const summary=baseSql.slice(baseSql.indexOf('create function public.business_rating_summary'),baseSql.indexOf('create function nargis_private.submit_business_rating'));
 assert.match(summary,/returns table\(average_stars numeric,rating_count bigint\)/);
 assert.doesNotMatch(summary,/reviewer_id|\.reason/);
 assert.match(sql,/revoke all on nargis_private.business_ratings from public,anon,authenticated/);
 assert.match(sql,/b.owner_id=uid/);
 assert.match(sql,/is_admin/);
 assert.match(sql,/on conflict\(business_id,reviewer_id\) do nothing/);\n assert.match(sql,/public_status in \('private','pending','approved','rejected'\)/);\n assert.match(sql,/owner_reply is null/);\n assert.match(sql,/business_rating_quality_metrics/);
 assert.match(sql,/b.owner_id<>uid/);
 assert.match(app,/role==='business'&&routeHash.startsWith\('#rating-feedback\/'\)/);
 assert.match(app,/role==='control'&&routeHash\.startsWith\('#ratings-admin'\)/);
});
test('email confirmation fragments are scrubbed without adopting their token',()=>{
 const storage=new Map(),window={},loc={hash:'#access_token=untrusted&refresh_token=untrusted&type=signup',pathname:'/'};
 const ctx=vm.createContext({window,location:loc,history:{replaceState:(a,b,c)=>{loc.hash=c.slice(c.indexOf('#'))}},URLSearchParams,Date,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
 vm.runInContext(backend+'\nglobalThis.checkSession=api.hasSession;',ctx);
 assert.equal(loc.hash,'#account');
 assert.equal(window.nargisEmailReturn,'confirmation');
 assert.equal(ctx.checkSession(),false);
 assert.equal(storage.size,0);
});
test('rating UI collects reason but displays aggregate only in public cards',()=>{
 assert.match(ratings,/اختياري/);\n assert.match(ratings,/PublicRatingComments/);
 assert.match(ratings,/window.nargisSubmitRating\(business.id,stars,reason.trim\(\)\)/);
 assert.match(fs.readFileSync('src/rating-feedback.jsx','utf8'),/window.nargisRatingFeedback\(id,page\*24\)/);
 assert.match(app,/RatingStars rating=\{rating\}/);
 const publicPanel=ratings.slice(ratings.indexOf('export function RatingPanel'));
 assert.doesNotMatch(publicPanel,/row\.reason/);\n assert.match(fs.readFileSync('backend.js','utf8'),/window\.nargisReplyRating/);\n assert.match(fs.readFileSync('backend.js','utf8'),/window\.nargisModerateRating/);\n assert.match(fs.readFileSync('backend.js','utf8'),/window\.nargisRatingQualityMetrics/);\n assert.match(fs.readFileSync('src/rating-feedback.jsx','utf8'),/اعتماد التعليق للنشر/);\n assert.match(fs.readFileSync('src/main.jsx','utf8'),/التقييمات والجودة/);
});
