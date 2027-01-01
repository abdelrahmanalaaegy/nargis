const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');

test('V2 is a React and Vite multi-entry app with independent role names',()=>{
  const pkg=JSON.parse(read('package.json'));
  assert.ok(pkg.dependencies.react&&pkg.dependencies['react-dom']);
  assert.ok(pkg.devDependencies.vite&&pkg.devDependencies['@vitejs/plugin-react']);
  for(const [page,role,label,manifest] of [['index.html','resident','النرجس','manifest.webmanifest'],['business.html','business','النرجس بيزنس','business.webmanifest'],['control.html','control','إدارة النرجس','control.webmanifest']]){
    const html=read(page),pwa=JSON.parse(read(manifest));
    assert.match(html,new RegExp(`data-app-role="${role}"`));
    assert.equal(pwa.name,label);
    assert.equal(pwa.start_url.includes(role==='resident'?'#home':role==='business'?'#mine':'#admin-center'),true);
  }
});

test('each role offers the browser native install prompt without sharing its manifest',()=>{
  const shell=read('src/main.jsx')+read('src/onboarding-offers.jsx')+read('src/business-workspace.jsx');
  assert.match(shell,/beforeinstallprompt/);
  assert.match(shell,/appinstalled/);
  assert.match(shell,/id="install-app"/);
  for(const file of ['index.html','business.html','control.html'])assert.match(read(file),/<link rel="manifest"/);
});

test('React owns the role navigation and legacy UI binds without replacing the shell',()=>{
  const app=read('src/main.jsx')+read('src/business-workspace.jsx'),legacy=read('reference-ui.js'),roles=read('scripts/n29-roles.js');
  assert.match(app,/navRef/);
  assert.match(app,/selectedNav\(role,location\.hash/);
  assert.match(app,/id="video-menu"/);
  assert.match(legacy,/if\(!window\.nargisReactShell\)/);
  assert.match(legacy,/if\(menuButton\)menuButton\.onclick/);
  assert.doesNotMatch(roles,/document\.querySelector\('#nav'\)\.innerHTML/);
  assert.doesNotMatch(roles,/document\.querySelector\('#ref-head-actions'\)\.innerHTML/);
});

test('role landing pages are React owned and use scoped or verified account data',()=>{
  const app=read('src/main.jsx')+read('src/business-workspace.jsx')+read('src/business-home-workspace.jsx')+read('src/control-home-workspace.jsx')+read('src/business-routes.jsx')+read('src/control-routes.jsx'),legacy=read('reference-ui.js'),roles=read('scripts/n29-roles.js');
  assert.match(app,/role==='business'.*<BusinessHome/s);
  assert.match(app,/role==='control'.*<ControlHome/s);assert.match(read('src/business-home-workspace.jsx'),/اختار نشاطك وكمّل شغلك من مكان واحد/);assert.doesNotMatch(read('src/business-home-workspace.jsx'),/إدارة نشاطك/);assert.match(read('src/control-home-workspace.jsx'),/لوحة المراجعة/);
  assert.match(app,/role==='business'&&\(!hash\|\|[^;]*hash==='#content-reviews'/);
  assert.match(app,/role==='control'&&\(!hash\|\|\(hash==='#admin-center'\|\|hash==='#content-reviews-admin'\|\|hash==='#admin-sections'\|\|hash==='#taxonomy'\|\|hash.startsWith\('#taxonomy\/'\)\|\|hash==='#catalog-archive'\|\|hash.startsWith\('#catalog-archive\/'\)\|\|hash==='#ads-admin'\|\|hash==='#ratings-admin'\|\|hash==='#growth-admin'\|\|hash==='#broadcast-admin'\|\|hash==='#important-places-admin'||hash==='#business-quality'\)\)/);
  assert.match(app,/hash==='#important-places-admin'/);
  assert.match(legacy,/owner_id:'eq\.'\+user\.id/);
  assert.match(legacy,/admin_members/);
  assert.match(roles,/\+\+viewVersion;main\.hidden=true;if\(main\.childNodes\.length\)main\.replaceChildren\(\);return/);
  assert.match(app,/state==='unauthorized'/);
});

test('taxonomy review uses admin-only revision-safe RPCs and never approves stale or unsupported proposals',()=>{
  const legacy=read('reference-ui.js'),ui=read('src/taxonomy-review.jsx');
  const migration=read('supabase/migrations/20261221060000_nargis_taxonomy_review_workflow_v1.sql');
  assert.match(legacy,/window\.nargisTaxonomyReviewFeed=async function/);
  assert.match(legacy,/admin_taxonomy_review_feed_v1/);
  assert.match(legacy,/admin_taxonomy_review_decision_v1/);
  assert.match(migration,/nargis_private\.require_active_session\(\)/);
  assert.match(migration,/public\.admin_members/);
  assert.match(migration,/FOR UPDATE/);
  assert.match(migration,/p_decision='refresh'/);
  assert.match(legacy,/request_info','refresh/);
  assert.match(migration,/review_revision/);
  assert.match(migration,/REVOKE ALL ON FUNCTION public\.admin_taxonomy_review_decision_v1/);
  assert.match(ui,/selected\.is_stale/);
  assert.match(ui,/decision==='approve'&&!selected\.suggested_category_id&&!selected\.suggested_specialty_id/);
});
test('business submission is React owned, public-contact enabled by default and owner scoped',()=>{
  const app=read('src/main.jsx')+read('src/business-workspace.jsx')+read('src/business-routes.jsx'),legacy=read('reference-ui.js');
  assert.match(app,/function BusinessForm/);
  assert.match(app,/const BusinessForm=React\.lazy/);
  assert.match(app,/window\.nargisSaveBusiness\(editId,\{\.\.\.form,original_name:originalName,compliance_issues:nameIssue,photos\}\)/);
  assert.match(legacy,/window\.nargisBusinessFormData=async function/);
  assert.match(legacy,/contact_consent:true/);
  assert.doesNotMatch(legacy,/if\(!form\.contact_consent\)/);
  assert.match(legacy,/owner_id:'eq.'\+user\.id/);
  assert.match(legacy,/status:'pending'/);
});

test('business item and offer management is approval gated and owner scoped',()=>{
  const app=read('src/main.jsx')+read('src/business-workspace.jsx')+read('src/business-routes.jsx'),legacy=read('reference-ui.js');
  assert.match(app,/function BusinessManage/);
  assert.match(app,/const BusinessManage=React\.lazy/);
  assert.match(legacy,/window\.nargisBusinessManageFeed=async function/);
  assert.match(legacy,/window\.nargisBusinessItemFormData=async function/);
  assert.match(legacy,/businesses\[0\]\.status!=='approved'/);
  assert.match(legacy,/window\.nargisSaveBusinessItem=async function/);
  assert.match(legacy,/business_id:'eq.'\+businessId/);
  assert.match(legacy,/status:'pending'/);
});

test('business dashboard does not present unverified interaction counts while backend metrics remain owner-scoped',()=>{
  const app=read('src/main.jsx')+read('src/business-workspace.jsx'),legacy=read('reference-ui.js'),migration=read('supabase/migrations/20261203130153_nargis_n06_audit_privacy_limits.sql');
  assert.match(legacy,/window\.nargisBusinessMetrics=async function\(id,\{signal\}=\{\}\)/);
  assert.match(legacy,/nargisBusinessMetrics[\s\S]*?api\.rpc\('merchant_metrics',\{p_business:id\},\{[\s\S]*?signal/);
  assert.match(migration,/b\.id=p_business and b\.owner_id=auth\.uid\(\)/);
  assert.match(migration,/e\.day>=current_date-29/);
  assert.match(app,/إحصائيات نشاطك/);
  assert.match(app,/مشاهدات النشاط/);
  assert.match(app,/فتح المنتجات/);
  assert.match(app,/ضغطات التواصل/);
  assert.doesNotMatch(app,/metricsState/);
  assert.doesNotMatch(app,/\['view','مشاهدات'\]/);
});

test('resident activity detail uses approved local data and consented contact actions',()=>{
  const app=read('src/main.jsx')+read('src/business-workspace.jsx')+read('src/resident-store-workspace.jsx')+read('src/resident-routes.jsx'),legacy=read('reference-ui.js');
  assert.match(app,/function ResidentStore/);
  assert.match(app,/routeHash\.startsWith\('#store\/'\)/);
  assert.match(app,/routeHash\.startsWith\('#store\/'\)&&<LazyRoute/);
  assert.match(app,/window\.nargisPublicContactLinks\?\.\(result\.business\?\.public_phone,result\.business\?\.social_links\?\.whatsapp_phone\)/);
  assert.match(app,/publicContact\?<><a className="btn" href=\{`tel:\$\{publicContact\.tel\}`} /);
  assert.match(app,/https:\/\/wa\.me\/\$\{publicContact\.whatsapp\}/);
  assert.match(read('n02.js'),/const contact=window\.nargisPublicContactLinks\?\.\(b\.public_phone,b\.social_links\?\.whatsapp_phone\)/);
  assert.match(legacy,/window\.nargisResidentStoreData=async function/);
  assert.match(legacy,/status:'eq\.approved',paused:'eq\.false'/);
  assert.match(legacy,/status:'eq\.approved',limit:'1'/);
  assert.match(legacy,/queryParams\(type,\{area:region\?\.value\|\|'all'\}\)/);
});

test('public contact links reject missing or malformed Egyptian phone numbers',()=>{
  const backend=read('backend.js');
  const helper=backend.match(/function nargisPublicContactLinks\(value,whatsappValue=''\)\{[\s\S]*?\n\}/)?.[0];
  assert.ok(helper,'shared contact link helper exists');
  const linksFn=vm.runInNewContext(`${helper};nargisPublicContactLinks`,{});
  const links=(value,alternate='')=>JSON.parse(JSON.stringify(linksFn(value,alternate)));
  assert.deepEqual(links('01012345678'),{tel:'01012345678',whatsapp:'201012345678',whatsappAlternate:''});
  assert.deepEqual(links('01012345678','01112345678'),{tel:'01012345678',whatsapp:'201012345678',whatsappAlternate:'201112345678'});
  assert.equal(links('01012345678','bad').whatsappAlternate,'');
  assert.equal(links(''),null);
  assert.equal(links('not a phone'),null);
  assert.equal(links('02012345678'),null);
});

test('control dashboard counts only the authenticated reviewer queue',()=>{
  const app=read('src/main.jsx')+read('src/business-workspace.jsx')+read('src/control-home-workspace.jsx')+read('src/control-routes.jsx'),legacy=read('reference-ui.js');
  assert.match(legacy,/admin_members/);
  assert.match(legacy,/api\.rpc\('admin_queue_counts',\{\}\)/);
  assert.match(app,/control-live-total/);
  assert.match(app,/feed\.queue\?\./);
  for(const table of ['community_posts','request_replies'])assert.match(app,new RegExp(`#moderate/${table}/all/0`));
  assert.match(app,/#content-reviews-admin/);
  assert.doesNotMatch(app,/#moderate\/(catalog_items|offers|businesses)\/all\/0/);
  assert.doesNotMatch(app,/#review-items|#review-community/);
  assert.match(read('n07.js'),/\['admin','review-items','review-community','review05'\]\.includes\(page\)/);
});

test('V2 brand assets retain the approved flower and distinct role motifs',()=>{
  for(const role of ['resident','business','control']){
    for(const kind of ['full','splash'])assert.ok(fs.existsSync(`assets/brand/${role}-${kind}.svg`));
    for(const suffix of ['icon.svg','maskable.svg','maskable-192.png','maskable-512.png']){const obsolete=`assets/brand/${role}-${suffix}`;assert.ok(!fs.existsSync(obsolete),'obsolete asset '+obsolete);assert.ok(!read('sw.js').includes(obsolete));}
    const manifest=JSON.parse(read(role==='resident'?'manifest.webmanifest':role==='business'?'business.webmanifest':'control.webmanifest'));
    assert.deepEqual(manifest.icons,[192,512].map(size=>({src:`assets/brand/${role}-install-v2-${size}.png`,sizes:`${size}x${size}`,type:'image/png',purpose:'any'})));
    for(const size of [192,512]){const path=`assets/brand/${role}-install-v2-${size}.png`;const png=fs.readFileSync(path);assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);assert.equal(png[25],6,'RGBA PNG');if(size===192)assert.ok(read('sw.js').includes('./'+path));else assert.equal(read('sw.js').includes('./'+path),false,'large install icons are not part of the startup cache');}
  }
  assert.match(read('assets/brand/resident-full.svg'),/زهرة النرجس وبيت الحي/);
  assert.match(read('assets/brand/business-full.svg'),/نشاط محلي/);
  assert.match(read('assets/brand/control-full.svg'),/درع تحكم/);
});

test('resident discovery includes the original and new approved directory categories and current offer cards',()=>{
  const app=read('src/main.jsx')+read('src/business-workspace.jsx')+read('src/resident-home-workspace.jsx')+read('src/resident-store-workspace.jsx')+read('src/resident-offers.jsx')+read('src/resident-catalog-shared.jsx');const block=read('src/resident-catalog-shared.jsx').slice(0,read('src/resident-catalog-shared.jsx').indexOf('export function CommerceCategoryArt'));assert.deepEqual([...block.matchAll(/\['([^']+)'/g)].map(x=>x[1]),['food','grocery','health','beauty','services','home_services','shops','homebiz','delivery','car_services','education','games']);assert.match(app,/visibleHomeCategories\.map/);
  assert.match(read('app.js'),/const tileIcon=id=>`<svg/);
  assert.match(app,/className="offer-card"/);
  assert.match(read('src/resident-directory-workspace.jsx'),/function ResidentDirectory/);assert.ok(read('src/resident-routes.jsx').includes('resident-directory-workspace.jsx'));
  assert.match(read('src/resident-directory-workspace.jsx')+read('src/resident-commerce-filters.jsx'),/aria-label="ترتيب النتائج"/);
  assert.match(read('reference-ui.js'),/window\.nargisDirectoryPage=async function/);
  assert.match(read('reference-ui.js'),/area:state\.area\|\|region\.value/);
  assert.match(read('src/resident-offers.jsx'),/function ResidentOffers/);assert.match(read('src/resident-routes.jsx'),/createResidentOffers/);
  assert.match(read('reference-ui.js'),/window\.nargisOffersFeed=async function/);
  assert.match(read('reference-ui.js'),/oldPrice:null/);
});

test('new labels replace previous business and admin labels in shipped source',()=>{
  const sources=['index.html','business.html','control.html','business.webmanifest','control.webmanifest','scripts/n29-roles.js','src/main.jsx'];
  const text=sources.map(read).join('\n');
  assert.match(text,/النرجس بيزنس/);
  assert.match(text,/إدارة النرجس/);
  assert.doesNotMatch(text,/النرجس أعمال|النرجس إدارة/);
});


test('V4 preserves reference art assets and role brand motifs',()=>{const app=read('src/main.jsx')+read('src/business-workspace.jsx')+read('src/resident-catalog-shared.jsx');for(const name of ['category-basket','category-offer','category-store','category-tools','category-bowl','category-coffee','resident-logo','business-symbol','control-symbol','hero-food']){const bytes=fs.readFileSync('assets/visual-lock/'+name+'.webp');assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');}assert.match(app,/commerceCategoryIcons/);assert.match(app,/\['grocery','بقالة وأكل','grocery'\]/);assert.match(app,/BrandLock role=\{role\}/);assert.match(read('vite.config.js'),/assets\/visual-lock/);});
test('visual lock live cards guard contact and favorite actions from demo data',()=>{const app=read('src/main.jsx')+read('src/business-workspace.jsx')+read('src/resident-catalog-shared.jsx'),legacy=read('reference-ui.js');assert.match(app,/!row.demo\?window.nargisPublicContactLinks/);assert.match(legacy,/publicPhone:demo\?'':String\(row.public_phone/);assert.match(legacy,/if\(!validId\(id\)\|\|demoOn\(\)\)return 'invalid'/);assert.match(app,/lock-card-actions/);assert.match(app,/window.nargisSaveFavorite/);});


test('live records are the default and visual assets are cached only as static files',()=>{assert.match(read('demo.js'),/storage.get\('nargis-demo',false\)===true/);assert.match(read('src/resident-home-workspace.jsx'),/nargis-demo-change/);assert.match(read('sw.js'),/runtimeImageResponse/);assert.ok(read('sw.js').includes("u.pathname.includes('/assets/')"));assert.match(read('reference-ui.js'),/lock-auth-brand/);});


test('all role shells retain the shared region control without exposing it outside resident app',()=>{const app=read('src/main.jsx')+read('src/business-workspace.jsx');assert.match(app,/ref-region-wrap" hidden=\{role!=='resident'\}/);assert.match(app,/id="region"/);assert.match(read('src/visual-lock.css'),/ref-region-wrap\[hidden\]\{display:none!important\}/);});
test('food and home-made businesses use distinct canonical directory sections',()=>{const app=read('src/main.jsx')+read('src/business-workspace.jsx')+read('src/resident-commerce-filters.jsx')+read('src/resident-catalog-shared.jsx'),legacy=read('reference-ui.js');assert.match(app,/\['food','مطاعم وأكل','food'\]/);assert.match(app,/\['homebiz','شغل من البيت','homebiz'\]/);assert.match(app,/\.{3}specialties/);assert.match(legacy,/const videoCats=\[\['','الكل'/);assert.match(legacy,/\['food','مطاعم وأكل','food',''\]/);assert.match(legacy,/\['homebiz','شغل من البيت','homebiz',''\]/);});

test('visual lock keeps legacy content below header and caches extensionless role navigation',()=>{const css=read('src/visual-lock.css'),sw=read('sw.js');assert.ok(css.includes('body:has(#main:not([hidden])) #root{min-height:0}'));assert.ok(css.includes('body:has(#main:not([hidden])) #root .shell{padding-bottom:0}'));assert.ok(sw.includes("p.pathname.replace(/\\.html$/,'')===u.pathname"));});


test('visual lock 03 scopes internal surfaces by role and keeps approved images bound to their business',()=>{const css=read('src/visual-lock-inner.css'),app=read('src/main.jsx')+read('src/business-workspace.jsx')+read('src/resident-store-workspace.jsx')+read('src/resident-offers.jsx');assert.match(css,/body\[data-app-role=business\]\{--lock-accent:#b74400/);assert.match(css,/body\[data-app-role=control\]\{--lock-accent:#0051bf/);assert.ok(app.includes("setPhoto({id:businessId,...photo})"));assert.ok(app.includes("photo?.id===businessId&&photo.src"));assert.ok(app.includes('lock-form-section'));assert.ok(app.includes('ListingPhoto kind="offer"'));const media=read('src/listing-photo-v5.jsx');assert.ok(media.includes('photo?.key===key'));assert.ok(media.includes('const key=kind+\':\'+id'));assert.ok(read('reference-ui.js').includes("kind==='offer'?'offer_id'"));});

 test('control verification and report cards target supported moderation routes',()=>{const app=read('src/main.jsx')+read('src/business-workspace.jsx')+read('src/control-routes.jsx');assert.ok(app.includes('#moderate/business_verifications/pending/0'));assert.ok(app.includes('#moderate/reports/pending/0'));assert.doesNotMatch(app,/#review05\//);});

 test('loading a user does not attempt automatic admin invitation claims',()=>{assert.doesNotMatch(read('demo.js'),/claim_first_admin|originalUser08|lastClaim08/);assert.match(read('scripts/n29-roles.js'),/b\.onclick=async[\s\S]*api\.rpc\('claim_first_admin'/);});

 test('React merchant manage restores role tools without new backend permissions',()=>{const app=read('src/main.jsx')+read('src/business-workspace.jsx')+read('src/business-routes.jsx');for(const route of ['photo/business','merchant-inbox','merchant05'])assert.ok(app.includes('#'+route+'/'));assert.doesNotMatch(read('src/business-workspace.jsx'),/href=\{`#(?:business-life|catalog-tools)\//);assert.ok(read('n14.js').includes('storeTools12(b,true)'));assert.ok(read('n14.js').includes('loadAvailability12(v,id,true)'));assert.ok(app.includes("BusinessManage key={'business-manage:'+routeHash}"));assert.ok(app.includes("BusinessForm key={'business-form:'+routeHash}"));assert.ok(read('reference-ui.js').includes('availabilityText:availability?.[0]'));});

 test('native splash precedes React and one ordered legacy runtime is generated',()=>{for(const p of ['index.html','business.html','control.html']){const h=read(p);assert.ok(h.indexOf('id="boot-splash"')<h.indexOf('id="root"'));assert.match(h,/data-booting/);assert.match(h,/nargis-bloom/);}assert.ok(read('src/main.jsx')+read('src/business-workspace.jsx').includes("const legacyScripts = ['legacy-runtime.js']"));assert.ok(read('vite.config.js').includes("writeFileSync(path.join(out,'legacy-runtime.js'),compact)"));assert.match(read('vite.config.js'),/minifyIdentifiers:false,minifySyntax:true/);assert.match(read('vite.config.js'),/minifyWhitespace:true/);assert.ok(read('startup.js').includes('nargis-boot-failed'));});
 test('HD category art and community hub use new local assets and existing routes',()=>{const app=read('src/main.jsx')+read('src/business-workspace.jsx')+read('src/resident-home-workspace.jsx');for(const n of ['basket','offer','store','tools','bowl','coffee','request','news','used']){const bytes=fs.readFileSync('assets/hd/'+n+'.webp');assert.equal(bytes.toString('ascii',8,12),'WEBP');}assert.ok(app.includes('community-hub-grid'));assert.ok(app.includes('#community/requests'));assert.ok(read('n04.js').includes('community-page-hero'));});

 test('branded splash appears once per role session, then refresh uses compact flower loader',()=>{const vm=require('node:vm'),mode=read('boot-mode.js');for(const role of ['resident','business','control']){const values=new Map();const run=type=>{const html={dataset:{bootRole:role}};const sessionStorage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};vm.runInNewContext(mode,{document:{documentElement:html},sessionStorage,performance:{getEntriesByType:()=>[{type}]}});return html.dataset.launch};assert.equal(run('navigate'),'intro');assert.equal(run('reload'),'resume');assert.equal(run('back_forward'),'resume');}assert.match(mode,/sessionStorage/);for(const p of ['index.html','business.html','control.html']){const h=read(p);assert.ok(h.indexOf('boot-mode.js')<h.indexOf('id="boot-splash"'));assert.ok(h.includes('id="boot-splash"'));assert.ok(h.includes('id="boot-resume"'));assert.ok(h.includes('nargis-petal'));assert.ok(h.includes('resume-shell'));assert.ok(h.includes('nargis-resume-shimmer'));assert.match(h,/nargis-flower-spin \.9s linear infinite/);assert.ok(h.includes('.resume-center>*{display:none!important}'));}const startup=read('startup.js');assert.ok(startup.includes("nargis-react-shell-ready"));assert.ok(startup.includes('450-(performance.now()-started)'));assert.ok(startup.includes("window.addEventListener('nargis-boot-ready'"));assert.doesNotMatch(startup,/petal\.animate|iterations:Infinity|intro\?2300|resume-brand/);});

 test('advertising capacity is server bounded and links use explicit destinations',()=>{const sql=read('supabase/migrations/20261207225517_nargis_smart_home_ad_slots.sql'),app=read('src/smart-navigation.jsx');assert.match(sql,/slot smallint primary key check\(slot between 1 and 3\)/);assert.match(sql,/enable row level security/);assert.match(sql,/home_ads_admin/);assert.match(app,/#listing\/offer\//);assert.match(app,/prefers-reduced-motion/);const home=read('src/resident-home-workspace.jsx');assert.doesNotMatch(home,/HomeAds/);assert.match(home,/homeAds\.ads\.A01&&<SmartPlacement placement="A01"/);assert.match(home,/useSmartPlacements\(active&&ready,\['A01','A02','A03'\]/);});

 test('discover home section occupies no DOM space for empty, loading, error or demo feeds',()=>{const home=read('src/resident-home-workspace.jsx');assert.match(home,/feed\.state==='ready'&&!feed\.demo&&\(feed\.rows\.length>0\?<section className="resident-section resident-featured">/);assert.ok(home.includes('محلات قريبة منك'));assert.ok(!home.includes('مفيش أنشطة منشورة في المنطقة دي لسه'));assert.ok(!home.includes('resident-business-skeleton'));assert.match(read('src/resident-routes.jsx'),/resident-home-workspace\.jsx/);});

 test('React route keys are distinct by screen type',()=>{const app=read('src/main.jsx')+read('src/resident-routes.jsx')+read('src/business-routes.jsx')+read('src/business-workspace.jsx');assert.ok(app.includes("LazyRoute key={'listing:'+routeHash}"),'ListingDetail route boundary');assert.ok(app.includes("ListingDetail key={'listing:'+routeHash}"),'ListingDetail component key');for(const [component,prefix] of [['BusinessForm','business-form'],['BusinessManage','business-manage']])assert.ok(app.includes(component+" key={'"+prefix+":'+routeHash}"),component);assert.ok(app.includes('resident-store-workspace.jsx'));assert.match(app,/routeHash\.startsWith\('#store\/'\).*ResidentStore/s);});

test('V4 category sprite is the exact extracted user-reference asset',()=>{const svg=fs.readFileSync('assets/hd/commerce-v4-icons.svg','utf8');const data=svg.match(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/)[1];const buf=Buffer.from(data,'base64');assert.equal(buf.length,5802);assert.equal(require('node:crypto').createHash('sha256').update(buf).digest('hex'),'fb14920589beb10859b97e94b1ecbeed8f337adc56a313a426ffe6dc5c5d1f0d');});
test('resident maintenance screen is isolated in a deferred role-only chunk',()=>{const app=read('src/resident-routes.jsx'),module=read('src/resident-maintenance.jsx');assert.match(app,/const ResidentMaintenance=React\.lazy\(\(\)=>import\('\.\/resident-maintenance\.jsx'\)/);assert.match(app,/#maintenance-ui.*LazyRoute/s);assert.match(module,/export function ResidentMaintenance/);assert.match(module,/data-react-maintenance="true"/);assert.match(module,/nargisVisibleSectionIds/);});

test('canonical SQL migrations are the only maintained source; duplicate script copies stay removed',()=>{
 const pairs=[
  ['scripts/cleanup-v7-expiry-candidate.sql','supabase/migrations/20261210091105_nargis_cleanup_v7_expiry_sweep.sql'],
  ['scripts/cleanup-v8-push-candidate.sql','supabase/migrations/20261210093104_nargis_cleanup_v8_stale_push_completion.sql'],
  ['scripts/growth-notices-v1-runtime.sql','supabase/migrations/20261210051850_nargis_growth_notices_v1_runtime.sql'],
  ['scripts/merchant-growth-notifications-v1.sql','supabase/migrations/20261210050422_nargis_merchant_growth_notifications_v1.sql'],
  ['scripts/merchant-growth-v1-quote.sql','supabase/migrations/20261210050532_nargis_merchant_growth_quote_v1.sql'],
  ['scripts/merchant-growth-v2.sql','supabase/migrations/20261210054007_nargis_merchant_growth_v2.sql'],
  ['scripts/merchant-trial-v2.sql','supabase/migrations/20261210054335_nargis_merchant_trial_v2.sql'],
  ['scripts/retire-unused-audience-v1.sql','supabase/migrations/20261210070204_nargis_retire_unused_audience_v1.sql'],
  ['scripts/smart-ads-schema.sql','supabase/migrations/20261207225517_nargis_smart_home_ad_slots.sql'],
  ['scripts/smart-ads-v1-operations-fix.sql','supabase/migrations/20261210043403_nargis_smart_ads_v1_advertiser_fix.sql'],
  ['scripts/smart-ads-v1-operations.sql','supabase/migrations/20261210043311_nargis_smart_ads_v1_operations.sql'],
  ['scripts/smart-ads-v1-schema.sql','supabase/migrations/20261210042637_nargis_smart_ads_v1_foundation.sql'],
  ['scripts/smart-ads-v2-fairness.sql','supabase/migrations/20261210054656_nargis_smart_ads_v2_fairness.sql'],
  ['scripts/smart-ads-v2-hardening-fix.sql','supabase/migrations/20261210055830_nargis_smart_ads_v2_hardening_fix.sql'],
  ['scripts/smart-ads-v2-hardening.sql','supabase/migrations/20261210055743_nargis_smart_ads_v2_hardening.sql'],
  ['scripts/smart-notifications-v2.sql','supabase/migrations/20261210055141_nargis_smart_notifications_v2.sql'],
  ['scripts/smart-push-v1-schema.sql','supabase/migrations/20261210051218_nargis_smart_push_v1_schema.sql']
 ];
 for(const [copy,canonical] of pairs){assert.equal(fs.existsSync(copy),false,copy+' should not be maintained twice');assert.equal(fs.existsSync(canonical),true,canonical+' is canonical');}
});
