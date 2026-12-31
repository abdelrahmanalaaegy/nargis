import { ResidentCommerceFilters } from './resident-commerce-filters.jsx';
import {createResidentDirectorySessionCache,resolveResidentDirectoryRestoredSession} from './resident-directory-cache.js';
import {homeCategories,CommerceCategoryArt,ResidentApprovedBusinessCard,useResidentFavoriteState} from './resident-catalog-shared.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { createResidentDirectoryRequestGate, mergeResidentDirectoryPage, runResidentDirectoryRequest, scheduleResidentDirectoryRequest } from './resident-directory-request.js';
import {SmartPlacement,useSmartPlacements,recordSearchInterest} from './smart-ads-ui.jsx';
import {useRatingSummaries,RatingStars} from './ratings.jsx';

export function createResidentDirectory(shared) {
  const {Icon,ApprovedBusinessPhoto,ContentSkeleton}=shared;
  const ApprovedBusinessCard=props=><ResidentApprovedBusinessCard {...props} Icon={Icon} ApprovedBusinessPhoto={ApprovedBusinessPhoto} RatingStars={RatingStars}/>;
  const CommerceFilters=props=><ResidentCommerceFilters {...props} Icon={Icon} CommerceCategoryArt={CommerceCategoryArt} homeCategories={homeCategories}/>;
  const directorySessionCache=createResidentDirectorySessionCache();
  function ResidentDirectory({active,ready}) {
    const initialArea=document.getElementById('region')?.value||'all';
    const candidateSession=directorySessionCache.read(initialArea);
    const restoredSession=resolveResidentDirectoryRestoredSession(candidateSession,initialArea);
    const [q,setQ]=useState(()=>restoredSession?.q||'');
    const [cat,setCat]=useState(()=>restoredSession?.cat||'');
    const [sort,setSort]=useState(()=>restoredSession?.sort||'auto');
    const [page,setPage]=useState(()=>Number(restoredSession?.page)||0);
    const [filters,setFilters]=useState(()=>restoredSession?.filters||[]);
    const [filtersState,setFiltersState]=useState(()=>restoredSession?.filtersState||'loading');
    const [filtersRetry,setFiltersRetry]=useState(0);
    const [specialties,setSpecialties]=useState(()=>restoredSession?.specialties||[]);
    const [taxonomyState,setTaxonomyState]=useState(()=>restoredSession?.taxonomyState||'loading');
    const [taxonomyRetry,setTaxonomyRetry]=useState(0);
    const [result,setResult]=useState(()=>restoredSession?.result||{state:'idle',items:[],listings:[],posts:[],places:[],hasMore:false,demo:false});
    const previousQuery=useRef('');
    const [refresh,setRefresh]=useState(0);
    const [areaVersion,setAreaVersion]=useState(0);
    useEffect(()=>{
      const area=document.getElementById('region')?.value||'all';
      const scopeKey=JSON.stringify([q,cat,sort,area]);
      if(result.state==='ready'&&!result.demo&&result.scopeKey===scopeKey&&result.queryKey===q&&Number(result.page)===Number(page))directorySessionCache.remember(area,{q,cat,sort,page,filters,filtersState,specialties,taxonomyState,result});
    },[q,cat,sort,page,filters,filtersState,specialties,taxonomyState,result]);
    const lastSuccessfulLoad=useRef(0);
    const lastResumeRefresh=useRef(0);
    const directoryRequestGate=useRef(null);
    if(!directoryRequestGate.current)directoryRequestGate.current=createResidentDirectoryRequestGate();
    useEffect(()=>{
      const changed=()=>{setPage(0);window.nargisDirectoryUpdate?.({page:0});setRefresh(x=>x+1);};
      const clearDirectoryCache=()=>directorySessionCache.clear();
      const refreshOnResume=()=>{
        const now=Date.now(),cooldown=lastSuccessfulLoad.current?60000:15000;
        if(now-lastSuccessfulLoad.current<cooldown||now-lastResumeRefresh.current<1000)return;
        lastResumeRefresh.current=now;
        setRefresh(x=>x+1);
      };
      const visible=()=>{if(document.visibilityState==='visible')refreshOnResume();};
      window.addEventListener('nargis-demo-change',changed);
      window.addEventListener('nargis-demo-change',clearDirectoryCache);
      window.addEventListener('focus',refreshOnResume);
      document.addEventListener('visibilitychange',visible);
      return()=>{window.removeEventListener('nargis-demo-change',changed);window.removeEventListener('nargis-demo-change',clearDirectoryCache);window.removeEventListener('focus',refreshOnResume);document.removeEventListener('visibilitychange',visible);};
    },[]);
    useEffect(()=>{
      const region=document.getElementById('region');if(!region)return;
      const changed=()=>{setPage(0);window.nargisDirectoryUpdate?.({page:0});setAreaVersion(x=>x+1);};region.addEventListener('change',changed);
      return()=>region.removeEventListener('change',changed);
    },[]);
    useEffect(()=>{
      const endpoints=new Set(['/rest/v1/businesses','/rest/v1/app_sections','/rest/v1/catalog_items','/rest/v1/offers','/rest/v1/posts','/rest/v1/important_places']);
      const invalidate=event=>{const endpoint=String(event?.detail?.endpoint||'').split('?')[0];if(!endpoint||endpoints.has(endpoint))directorySessionCache.clear();};
      window.addEventListener('nargis-data-cache-invalidated',invalidate);
      return()=>window.removeEventListener('nargis-data-cache-invalidated',invalidate);
    },[]);
    useEffect(()=>{
      if(!active||!ready)return;
      let cancelled=false;
      const selection=window.nargisDirectorySelection?.();
      if(selection){setQ(selection.q||'');setCat(selection.cat||'');setSort(selection.sort||'auto');setPage(selection.page||0);}
      setFiltersState('loading');if(filters.length)setFiltersState('ready');
      const refreshTask=window.nargisRefreshTaskStarted?.();
      Promise.resolve().then(()=>window.nargisDirectoryFilters?.()||[]).then(rows=>{if(!cancelled)window.nargisStageRefresh?.(()=>{setFilters(Array.isArray(rows)?rows:[]);setFiltersState('ready');});}).catch(()=>{if(!cancelled){window.nargisStageRefresh?.(()=>{if(filters.length)setFiltersState('ready');else setFiltersState('error');});window.nargisRefreshError?.();}}).finally(()=>{if(refreshTask)window.nargisRefreshTaskDone?.(refreshTask);});
      return()=>{cancelled=true;};
    },[active,ready,refresh,filtersRetry]);
    useEffect(()=>{if(!active||!ready)return;let cancelled=false;setTaxonomyState(current=>specialties.length?current:'loading');Promise.resolve().then(()=>window.nargisDirectorySpecialties()).then(rows=>{if(!cancelled){setSpecialties(rows);setTaxonomyState('ready');}}).catch(()=>{if(!cancelled)setTaxonomyState('error');});return()=>{cancelled=true;};},[active,ready,taxonomyRetry]);
    useEffect(()=>{
      if(!active||!ready||typeof window.nargisDirectoryPage!=='function')return;
      let cancelled=false,requestStarted=false,baseReceived=false;
      const request=directoryRequestGate.current.begin();
      const area=document.getElementById('region')?.value||'all';
      const requestKey=JSON.stringify([q,cat,sort,page,area]),scopeKey=JSON.stringify([q,cat,sort,area]);
      const delay=q.trim()&&q!==previousQuery.current?400:0;previousQuery.current=q;
      setResult(old=>old.state==='ready'&&old.requestKey===requestKey
        ?{...old,refreshing:true,refreshError:false}
        :old.state==='ready'&&old.scopeKey===scopeKey
          ?{...old,queryKey:q,requestKey,scopeKey,refreshing:page<=Number(old.page||0),loadingMore:page>Number(old.page||0),refreshError:false}
          :{state:'loading',items:[],listings:[],posts:[],places:[],hasMore:false,demo:false,queryKey:q,requestKey,scopeKey,page});
      const refreshTask=window.nargisRefreshTaskStarted?.();
      const cancelScheduled=scheduleResidentDirectoryRequest(()=>{
        requestStarted=true;
        runResidentDirectoryRequest({
          fetchPage:({signal})=>window.nargisDirectoryPage({q,cat,sort,page,area,signal}),
          isCurrent:request.isCurrent,
          signal:request.signal,
          onBase:(initial,hasExtras)=>{
            if(cancelled||!request.isCurrent())return;
            baseReceived=true;
            const initialResult={state:'ready',...initial,extrasState:hasExtras?'loading':initial.extrasState,queryKey:q,requestKey,scopeKey,page,refreshing:false,loadingMore:hasExtras&&page>0,refreshError:false};
            window.nargisStageRefresh?.(()=>{
              if(cancelled||!request.isCurrent())return;
              lastSuccessfulLoad.current=Date.now();
              setResult(old=>mergeResidentDirectoryPage(old,initialResult));
            });
          },
          onComplete:complete=>{
            if(cancelled||!request.isCurrent())return;
            const completedResult={state:'ready',...complete,extrasState:'ready',queryKey:q,requestKey,scopeKey,page,refreshing:false,loadingMore:false,refreshError:false};
            window.nargisStageRefresh?.(()=>setResult(old=>mergeResidentDirectoryPage(old,completedResult)));
          },
          onError:error=>{
            if(cancelled||!request.isCurrent())return;
            if(!baseReceived&&page>Number(result.page||0))setPage(Number(result.page)||0);
            const errorMessage=window.nargisRequestErrorMessage?.(error)||'تعذر تحميل النتائج. حاول مرة أخرى.';
            window.nargisStageRefresh?.(()=>{
              if(cancelled||!request.isCurrent())return;
              setResult(old=>old.state==='ready'&&old.requestKey===requestKey
                ?{...old,refreshing:false,loadingMore:false,refreshError:true,extrasState:old.extrasState==='loading'?'error':old.extrasState,errorMessage}
                :old.state==='ready'&&old.scopeKey===scopeKey
                  ?{...old,refreshing:false,loadingMore:false,refreshError:true,extrasState:old.extrasState==='loading'?'error':old.extrasState,errorMessage}
                  :{state:'error',items:[],listings:[],posts:[],places:[],hasMore:false,demo:false,queryKey:q,requestKey,scopeKey,page,errorMessage});
            });
            window.nargisRefreshError?.();
          }
        }).finally(()=>{if(refreshTask)window.nargisRefreshTaskDone?.(refreshTask);});
      },delay);
      return()=>{
        cancelled=true;
        cancelScheduled();
        request.cancel();
        window.nargisCancelDirectoryPage?.();
        if(refreshTask&&!requestStarted)window.nargisRefreshTaskDone?.(refreshTask);
      };
    },[active,ready,q,cat,sort,page,refresh,areaVersion]);
    useEffect(()=>{if(!active||!ready||!q.trim()||page!==0||result.state!=='ready'||result.demo||result.queryKey!==q)return;const timer=setTimeout(()=>recordSearchInterest(q),850);return()=>clearTimeout(timer);},[active,ready,q,page,result,areaVersion]);
    const ratingFeed=useRatingSummaries(result.items,active&&ready&&result.state==='ready'&&!result.demo);const ratings=ratingFeed.values;
    const favoriteState=useResidentFavoriteState(result.items,active&&ready,result.state==='ready',result.demo);
    const categoryLabel=specialties.find(x=>x.id===cat)?.name||filters.find(x=>x[0]===cat)?.[1]||cat;
    const categoryMode=!!cat&&!q.trim();
    const directoryAds=useSmartPlacements(active&&ready,categoryMode?['A07']:['A04','A05'],{page:categoryMode?'category':'search',query:q,category:categoryLabel});
    const organicCount=(result.listings?.length||0)+result.items.length+(result.posts?.length||0)+(result.places?.length||0);
    const middle=organicCount>3?directoryAds.ads.A05:null;
    if(!active)return null;
    return <div className="resident-directory">
      <header className="directory-heading directory-compact"><div><h1>استكشف النرجس</h1><p>المحلات والخدمات القريبة منك</p></div></header>
      <form className="directory-search" role="search" onSubmit={e=>{e.preventDefault();setPage(0);window.nargisDirectoryUpdate?.({q,cat,sort,page:0});setRefresh(x=>x+1);}}><Icon name="search" size={21}/><input type="search" maxLength="80" value={q} onChange={e=>{const value=e.target.value;setQ(value);setPage(0);window.nargisDirectoryUpdate?.({q:value,cat,sort,page:0});}} aria-label="ابحث عن نشاط أو منتج أو خدمة" placeholder="اكتب اللي بتدور عليه… حتى لو مش متأكد من الاسم"/><button type="submit" aria-label="تحديث النتائج"><Icon name="search" size={20}/></button></form>
      <div className="commerce-result-toolbar"><h2>{q?'نتائج البحث عن «'+q+'»':'الأنشطة'}</h2><CommerceFilters cat={cat} sort={sort} filters={filters} filtersState={filtersState} retryFilters={()=>setFiltersRetry(x=>x+1)} specialties={specialties} taxonomyState={taxonomyState} retry={()=>setTaxonomyRetry(x=>x+1)} onApply={(value,order)=>{setCat(value);setSort(order);setPage(0);window.nargisDirectoryUpdate?.({q,cat:value,sort:order,page:0})}}/></div>
      {result.state==='ready'&&!result.demo&&<SmartPlacement placement={categoryMode?'A07':'A04'} match={directoryAds.ads[categoryMode?'A07':'A04']} reserve={directoryAds.state==='loading'}/>}
      {result.state==='loading'?<div className="directory-result-grid" role="status" aria-label="جاري تحميل النتائج">{[0,1,2,3].map(i=><ContentSkeleton key={i}/>)}</div>:null}
      {result.state==='ready'&&result.extrasState==='loading'&&!result.items.length?<div className="directory-result-grid" role="status" aria-label="جاري تحميل بقية النتائج">{[0,1].map(i=><ContentSkeleton key={i}/>)}</div>:null}
      {result.state==='ready'&&result.extrasState==='loading'?<p className="directory-refresh-status" role="status">جاري تحميل بقية النتائج…</p>:null}
      {result.state==='ready'&&result.extrasState==='error'?<p className="directory-refresh-status" role="status">تعذر تحميل بقية النتائج. <button type="button" className="btn secondary" disabled={result.refreshing||result.extrasState==='loading'} onClick={()=>setRefresh(x=>x+1)}>إعادة المحاولة</button></p>:null}
      {result.refreshing&&!result.loadingMore?<p className="directory-refresh-status directory-refresh-status-overlay" role="status">جاري تحديث النتائج…</p>:null}
      {result.refreshError?<p className="directory-refresh-status" role="status">تعذر تحديث النتائج؛ بنعرض آخر نتائج متاحة. {result.errorMessage}</p>:null}
      {result.state==='error'?<section className="role-home-message" role="status"><b>تعذر تحميل النتائج</b><p>{result.errorMessage||'تعذر تحميل النتائج. حاول مرة أخرى.'}</p><button className="btn secondary" onClick={()=>setRefresh(x=>x+1)} type="button">حاول مرة تانية</button></section>:null}
      {result.state==='ready'&&result.listings?.length?<section className="v51-search-section"><h2>المنتجات والخدمات والعروض</h2><div className="v51-search-results">{result.listings.map((x,i)=><React.Fragment key={x.type+x.id}><article className="panel"><span className="tag">{x.type==='offer'?'عرض':'منتج أو خدمة'}</span><h3><a href={'#listing/'+x.type+'/'+x.id}>{x.title}</a></h3><p>{x.description}</p>{x.price!=null&&<strong>{new Intl.NumberFormat('ar-EG').format(x.price)} ج.م</strong>}<a className="btn secondary" href={'#store/'+x.businessId}>متوفر لدى {x.business}</a></article>{i===2&&!result.demo&&<SmartPlacement placement="A05" match={middle} reserve={directoryAds.state==='loading'}/>}</React.Fragment>)}</div></section>:null}
      {result.state==='ready'&&result.items.length?<>{q&&<h2>محلات وأنشطة مطابقة</h2>}<div className="directory-result-grid">{result.items.map((row,index)=><React.Fragment key={`${row.demo?'demo-':''}${row.id}`}><ApprovedBusinessCard row={row} index={index} rating={ratings[row.id]} ratingState={ratingFeed.loadingIds.includes(String(row.id))?'loading':ratingFeed.errorIds.includes(String(row.id))?'error':'ready'} saved={favoriteState.ids.has(row.id)} favoriteState={favoriteState.status} onFavoriteSaved={favoriteState.markSaved}/>{index+(result.listings?.length||0)===2&&!result.demo&&<SmartPlacement placement="A05" match={middle}/>}</React.Fragment>)}</div></>:null}
      {result.state==='ready'&&result.posts?.length?<section className="v51-search-section"><h2>منشورات المجتمع</h2>{result.posts.map((x,index)=><React.Fragment key={x.id}><article className="panel"><span className="tag">{x.kind} · {x.area}</span><h3><a href={'#post/'+x.id}>{x.title}</a></h3></article>{index+(result.listings?.length||0)+result.items.length===2&&!result.demo&&<SmartPlacement placement="A05" match={middle}/>}</React.Fragment>)}</section>:null}
      {result.state==='ready'&&result.places?.length?<section className="v51-search-section"><h2>أماكن وخدمات في المنطقة</h2><div className="v51-search-results">{result.places.map(x=><article className="panel" key={'place-'+x.id}><span className="tag">مكان مهم · {x.category==='mall'?'مول':x.category==='pharmacy'?'صيدلية':x.category==='hospital'?'مستشفى':'دليل المنطقة'}</span><h3>{x.name}</h3>{x.description?<p>{x.description}</p>:null}<p className="muted">{x.address}</p>{x.hoursText?<small>{x.hoursText}</small>:null}<a className="btn secondary" href="#important-places">عرض في دليل أماكن تهمك</a></article>)}</div></section>:null}
      {result.state==='ready'&&(result.extrasState||'ready')==='ready'&&!result.items.length&&!result.listings?.length&&!result.posts?.length&&!result.places?.length?<section className="resident-empty directory-empty" role="status" aria-live="polite"><b>{q.trim()?'مفيش نتائج لبحثك':cat?'مفيش أنشطة في التصنيف ده':'مفيش أنشطة منشورة حاليًا'}</b><p>{q.trim()?'ملقيناش نشاط أو منتج أو خدمة مطابقة لـ «'+q.trim()+'». جرّب صيغة تانية أو كلمة قريبة أو امسح الفلاتر.':cat?'مش ظاهر حاليًا أنشطة منشورة ضمن «'+categoryLabel+'». جرّب تصنيف تاني أو اعرض الكل.':'مفيش نتائج متاحة في الدليل دلوقتي. تقدر تحدّث النتائج أو ترجع تستكشف بعدين.'}</p><button type="button" className="btn secondary" onClick={()=>{if(q.trim()||cat){setQ('');setCat('');setPage(0);window.nargisDirectoryUpdate?.({q:'',cat:'',sort,page:0});}else{setRefresh(x=>x+1);}}}>{q.trim()||cat?'مسح البحث والفلاتر':'تحديث النتائج'}</button></section>:null}
      {result.state==='ready'&&result.hasMore&&page<100?<div className="directory-pagination"><button type="button" className="btn" disabled={!!result.loadingMore} onClick={()=>{const next=page+1;setPage(next);window.nargisDirectoryUpdate?.({q,cat,sort,page:next});}}>{result.loadingMore?'جاري تحميل نتائج أكثر…':'نتائج أكثر'}</button></div>:null}
    </div>;
  }
  return ResidentDirectory;
}
