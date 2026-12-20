'use strict';
/* ailleurs. Mobile 1.5.7 — consultation non destructive du storyboard Mac. */
window.MobileNarrative=(()=>{
 const W=6400,H=4400;
 const el=(tag,cls='',text)=>{const a=document.createElement(tag);a.className=cls;if(text!==undefined)a.textContent=text;return a};
 const button=(label,fn)=>{const a=el('button','mobile157-btn',label);a.type='button';a.onclick=fn;return a};
 const plain=x=>typeof TextStyle!=='undefined'?TextStyle.plain(x):String(x||'');
 let zoom=1,sceneFolded=new Set();
 function render(song){
  const host=document.getElementById('narrative');if(!host)return;host.replaceChildren();
  if(!song)return;const data=song.narrative;if(!data||!Array.isArray(data.scenes)||!data.scenes.length){host.append(el('p','mobile157-empty','Aucune scène pour cette chanson. Crée ton scénario sur le Mac.'));return}
  host.append(el('p','mobile157-hint','Plan narratif synchronisé depuis le Mac · consultation uniquement'));
  const toolbar=el('div','mobile157-toolbar'),view=el('div','mobile157-view'),space=el('div','mobile157-space'),board=el('div','mobile157-board');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('width',W);svg.setAttribute('height',H);svg.classList.add('mobile157-arrows');board.append(svg);
  const sceneMap=new Map(data.scenes.map(s=>[s.id,s]));
  const lines=new Map();
  for(const [side,key] of [['left','lyrics'],['right','lyricsRight']]){
   const fresh=plain(song[key]||'').replace(/\r\n?/g,'\n').split('\n').map(x=>x.trim()).filter(Boolean);
   for(const [index,entry] of (data.lineRefs?.[side]||[]).entries())if(entry&&entry.id)lines.set(entry.id,fresh[index]??null);
  }
  for(const scene of data.scenes){
   const card=el('div','mobile157-scene'+(scene.folded?' is-folded':''));
   card.style.left=(scene.x||0)+'px';card.style.top=(scene.y||0)+'px';card.style.width=Math.max(230,Number(scene.width)||330)+'px';card.style.borderTopColor=scene.color||'#b4c6bf';
   const header=button(scene.title||'Scène',()=>{sceneFolded.has(scene.id)?sceneFolded.delete(scene.id):sceneFolded.add(scene.id);const fold=sceneFolded.has(scene.id)||!!scene.folded;body.hidden=fold;card.classList.toggle('is-folded',fold)});header.classList.add('mobile157-header');card.append(header);
   const p=Array.isArray(song.parts)?song.parts.find(x=>x.id===scene.partId):null;
   if(p)card.append(el('small','mobile157-sequence',p.name));
   const body=el('div','mobile157-body');
   if(scene.narrative)body.append(el('p','mobile157-prose',scene.narrative));
   for(const ref of scene.lyricRefs||[]){const text=lines.get(ref);if(text){const block=el('p','mobile157-lyric',text);body.append(block)}else body.append(el('p','mobile157-lyric mobile157-missing','Paroles modifiées ou supprimées sur le Mac'))}
   if(scene.music)body.append(el('p','mobile157-music',scene.music));
   body.hidden=sceneFolded.has(scene.id)||!!scene.folded;
   card.append(body);board.append(card);
  }
  const ns='http://www.w3.org/2000/svg';const svgEl=(tag,attrs)=>{const x=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,String(v));return x};
  const defs=svgEl('defs',{}),marker=svgEl('marker',{id:'mobile157-arrow',viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:7,markerHeight:7,orient:'auto'});marker.append(svgEl('path',{d:'M 1 1 L 9 5 L 1 9',fill:'none',stroke:'#607b7b','stroke-width':1.5}));defs.append(marker);svg.append(defs);
  for(const l of data.links||[]){const a=sceneMap.get(l.from),b=sceneMap.get(l.to);if(!a||!b)continue;const ax=(a.x||0)+(a.width||330)/2,ay=(a.y||0)+120,bx=(b.x||0)+(b.width||330)/2,by=(b.y||0)+120,dx=bx-ax,dy=by-ay;
   const path=svgEl('path',{d:'M '+ax+','+ay+' C '+(ax+dx*.42)+','+ay+' '+(bx-dx*.42)+','+by+' '+bx+','+by,fill:'none',stroke:l.color||'#8aaca8','stroke-width':1.7,'marker-end':'url(#mobile157-arrow)'});svg.append(path);
   if(l.text||l.music){const label=el('div','mobile157-link');label.style.left=(ax+dx/2+12)+'px';label.style.top=(ay+dy/2+14)+'px';label.style.borderLeftColor=l.color||'#8aaca8';if(l.text)label.append(el('span','mobile157-prose',l.text));if(l.music)label.append(el('em','mobile157-music',l.music));board.append(label)}
  }
  space.append(board);view.append(space);const zoomLabel=el('span','mobile157-zoom','');
  function setZoom(z){const old=zoom;zoom=Math.max(.22,Math.min(1.7,z));const cx=(view.scrollLeft+view.clientWidth/2)/old,cy=(view.scrollTop+view.clientHeight/2)/old;space.style.width=(W*zoom)+'px';space.style.height=(H*zoom)+'px';board.style.transform='scale('+zoom+')';zoomLabel.textContent=Math.round(zoom*100)+' %';view.scrollLeft=Math.max(0,cx*zoom-view.clientWidth/2);view.scrollTop=Math.max(0,cy*zoom-view.clientHeight/2)}
  function fit(){const list=data.scenes,loX=Math.min(...list.map(s=>s.x||0)),loY=Math.min(...list.map(s=>s.y||0)),hiX=Math.max(...list.map(s=>(s.x||0)+(s.width||330))),hiY=Math.max(...list.map(s=>(s.y||0)+240));
   setZoom(Math.max(.22,Math.min(1.15,(view.clientWidth-38)/(hiX-loX+100),(view.clientHeight-45)/(hiY-loY+95))));view.scrollLeft=Math.max(0,(loX-45)*zoom);view.scrollTop=Math.max(0,(loY-40)*zoom)}
  toolbar.append(button('−',()=>setZoom(zoom/1.2)),zoomLabel,button('+',()=>setZoom(zoom*1.2)),button('Tout voir',fit));host.append(toolbar,view);requestAnimationFrame(fit);
 }
 return Object.freeze({render});
})();