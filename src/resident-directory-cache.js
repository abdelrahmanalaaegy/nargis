export function resolveResidentDirectoryRestoredSession(candidateSession, initialArea) {
  if(!candidateSession||typeof candidateSession!=='object'||Array.isArray(candidateSession))return null;
  const {q,cat,sort,page,filters,filtersState,specialties,taxonomyState,result}=candidateSession;
  if(typeof q!=='string'||typeof cat!=='string'||typeof sort!=='string')return null;
  if(!Number.isFinite(page)||page<0||!Array.isArray(filters)||typeof filtersState!=='string')return null;
  if(!Array.isArray(specialties)||typeof taxonomyState!=='string')return null;
  if(!result||typeof result!=='object'||Array.isArray(result)||result.state!=='ready'||result.demo)return null;
  const expectedScopeKey=JSON.stringify([q,cat,sort||'auto',initialArea]);
  if(result.scopeKey!==expectedScopeKey||result.queryKey!==q)return null;
  return candidateSession;
}

export function createResidentDirectorySessionCache({now=()=>Date.now(),ttl=120000,max=4}={}) {
  const entries=new Map();
  const read=area=>{
    const key=String(area||'all'),entry=entries.get(key);
    if(!entry)return null;
    if(now()-entry.at>=ttl){entries.delete(key);return null;}
    entries.delete(key);entries.set(key,entry);
    return entry.value;
  };
  const remember=(area,value)=>{
    if(!value||value.result?.state!=='ready'||value.result.demo)return false;
    const key=String(area||'all');
    entries.delete(key);entries.set(key,{value,at:now()});
    while(entries.size>max)entries.delete(entries.keys().next().value);
    return true;
  };
  const clear=area=>area===undefined?entries.clear():entries.delete(String(area||'all'));
  return {read,remember,clear,size:()=>entries.size};
}
