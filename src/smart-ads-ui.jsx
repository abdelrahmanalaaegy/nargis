import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {campaignHref,selectAds} from './ads-engine-v1.js';
const mimeTypes=new Set(['image/jpeg','image/png','image/webp','image/gif','video/mp4']);
const catalogue=new Map();
const currentArea=()=>document.getElementById('region')?.value||'all';
function readCatalogue(ids){
 const key=ids.join(','),cached=catalogue.get(key);
 if(cached&&Date.now()-cached.time<30000)return cached.promise;
 const promise=Promise.resolve().then(()=>window.nargisSmartAdList(ids)).catch(error=>{catalogue.delete(key);throw error});
 catalogue.set(key,{time:Date.now(),promise});
 while(catalogue.size>12)catalogue.delete(catalogue.keys().next().value);
 return promise;
}
export function useSmartPlacements(ready,ids,context){
 const key=ids.join(','),[data,setData]=useState({key:'',state:'loading',rows:[]}),[clock,setClock]=useState(Date.now());
 useEffect(()=>{
  if(!ready||!key)return;
  let active=true;
  readCatalogue(key.split(',')).then(rows=>{if(active)setData({key,state:'ready',rows:rows.filter(campaignHref)});}).catch(()=>{if(active)setData({key,state:'error',rows:[]});});
  const tick=setInterval(()=>{if(!document.hidden)setClock(Date.now());},15000);
  return()=>{active=false;clearInterval(tick)};
 },[ready,key]);
 const valid=ready&&data.key===key;
 return {state:valid?data.state:'loading',ads:valid?selectAds(data.rows,ids,{area:currentArea(),...context},Math.max(clock,Date.now())):{}};
}
function mediaSrc(media){
 if(!media||!mimeTypes.has(media.media_type)||typeof media.media_b64!=='string'||media.media_b64.length>2000000||!/^[A-Za-z0-9+/]+={0,2}$/.test(media.media_b64))return null;
 return 'data:'+media.media_type+';base64,'+media.media_b64;
}
export function CampaignCreative({title,source,type,playing=false,onError}){
 const video=useRef(null);
 useEffect(()=>{const element=video.current;if(!element)return;if(playing)element.play().catch(()=>{});else element.pause();},[source,playing]);
 return <>{source?(type==='video/mp4'?<video ref={video} src={source} muted loop playsInline preload="metadata" aria-label={title} onError={onError}/>:<img src={source} alt={title} decoding="async" onError={onError}/>):<div className="ad-media-placeholder" role="status">جاري تحميل الإعلان…</div>}<span className="ad-caption">{title} <b aria-hidden="true">‹</b></span></>
}
function SmartAd({campaign,placement}){
 const holder=useRef(null),[media,setMedia]=useState(null),[failed,setFailed]=useState(false),[near,setNear]=useState(false),[visible,setVisible]=useState(false);
 const href=campaignHref(campaign);
 useEffect(()=>{
  if(!holder.current)return;
  if(!('IntersectionObserver' in window)){setNear(true);setVisible(true);return;}
  const prefetch=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){setNear(true);prefetch.disconnect();}},{rootMargin:'160px'});
  const observer=new IntersectionObserver(entries=>setVisible(entries.some(x=>x.isIntersecting)),{threshold:.25});
  prefetch.observe(holder.current);observer.observe(holder.current);
  return()=>{prefetch.disconnect();observer.disconnect()};
 },[]);
 useEffect(()=>{
  if(!near)return;let live=true;
  window.nargisSmartAdCreative(campaign.id).then(row=>{if(live){const source=mediaSrc(row);if(source)setMedia({source,type:row.media_type});else setFailed(true)}}).catch(()=>{if(live)setFailed(true)});
  return()=>{live=false};
 },[near,campaign.id]);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(failed||!href)return null;
 return <section ref={holder} className="home-ad-section smart-ad-placement" data-placement={placement} aria-label="إعلان ممول">
  <div className="resident-section-head"><small>إعلان ممول</small></div>
  <a className="home-ad-frame" href={href} aria-label={campaign.title} target={campaign.target_kind==='external'?'_blank':undefined} rel={campaign.target_kind==='external'?'noopener noreferrer':undefined}>
   <CampaignCreative title={campaign.title} source={media?.source} type={media?.type} playing={visible&&!reduced&&!document.hidden} onError={()=>setFailed(true)}/>
  </a>
 </section>
}
export function SmartPlacement({match,placement}){
 return match?.campaign?<SmartAd key={placement+':'+match.campaign.id} campaign={match.campaign} placement={placement}/>:null;
}
function CommunityAd({context}){
 const placement=context.page==='requests'?'A10':'A09';
 const {ads}=useSmartPlacements(true,[placement],context);
 return <SmartPlacement match={ads[placement]} placement={placement}/>;
}
let communityRoot=null,communityNode=null;
function clearCommunityAd(){if(communityRoot){communityRoot.unmount();communityRoot=null;communityNode=null;}}
export function installSmartCommunityAds(){
 window.addEventListener('hashchange',clearCommunityAd);
 window.nargisMountSmartCommunityAd=(node,context)=>{
  if(document.body.dataset.appRole!=='resident'||!node?.isConnected||context.emergency)return;
  if(communityNode!==node){clearCommunityAd();communityNode=node;communityRoot=createRoot(node);}
  communityRoot.render(<CommunityAd context={context}/>);
 };
}
