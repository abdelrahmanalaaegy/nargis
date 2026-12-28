import React from 'react';
import {createRoot} from 'react-dom/client';
import '../../src/commerce-v4.css';
import {createResidentHome} from '../../src/resident-home-workspace.jsx';

// Keep data and side effects deterministic while mounting the real Resident home component.
window.nargisCachedVisibleSectionIds=()=>['offers'];
window.nargisHomeFeed=async()=>({rows:[],demo:false});
window.nargisVisibleSectionIds=async()=>['offers'];
window.nargisIdentityKey=()=> 'resident-home-banner-browser-test';
window.nargisSmartAdList=async()=>[];
window.nargisSmartAdCreative=async()=>null;
window.nargisRecordSmartAd=async()=>{};
window.nargisRefreshTaskStarted=()=>0;
window.nargisRefreshTaskDone=()=>{};
window.nargisStageRefresh=callback=>callback();

function Icon(){return <span aria-hidden="true"/>;}
function ApprovedBusinessPhoto(){return <span aria-hidden="true"/>;}

const ResidentHome=createResidentHome({Icon,ApprovedBusinessPhoto});
createRoot(document.getElementById('root')).render(
  <ResidentHome active={true} ready={true} installSlotRef={null}/>
);
