(function(root){
'use strict';
function safeArtwork(raw){try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&['i.scdn.co','image-cdn-ak.spotifycdn.com','i.ytimg.com','img.youtube.com'].includes(u.hostname)?u.href:''}catch{return ''}}
function artwork(item){const r=root.CaptureMoment?.parse(item.url);return safeArtwork(item.sourceArtwork)||(r?.provider==='youtube'?'https://i.ytimg.com/vi/'+r.id+'/mqdefault.jpg':'')}
function photoTitle(item){const name=String(item.name||''),orig=String(item.originalName||'');if((orig&&(name===orig||name===orig.replace(/\.[^.]+$/,'')))&&/^(?:PXL|IMG|DSC|DCIM|Screenshot|Capture d.e.cran)[_ -]/i.test(name))return '';return name}
const requests=new Map();
function visual(item){const src=artwork(item),ref=root.CaptureMoment?.parse(item.url);if(!src&&!ref)return null;const img=document.createElement('img');img.className='carnetReferenceArtwork';img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();if(src){img.src=src;return img}
 img.hidden=true;
 if(!requests.has(ref.identity))requests.set(ref.identity,metadata(ref));
 requests.get(ref.identity).then(m=>{if(m.artwork&&img.isConnected){img.src=m.artwork;img.hidden=false}else img.remove()});
 return img}
async function metadata(ref){if(!ref)return {};const endpoint=ref.provider==='spotify'?'https://open.spotify.com/oembed?url=':'https://www.youtube.com/oembed?format=json&url=';try{const r=await fetch(endpoint+encodeURIComponent(ref.url),{credentials:'omit',signal:AbortSignal.timeout(4500)});if(!r.ok)return {};const x=await r.json();return {title:String(x.title||'').slice(0,160),artist:String(x.author_name||'').slice(0,160),artwork:safeArtwork(x.thumbnail_url)}}catch{return {}}}
root.CarnetVisual={photoTitle,artwork,visual,metadata,safeArtwork};
})(globalThis);
