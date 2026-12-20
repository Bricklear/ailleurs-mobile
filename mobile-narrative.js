'use strict';
/* ailleurs. Mobile 1.5.8 / Mac RC16.96 — storyboard lisible, non destructif.
   Les données sont lues depuis song.narrative, sans aucune écriture Drive ou musicale. */
window.MobileNarrative=(()=>{
 const W=6400,H=4400, NS='http://www.w3.org/2000/svg';
 const el=(tag,cls='',value)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(value!==undefined)a.textContent=String(value);return a};
 const btn=(label,fn,cls='mobile157-btn')=>{const b=el('button',cls,label);b.type='button';b.onclick=fn;return b};
 const svgEl=(tag,attrs={})=>{const x=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,String(v));return x};
 const plain=x=>typeof TextStyle!=='undefined'?TextStyle.plain(x):String(x||'');
 const finite=(n,otherwise)=>Number.isFinite(n)?n:otherwise;
 const overrides=new Map();let activate=()=>{};
 function groupedLyrics(song,data){
  const groups=[],byId=new Map(),lines=new Map();
  for(const [side,key] of [['left','lyrics'],['right','lyricsRight']]){
   const refs=Array.isArray(data.lineRefs?.[side])?data.lineRefs[side]:[];
   for(const r of refs)if(r?.id)lines.set(r.id,typeof r.text==='string'?r.text:null);
   const blocks=plain(typeof visibleText==='function'?visibleText(song,key):song[key]||'').replace(/\r\n?/g,'\n').split(/\n[\t ]*\n+/).map(b=>b.split('\n').map(x=>x.trim()).filter(Boolean)).filter(b=>b.length);
   let pos=0;
   for(const [i,block] of blocks.entries()){
    const entries=refs.slice(pos,pos+block.length);pos+=block.length;
    const g={id:entries[0]?.id||side+'-'+i,side,index:i+1,lines:entries};
    if(entries.length){groups.push(g);for(const row of entries)if(row?.id)byId.set(row.id,g)}
   }
  }
  return {groups,byId,lines};
 }
 function transitionBox(a,b,sceneNodes,expectedHeight=90){
  const heightA=sceneNodes.get(a.id)?.offsetHeight||190;
  const heightB=sceneNodes.get(b.id)?.offsetHeight||190;
  const left=Math.max(0,Math.min(finite(a.x,0),finite(b.x,0)));
  const right=Math.max(finite(a.x,0)+finite(a.width,330),finite(b.x,0)+finite(b.width,330));
  return {x:left,y:Math.max(finite(a.y,0)+heightA,finite(b.y,0)+heightB)+24,width:Math.max(300,Math.min(W-left-20,right-left)),height:expectedHeight};
 }
 function render(song){
  const host=document.getElementById('narrative');if(!host)return;host.replaceChildren();
  activate=()=>{};
  if(!song)return;
  const top=el('header','mobile158-song-context');
  top.append(el('div','mobile158-kicker','SCÉNARIO · DANS LA CHANSON'),el('h3','mobile158-song-title',song.name||'Chanson'));
  const info=[song.bpm?song.bpm+' BPM':'',song.key?'Tonalité '+song.key:'',song.capo?'Capo '+song.capo:''].filter(Boolean).join(' · ');
  if(info)top.append(el('p','mobile158-song-info',info));
  const links=el('nav','mobile158-song-nav');
  for(const [tab,title] of [['scenes','Lecture'],['lyrics','Paroles'],['chords','Accords'],['drafts','Captures']])
   links.append(btn(title,()=>{if(typeof setTab==='function')setTab(tab);else document.querySelector('#tabs [data-tab="'+tab+'"]')?.click()},'mobile158-nav-button'));
  top.append(links);host.append(top);
  const data=window.MobileNarrativeEditor?.ensure(song)??song.narrative;
  if(!data||!Array.isArray(data.scenes)||!data.scenes.length){const empty=el('div','mobile159-empty-toolbar');host.append(empty);window.MobileNarrativeEditor?.mount(host,song,empty);host.append(el('p','mobile157-empty','Aucune scène pour cette chanson. Appuie sur « + Scène » pour commencer à écrire.'));return}
  host.append(el('p','mobile157-hint','Plan de la chanson · édition tactile · sauvegarde locale et synchronisation Drive.'));
  const lyrical=groupedLyrics(song,data);
  if(lyrical.groups.length){
   const details=el('details','mobile158-lyric-groups'),summary=el('summary','',lyrical.groups.length+' groupes de paroles de la chanson');details.append(summary);
   for(const g of lyrical.groups){const item=el('div','mobile158-lyric-group');item.append(el('strong','', 'Groupe '+g.index+' · '+(g.side==='left'?'Colonne gauche':'Colonne droite')));
    const passage=g.lines.map(r=>lyrical.lines.get(r.id)||'').filter(Boolean).join('\n');
    item.append(el('p','mobile157-lyric',passage));details.append(item)}
   host.append(details);
  }
  const toolbar=el('div','mobile157-toolbar'),view=el('div','mobile157-view'),space=el('div','mobile157-space'),board=el('div','mobile157-board');
  const svg=svgEl('svg',{viewBox:'0 0 '+W+' '+H,width:W,height:H});svg.classList.add('mobile157-arrows');board.append(svg);
  const sceneMap=new Map(data.scenes.map(s=>[s.id,s])),cardMap=new Map(),linkCards=[];
  for(const scene of data.scenes){
   if(!scene?.id)continue;
   const card=el('article','mobile157-scene'),w=Math.max(230,finite(scene.width,330)),x=finite(scene.x,0),y=finite(scene.y,0);
   card.style.left=x+'px';card.style.top=y+'px';card.style.width=w+'px';card.style.borderTopColor=scene.color||'#b4c6bf';
   const foldKey=song.id+'/'+scene.id;
   const isFolded=()=>overrides.has(foldKey)?overrides.get(foldKey):!!scene.folded;
   const body=el('div','mobile157-body');
   const header=btn(scene.title||'Scène',()=>{if(window.MobileNarrativeEditor?.ready()){void window.MobileNarrativeEditor.fold(song,scene.id);return}overrides.set(foldKey,!isFolded());body.hidden=isFolded();card.classList.toggle('is-folded',body.hidden);header.setAttribute('aria-expanded',String(!body.hidden));requestAnimationFrame(drawLinks)},'mobile157-header');
   header.setAttribute('aria-expanded',String(!isFolded()));card.append(header);
   const part=(song.parts||[]).find(p=>p.id===scene.partId);
   if(part)card.append(el('small','mobile157-sequence',part.name));
   if(scene.narrative)body.append(el('p','mobile157-prose',scene.narrative));
   let lastGroup=null;
   for(const ref of scene.lyricRefs||[]){
    const g=lyrical.byId.get(ref),line=lyrical.lines.get(ref);
    if(g&&g.id!==lastGroup){body.append(el('small','mobile158-group-label','Groupe '+g.index));lastGroup=g.id}
    body.append(el('p',line?'mobile157-lyric':'mobile157-lyric mobile157-missing',line||'Paroles absentes de la version synchronisée'));
   }
   if(scene.music)body.append(el('p','mobile157-music',scene.music));
   body.hidden=isFolded();card.classList.toggle('is-folded',body.hidden);
   card.append(body);window.MobileNarrativeEditor?.sceneTools(card,song,scene,drawLinks);board.append(card);cardMap.set(scene.id,card);
  }
  const marker=svgEl('marker',{id:'mobile158-arrow',viewBox:'0 0 12 12',refX:10,refY:6,markerWidth:8,markerHeight:8,orient:'auto'});
  marker.append(svgEl('path',{d:'M 1 1 L 11 6 L 1 11',fill:'none',stroke:'#607b7b','stroke-width':1.6}));
  const defs=svgEl('defs');defs.append(marker);svg.append(defs);
  function centers(a,b){
   const aH=cardMap.get(a.id)?.offsetHeight||190,bH=cardMap.get(b.id)?.offsetHeight||190;
   const ac={x:finite(a.x,0)+finite(a.width,330)/2,y:finite(a.y,0)+aH/2},bc={x:finite(b.x,0)+finite(b.width,330)/2,y:finite(b.y,0)+bH/2};
   const dx=bc.x-ac.x,dy=bc.y-ac.y;
   const ta=Math.min(finite(a.width,330)/2/(Math.abs(dx)||.001),aH/2/(Math.abs(dy)||.001));
   const tb=Math.min(finite(b.width,330)/2/(Math.abs(dx)||.001),bH/2/(Math.abs(dy)||.001));
   return {p:{x:ac.x+dx*ta,y:ac.y+dy*ta},q:{x:bc.x-dx*tb,y:bc.y-dy*tb},dx,dy};
  }
  function scenePosition(sc){const card=cardMap.get(sc.id);if(!card)return sc;return {...sc,x:Number.parseFloat(card.style.left)||0,y:Number.parseFloat(card.style.top)||0,width:Number.parseFloat(card.style.width)||sc.width};}
  function drawLinks(){
   svg.querySelectorAll('path.mobile158-path').forEach(x=>x.remove());for(const c of linkCards)c.remove();linkCards.length=0;
   const placed=[];
   for(const l of data.links||[]){
    const originalA=sceneMap.get(l.from),originalB=sceneMap.get(l.to);if(!originalA||!originalB)continue;const a=scenePosition(originalA),b=scenePosition(originalB);
    const {p,q,dx,dy}=centers(a,b),bend=Math.min(160,Math.hypot(dx,dy)*.26),horizontal=Math.abs(dx)>=Math.abs(dy),dir=(horizontal?dx:dy)>=0?1:-1;
    const c1={x:horizontal?p.x+bend*dir:p.x,y:horizontal?p.y:p.y+bend*dir};
    const c2={x:horizontal?q.x-bend*dir:q.x,y:horizontal?q.y:q.y-bend*dir};
    const path=svgEl('path',{d:'M'+p.x+','+p.y+' C'+c1.x+','+c1.y+' '+c2.x+','+c2.y+' '+q.x+','+q.y,fill:'none',stroke:l.color||'#8aaca8','stroke-width':1.65,'marker-end':'url(#mobile158-arrow)'});
    path.classList.add('mobile158-path');svg.append(path);
    if(!l.text&&!l.music)continue;
    const label=el('section','mobile157-link mobile158-transition');
    label.style.borderLeftColor=l.color||'#8aaca8';
    label.append(el('strong','mobile158-transition-title',(a.title||'Scène')+' → '+(b.title||'Scène')));
    if(l.text)label.append(el('p','mobile157-prose',l.text));
    if(l.music)label.append(el('p','mobile157-music',l.music));
    const estimate=Math.max(80,52+Math.ceil((String(l.text||'').length+String(l.music||'').length)/65)*20);
    const rect=transitionBox(a,b,cardMap,estimate);
    let at=rect.y;for(let i=0;i<100;i++){const hit=placed.find(z=>rect.x<z.x+z.width&&rect.x+rect.width>z.x&&at<z.y+z.height+14&&at+rect.height>z.y-14);if(!hit)break;at=hit.y+hit.height+18}
    label.style.left=rect.x+'px';label.style.top=at+'px';label.style.width=rect.width+'px';
    if(window.MobileNarrativeEditor?.ready())label.append(btn('Modifier',()=>window.MobileNarrativeEditor.linkEditor(song,null,l.id),'mobile159-edit-link'));placed.push({...rect,y:at});board.append(label);linkCards.push(label);
   }
  }
  space.append(board);view.append(space);const zoomLabel=el('span','mobile157-zoom','');let zoom=1;
  function setZoom(z){const old=zoom;zoom=Math.max(.12,Math.min(1.7,z));const cx=(view.scrollLeft+view.clientWidth/2)/old,cy=(view.scrollTop+view.clientHeight/2)/old;space.style.width=(W*zoom)+'px';space.style.height=(H*zoom)+'px';board.style.transform='scale('+zoom+')';board.dataset.zoom=String(zoom);zoomLabel.textContent=Math.round(zoom*100)+' %';view.scrollLeft=Math.max(0,cx*zoom-view.clientWidth/2);view.scrollTop=Math.max(0,cy*zoom-view.clientHeight/2)}
  function fit(){
   if(!view.clientWidth||!view.clientHeight)return;
   drawLinks();
   const all=data.scenes,loX=Math.min(...all.map(s=>finite(s.x,0))),loY=Math.min(...all.map(s=>finite(s.y,0)));
   const hiX=Math.max(...all.map(s=>finite(s.x,0)+finite(s.width,330)),...linkCards.map(c=>parseFloat(c.style.left)+parseFloat(c.style.width)));
   const hiY=Math.max(...all.map(s=>finite(s.y,0)+(cardMap.get(s.id)?.offsetHeight||190)),...linkCards.map(c=>parseFloat(c.style.top)+(c.offsetHeight||90)));
   const z=Math.max(.12,Math.min(1.15,(view.clientWidth-48)/(hiX-loX+100),(view.clientHeight-50)/(hiY-loY+110)));
   setZoom(z);view.scrollLeft=Math.max(0,(loX-48)*zoom);view.scrollTop=Math.max(0,(loY-45)*zoom);
  }
  toolbar.append(btn('−',()=>setZoom(zoom/1.2)),zoomLabel,btn('+',()=>setZoom(zoom*1.2)),btn('Tout voir',fit));
  host.append(toolbar,view);window.MobileNarrativeEditor?.mount(host,song,toolbar);
  activate=()=>{requestAnimationFrame(()=>{if(host.isConnected&&!host.hidden){drawLinks();fit()}})};
  requestAnimationFrame(()=>{if(host.isConnected&&!host.hidden)fit()});
 }
 return Object.freeze({render,onTabShown:()=>activate(),groupedLyrics,transitionBox});
})();