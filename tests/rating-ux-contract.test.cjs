'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const backend=fs.readFileSync('backend.js','utf8');
const ratings=fs.readFileSync('src/ratings.jsx','utf8');
const feedback=fs.readFileSync('src/rating-feedback.jsx','utf8');

test('feedback and quality-metric reads are explicitly read-only and abortable',()=>{
 assert.match(backend,/nargisIsReadOnlyRpc\(name\).*'business_rating_feedback'.*'business_rating_quality_metrics'/);
 assert.match(backend,/nargisRatingFeedback=async \(id,offset=0,\{signal\}=\{\}\)/);
 assert.match(backend,/api\.rpc\('business_rating_feedback',[\s\S]*?signal\?\{signal\}/);
 assert.match(backend,/nargisRatingQualityMetrics=async \(businessId,\{signal\}=\{\}\)/);
 assert.match(backend,/api\.rpc\('business_rating_quality_metrics',[\s\S]*?signal\?\{signal\}/);
});

test('rating reads use the shared ten-second data timeout instead of shorter per-screen overrides',()=>{
 const feedbackStart=backend.indexOf('window.nargisRatingFeedback=');
 const feedbackEnd=backend.indexOf('window.nargisReplyRating=',feedbackStart);
 const qualityStart=backend.indexOf('window.nargisRatingQualityMetrics=');
 const qualityEnd=backend.indexOf('window.nargisPublicRatingComments=',qualityStart);
 assert.ok(feedbackStart>=0&&feedbackEnd>feedbackStart);
 assert.ok(qualityStart>=0&&qualityEnd>qualityStart);
 assert.doesNotMatch(backend.slice(feedbackStart,feedbackEnd),/timeoutMs/);
 assert.doesNotMatch(backend.slice(qualityStart,qualityEnd),/timeoutMs/);
});
test('rating submissions keep comments optional and refresh shared summaries',()=>{
 assert.match(backend,/reason\.trim\(\)\.length>500/);
 assert.match(backend,/nargis-rating-summaries-invalidated/);
 assert.match(backend,/for\(const entry of ratingSummaryInflight\.values\(\)\)entry\.controller\.abort\(\)/);
 assert.match(ratings,/nargis-rating-summaries-invalidated/);
 assert.match(backend,/reason\.trim\(\)\.length>0&&reason\.trim\(\)\.length<3/);
 assert.match(backend,/reason\.trim\(\)\.length>500/);
 assert.match(ratings,/commentLength>0&&commentLength<3/);
 assert.match(ratings,/التعليق اختياري/);
 assert.doesNotMatch(ratings,/minLength=\{3\} required/);
 assert.match(ratings,/يمكنك إرسال تقييم واحد لكل نشاط/);
 assert.doesNotMatch(ratings,/يمكنك تحديثه بإرسال تقييم جديد/);
 assert.match(backend,/سبق لك تقييم هذا النشاط/);
});

test('written rating comments are never rendered in resident business pages',()=>{
 assert.match(ratings,/function PublicRatingComments\(\)\{return null;\}/);
 assert.doesNotMatch(ratings,/window\.nargisPublicRatingComments\(businessId/);
 assert.match(ratings,/السكان يرون التقييم العددي فقط/);
 assert.match(backend,/nargis-public-rating-comments-invalidated/);
});

test('merchant rating reports and admin moderation are wired to dedicated RPCs',()=>{
 assert.match(backend,/api\.rpc\('report_business_rating'/);
 assert.match(backend,/api\.rpc\('admin_business_rating_reports'/);
 assert.match(backend,/api\.rpc\('resolve_business_rating_report'/);
 assert.match(feedback,/window\.nargisReportRating/);
 assert.match(feedback,/window\.nargisResolveRatingReport/);
 assert.match(feedback,/إخفاء التقييم/);
 assert.match(feedback,/حذف التقييم/);
 assert.match(feedback,/reportPage\*25/);
 assert.match(feedback,/بلاغات أقدم/);
});

test('rating feedback and quality metrics load in parallel with independent errors and route cancellation',()=>{
 assert.match(feedback,/new AbortController\(\)/);
 assert.match(feedback,/quality-loading-skeleton/);
 assert.match(feedback,/rating-loading-skeleton/);
 assert.doesNotMatch(feedback,/•/);
 assert.match(feedback,/settle\(window\.nargisRatingFeedback\(id,page\*25,\{signal:controller\.signal\}\)\)/);
 assert.match(feedback,/settle\(window\.nargisRatingQualityMetrics\(id,\{signal:controller\.signal\}\)\)/);
 assert.match(feedback,/cachedRatingRead\(ratingFeedbackCache,feedbackCacheKey,RATING_FEEDBACK_CACHE_TTL_MS\)/);
 assert.match(feedback,/setResult\(cachedFeedback\|\|\{state:'loading',rows:\[\]\}\)/);
 assert.match(feedback,/if\(feedback\.error\)\{if\(!cachedFeedback\)setResult\(\{state:'error',rows:\[\]\}\);return;\}/);
 assert.match(feedback,/saveRatingRead\(ratingFeedbackCache,feedbackCacheKey,feedback\.value\)/);
 assert.match(feedback,/cachedRatingRead\(ratingMetricsCache,metricsCacheKey,RATING_METRICS_CACHE_TTL_MS\)/);
 assert.match(feedback,/setMetrics\(cachedMetrics\|\|\{state:'loading',rows:\[\]\}\)/);
 assert.match(feedback,/if\(quality\.error\)\{if\(!cachedMetrics\)setMetrics\(\{state:'error',rows:\[\]\}\);return;\}/);
 assert.match(feedback,/saveRatingRead\(ratingMetricsCache,metricsCacheKey,quality\.value\)/);
 assert.match(feedback,/return\(\)=>controller\.abort\(\)/);
 assert.match(feedback,/response!=='saved'/);
 assert.match(feedback,/response==='signed-out'/);
 assert.match(feedback,/reviewDate\(row\.updated_at\)/);
});
test('Resident offers and activity routes do not light the Explore tab',()=>{
 const main=fs.readFileSync('src/main.jsx','utf8');
 assert.match(main,/if\(page==='offers-ui'\|\|hash==='#category\/offers'\)return null;/);
});
test('activity detail caches its cover separately from the card thumbnail',()=>{
 const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 assert.match(store,/createResidentStoreCoverCache/);
 assert.match(store,/residentStoreCoverCache\.remember\(id,extras\)/);
 assert.match(store,/residentStoreCoverCache\.read\(card\.id\)/);
});
test('activity detail keeps thumbnail and cover distinct and reserves loading layout',()=>{
 const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 const cache=fs.readFileSync('src/resident-store-card-cache.js','utf8');
 const css=fs.readFileSync('src/commerce-v4.css','utf8');
 assert.match(store,/photoCard:cachedCover\?\.photoCard\|\|photo\?\.src\|\|null/);
 assert.match(store,/const coverPhoto=result\.photoState==='ready'\?result\.photoCover:\(result\.photoState==='empty'\?result\.photoCard:null\)/);
 assert.match(store,/resident-store-description-skeleton/);
 assert.match(store,/resident-store-meta-skeleton/);
 assert.match(cache,/result\.business=\{\.\.\.\(base\.business\|\|\{\}\),\.\.\.\(next\.business\|\|\{\}\)\}/);
 assert.match(css,/directory-refresh-status-overlay\{position:fixed/);
});
test('detail cover cache waits for image decode before marking a cover reusable',()=>{
 const cache=fs.readFileSync('src/resident-store-card-cache.js','utf8');
 const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 assert.match(cache,/decodeImage\(result\.photoCover\)/);
 assert.match(store,/photoState:'loading'/);
 assert.match(store,/residentStoreCoverCache\.remember\(id,data\)\.then/);
});
test('detail contact actions remain above the expandable description',()=>{
 const store=fs.readFileSync('src/resident-store-workspace.jsx','utf8');
 assert.ok(store.indexOf('className="resident-store-actions"')<store.indexOf('className={\'resident-store-description\''));
 assert.match(store,/descriptionExpanded\?'عرض أقل':'عرض المزيد'/);
});
test('route loading and pending listing photos use neutral skeletons',()=>{
 const main=fs.readFileSync('src/main.jsx','utf8');
 const styles=fs.readFileSync('src/styles.css','utf8');
 const photos=fs.readFileSync('src/listing-photo-v5.jsx','utf8');
 assert.match(main,/nargis-route-loading__hero/);
 assert.match(styles,/nargis-route-loading__actions/);
 assert.match(photos,/<span className="listing-photo-pending" aria-hidden="true"\/>/);
});
test('eager listing photos are decoded before display',()=>{
 const listingPhoto=fs.readFileSync('src/listing-photo-v5.jsx','utf8');
 assert.match(listingPhoto,/if\(value\)\{const image=new Image\(\);image\.src=value;try\{await image\.decode\(\);\}catch\{\}\}/);
});
test('resident cards distinguish rating loading and failure from a new unrated business',()=>{
 const shared=fs.readFileSync('src/resident-catalog-shared.jsx','utf8');
 const directory=fs.readFileSync('src/resident-directory-workspace.jsx','utf8');
 const home=fs.readFileSync('src/resident-home-workspace.jsx','utf8');
 assert.match(ratings,/rating-summary-placeholder-'\+state/);
 assert.match(shared,/ratingState='ready'/);
 assert.match(shared,/<RatingStars rating=\{rating\} reserve state=\{ratingState\}\/>/);
 assert.match(directory,/ratingState=\{ratingFeed\.loadingIds\.includes\(String\(row\.id\)\)\?'loading':ratingFeed\.errorIds\.includes\(String\(row\.id\)\)\?'error':'ready'\}/);
 assert.match(home,/ratingState=\{ratingFeed\.loading\?'loading':ratingFeed\.error\?'error':'ready'\}/);
});
test('rating writes use targeted invalidation rather than broad request-cache clearing',()=>{
 assert.match(backend,/nargisShouldInvalidateRequestCaches\(path\).*submit_business_rating.*reply_business_rating.*moderate_business_rating/);
});

test('route chunk errors are recorded and shown with sanitized bounded details',()=>{
 const main=fs.readFileSync('src/main.jsx','utf8');
 const startup=fs.readFileSync('startup.js','utf8');
 assert.match(main,/nargisRecordStartupDiagnostic\?\.\('route-chunk-error'/);
 assert.match(main,/resident-diagnostic-details/);
 assert.match(main,/recorded\.message/);
 assert.match(main,/recorded\.componentStack/);
 assert.match(main,/recorded\.errorStack/);
 assert.match(startup,/redacted-url-params/);
 assert.match(startup,/componentStack','errorStack/);
 assert.match(startup,/\[email\]/);
 assert.match(startup,/\[phone\]/);
 assert.match(startup,/\[credential\]/);
});

test('resident directory restoration rejects a missing session safely',async()=>{
 const {resolveResidentDirectoryRestoredSession}=await import('../src/resident-directory-cache.js');
 assert.equal(resolveResidentDirectoryRestoredSession(null,'n1'),null);
 assert.equal(resolveResidentDirectoryRestoredSession(undefined,'n1'),null);
});
test('resident directory restoration accepts a complete matching session',async()=>{
 const {resolveResidentDirectoryRestoredSession}=await import('../src/resident-directory-cache.js');
 const session={q:'صيدلية',cat:'health',sort:'rating',page:2,filters:[['health','صحة']],filtersState:'ready',specialties:[],taxonomyState:'ready',result:{state:'ready',demo:false,scopeKey:JSON.stringify(['صيدلية','health','rating','n1']),queryKey:'صيدلية',items:[{id:'b1'}]}};
 assert.equal(resolveResidentDirectoryRestoredSession(session,'n1'),session);
});
test('resident directory restoration rejects incomplete and mismatched sessions',async()=>{
 const {resolveResidentDirectoryRestoredSession}=await import('../src/resident-directory-cache.js');
 const session={q:'',cat:'',sort:'auto',page:0,filters:[],filtersState:'ready',specialties:[],taxonomyState:'ready',result:{state:'ready',demo:false,scopeKey:JSON.stringify(['','','auto','n1']),queryKey:''}};
 assert.equal(resolveResidentDirectoryRestoredSession({...session,q:undefined},'n1'),null);
 assert.equal(resolveResidentDirectoryRestoredSession({...session,result:null},'n1'),null);
 assert.equal(resolveResidentDirectoryRestoredSession({...session,result:{...session.result,scopeKey:'wrong'}},'n1'),null);
});
