'use strict';
(()=>{
 const role=document.documentElement.dataset.bootRole||'resident';
 const key='nargis-intro-seen-v1:'+role;
 let showIntro=true;
 try{
  showIntro=sessionStorage.getItem(key)!=='1';
  if(showIntro)sessionStorage.setItem(key,'1');
 }catch{
  const navigation=performance.getEntriesByType('navigation')[0];
  showIntro=!navigation||navigation.type!=='reload';
 }
 document.documentElement.dataset.launch=showIntro?'intro':'resume';
})();
