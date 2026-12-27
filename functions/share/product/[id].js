import { PREVIEW_IMAGES } from '../preview/_assets.js';
const REQUIRED_SUPABASE_URL = 'https://tvjghotcgsdzafnkeudn.supabase.co';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BOT_UA = /whatsapp|facebookexternalhit|facebot|twitterbot|linkedinbot|telegrambot|slackbot|discordbot|googlebot|bingbot|crawler|spider|preview/i;
const BROWSER_UA = /mozilla[/]|applewebkit|chrome[/]|safari[/]|edg[/]/i;
function isSocialCrawler(userAgent) { return BOT_UA.test(userAgent) && (!BROWSER_UA.test(userAgent) || /googlebot|bingbot/i.test(userAgent)); }
function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])); }
function decodePhoto(value) {
  if (typeof value !== 'string' || value.length < 16 || value.length > 2000000 || value.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
  const type = value.startsWith('UklGR') ? 'image/webp' : value.startsWith('/9j/') ? 'image/jpeg' : null;
  if (!type) return null;
  try { const binary=atob(value),bytes=new Uint8Array(binary.length); for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i); return {bytes,type}; } catch { return null; }
}
async function publicRows(table,params,env,cacheTtl=60) {
  const supabaseUrl=String(env?.NARGIS_PHONE_STAGING_URL||''),publicKey=String(env?.NARGIS_PHONE_STAGING_KEY||'');
  if(env?.NARGIS_PHONE_STAGING!=='1'||supabaseUrl!==REQUIRED_SUPABASE_URL||!/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(publicKey)) throw new Error('Approved staging bindings are unavailable');
  const url=new URL('/rest/v1/'+table,supabaseUrl); for(const [key,value] of Object.entries(params))url.searchParams.set(key,value);
  const response=await fetch(url,{headers:{apikey:publicKey,Authorization:'Bearer '+publicKey},cf:{cacheTtl,cacheEverything:cacheTtl>0}});
  if(!response.ok)throw new Error('Public content lookup failed'); return response.json();
}
async function publishedProduct(id,env) {
  const rows=await publicRows('catalog_items',{select:'id,name,description,kind,price,available,status,business_id,merchant_deleted_at,admin_deleted_at',id:'eq.'+id,kind:'eq.product',status:'eq.approved',available:'eq.true',merchant_deleted_at:'is.null',admin_deleted_at:'is.null',limit:'1'},env);
  const product=Array.isArray(rows)?rows[0]||null:null; if(!product)return null;
  const businesses=await publicRows('businesses',{select:'id,name,status,paused,deleted_at,admin_deleted_at',id:'eq.'+product.business_id,status:'eq.approved',paused:'eq.false',deleted_at:'is.null',admin_deleted_at:'is.null',limit:'1'},env);
  const business=Array.isArray(businesses)?businesses[0]||null:null; return business?{...product,business}:null;
}
async function approvedProductPhoto(id,env) {
  const rows=await publicRows('listing_photos_v5',{select:'image_b64,status,review_revision',catalog_id:'eq.'+id,status:'eq.approved',order:'review_revision.desc,id.desc',limit:'8'},env,0);
  if(!Array.isArray(rows))return null;
  const selected=rows.filter(row=>row.status==='approved'&&row.image_b64).sort((a,b)=>Number(b.review_revision||0)-Number(a.review_revision||0))[0];
  const photo=selected?decodePhoto(selected.image_b64):null;
  return photo?{...photo,revision:Number(selected.review_revision||0)}:null;
}
export function pageHtml(product,url,imageUrl,imageType='image/webp',siteOrigin='https://elnargis.pages.dev') {
  const name=String(product.name||'منتج في النرجس').slice(0,100),business=String(product.business?.name||'متجر في النرجس').slice(0,100);
  const title='شوف '+name+' | النرجس',description=('اكتشف '+name+' لدى '+business+' على النرجس.').slice(0,220);
  const safeTitle=escapeHtml(title),safeDescription=escapeHtml(description),safeUrl=escapeHtml(url),safeImage=escapeHtml(imageUrl);
  return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>'+safeTitle+'</title><meta name="description" content="'+safeDescription+'"><link rel="canonical" href="'+safeUrl+'">'+
    '<meta property="og:type" content="product"><meta property="og:locale" content="ar_EG"><meta property="og:site_name" content="النرجس">'+
    '<meta property="og:title" content="'+safeTitle+'"><meta property="og:description" content="'+safeDescription+'"><meta property="og:url" content="'+safeUrl+'">'+
    '<meta property="og:image" content="'+safeImage+'"><meta property="og:image:secure_url" content="'+safeImage+'"><meta property="og:image:alt" content="'+safeTitle+'">'+
    '<meta property="og:image:type" content="'+escapeHtml(imageType)+'"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="1200">'+
    '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+safeTitle+'"><meta name="twitter:description" content="'+safeDescription+'"><meta name="twitter:image" content="'+safeImage+'">'+
    '</head><body><main><h1>'+safeTitle+'</h1><p>'+safeDescription+'</p><a href="'+escapeHtml(siteOrigin+'/#listing/product/'+product.id)+'">افتح المنتج في تطبيق النرجس</a></main></body></html>';
}

async function fallbackImageResponse(request) {
  try {
    const binary = atob(PREVIEW_IMAGES.product);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return new Response(request.method === 'HEAD' ? null : bytes, {
      headers: {
        'Content-Type': 'image/webp',
        'Content-Length': String(bytes.byteLength),
        'Cache-Control': 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600',
        'CDN-Cache-Control': 'public, max-age=600',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  } catch {
    return new Response('Product fallback image unavailable', {
      status: 500,
      headers: { 'Cache-Control': 'no-store' }
    });
  }
}

export async function onRequest({request,params,env}) {
  if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD'}});
  const id=String(params.id||''); if(!UUID.test(id))return new Response('Not found',{status:404});
  const url=new URL(request.url),siteOrigin=url.origin,hostname=url.hostname.toLowerCase();
  if(hostname!=='elnargis.pages.dev'&&!hostname.endsWith('.elnargis.pages.dev'))return new Response('Not found',{status:404});
  const cacheBust=String(url.searchParams.get('v')||Date.now()).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,80)||String(Date.now());
  const fallbackImage=siteOrigin+'/share/preview/product?image=1&v='+encodeURIComponent(cacheBust),appUrl=siteOrigin+'/#listing/product/'+id;
  if(url.searchParams.get('version')==='1') {
    try {
      const product=await publishedProduct(id,env); if(!product)return new Response('Not found',{status:404});
      let photo=null; try { photo=await approvedProductPhoto(id,env); } catch {} const payload=JSON.stringify({revision:photo?.revision||0});
      return new Response(request.method==='HEAD'?null:payload,{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, no-cache, max-age=0, must-revalidate','CDN-Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
    } catch { return new Response('تعذر تحميل إصدار الصورة.',{status:503,headers:{'Cache-Control':'no-store'}}); }
  }
  if(url.searchParams.get('image')==='1') {
    try { const product=await publishedProduct(id,env); if(!product)return new Response('Not found',{status:404}); const photo=await approvedProductPhoto(id,env);
      if(!photo)return fallbackImageResponse(request);
      return new Response(request.method==='HEAD'?null:photo.bytes,{headers:{'Content-Type':photo.type,'Cache-Control':'public, max-age=300, s-maxage=600, stale-while-revalidate=3600','CDN-Cache-Control':'public, max-age=600','X-Content-Type-Options':'nosniff'}});
    } catch { return fallbackImageResponse(request); }
  }
  const userAgent=request.headers.get('user-agent')||'',browserNavigation=request.headers.get('sec-fetch-dest')?.toLowerCase()==='document'||request.headers.get('sec-fetch-mode')?.toLowerCase()==='navigate';
  if(request.method!=='HEAD'&&(!isSocialCrawler(userAgent)||browserNavigation))return Response.redirect(appUrl,302);
  try {
    const product=await publishedProduct(id,env); if(!product)return new Response('المنتج غير متاح حاليًا.',{status:404,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
    let photo=null; try { photo=await approvedProductPhoto(id,env); } catch {} const revision=photo?.revision||0;
    const shareVersion=String(url.searchParams.get('v')||revision+'-'+Date.now()).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,80)||String(Date.now());
    const canonical=siteOrigin+'/share/product/'+id+'?v='+shareVersion,image=siteOrigin+'/share/product/'+id+'?image=1&v='+shareVersion;
    return new Response(request.method==='HEAD'?null:pageHtml(product,canonical,image,photo?.type||'image/webp',siteOrigin),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'public, max-age=120, s-maxage=300, stale-while-revalidate=900','CDN-Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
  } catch { return new Response('تعذر تحميل معاينة المنتج.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}}); }
}
