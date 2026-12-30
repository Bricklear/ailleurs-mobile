/* Framing of the lyric background. Does not mutate the image or gallery crop. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LyricWatermark=api})(globalThis,function(){
 'use strict';
 const modes=['full','center','right','left'],fits=['cover','contain'];
 const defaults={position:'full',fit:'cover',opacity:10,zoom:100,x:50,y:50};
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 const number=(v,d,min,max)=>Number.isFinite(v)?Math.round(clamp(v,min,max)):d;
 function normalize(s){s=s&&typeof s==='object'?s:{};return {position:modes.includes(s.position)?s.position:defaults.position,fit:fits.includes(s.fit)?s.fit:defaults.fit,opacity:number(s.opacity,10,0,40),zoom:number(s.zoom,100,100,300),x:number(s.x,50,0,100),y:number(s.y,50,0,100)}}
 function valid(s){return !!s&&typeof s==='object'&&!Array.isArray(s)&&modes.includes(s.position)&&fits.includes(s.fit)&&[['opacity',0,40],['zoom',100,300],['x',0,100],['y',0,100]].every(([k,min,max])=>Number.isInteger(s[k])&&s[k]>=min&&s[k]<=max)}
 const equal=(a,b)=>JSON.stringify(normalize(a))===JSON.stringify(normalize(b));
 const packetValid=p=>p?.format==='ailleurs-mobile-watermark-v1'&&p.field==='lyric-watermark'&&valid(p.base)&&valid(p.next);
 function decision(current,p){return equal(current,p.next)?'same':equal(current,p.base)?'apply':'conflict'}
 function frame(position){return position==='center'?{left:20,width:60}:position==='right'?{left:50,width:50}:position==='left'?{left:0,width:50}:{left:0,width:100}}
 function geometry(w,h,ratio,s){
  if(!(w>0&&h>0&&ratio>0&&Number.isFinite(ratio)))return null;s=normalize(s);
  const a=ratio,b=1,scale=(s.fit==='cover'?Math.max:Math.min)(w/a,h/b)*s.zoom/100;
  const width=a*scale,height=b*scale,overflowX=Math.max(0,width-w),overflowY=Math.max(0,height-h);
  return {width,height,left:width<w?(w-width)/2:-overflowX*s.x/100,top:height<h?(h-height)/2:-overflowY*s.y/100,overflowX,overflowY};
 }
 function pan(s,g,dx,dy){s=normalize(s);if(g?.overflowX>.01)s.x=number(s.x-dx/g.overflowX*100,50,0,100);if(g?.overflowY>.01)s.y=number(s.y-dy/g.overflowY*100,50,0,100);return s}
 const active=new Map();
 let observer=null;
 function dispose(host){const old=active.get(host);if(!old)return;observer?.unobserve(old.frame);old.img.removeEventListener('load',old.load);active.delete(host)}
 function clearDetached(){for(const [host] of active)if(!host.isConnected)dispose(host)}
 function layout(r){
  const img=r.img,ratio=img.naturalWidth&&img.naturalHeight?img.naturalWidth/img.naturalHeight*(r.crop.length?r.crop[2]/r.crop[3]:1):0;
  const g=geometry(r.frame.clientWidth,r.frame.clientHeight,ratio,r.settings);
  r.geometry=g;
  if(g){r.surface.style.width=g.width+'px';r.surface.style.height=g.height+'px';r.surface.style.left=g.left+'px';r.surface.style.top=g.top+'px';r.surface.style.visibility='visible'}
 }
 function apply(host,settings){
  const r=active.get(host);if(!r)return;const s=r.settings=normalize(settings),f=frame(s.position);
  host.style.opacity=String(s.opacity/100);r.frame.dataset.position=s.position;r.frame.style.left=f.left+'%';r.frame.style.width=f.width+'%';r.frame.dataset.fit=s.fit;
  layout(r)
 }
 function mount(host,img,crop,settings){
  clearDetached();dispose(host);host.replaceChildren();host.classList.add('lyricWatermark');
  const f=document.createElement('div'),surface=document.createElement('div');f.className='lyricWatermarkFrame';surface.className='lyricWatermarkSurface';surface.style.visibility='hidden';
  const c=window.PhotoCrop?.normalize(crop)||[];surface.append(c.length?PhotoCrop.preview(img,c):img);f.append(surface);host.append(f);
  const r={frame:f,surface,img,crop:c,settings:normalize(settings),geometry:null};r.load=()=>layout(r);active.set(host,r);img.addEventListener('load',r.load);
  if(typeof ResizeObserver==='function'){observer??=new ResizeObserver(entries=>{for(const entry of entries){for(const [h,r] of active)if(r.frame===entry.target){if(!h.isConnected)dispose(h);else layout(r);break}}});observer.observe(f)}
  apply(host,r.settings);return r
 }
 async function waitForIdle(isBusy,notify=()=>{},timeout=12000){
  if(!isBusy())return;
  notify('Synchronisation en cours. Tes réglages sont conservés…');
  const end=Date.now()+timeout;
  while(isBusy()&&Date.now()<end)await new Promise(resolve=>setTimeout(resolve,150));
  if(isBusy())throw Error('Le transfert est encore en cours. Tes réglages sont conservés ; réessaie de valider dans un instant.');
 }
 function editing(){return !!document.querySelector('.lyricWatermarkDialog[open]')}
 function dialog(options){
  if(editing())return Promise.resolve(null);
  const el=(tag,cls,label)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(label!==undefined)a.textContent=label;return a};
  const btn=(label,fn)=>{const b=el('button','',label);b.type='button';b.onclick=fn;return b};
  const d=el('dialog','lyricWatermarkDialog');d.setAttribute('aria-label','Filigrane');d.addEventListener('keydown',e=>e.stopPropagation());
  let s=normalize(options.settings),result=null,busy=false;
  const title=el('h3','','Filigrane'),stage=el('div','wmPreview'),host=el('div','lyricWatermark'),lines=el('div','wmPreviewText');
  const ratio=Number.isFinite(options.ratio)?clamp(options.ratio,.55,2.4):1.6;
  stage.style.aspectRatio=String(ratio);stage.tabIndex=0;stage.setAttribute('aria-label','Aperçu : glisser la photo ou utiliser les flèches pour la déplacer');
  const columns=Array.isArray(options.columns)?options.columns:[];
  lines.classList.toggle('wmOneColumn',columns.length<2);
  for(const col of columns.slice(0,2)){const text=el('div','wmPreviewColumn',String(col||'').split('\n').slice(0,7).join('\n'));lines.append(text)}
  stage.append(host,lines);d.append(title,stage);
  const controls=el('div','wmControls'),position=el('div','wmChoices'),fit=el('div','wmChoices');
  const positions=[['full','Tout le fond'],['center','Centrée'],['right','À droite'],['left','À gauche']],fitting=[['cover','Remplir'],['contain','Photo entière']];
  let opacity,zoom,opacityOutput,zoomOutput;
  function refresh(){apply(host,s);for(const b of position.children)b.setAttribute('aria-pressed',String(b.dataset.value===s.position));for(const b of fit.children)b.setAttribute('aria-pressed',String(b.dataset.value===s.fit));opacity.value=s.opacity;zoom.value=s.zoom;opacityOutput.textContent=s.opacity+' %';zoomOutput.textContent=s.zoom+' %'}
  function choices(parent,values,key){for(const [value,label] of values){const b=btn(label,()=>{s={...s,[key]:value};refresh()});b.dataset.value=value;parent.append(b)}}
  choices(position,positions,'position');choices(fit,fitting,'fit');position.setAttribute('role','group');position.setAttribute('aria-label','Position');fit.setAttribute('role','group');fit.setAttribute('aria-label','Cadrage');
  function slider(label,min,max,key){const row=el('label','wmSlider'),top=el('span','wmSliderTop'),out=el('output'),input=el('input');input.type='range';input.min=min;input.max=max;input.step=1;input.setAttribute('aria-label',label);top.append(el('span','',label),out);row.append(top,input);input.oninput=()=>{s={...s,[key]:Number(input.value)};refresh()};controls.append(row);return [input,out]}
  controls.append(position,fit);[opacity,opacityOutput]=slider('Opacité',0,40,'opacity');[zoom,zoomOutput]=slider('Zoom',100,300,'zoom');
  const footer=el('div','wmFooter'),hint=el('small','wmHint','Glisse dans l’aperçu pour déplacer la photo.'),message=el('p','wmError','');
  message.setAttribute('role','status');
  const reset=btn('Réinitialiser',()=>{s=normalize(null);refresh()}),cancel=btn('Annuler',()=>d.close()),keep=btn('Valider',async()=>{if(busy)return;busy=true;const submitted=normalize(s);message.textContent='';keep.disabled=cancel.disabled=reset.disabled=true;controls.inert=true;try{if(options.commit)await options.commit(submitted,text=>{message.textContent=text});result=submitted;d.close()}catch(e){message.textContent=e?.message||String(e);busy=false;keep.disabled=cancel.disabled=reset.disabled=false;controls.inert=false}});
  footer.append(reset,cancel,keep);d.append(controls,hint,message,footer);document.body.append(d);
  return new Promise(resolve=>{
   let drag=null;
   d.onclose=()=>{dispose(host);d.remove();resolve(result)};
   d.oncancel=e=>{if(busy)e.preventDefault()};
   stage.onpointerdown=e=>{if(busy||e.button!==0)return;e.preventDefault();const r=active.get(host);drag={id:e.pointerId,x:e.clientX,y:e.clientY,s:{...s},g:r?.geometry};stage.setPointerCapture(e.pointerId);stage.focus()};
   stage.onpointermove=e=>{if(busy||drag?.id!==e.pointerId)return;s=pan(drag.s,drag.g,e.clientX-drag.x,e.clientY-drag.y);refresh()};
   for(const name of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(name,()=>{drag=null});
   stage.onkeydown=e=>{if(busy)return;const amount=e.shiftKey?10:2,dx=e.key==='ArrowLeft'?-amount:e.key==='ArrowRight'?amount:0,dy=e.key==='ArrowUp'?-amount:e.key==='ArrowDown'?amount:0;if(dx||dy){e.preventDefault();s=normalize({...s,x:s.x-dx,y:s.y-dy});refresh()}};
   d.showModal();mount(host,options.image,options.crop,s);refresh()
  })
 }
 return {defaults:normalize(null),normalize,valid,equal,packetValid,decision,frame,geometry,pan,mount,apply,dispose,editing,dialog,waitForIdle}
});
