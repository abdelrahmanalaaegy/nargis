'use strict';
// Server-side filters: literal words only, no PostgREST syntax injection.
const PAGE_SIZE=24;
const validId=s=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const cleanSearch=s=>String(s||'').normalize('NFKC').replace(/[\u0640\u064b-\u065f\u0670]/g,'').replace(/[^\p{L}\p{N}\s]/gu,' ').trim().replace(/\s+/g,' ').slice(0,80);
const personalInterestAliasesV1={
 pizza:['بيتزا','بيتسه','pizza'],restaurant:['مطعم','مطاعم','اكل','وجبات','restaurants','مطاعم وكافيهات','كافيه','كافيهات','dining','cafes'],
 dessert:['حلويات','تورت','عصير','عصائر'],market:['سوبر ماركت','ماركت','بقاله','market','بقالة','تموين'],
 produce:['خضار','فاكهه','فاكهة','فاكهة وخضار'],hospital:['مستشفى','مستشفيات','مستشفي','عيادة','مركز طبي'],school:['مدرسة','مدارس','مدرسه','مدرسين','تعليم'],police:['قسم شرطة','شرطة','قسم البوليس'],ambulance:['إسعاف','اسعاف','نقطة إسعاف'],bakery:['مخبز','مخابز','عيش','فرن','مخبوزات'],postOffice:['بريد','مكتب بريد','مكاتب البريد'],atm:['صراف','ماكينة صراف','atm'],ration:['تموين','منافذ تموين','بطاقة تموين'],mall:['مول','مولات','مراكز تجارية','مركز تجاري','سنتر تجاري','shopping mall','mall'],
 ac:['تكييف','تكيف','تكييفات','مكيف','مكيفات','صيانة تكييف','تصليح تكييف','اصلاح تكييف','فني تكييف','شحن فريون','تكييف سبليت'],
 appliance:['اجهزه كهربائيه','اجهزه منزليه','ثلاجه','ثلاجات','غساله','غسالات','ديب فريزر','غسالة','ثلاجة'],
 electronics:['موبايل','موبايلات','تليفون','تليفونات','كمبيوتر','لابتوب','لاب توب','شاحن','سماعة','الكترونيات'],
 clothing:['ملابس','هدوم','ملابس حريمي','ملابس رجالي','ملابس اطفال','لبس','جزمة','احذية'],
 electrician:['كهربائي','كهرباء'],plumbing:['سباك','سباكه','تصليح سباكه','تسريب مياه'],sanitary:['ادوات صحيه','مواسير'],
 fitness:['جيم','رياضه','gym','fitness','جيم ورياضه','جيم ولياقه بدنيه'],sportswear:['ملابس رياضيه','لبس رياضي'],
 nursery:['حضانه','حضانات','حضانات اطفال','nursery'],kidswear:['ملابس اطفال','لبس اطفال'],stationery:['مكتبه','ادوات مدرسيه'],
 furniture:['اثاث','عفش','موبيليا'],moving:['نقل عفش','نقل اثاث','شركه نقل عفش'],curtain:['ستاير','ستائر','تفصيل ستائر'],
 salonWomen:['كوافير حريمي','صالون تجميل','women salon'],salonMen:['كوافير رجالي','حلاق','men salon'],
 cosmetics:['مستحضرات تجميل','ميكب'],pharmacy:['صيدليه','صيدليات','pharmacy','دواء','ادوية'],
 services:['خدمات منزليه','صنايعيه','services','خدمات ومهن','فني','صيانة','تصليح'],
 products:['منتجات','منتج','بضاعة','بضائع','سلع','product','products','catalog'],
 delivery:['دليفري','توصيل','مندوب','طلبات'],transport:['مواصلات','موقف','ميكروباص','تاكسي']
};
function personalInterestNormalizeV1(value){
 return String(value||'').normalize('NFKC').toLowerCase().replace(/[ـًٌٍَُِّْ]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\p{L}\p{N}\s]/gu,' ').trim().replace(/\s+/g,' ');
}
function personalInterestWithinOneEditV1(a,b){
 if(!a||!b||Math.abs(a.length-b.length)>1)return false;
 let i=0,j=0,edits=0;
 while(i<a.length&&j<b.length){
  if(a[i]===b[j]){i++;j++;continue;}
  if(++edits>1)return false;
  if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++;}
 }
 if(i<a.length||j<b.length)edits++;
 return edits<=1;
}
function personalInterestTopicsV1(query){
 const q=' '+personalInterestNormalizeV1(query)+' ';
 if(q.trim().length<2)return [];
 return Object.entries(personalInterestAliasesV1).filter(([,terms])=>terms.some(term=>{
  const normalized=personalInterestNormalizeV1(term);
  return normalized&&q.includes(' '+normalized+' ');
 })).map(([topic])=>topic).slice(0,3);
}
function personalInterestSearchTopicsV1(query){
 const exact=personalInterestTopicsV1(query);
 if(exact.length)return exact;
 const normalizedQuery=personalInterestNormalizeV1(query),words=normalizedQuery.split(' ').filter(Boolean);
 return Object.entries(personalInterestAliasesV1).filter(([,terms])=>terms.some(term=>{
  const normalized=personalInterestNormalizeV1(term);
  return normalized&&normalized.split(' ').some(aliasWord=>aliasWord.length>=4&&words.some(word=>word.length>=4&&personalInterestWithinOneEditV1(word,aliasWord)));
 })).map(([topic])=>topic).slice(0,3);
}

// Bounded Arabic spelling alternatives; only letters/numbers enter PostgREST predicates.
// Arabic-aware search: normalize common letter variants, expand intent synonyms,
// ignore conversational filler, and tolerate one-character omissions/transpositions.
function smartSearchV51(q,fields=['name','description']){
 const stopWords=new Set(['عاوز','عايزة','عايز','عايزه','محتاج','محتاجه','اشتري','شراء','اجيب','الاقي','اشوف','بيبيع','يبيع','بيع','ممكن','عندكم','موجود','متاح','اقرب','فين','ازاي','ايه','اي','من','في','على','عن','مع','عند','قريب','قريبة','حول','اللي','ده','دي','هذا','هذه','ابحث','دور','لي','لو','منطقة','النرجس']);
 const words=cleanSearch(String(q||'').normalize('NFKC').replace(/[\u0640\u064b-\u065f\u0670]/g,''))
  .split(' ').filter(w=>w&&!stopWords.has(personalInterestNormalizeV1(w))).slice(0,5);
 if(!words.length)return {or:'('+fields[0]+'.eq.__nargis_no_match__)'};
 const variants=w=>{
  const base=personalInterestNormalizeV1(w),set=new Set([w,base]);
  const substitutions={
   ا:['أ','إ','آ'],أ:['ا','إ','آ'],إ:['ا','أ','آ'],آ:['ا','أ','إ'],
   ه:['ة'],ة:['ه'],ي:['ى'],ى:['ي'],
   ج:['ح','خ'],ح:['ج','خ'],خ:['ج','ح'],س:['ش'],ش:['س'],
   ص:['ض'],ض:['ص'],ت:['ث','ط','ب'],ث:['ت'],ط:['ت'],ب:['ت'],
   د:['ذ'],ذ:['د'],ز:['ر'],ر:['ز'],ق:['ك','ف'],ك:['ق','ل'],ف:['ق'],
   م:['ن'],ن:['م'],ل:['ك']
  };
  const maxVariants=Math.max(8,Math.floor(48/fields.length));
  const add=value=>{if(value.length>=3&&set.size<maxVariants)set.add(value);};
  for(const v of [base,w]){
   if(v.startsWith('ا')&&v.length>3)for(const c of ['أ','إ','آ'])add(c+v.slice(1));
   if(v.endsWith('ه'))add(v.slice(0,-1)+'ة');
   if(v.endsWith('ة'))add(v.slice(0,-1)+'ه');
   if(v.endsWith('ي'))add(v.slice(0,-1)+'ى');
   if(v.endsWith('ى'))add(v.slice(0,-1)+'ي');
   if(v.startsWith('ال')&&v.length>3)add(v.slice(2));
   for(let i=0;i<v.length&&set.size<maxVariants;i++){
    for(const replacement of substitutions[v[i]]||[]){
     add(v.slice(0,i)+replacement+v.slice(i+1));
     if(set.size>=maxVariants)break;
    }
   }
   if(v.length>=5){
    for(let i=1;i<v.length&&set.size<maxVariants;i++)add(v.slice(0,i)+v.slice(i+1));
    for(let i=0;i<v.length-1&&set.size<maxVariants;i++)add(v.slice(0,i)+v[i+1]+v[i]+v.slice(i+2));
   }
  }
  return [...set].filter(x=>x.length>=3);
 };
 const groups=words.map(w=>new Set(variants(w).flatMap(v=>fields.map(f=>f+'.ilike.*'+v+'*'))));
 const topics=personalInterestSearchTopicsV1(q);
 const synonyms=[...new Set(topics.flatMap(topic=>personalInterestAliasesV1[topic]||[]))].slice(0,Math.min(18,Math.max(8,Math.floor(40/fields.length))));
 if(groups.length&&synonyms.length)for(const term of synonyms){const safe=cleanSearch(term);if(safe)for(const field of fields)groups[0].add(field+'.ilike.*'+safe+'*');}
 const clauses=groups.map(group=>'or('+[...group].slice(0,96).join(',')+')');
 return clauses.length===1?{or:clauses[0].slice(2)}:{and:'('+clauses.join(',')+')'};
}
function smartSearchRankV51(rows,q,fields=['name','description']){
 const stop=new Set(['عاوز','عايزة','عايز','عايزه','محتاج','محتاجه','اشتري','شراء','اجيب','الاقي','اشوف','بيبيع','يبيع','بيع','ممكن','عندكم','موجود','متاح','اقرب','فين','ازاي','ايه','اي','من','في','على','عن','مع','عند','قريب','قريبة','حول','اللي','ده','دي','هذا','هذه','ابحث','دور','لي','لو','منطقة','النرجس']);
 const query=personalInterestNormalizeV1(q),tokens=query.split(' ').filter(x=>x&&!stop.has(x));
 const aliases=personalInterestSearchTopicsV1(q).flatMap(topic=>personalInterestAliasesV1[topic]||[]).map(personalInterestNormalizeV1).filter(Boolean);
 return (rows||[]).map((row,index)=>{
  const values=fields.map(field=>personalInterestNormalizeV1(row?.[field])).filter(Boolean),joined=values.join(' '),rowTokens=joined.split(' ').filter(Boolean),primary=personalInterestNormalizeV1(row?.[fields[0]]),primaryTokens=primary.split(' ').filter(Boolean);
  let score=0;
  if(query&&primary===query)score+=150;
  else if(query&&primaryTokens.includes(query))score+=135;
  else if(query&&values.some(value=>value===query))score+=120;
  else if(query&&rowTokens.includes(query))score+=110;
  else if(query&&values.some(value=>value.startsWith(query)))score+=80;
  else if(query&&joined.includes(query))score+=65;
  for(const token of tokens){
   if(joined.includes(token))score+=18;
   else if(token.length>=4&&rowTokens.some(candidate=>candidate.length>=4&&personalInterestWithinOneEditV1(token,candidate)))score+=14;
  }
  for(const alias of aliases)if(values.some(value=>value===alias||value.includes(alias)))score+=12;
  return {row,index,score};
 }).sort((a,b)=>b.score-a.score||a.index-b.index).map(item=>item.row);
}
const catalogFields='id,business_id,kind,name,description,price,available,status,created_at';
const offerFields='id,business_id,title,description,price,old_price,starts_at,ends_at,status,merchant_enabled,until_sold_out,merchant_deleted_at,created_at';
const embedded='businesses!inner(id,name,area_id,category_id,public_phone,status)';
const priceText=n=>n==null?'السعر عند التواصل':new Intl.NumberFormat('ar-EG',{maximumFractionDigits:2}).format(Number(n))+' ج.م';
const kinds={product:'منتج',menu:'منيو',service:'خدمة'};
function nargisApplyCursorParams(params,cursor,idField='id'){
 if(!cursor||typeof cursor.created_at!=='string'||typeof cursor.id!=='string')return params;
 const clauses=[];
 if(params.and){const value=String(params.and);clauses.push(value.startsWith('(')&&value.endsWith(')')?value.slice(1,-1):value);}
 if(params.or)clauses.push('or'+String(params.or));
 if(clauses.length)params.and='('+clauses.join(',')+')';
 params.or='(created_at.lt.'+cursor.created_at+',and(created_at.eq.'+cursor.created_at+','+idField+'.gt.'+cursor.id+'))';
 delete params.offset;
 return params;
}
function queryParams(type,{q='',area='all',cat='',offset=0,cursor=undefined,kind='',maxPrice=''}={}){
 const biz=type==='businesses',offer=type==='offers',offerNow=offer?new Date().toISOString():'',p={select:biz?businessFields:(offer?offerFields:catalogFields)+','+embedded,status:'eq.approved',order:'created_at.desc,id.asc',limit:String(PAGE_SIZE),offset:String(Math.max(0,offset))};
 const prefix=biz?'':'businesses.';if(!biz)p['businesses.status']='eq.approved';p[prefix+'paused']='eq.false';p[prefix+'deleted_at']='is.null';if(area!=='all')p[prefix+'area_id']='eq.'+area;if(cat)p[prefix+'category_id']='eq.'+cat;
 if(!biz&&!offer){p.available='eq.true';if(kind)p.kind='eq.'+kind;}if(offer)p.starts_at='lte.'+offerNow;
 if(!biz&&maxPrice!==''&&Number.isFinite(Number(maxPrice))&&Number(maxPrice)>=0)p.price='lte.'+Number(maxPrice);
 const term=cleanSearch(q);if(term)Object.assign(p,smartSearchV51(q,[offer?'title':'name','description']));
 if(offer){const lifecycleFilter='or(until_sold_out.eq.true,ends_at.gt.'+offerNow+')';p.and=p.and?'('+p.and.slice(1,-1)+','+lifecycleFilter+')':'('+lifecycleFilter+')';}
 if(cursor)nargisApplyCursorParams(p,cursor,'id');else if(cursor===null)delete p.offset;
 return p;
}
function merchantOfferCanEditV1(offer){return Boolean(offer)&&offer.merchant_deleted_at==null&&offer.status!=='suspended';}
function merchantOfferScheduleV1(untilSoldOut,startsAt,endsAt){
 const start=new Date(startsAt);
 if(Number.isNaN(+start))return null;
 if(untilSoldOut)return {starts_at:start.toISOString(),ends_at:null,until_sold_out:true};
 const end=new Date(endsAt);
 if(Number.isNaN(+end)||end<=start)return null;
 return {starts_at:start.toISOString(),ends_at:end.toISOString(),until_sold_out:false};
}
function itemCards(rows,type,{manage=false,review=false}={}){const offer=type==='offers';return rows.length?'<div class="feature-grid">'+rows.map(x=>`<article class="panel"><span class="tag">${offer?'عرض':esc(kinds[x.kind]||'منتج')}${x.businesses?' · '+esc(areaName(x.businesses.area_id)):''}</span><h2>${!manage&&!review?`<a href="#listing/${offer?'offer':'product'}/${esc(x.id)}">${esc(offer?x.title:x.name)}</a>`:esc(offer?x.title:x.name)}</h2><p>${esc(x.description)}</p><div class="price-line">${offer&&x.old_price!=null?`<del>${esc(priceText(x.old_price))}</del>`:''}<strong>${esc(priceText(x.price))}</strong></div>${offer?`<p class="muted">${x.until_sold_out?'حتى نفاد الكمية':x.ends_at?'حتى '+esc(new Date(x.ends_at).toLocaleString('ar-EG')):''}</p>`:''}${manage||review?`<p class="muted">${esc(names[x.status])}${!offer&&!x.available?' · غير متاح':''}</p>`:''}${x.businesses&&!manage&&!review?`<a class="btn secondary" href="#store/${esc(x.business_id)}">${esc(x.businesses.name)}</a>`:''}${manage&&(offer?merchantOfferCanEditV1(x):x.status!=='suspended')?`<a class="btn secondary" href="#item/${type}/${esc(x.business_id)}/${esc(x.id)}">تعديل</a>`:''}${!manage&&!review?`<a class="btn secondary" href="#report/${offer?'offer_id':'catalog_id'}/${esc(x.id)}">إبلاغ</a>`:''}${review?`<div class="actions">${['approved','rejected','suspended'].filter(s=>s!==x.status).map(s=>`<button class="btn secondary" data-item-review="${esc(x.id)}" data-table="${type}" data-state="${s}">${names[s]}</button>`).join('')}</div>`:''}</article>`).join('')+'</div>':empty('مفيش نتائج','جرّب تغيير البحث أو المنطقة.');}
function wireStores(){document.querySelectorAll('article.business').forEach(a=>{const fav=a.querySelector('[data-fav]'),edit=a.querySelector('a[href^="#edit/"]');const id=fav?.dataset.fav||edit?.getAttribute('href').split('/')[1];if(id&&!a.querySelector('a[href="#manage/'+id+'"],a[href="#store/'+id+'"]')){const link=document.createElement('a');link.className='btn secondary';link.href=edit?'#manage/'+id:'#store/'+id;link.textContent=edit?'إدارة المتجر':'عرض المتجر';a.append(link)}});}
async function discover(v,initial='',initialType='businesses'){
 let page=0,cursorStack=[null]; const options=`<option value="">كل التصنيفات</option>${categories.filter(c=>businessCategories.has(c[0])).map(c=>`<option value="${c[0]}">${esc(c[1])}</option>`).join('')}`;
 if(!setView(v,`<h1>استكشف النرجس</h1><form id="advanced" class="panel"><label class="field">بتدور على إيه؟<input name="q" type="search" maxlength="80" value="${esc(initial)}"></label><label class="field">نوع النتيجة<select name="type"><option value="businesses">المتاجر والخدمات</option><option value="catalog_items" ${initialType==='catalog_items'?'selected':''}>المنتجات والمنيو</option><option value="offers" ${initialType==='offers'?'selected':''}>العروض</option></select></label><label class="field">التصنيف<select name="cat">${options}</select></label><label class="field">نوع المنتج<select name="kind"><option value="">الكل</option><option value="product">منتج</option><option value="menu">منيو</option><option value="service">خدمة</option></select></label><label class="field">أقصى سعر (جنيه)<input name="maxPrice" type="number" min="0" step="0.01"></label><button class="btn">بحث</button></form><section id="results" aria-live="polite"></section>`))return;
 const form=document.querySelector('#advanced');let seq=0;const result=document.querySelector('#results');
 result.addEventListener('click',event=>{
  const link=event.target.closest('a[href]');if(!link||!result.contains(link)||!api.hasSession())return;
  const href=link.getAttribute('href')||'';
  const match=href.match(/^#store\/([0-9a-f-]{36})$/i)||href.match(/^#listing\/(product|offer)\/([0-9a-f-]{36})$/i);
  if(!match)return;
  const kind=href.startsWith('#store/')?'business':match[1]==='offer'?'offer':'catalog_item';
  const sourceId=href.startsWith('#store/')?match[1]:match[2];
  if(!validId(sourceId))return;
  const topics=personalInterestTopicsV1(new FormData(form).get('q'));
  if(!topics.length)return;
  Promise.resolve(api.rpc('record_personal_search_interest_v1',{p_topics:topics,p_source_kind:kind,p_source_id:sourceId})).catch(()=>{});
 });
 async function load(){const request=++seq;const d=Object.fromEntries(new FormData(form)),cursor=cursorStack[page]||null,previous=result.innerHTML;result.setAttribute('aria-busy','true');try{const rows=await api.rest(d.type,queryParams(d.type,{...d,area:region.value,cursor}));if(!current(v)||request!==seq)return;result.removeAttribute('aria-busy');result.innerHTML=(d.type==='businesses'?cardsBusinesses(rows):itemCards(rows,d.type))+`<div class="actions"><button class="btn secondary" id="prev" ${page===0?'disabled':''}>السابق</button><button class="btn secondary" id="next" ${rows.length<PAGE_SIZE?'disabled':''}>التالي</button></div>`;wireFavorites();wireStores();document.querySelector('#prev').onclick=()=>{if(page>0){page--;load()}};document.querySelector('#next').onclick=()=>{const last=rows[rows.length-1];if(rows.length>=PAGE_SIZE&&last?.created_at&&last?.id){cursorStack[page+1]={created_at:last.created_at,id:last.id};page++;load()}};}catch{if(current(v)&&request===seq){result.removeAttribute('aria-busy');result.innerHTML=previous?previous+`<p class="muted" role="status">تعذر تحديث النتائج. ما زالت النتائج السابقة ظاهرة.</p>`:'<p role="status">تعذر البحث. حاول مرة أخرى.</p>'}}}form.onsubmit=e=>{e.preventDefault();page=0;cursorStack=[null];load()};await load();}
async function storePage(v,id,manage=false,rawItems='0',rawOffers='0'){if(!validId(id))return setView(v,empty('المتجر غير موجود','ارجع إلى استكشف.'));const u=manage?await api.user():null;if(manage&&!u){if(current(v))location.hash='account';return}const p={select:businessFields,id:'eq.'+id};if(manage)p.owner_id='eq.'+u.id;else {p.status='eq.approved';p.paused='eq.false';}const [b]=await api.rest('businesses',p);if(!b){setView(v,empty('المتجر غير متاح','قد يكون قيد المراجعة.'));return}const page=x=>{const n=Number(x);return Number.isSafeInteger(n)&&n>=0&&n<=10000?n:0;},ip=page(rawItems),op=page(rawOffers),base=(manage?'manage/':'store/')+id;const params=type=>({... (manage?{select:type==='offers'?offerFields:catalogFields,order:'created_at.desc,id.desc',...(type==='offers'?{merchant_deleted_at:'is.null'}:{})}:queryParams(type)),business_id:'eq.'+id,limit:'25',offset:String((type==='offers'?op:ip)*24)});const links=(which,n,more)=>`<div class="actions">${n?`<a class="btn secondary" href="#${base}/${which==='items'?n-1:ip}/${which==='offers'?n-1:op}">السابق</a>`:''}${more?`<a class="btn secondary" href="#${base}/${which==='items'?n+1:ip}/${which==='offers'?n+1:op}">التالي</a>`:''}</div>`;const [items,offers]=await Promise.all(['catalog_items','offers'].map(t=>api.rest(t,params(t))));if(!setView(v,`<a class="back" href="${manage?'#mine':'#discover'}">‹ رجوع</a><h1>${esc(b.name)}</h1>${cardsBusinesses([b],{mine:manage})}${manage&&b.status==='approved'?`<div class="actions"><a class="btn" href="#item/catalog_items/${id}">أضف منتج أو منيو</a><a class="btn" href="#item/offers/${id}">أضف عرض</a></div>`:''}${typeof storeTools12==='function'?storeTools12(b,manage):''}<h2>المنتجات والمنيو والخدمات</h2>${itemCards(items.slice(0,24),'catalog_items',{manage})}${links('items',ip,items.length>24)}<h2>العروض</h2>${itemCards(offers.slice(0,24),'offers',{manage})}${links('offers',op,offers.length>24)}`))return;wireFavorites();if(typeof loadAvailability12==='function')loadAvailability12(v,id,manage);}
async function itemForm(v,type,bid,id){if(!['catalog_items','offers'].includes(type)||!validId(bid)||(id&&!validId(id)))return fail(v);const u=await api.user();if(!u){if(current(v))location.hash='account';return}const [b]=await api.rest('businesses',{select:'id,status',id:'eq.'+bid,owner_id:'eq.'+u.id});if(!b||b.status!=='approved'){setView(v,empty('المتجر غير معتمد','اعتماد النشاط مطلوب أولًا.'));return}const offer=type==='offers',fields=offer?offerFields:catalogFields;let x={};if(id){[x]=await api.rest(type,{select:fields,id:'eq.'+id,business_id:'eq.'+bid});if(!x||(offer?!merchantOfferCanEditV1(x):x.status==='suspended')){setView(v,empty(offer?'العرض غير متاح':'المنتج غير متاح','راجع الإدارة.'));return}}const dt=s=>{const d=new Date(s);return Number.isNaN(+d)?'':new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)};if(!setView(v,`<a class="back" href="#manage/${bid}">‹ المتجر</a><h1>${offer?'عرض':'منتج أو خدمة'}</h1><form id="item-form" class="panel"><label class="field">الاسم<input name="${offer?'title':'name'}" required minlength="2" maxlength="${offer?50:100}" value="${esc(x.title||x.name||'')}"></label>${offer?'':`<label class="field">النوع<select name="kind">${Object.entries(kinds).map(([k,n])=>`<option value="${k}" ${x.kind===k?'selected':''}>${n}</option>`).join('')}</select></label>`}<label class="field">الوصف<textarea name="description" maxlength="${offer?140:500}" ${offer?'required minlength="5"':''}>${esc(x.description||'')}</textarea></label><label class="field">السعر بالجنيه<input name="price" type="number" min="0" max="9999999999" step="0.01" ${offer?'required':''} value="${esc(x.price??'')}"></label>${offer?`<label class="field">السعر السابق (اختياري)<input name="old_price" type="number" min="0" step="0.01" value="${esc(x.old_price??'')}"></label><label class="field">بداية العرض<input type="datetime-local" name="starts_at" required value="${dt(x.starts_at||Date.now())}"></label><label class="consent"><input name="until_sold_out" type="checkbox" ${x.until_sold_out?'checked':''}> العرض مستمر حتى نفاد الكمية</label><label class="field">نهاية العرض<input type="datetime-local" name="ends_at" ${x.until_sold_out?'':'required'} ${x.until_sold_out?'disabled':''} value="${x.until_sold_out?'':dt(x.ends_at||Date.now()+86400000)}"></label>`:`<label class="consent"><input name="available" type="checkbox" ${x.available!==false?'checked':''}> متاح</label>`}<button class="btn">حفظ ونشر</button><p id="item-status" role="status"></p></form>`))return;const form=document.querySelector('#item-form');const focusField=location.hash.slice(1).split('/')[4]||'';if(['name','title','description','price','old_price','kind'].includes(focusField)&&form.elements[focusField]){form.elements[focusField].focus();form.elements[focusField].scrollIntoView({block:'center',behavior:'smooth'});}if(offer){const until=form.elements.until_sold_out,end=form.elements.ends_at;until.addEventListener('change',()=>{end.disabled=until.checked;end.required=!until.checked;if(until.checked)end.value='';else if(!end.value)end.value=dt(Date.now()+86400000)})}form.onsubmit=async e=>{e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f)),btn=f.querySelector('button');d.price=d.price===''?null:Number(d.price);if(offer&&(String(d.title||'').trim().length<2||String(d.title||'').trim().length>50||String(d.description||'').trim().length<5||String(d.description||'').trim().length>140)){status('item-status','اسم العرض يجب ألا يتجاوز 50 حرفًا والوصف 140 حرفًا.');return}if(offer){d.old_price=d.old_price===''?null:Number(d.old_price);if(d.old_price!==null&&d.old_price<=d.price){status('item-status','السعر السابق لازم يكون أعلى من سعر العرض.');return}const schedule=merchantOfferScheduleV1(f.until_sold_out.checked,d.starts_at,d.ends_at);if(!schedule){status('item-status','نهاية العرض لازم تكون بعد البداية.');return}Object.assign(d,schedule)}else d.available=f.available.checked;btn.disabled=true;try{const rows=await api.rest(type,id?{id:'eq.'+id,business_id:'eq.'+bid}:{},{method:id?'PATCH':'POST',body:id?{...d,status:'pending'}:{...d,business_id:bid},prefer:'return=representation'});if(!rows?.length)throw Error('not saved');location.hash='manage/'+bid}catch{status('item-status','تعذر الحفظ. راجع البيانات.');btn.disabled=false}};}
function reviewFieldLabelV1(key){return ({name:'الاسم',title:'الاسم',description:'الوصف',price:'السعر',old_price:'السعر السابق',kind:'النوع',available:'متاح',starts_at:'بداية العرض',ends_at:'نهاية العرض',until_sold_out:'حتى نفاد الكمية',category_id:'التصنيف',public_phone:'رقم التواصل',public_location:'الموقع',service_mode:'طريقة تقديم الخدمة'})[key]||key;}
function reviewValueV1(value){if(value===null||value===undefined||value==='')return 'غير محدد';if(typeof value==='boolean')return value?'نعم':'لا';if(typeof value==='object')return JSON.stringify(value);return String(value);}
function reviewImageV1(photo){if(!photo?.image_b64)return '';const type=String(photo.image_b64).startsWith('UklGR')?'image/webp':'image/jpeg';return '<img class="review-snapshot-image" loading="lazy" alt="صورة ضمن طلب المراجعة" src="data:'+type+';base64,'+photo.image_b64+'">';}
function reviewSnapshotV1(snapshot){
 if(!snapshot)return '<p class="muted">لا توجد نسخة محفوظة لهذا الطلب القديم.</p>';
 if(!snapshot.before_data){const after=(snapshot.after_images||[]).map(reviewImageV1).join('');return '<section class="review-snapshot"><h3>طلب جديد</h3><p class="muted">هذا أول إرسال لهذا العنصر، لذلك لا توجد نسخة سابقة للمقارنة.</p>'+(after?'<b>الصور المرسلة</b><div class="review-snapshot-image-grid">'+after+'</div>':'')+'</section>';}
 const fields=Array.isArray(snapshot.changed_fields)?snapshot.changed_fields:[];
 const changes=fields.length?'<div class="review-snapshot-changes">'+fields.map(key=>'<div class="review-snapshot-change"><b>'+esc(reviewFieldLabelV1(key))+'</b><span><small>قبل</small>'+esc(reviewValueV1(snapshot.before_data?.[key]))+'</span><span><small>بعد</small>'+esc(reviewValueV1(snapshot.after_data?.[key]))+'</span></div>').join('')+'</div>':'<p class="muted">لا توجد حقول نصية متغيرة في هذه المراجعة.</p>';
 const before=(snapshot.before_images||[]).map(reviewImageV1).join(''),after=(snapshot.after_images||[]).map(reviewImageV1).join('');
 const images=(before||after)?'<section class="review-snapshot-photos"><div><b>الصور السابقة</b><div class="review-snapshot-image-grid">'+(before||'<small>لا توجد صورة سابقة</small>')+'</div></div><div><b>الصور المرسلة</b><div class="review-snapshot-image-grid">'+(after||'<small>لا توجد صورة</small>')+'</div></div></section>':'';
 return '<section class="review-snapshot"><h3>ما الذي تغيّر؟</h3>'+changes+images+'</section>';
}
function reviewReasonEditorV1(){
 return '<label class="field">سبب الرفض<select data-review-reason-choice><option value="">اختر السبب عند الرفض</option><option value="تعديل الاسم مطلوب">تعديل الاسم</option><option value="هذا المحتوى مكرر">محتوى مكرر</option><option value="الصورة غير مناسبة أو لا تخص المحتوى">صورة غير مناسبة</option><option value="الوصف غير واضح أو مضلل">وصف غير واضح أو مضلل</option><option value="السعر أو تفاصيل العرض غير صحيحة">السعر أو تفاصيل العرض غير صحيحة</option><option value="التصنيف غير صحيح">تصنيف غير صحيح</option><option value="بيانات التواصل غير صحيحة">بيانات التواصل غير صحيحة</option><option value="المحتوى يخالف قواعد النشر">مخالفة قواعد النشر</option><option value="معلومات ناقصة">معلومات ناقصة</option><option value="other">سبب آخر</option></select></label><label class="field">توضيح إضافي (اختياري)<textarea data-review-reason-custom maxlength="400" rows="2" placeholder="اكتب المطلوب تعديله بدقة"></textarea></label>';
}
async function reviewItems(v){
 if(!await needAdmin(v))return;
 const [c,o]=await Promise.all([
  api.rest('catalog_items',{select:catalogFields,order:'created_at.asc',status:'eq.pending',limit:'100'}),
  api.rest('offers',{select:offerFields,order:'created_at.asc',status:'eq.pending',limit:'100'})
 ]);
 const ids=[...(c||[]).map(x=>x.id),...(o||[]).map(x=>x.id)].filter(validId);
 let snapshots=[];
 if(ids.length)snapshots=await api.rest('moderation_review_snapshots_v1',{select:'id,entity_type,entity_id,review_revision,before_data,after_data,changed_fields,before_images,after_images,submitted_at',entity_id:'in.('+ids.join(',')+')',order:'submitted_at.desc',limit:'200'});
 const latest=new Map();for(const row of snapshots||[]){const key=row.entity_type+':'+row.entity_id;if(!latest.has(key))latest.set(key,row);}
 const attach=(rows,type)=>rows.map(row=>({...row,__reviewSnapshot:latest.get(type+':'+row.id)||null}));
 const render=(rows,type)=>rows.length?'<div class="feature-grid">'+attach(rows,type).map(row=>'<article class="panel review-item-v1"><span class="tag">'+(type==='offers'?'عرض':'منتج أو منيو')+'</span><h2>'+esc(type==='offers'?row.title:row.name)+'</h2><p>'+esc(row.description||'')+'</p><div class="price-line"><strong>'+esc(priceText(row.price))+'</strong></div>'+reviewSnapshotV1(row.__reviewSnapshot)+reviewReasonEditorV1()+'<div class="actions">'+['approved','rejected'].map(state=>'<button class="btn '+(state==='rejected'?'secondary':'')+'" data-item-review="'+esc(row.id)+'" data-table="'+type+'" data-state="'+state+'">'+(state==='approved'?'اعتماد':'رفض مع توضيح السبب')+'</button>').join('')+'</div><p role="status"></p></article>').join('')+'</div>':empty('لا توجد عناصر قيد المراجعة','');
 if(!setView(v,'<h1>مراجعة المحتوى</h1><a href="#admin">مراجعة الأنشطة</a><h2>المنتجات والمنيو</h2>'+render(c,'catalog_items')+'<h2>العروض</h2>'+render(o,'offers')))return;
 document.querySelectorAll('[data-item-review]').forEach(button=>button.onclick=async()=>{
  if(button.disabled)return;
  const article=button.closest('article'),state=button.dataset.state,choice=article.querySelector('[data-review-reason-choice]')?.value||'',custom=article.querySelector('[data-review-reason-custom]')?.value.trim()||'';
  let reason=null;
  if(state==='rejected'){
   if(!choice){article.querySelector('[data-review-reason-choice]')?.focus();article.querySelector('[role=status]').textContent='اختر سبب الرفض أولًا.';return;}
   reason=choice==='other'?custom:choice+(custom?' — '+custom:'');
   if(!reason||reason.trim().length<5||reason.length>500){article.querySelector('[data-review-reason-custom]')?.focus();article.querySelector('[role=status]').textContent='اكتب توضيحًا لا يقل عن 5 أحرف ولا يزيد عن 500 حرف.';return;}
  }
  button.disabled=true;
  try{
   const body={status:state};if(state==='rejected')body.review_reason=reason;
   const result=await api.rest(button.dataset.table,{id:'eq.'+button.dataset.itemReview,status:'eq.pending'},{method:'PATCH',body,prefer:'return=representation'});
   if(!result?.length)throw Error('not updated');
   route();
  }catch(error){button.disabled=false;article.querySelector('[role=status]').textContent='تعذر حفظ القرار. تأكد من السبب ثم أعد المحاولة.';}
 });
}
const route02=route;
route=function(){const [page,p='',bid='',id='']=(location.hash.slice(1)||'home').split('/');if(['discover','search','store','manage','item','review-items'].includes(page)||(page==='category'&&p==='offers')){const v=++viewVersion;main.innerHTML='<p>جاري التحميل…</p>';let q='';try{q=decodeURIComponent(p)}catch{};const job=page==='store'?storePage(v,p,false,bid,id):page==='manage'?storePage(v,p,true,bid,id):page==='item'?itemForm(v,p,bid,id):page==='review-items'?reviewItems(v):discover(v,page==='search'?q:'',page==='category'?'offers':'businesses');job.catch(()=>fail(v));return}route02();if(page==='home'||page==='explore'){main.insertAdjacentHTML('beforeend','<a class="btn" href="#discover">بحث متقدم في المتاجر والمنتجات والعروض</a>')}if(page==='admin'){const v=viewVersion;const observer=new MutationObserver(()=>{if(!current(v)){observer.disconnect();return}if(main.querySelector('h1')?.textContent==='مراجعة الأنشطة'){observer.disconnect();main.insertAdjacentHTML('afterbegin','<a class="btn" href="#review-items">مراجعة المنتجات والعروض</a>')}});observer.observe(main,{childList:true});}if(page==='mine'||page==='category'||page==='favorites'){const v=viewVersion;const observer=new MutationObserver(()=>{if(!current(v)){observer.disconnect();return}if(main.querySelector('article.business')){observer.disconnect();wireStores()}});observer.observe(main,{childList:true,subtree:true})}};

