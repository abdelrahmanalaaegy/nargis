import {useCallback,useEffect,useRef,useState} from 'react';
import {clearResidentStoreCardSnapshot,mergeResidentStoreCardSnapshot,resolveResidentStoreRouteResult} from './resident-store-card-cache.js';

const loading={state:'loading'};
export function useResidentStoreCardSnapshot(id,{getSnapshot,subscribe}){
 const [state,setState]=useState(()=>({id,result:getSnapshot(id)||loading}));
 const routeRef=useRef(id);routeRef.current=id;
 const result=resolveResidentStoreRouteResult(state,id,getSnapshot(id));
 const setResult=useCallback(next=>setState(previous=>{
  if(routeRef.current!==id)return previous;
  const current=previous.id===id?previous.result:getSnapshot(id)||loading;
  const value=typeof next==='function'?next(current):next;
  return {id,result:value};
 }),[id,getSnapshot]);
 useEffect(()=>{
  const refresh=()=>{
   const snapshot=getSnapshot(id);
   setState(previous=>{
    if(routeRef.current!==id)return previous;
    const current=previous.id===id?previous.result:loading;
    if(!snapshot){
     const cleared=clearResidentStoreCardSnapshot(current);
     return cleared===current?previous:{id,result:cleared};
    }
    return {id,result:mergeResidentStoreCardSnapshot(current,snapshot)};
   });
  };
  const unsubscribe=subscribe(id,refresh);
  refresh();
  return unsubscribe;
 },[id,getSnapshot,subscribe]);
 return [result,setResult];
}
