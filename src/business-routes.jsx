import React from 'react';
import './role-experiences-v2.css';
import './business-experiences-v2.css';
import {useRoleHomeFeed} from './role-home-feed.jsx';

const businessState={pending:'قيد المراجعة',approved:'منشور',rejected:'يحتاج تعديلًا',suspended:'موقوف'};
let businessHomePromise;
function loadBusinessHome(shared){
  return businessHomePromise ||= import('./business-home-workspace.jsx').then(m=>m.createBusinessHome({useRoleHomeFeed,...shared,businessState}));
}
export function preloadBusinessHome(shared){return loadBusinessHome(shared);}

export function createBusinessRoutes(shared) {
  const {applications,referenceArt,Icon,ContentSkeleton,ApprovedBusinessPhoto,LazyRoute,ReferenceCategoryArt}=shared;
  const loadHome=()=>loadBusinessHome({applications,referenceArt,Icon,ContentSkeleton,ApprovedBusinessPhoto});
  const BusinessHome=React.lazy(()=>loadHome().then(Component=>({default:Component})));
  const BusinessForm=React.lazy(()=>import('./business-workspace.jsx').then(m=>({default:m.BusinessForm})));
  const BusinessManage=React.lazy(()=>import('./business-workspace.jsx').then(m=>({default:m.BusinessManage})));
  const MerchantSubmissionForm=React.lazy(()=>import('./merchant-submission-workspace.jsx').then(m=>({default:m.MerchantSubmissionForm})));
  const MerchantGrowth=React.lazy(()=>import('./merchant-ads-v2.jsx'));
  const RatingFeedback=React.lazy(()=>import('./rating-feedback.jsx').then(m=>({default:m.RatingFeedback})));
  const MerchantTermsPage=React.lazy(()=>import('./merchant-terms.jsx').then(m=>({default:m.MerchantTermsPage})));

  return function BusinessRoutes({routeHash,legacyReady}) {
    return <>
      {routeHash==='#growth'&&<LazyRoute key={routeHash}><MerchantGrowth ready={legacyReady}/></LazyRoute>}
      {routeHash==='#merchant-terms'&&<LazyRoute key={routeHash}><MerchantTermsPage ready={legacyReady}/></LazyRoute>}
      {routeHash.startsWith('#rating-feedback/')&&<LazyRoute key={routeHash}><RatingFeedback key={routeHash} role="business" ready={legacyReady} routeHash={routeHash}/></LazyRoute>}
      {routeHash==='#mine'&&<LazyRoute key={routeHash}><BusinessHome active ready={legacyReady}/></LazyRoute>}
      {(routeHash==='#business/new'||routeHash.startsWith('#edit/'))&&<LazyRoute key={routeHash}><BusinessForm key={'business-form:'+routeHash} active ready={legacyReady} routeHash={routeHash} shared={{Icon}}/></LazyRoute>}
      {routeHash.startsWith('#edit-submission/')&&<LazyRoute key={routeHash}><BusinessForm key={'business-resubmission:'+routeHash} active ready={legacyReady} routeHash={routeHash} shared={{Icon}}/></LazyRoute>}
      {routeHash.startsWith('#submission/')&&<LazyRoute key={routeHash}><MerchantSubmissionForm key={routeHash} active ready={legacyReady} routeHash={routeHash}/></LazyRoute>}
      {(routeHash.startsWith('#manage/')||routeHash.startsWith('#item/'))&&<LazyRoute key={routeHash}><BusinessManage key={'business-manage:'+routeHash} active ready={legacyReady} routeHash={routeHash} shared={{Icon,ReferenceCategoryArt,businessState}}/></LazyRoute>}
      {routeHash.startsWith('#photo/business/')&&<LazyRoute key={routeHash}><BusinessForm key={'business-photo-unified:'+routeHash} active ready={legacyReady} routeHash={'#edit/'+encodeURIComponent(routeHash.split('/')[2]||'')+'/image'} shared={{Icon}}/></LazyRoute>}
    </>;
  };
}
