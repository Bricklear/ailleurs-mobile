// Ailleurs: single-purpose Google authorization code exchange.
// Deploy on a Worker you control. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET
// using encrypted dashboard secrets. Never place credentials in this file.
const ORIGIN = 'https://bricklear.github.io';
const REDIRECT = ORIGIN + '/ailleurs-mobile/';
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const cors = {'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Methods':'POST, OPTIONS', 'Access-Control-Allow-Headers':'Content-Type', 'Vary':'Origin','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json'}});
export default {
  async fetch(req,env) {
    const url=new URL(req.url);
    if(url.pathname!=='/exchange')return new Response('Ailleurs OAuth service',{headers:{'Cache-Control':'no-store'}});
    if(req.headers.get('Origin')!==ORIGIN)return new Response('Forbidden',{status:403});
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
    if(req.method!=='POST')return reply({error:'method_not_allowed'},405);
    if(!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET)return reply({error:'service_not_configured'},503);
    try {
      if(!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))return reply({error:'invalid_content_type'},415);
      const raw=await req.text();
      if(raw.length>8192)return reply({error:'request_too_large'},413);
      const {code,verifier}=JSON.parse(raw);
      if(typeof code!=='string'||!code||code.length>4096||typeof verifier!=='string'||!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier))return reply({error:'invalid_request'},400);
      const body=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,code,code_verifier:verifier,redirect_uri:REDIRECT,grant_type:'authorization_code'});
      const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:body.toString(),redirect:'manual'});
      if(response.status>=300&&response.status<400)return reply({error:'unexpected_google_redirect'},502);
      let data;try{data=await response.json()}catch{return reply({error:'invalid_google_response',http_status:response.status},502)};
      if(!response.ok||!data.access_token)return reply({error:String(data.error||'token_exchange_failed').slice(0,100)},400);
      if(typeof data.scope==='string'&&!data.scope.split(/\s+/).includes(SCOPE))return reply({error:'drive_permission_missing'},403);
      // Only return a short-lived access token; do not store or return refresh tokens.
      return reply({access_token:data.access_token,expires_in:data.expires_in,token_type:data.token_type,scope:data.scope});
    }catch{return reply({error:'google_request_failed'},502)}
  }
};
