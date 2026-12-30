import React from 'react';

export function createResidentRoutes(shared) {
  const {Icon,ApprovedBusinessPhoto,ContentSkeleton,ReferenceCategoryArt,catName,areaName,LazyRoute}=shared;
  const ResidentHome=React.lazy(()=>import('./resident-home-workspace.jsx').then(m=>({default:m.createResidentHome({Icon,ApprovedBusinessPhoto})})));
  const ResidentDirectory=React.lazy(()=>import('./resident-directory-workspace.jsx').then(m=>({default:m.createResidentDirectory({Icon,ApprovedBusinessPhoto,ContentSkeleton})})));
  const ResidentMaintenance=React.lazy(()=>import('./resident-maintenance.jsx').then(m=>({default:m.ResidentMaintenance})));
  const ResidentImportantPlaces=React.lazy(()=>import('./important-places.jsx').then(m=>({default:m.ResidentImportantPlaces})));
  const ListingDetail=React.lazy(()=>import('./smart-navigation.jsx').then(m=>({default:m.ListingDetail})));
  let offersPromise,storePromise;
  const loadOffers=()=>offersPromise ||= import('./resident-offers.jsx').then(m=>m.createResidentOffers({Icon,ContentSkeleton,ReferenceCategoryArt}));
  const loadStore=()=>storePromise ||= import('./resident-store-workspace.jsx').then(m=>m.createResidentStore({Icon,ApprovedBusinessPhoto,ReferenceCategoryArt,catName,areaName}));
  const ResidentOffers=React.lazy(()=>loadOffers().then(Component=>({default:Component})));
  const ResidentStore=React.lazy(()=>loadStore().then(Component=>({default:Component})));
  return function ResidentRoutes({routeHash,legacyReady,residentDiscoveryStylesReady,setInstallSlot}) {
    return <>
      <LazyRoute key="resident-home"><ResidentHome active={(routeHash||'#home')==='#home'} ready={legacyReady} installSlotRef={setInstallSlot}/></LazyRoute>
      {routeHash==='#directory-ui'&&!residentDiscoveryStylesReady&&<main className="smart-page resident-directory" aria-busy="true"><header className="directory-heading directory-compact"><div><h1>استكشف النرجس</h1><p>المحلات والخدمات القريبة منك</p></div></header><div className="directory-result-grid" role="status" aria-label="جاري تحميل النتائج">{[0,1,2,3].map(i=><ContentSkeleton key={i}/>)}</div></main>}
      {routeHash==='#directory-ui'&&residentDiscoveryStylesReady&&<LazyRoute key={routeHash} fallback={<main className="smart-page resident-directory" aria-busy="true"><header className="directory-heading directory-compact"><div><h1>استكشف النرجس</h1><p>المحلات والخدمات القريبة منك</p></div></header><div className="directory-result-grid" role="status" aria-label="جاري تحميل النتائج">{[0,1,2,3].map(i=><ContentSkeleton key={i}/>)}</div></main>}><ResidentDirectory active ready={legacyReady}/></LazyRoute>}
      {routeHash==='#maintenance-ui'&&<LazyRoute key={routeHash}><ResidentMaintenance ready={legacyReady}/></LazyRoute>}
      {routeHash==='#important-places'&&<LazyRoute key={routeHash}><ResidentImportantPlaces ready={legacyReady} Icon={Icon}/></LazyRoute>}
      {(routeHash==='#offers-ui'||routeHash==='#category/offers')&&<LazyRoute key={routeHash} fallback={<main className="smart-page resident-offers" aria-busy="true"><header className="offers-heading"><h1>العروض</h1><p>عروض المحلات والخدمات في النرجس</p></header><div className="offers-grid" role="status" aria-label="جاري تحميل العروض">{[0,1,2].map(i=><ContentSkeleton key={i} kind="offer"/>)}</div></main>}><ResidentOffers active ready={legacyReady}/></LazyRoute>}
      {routeHash.startsWith('#listing/')&&<LazyRoute key={'listing:'+routeHash} fallback={<main className="smart-page listing-detail" aria-busy="true"><article className="panel listing-panel ux-listing-skeleton" role="status" aria-label="جاري تحميل التفاصيل"><div className="ux-listing-skeleton-cover"/><div className="ux-listing-skeleton-copy"><i className="title"/><i/><i/><i className="short"/></div><div className="ux-listing-skeleton-actions"><i/><i/></div></article></main>}><ListingDetail key={'listing:'+routeHash} ready={legacyReady} hash={routeHash}/></LazyRoute>}
      {routeHash.startsWith('#store/')&&<LazyRoute key={routeHash}><ResidentStore active ready={legacyReady} routeHash={routeHash}/></LazyRoute>}
    </>;
  };
}
