import React from 'react';

export function createControlRoutes(shared) {
  const {useRoleHomeFeed,applications,referenceArt,Icon,ContentSkeleton,controlLinks,LazyRoute}=shared;
  let homePromise;
  const loadHome=()=>homePromise ||= import('./control-home-workspace.jsx').then(m=>m.createControlHome({useRoleHomeFeed,applications,referenceArt,Icon,ContentSkeleton,controlLinks}));
  const ControlHome=React.lazy(()=>loadHome().then(Component=>({default:Component})));
  const AdminSections=React.lazy(()=>import('./admin-sections.jsx'));
  const AdminAds=React.lazy(()=>import('./ads-admin.jsx').then(m=>({default:m.AdminAds})));
  const GrowthAdmin=React.lazy(()=>import('./growth-admin.jsx').then(m=>({default:m.GrowthAdmin})));
  const BroadcastAdmin=React.lazy(()=>import('./broadcast-admin.jsx').then(m=>({default:m.BroadcastAdmin})));
  const RatingFeedback=React.lazy(()=>import('./rating-feedback.jsx').then(m=>({default:m.RatingFeedback})));
  return function ControlRoutes({routeHash,legacyReady}) {
    return <>
      {routeHash==='#admin-sections'&&<LazyRoute key={routeHash}><AdminSections ready={legacyReady}/></LazyRoute>}
      {routeHash==='#ads-admin'&&<LazyRoute key={routeHash}><AdminAds ready={legacyReady}/></LazyRoute>}
      {routeHash==='#growth-admin'&&<LazyRoute key={routeHash}><GrowthAdmin ready={legacyReady}/></LazyRoute>}
      {routeHash==='#broadcast-admin'&&<LazyRoute key={routeHash}><BroadcastAdmin ready={legacyReady}/></LazyRoute>}
      {routeHash==='#ratings-admin'&&<LazyRoute key={routeHash}><RatingFeedback key={routeHash} role="control" ready={legacyReady} routeHash={routeHash}/></LazyRoute>}
      {routeHash==='#admin-center'&&<LazyRoute key={routeHash}><ControlHome active ready={legacyReady}/></LazyRoute>}
    </>;
  };
}
