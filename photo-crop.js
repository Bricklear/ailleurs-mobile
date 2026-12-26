/* Capture et cadrage non destructif : seules quatre coordonnées normalisées sont enregistrées. */
'use strict';
window.PhotoCrop=(()=>{
 const full=[0,0,1,1],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const valid=c=>Array.isArray(c)&&(c.length===0||(c.length===4&&c.every(Number.isFinite)&&c[0]>=0&&c[1]>=0&&c[2]>=0.01&&c[3]>=0.01&&c[0]+c[2]<=1.000001&&c[1]+c[3]<=1.000001));
 const normalize=c=>{if(!valid(c)||!c.length)return [];const v=c.map(x=>Math.round(x*1e6)/1e6);return v[0]===0&&v[1]===0&&v[2]===1&&v[3]===1?[]:v};
 const same=(a,b)=>JSON.stringify(normalize(a))===JSON.stringify(normalize(b));
 function move(rect,mode,dx,dy){
  let [x,y,w,h]=rect,l=x,t=y,r=x+w,b=y+h;
  if(mode==='move'){l=clamp(x+dx,0,1-w);t=clamp(y+dy,0,1-h);r=l+w;b=t+h}
  else {if(mode.includes('w'))l=clamp(l+dx,0,r-.01);if(mode.includes('e'))r=clamp(r+dx,l+.01,1);if(mode.includes('n'))t=clamp(t+dy,0,b-.01);if(mode.includes('s'))b=clamp(b+dy,t+.01,1)}
  return [l,t,r-l,b-t].map(v=>Math.round(v*1e6)/1e6);
 }
 const element=(tag,cls,label)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(label!==undefined)e.textContent=label;return e};
 function button(label,fn,cls){const b=element('button',cls,label);b.type='button';b.onclick=fn;return b}
 // Image originale toujours intacte ; le canvas n'est qu'un aperçu en mémoire.
 function preview(img,crop,thumb=false){
  const c=normalize(crop);if(!c.length)return img;
  const host=element('div','photoCropPreview'+(thumb?' photoCropThumb':''));
  host.append(img);
  const draw=()=>{try{if(!img.naturalWidth||!img.naturalHeight)return;
   const [x,y,w,h]=c,sw=w*img.naturalWidth,sh=h*img.naturalHeight,scale=Math.min(1,(thumb?480:2400)/Math.max(sw,sh));
   const canvas=element('canvas');canvas.width=Math.max(1,Math.round(sw*scale));canvas.height=Math.max(1,Math.round(sh*scale));canvas.setAttribute('role','img');canvas.setAttribute('aria-label',img.alt||'Photo recadrée');
   const ctx=canvas.getContext('2d');if(!ctx)return;ctx.drawImage(img,x*img.naturalWidth,y*img.naturalHeight,sw,sh,0,0,canvas.width,canvas.height);host.replaceChildren(canvas);
  }catch{ /* En cas d'image non décodable, conserver l'aperçu original. */ }};
  if(img.complete&&img.naturalWidth)draw();else img.addEventListener('load',draw,{once:true});
  return host;
 }
 async function open(blob,initial=[],opts={}){
  const url=URL.createObjectURL(blob),img=element('img','photoCropSource');img.alt='Photo à recadrer';
  try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Cette photo ne peut pas être affichée pour le recadrage.'));img.src=url})}
  catch(e){URL.revokeObjectURL(url);throw e}
  if(!img.naturalWidth||!img.naturalHeight){URL.revokeObjectURL(url);throw Error('Photo illisible.')}
  return new Promise(resolve=>{
   let rect=normalize(initial);if(!rect.length)rect=full.slice();let drag=null,result=null;
   const d=element('dialog','photoCropDialog'),title=element('h3',null,'Recadrer la photo'),hint=element('p','photoCropHint','Déplace le cadre ou ajuste ses bords. L’original est conservé.');
   d.setAttribute('aria-label','Recadrer la photo');
   const stage=element('div','photoCropStage'),surface=element('div','photoCropSurface'),frame=element('div','photoCropFrame');
   surface.style.aspectRatio=img.naturalWidth+'/'+img.naturalHeight;surface.style.width='min(100%, '+(53*img.naturalWidth/img.naturalHeight)+'vh)';surface.append(img,frame);stage.append(surface);
   const draw=()=>{const [x,y,w,h]=rect;Object.assign(frame.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'})};
   const start=(e,mode)=>{if(e.button!==undefined&&e.button!==0)return;e.preventDefault();e.stopPropagation();const b=surface.getBoundingClientRect();if(!b.width||!b.height)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,rect:rect.slice(),mode,w:b.width,h:b.height};surface.setPointerCapture(e.pointerId)};
   frame.addEventListener('pointerdown',e=>start(e,'move'));
   for(const pos of ['nw','n','ne','e','se','s','sw','w']){
    const h=button('',null,'photoCropHandle handle-'+pos);h.setAttribute('aria-label','Ajuster le bord '+pos);h.addEventListener('pointerdown',e=>start(e,pos));h.addEventListener('keydown',e=>{const step=e.shiftKey?.05:.01;const dx=e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0,dy=e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0;if(dx||dy){e.preventDefault();e.stopPropagation();rect=move(rect,pos,dx,dy);draw()}});frame.append(h)
   }
   surface.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;rect=move(drag.rect,drag.mode,(e.clientX-drag.x)/drag.w,(e.clientY-drag.y)/drag.h);draw()});
   for(const name of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(name,e=>{if(drag?.id===e.pointerId)drag=null});
   const tools=element('div','photoCropTools');
   const close=value=>{result=value;d.close()};
   tools.append(button('Annuler',()=>close(null)),button('Photo entière',()=>{rect=full.slice();draw()}),button(opts.importing?'Conserver':'Valider',()=>close(normalize(rect)),'photoCropConfirm'));
   d.append(title,hint,stage,tools);document.body.append(d);draw();
   d.onclose=()=>{URL.revokeObjectURL(url);d.remove();resolve(result)};
   d.showModal();
  });
 }
 return Object.freeze({valid,normalize,same,move,preview,open});
})();
