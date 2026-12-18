'use strict';
window.CaptureMoment=(()=>{
 const time=v=>{
  if(v===null||v===undefined||v==='')return null;
  if(typeof v==='number')return Number.isFinite(v)&&v>=0?Math.floor(v):null;
  const t=String(v).trim().toLowerCase();
  if(/^\d+(?:\.\d+)?s?$/.test(t))return Math.floor(parseFloat(t));
  if(/^\d{1,3}:\d{1,2}(?::\d{1,2})?$/.test(t)){const p=t.split(':').map(Number);if(p.length===2&&p[1]>=60||p.length===3&&(p[1]>=60||p[2]>=60))return null;return p.reduce((n,x)=>n*60+x,0)}
  let total=0,m,matched=false;const re=/(\d+)(h|m|s)/g;while((m=re.exec(t))!==null){total+=Number(m[1])*({h:3600,m:60,s:1}[m[2]]);matched=true}return matched&&t.replace(re,'').trim()===''?total:null;
 };
 const display=s=>Number.isInteger(s)&&s>=0?Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):'';
 function parse(raw){try{
  let text=String(raw||'').trim();const match=text.match(/https?:\/\/[^\s<>"']+/i);if(match)text=match[0];if(!/^https?:\/\//i.test(text))return null;
  const u=new URL(text),h=u.hostname.toLowerCase();if(u.username||u.password)return null;
  let provider,id;
  if(['youtu.be','www.youtu.be'].includes(h))id=u.pathname.split('/')[1];
  else if(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com'].includes(h))id=u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:shorts|live|embed)\/([^/?]+)/)?.[1];
  if(id&&/^[\w-]{11}$/.test(id))provider='youtube';
  else if(['open.spotify.com','spotify.com','www.spotify.com'].includes(h)){id=u.pathname.match(/^\/(?:intl-[a-z-]+\/)?track\/([A-Za-z0-9]{22})(?:\/|$)/)?.[1];if(id)provider='spotify'}
  if(!provider||!id)return null;
  const seconds=time(u.searchParams.get('t'))??time(u.searchParams.get('start'))??time(new URLSearchParams(u.hash.replace(/^#/,'')).get('t'));
  return {provider,id,identity:provider+':'+id,url:provider==='youtube'?'https://www.youtube.com/watch?v='+encodeURIComponent(id):'https://open.spotify.com/track/'+encodeURIComponent(id),seconds};
 }catch{return null}}
 const link=(ref,s)=>{const r=parse(ref?.url||ref);return !r?null:r.provider==='youtube'&&Number.isInteger(s)&&s>=0?r.url+'&t='+s+'s':r.url};
 const same=(it,r)=>!!it&&!!r&&(it.mediaIdentity||parse(it.url)?.identity)===r.identity;
 const moment=({seconds=null,end=null,note='',tags=[],whole=false})=>({id:crypto.randomUUID(),scope:whole?'whole':'moment',start:whole?null:time(seconds),end:whole?null:time(end),note:String(note||'').slice(0,200000),tags:Array.isArray(tags)?tags:[],added:new Date().toISOString()});
 return Object.freeze({time,display,parse,link,same,moment});
})();