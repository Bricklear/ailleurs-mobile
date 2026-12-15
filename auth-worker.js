// ailleurs. OAuth service v2 — credentials never belong in GitHub.
// Keep GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. Bind a KV namespace as DRIVE_SESSIONS.
// Only the opaque random session ID is returned to the mobile application.
const ORIGIN='https://bricklear.github.io';
const REDIRECT=ORIGIN+'/ailleurs-mobile/';
const SCOPE='https://www.googleapis.com/auth/drive.file';
const TTL=180*86400;
const cors={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json'}});
const enc=new TextEncoder(),dec=new TextDecoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const fromHex=s=>Uint8Array.from(s.match(/../g)||[],b=>parseInt(b,16));
const randomId=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const keyFor=async id=>'session-v2:'+hex(await crypto.subtle.digest('SHA-256',enc.encode(id)));
async function secretKey(env){
 const material=await crypto.subtle.importKey('raw',enc.encode(env.GOOGLE_CLIENT_SECRET),'HKDF',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:enc.encode('ailleurs-worker-session-v2'),info:enc.encode(env.GOOGLE_CLIENT_ID)},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function seal(env,token,id){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(id)},await secretKey(env),enc.encode(token));
 return JSON.stringify({v:2,iv:hex(iv),cipher:hex(cipher)});
}
async function unseal(env,raw,id){
 const x=JSON.parse(raw);
 if(x.v!==2||!/^[a-f0-9]{24}$/.test(x.iv)||!/^(?:[a-f0-9]{2}){16,4096}$/.test(x.cipher))throw Error('session_record_invalid');
 return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:fromHex(x.iv),additionalData:enc.encode(id)},await secretKey(env),fromHex(x.cipher)));
}
async function google(env,fields){
 const body=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,...fields});
 let r;try{r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:body.toString(),redirect:'manual'});}catch{return {error:'google_token_connection_failed',status:502}}
 if(r.status>=300&&r.status<400)return {error:'unexpected_google_redirect',status:502};
 let data;try{data=await r.json()}catch{return {error:'invalid_google_response',status:502}}
 if(!r.ok||!data.access_token)return {error:String(data.error||'token_exchange_failed').slice(0,100),status:data.error==='invalid_grant'?401:(r.status>=500?502:400)};
 if(typeof data.scope==='string'&&!data.scope.split(/\s+/).includes(SCOPE))return {error:'drive_permission_missing',status:403};
 return {data};
}
const publicToken=data=>({access_token:data.access_token,expires_in:data.expires_in,token_type:data.token_type,scope:data.scope});
export default {async fetch(req,env){
 const path=new URL(req.url).pathname;
 if(!['/exchange','/capabilities','/refresh','/forget'].includes(path))return new Response('Ailleurs OAuth service v2',{headers:{'Cache-Control':'no-store'}});
 if(req.headers.get('Origin')!==ORIGIN)return new Response('Forbidden',{status:403});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return reply({error:'method_not_allowed'},405);
 if(!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET)return reply({error:'service_not_configured'},503);
 if(path==='/capabilities')return reply({version:2,persistent:!!env.DRIVE_SESSIONS});
 try{
  if(!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))return reply({error:'invalid_content_type'},415);
  const raw=await req.text();if(raw.length>8192)return reply({error:'request_too_large'},413);
  let input;try{input=JSON.parse(raw)}catch{return reply({error:'invalid_request'},400)}
  if(!input||typeof input!=='object')return reply({error:'invalid_request'},400);
  if(path==='/exchange'){
   const {code,verifier,persistent}=input;
   if(typeof code!=='string'||!code||code.length>4096||typeof verifier!=='string'||!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier))return reply({error:'invalid_request'},400);
   const result=await google(env,{code,code_verifier:verifier,redirect_uri:REDIRECT,grant_type:'authorization_code'});
   if(result.error)return reply({error:result.error},result.status);
   const data=result.data,out=publicToken(data);
   if(persistent===true&&env.DRIVE_SESSIONS&&typeof data.refresh_token==='string'&&data.refresh_token){
    const session=randomId();
    try{await env.DRIVE_SESSIONS.put(await keyFor(session),await seal(env,data.refresh_token,session),{expirationTtl:TTL});out.session=session}catch{out.session_warning='session_storage_unavailable'}
   }else if(persistent===true)out.session_warning='refresh_token_missing';
   return reply(out);
  }
  if(!env.DRIVE_SESSIONS)return reply({error:'session_storage_unavailable'},503);
  const id=input.session;if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))return reply({error:'invalid_session'},400);
  const key=await keyFor(id);
  if(path==='/forget'){await env.DRIVE_SESSIONS.delete(key);return reply({ok:true})}
  const stored=await env.DRIVE_SESSIONS.get(key);
  if(!stored)return reply({error:'session_missing'},401);
  let token;try{token=await unseal(env,stored,id)}catch{return reply({error:'session_invalid'},401)}
  const result=await google(env,{refresh_token:token,grant_type:'refresh_token'});
  if(result.error){if(result.error==='invalid_grant')await env.DRIVE_SESSIONS.delete(key);return reply({error:result.error},result.status)}
  const data=result.data;
  if(data.refresh_token&&data.refresh_token!==token)await env.DRIVE_SESSIONS.put(key,await seal(env,data.refresh_token,id),{expirationTtl:TTL});
  return reply(publicToken(data));
 }catch(e){console.error('Ailleurs OAuth failure',path,e?.name||'Error');return reply({error:'service_temporarily_unavailable'},502)}
}};
