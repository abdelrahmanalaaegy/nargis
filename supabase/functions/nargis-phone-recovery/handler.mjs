export function recoveryHandler({base,serviceKey,fetcher=fetch}){
 if(!base||!serviceKey)throw new Error('Server configuration missing');
 const permitted=origin=>{try{const u=new URL(origin);return (u.protocol==='https:'&&/^(?:[a-z0-9-]+\.)?nargis-dev-preview\.pages\.dev$/.test(u.hostname))||(u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname));}catch{return false}};
 async function server(path,method,body){
  const r=await fetcher(base+path,{method,headers:{apikey:serviceKey,Authorization:'Bearer '+serviceKey,'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!r.ok)throw new Error('Server operation failed');
  return r.json();
 }
 async function boundedJson(req){
  const reader=req.body?.getReader();if(!reader)throw Error('Missing body');let total=0;const decoder=new TextDecoder();let body='';
  try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>4096)throw Error('Body too large');body+=decoder.decode(value,{stream:true});}return JSON.parse(body+decoder.decode());}finally{await reader.cancel().catch(()=>{});}
 }
 return async req=>{
  const origin=req.headers.get('Origin');const headers={'Cache-Control':'no-store','Content-Type':'application/json','Vary':'Origin'};
  if(origin&&permitted(origin)){headers['Access-Control-Allow-Origin']=origin;headers['Access-Control-Allow-Methods']='POST,OPTIONS';headers['Access-Control-Allow-Headers']='apikey,authorization,content-type,x-client-info';}
  const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
  if(origin&&!permitted(origin))return reply(403,{ok:false});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST')return reply(405,{ok:false});
  let input;try{input=await boundedJson(req);}catch{return reply(400,{ok:false});}
  const {code,password}=input||{};
  if(typeof code!=='string'||code.length!==64||!/^[0-9a-f]{64}$/.test(code)||typeof password!=='string'||password.length<8||new TextEncoder().encode(password).length>72)return reply(400,{ok:false});
  try{
   const user=await server('/rest/v1/rpc/claim_phone_recovery_v1','POST',{p_code:code});
   if(typeof user!=='string'||!/^[0-9a-f-]{36}$/.test(user))return reply(400,{ok:false});
   await server('/auth/v1/admin/users/'+user,'PUT',{password});
   const done=await server('/rest/v1/rpc/finish_phone_recovery_v1','POST',{p_code:code,p_user:user});
   if(done!==true)throw Error('Recovery completion failed');
   return reply(200,{ok:true});
  }catch{return reply(400,{ok:false});}
 };
}
