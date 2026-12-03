'use strict';
const api=(()=>{
 const url='https://bgvexegmjzzwjnovikqx.supabase.co',key='sb_publishable_BSDwTgInsTY6Y4vLm6Cm_g_h4esrJkh',sessionKey='nargis-session-v2';
 let session=null,refreshing=null;try{session=JSON.parse(localStorage.getItem(sessionKey))}catch{}
 function save(s){session=s;try{if(s)localStorage.setItem(sessionKey,JSON.stringify(s));else localStorage.removeItem(sessionKey)}catch{}}
 async function request(path,{method='GET',body,token,prefer}={}){const headers={apikey:key,Accept:'application/json'};if(token)headers.Authorization='Bearer '+token;if(body!==undefined)headers['Content-Type']='application/json';if(prefer)headers.Prefer=prefer;const r=await fetch(url+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',...(typeof AbortSignal!=='undefined'&&AbortSignal.timeout?{signal:AbortSignal.timeout(15000)}:{})});const raw=await r.text();let data=null;try{data=raw?JSON.parse(raw):null}catch{}if(!r.ok){const e=new Error('تعذر إتمام العملية ('+r.status+')');e.status=r.status;e.code=typeof data?.code==='string'?data.code:'';if(data?.message==='daily write limit exceeded')e.message='تم بلوغ الحد اليومي للنشر. حاول مرة أخرى غدًا.';throw e}return data;}
 function accept(s){if(!s?.access_token||!s?.refresh_token)return false;save({access_token:s.access_token,refresh_token:s.refresh_token,expires_at:s.expires_at||Math.floor(Date.now()/1000)+(s.expires_in||3600),user:s.user});return true}
 async function access(){if(!session)return null;if(session.expires_at>Date.now()/1000+60)return session.access_token;if(!refreshing)refreshing=(async()=>{try{const s=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:session.refresh_token}});if(!accept(s))throw Error('invalid session');return session.access_token}catch(e){if(e.status===400||e.status===401||e.status===403)save(null);throw e}finally{refreshing=null}})();return refreshing;}
 async function signIn(email,password){const s=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});if(!accept(s))throw Error('لم يتم تسجيل الدخول');return s.user}
 async function signUp(email,password){const s=await request('/auth/v1/signup',{method:'POST',body:{email,password}});return accept(s)}
 async function user(){const token=await access();if(!token)return null;try{return await request('/auth/v1/user',{token})}catch(e){if(e.status===401||e.status===403){save(null);return null}throw e}}
 async function signOut(){try{const token=await access();if(token)await request('/auth/v1/logout?scope=local',{method:'POST',token});}finally{save(null)}}
 async function rest(table,params={},options={}){const q=new URLSearchParams(params);return request('/rest/v1/'+table+'?'+q,{...options,token:await access()});}
 async function rpc(name,body){if(!/^[a-z_]+$/.test(name))throw Error('invalid rpc');return request('/rest/v1/rpc/'+name,{method:'POST',body,token:await access()})}
 return {rest,rpc,user,signIn,signUp,signOut,hasSession:()=>!!session};
})();
