export function getAdminMfaDecision({isAdmin,aal,verified}={}){
  if(isAdmin!==true)return 'allow';
  if(aal==='aal2')return 'allow';
  if(!Array.isArray(verified)||verified.length===0)return 'enrollment';
  return 'required';
}
