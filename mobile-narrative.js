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
 const overrides=new Map(),views=new Map(),dashboardScroll=new Map();let activate=()=>{},captureView=()=>{},activeSong=null,expanded=false,requestedFocus=null,focusedOpen=null,freePlan=false;const openLyrics=new Set(),verticalFold=new Map();
 function lyricLines(data){
  const lines=new Map();
  for(const side of ['left','right'])for(const r of data.lineRefs?.[side]||[])if(r?.id)lines.set(r.id,typeof r.text==='string'?r.text:null);
  return lines;
 }
 function transitionBox(a,b,sceneNodes,expectedHeight=90){
  const heightA=sceneNodes.get(a.id)?.offsetHeight||190;
  const heightB=sceneNodes.get(b.id)?.offsetHeight||190;
  const left=Math.max(0,Math.min(finite(a.x,0),finite(b.x,0)));
  const right=Math.max(finite(a.x,0)+finite(a.width,330),finite(b.x,0)+finite(b.width,330));
  return {x:left,y:Math.max(finite(a.y,0)+heightA,finite(b.y,0)+heightB)+24,width:Math.max(300,Math.min(W-left-20,right-left)),height:expectedHeight};
 }
 function render(song){
  const host=document.getElementById('narrative');if(!host)return;captureView();captureView=()=>{};host.replaceChildren();
  activate=()=>{};
  if(activeSong!==(song?.id||null)){activeSong=song?.id||null;expanded=false;requestedFocus=null;focusedOpen=null;freePlan=false;openLyrics.clear();verticalFold.clear()}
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
  const ordered=StoryLayout.ordered(data),edges=StoryLayout.links(data),sceneName=sc=>StoryLayout.title(data,sc);
  function changeMode(value,id=null){
   expanded=value;requestedFocus=id;focusedOpen=id;render(song);activate();
  }
  if(!expanded){
   const tools=el('div','mobile166-overview-tools');
   tools.append(btn('Agrandir',()=>changeMode(true),'mobile166-expand'));
   host.append(tools);
   const viewport=el('div','mobile166-strip'),layer=el('div','mobile166-strip-board'),tile=142,high=112,margin=10,step=180;
   viewport.setAttribute('aria-label','Scènes de la chanson');
   const positions=new Map();ordered.forEach((sc,i)=>positions.set(sc.id,{x:i*step,index:i}));const distant=edges.filter(l=>Math.abs((positions.get(l.from)?.index??0)-(positions.get(l.to)?.index??0))>1);
   layer.style.width=((data.scenes.length-1)*step+tile+2*margin)+'px';
   layer.style.height=(high+2*margin+distant.length*12)+'px';
   const svg=svgEl('svg',{'aria-hidden':'true'});svg.classList.add('mobile166-strip-links');
   for(const l of edges){
    const a=positions.get(l.from),z=positions.get(l.to);if(!a||!z||a.index===z.index)continue;
    const c=l.color||'#91b2b6',dir=Math.sign(z.index-a.index),ax=a.x+margin+tile/2,zx=z.x+margin+tile/2,cy=margin+high/2+(StoryLayout.reverse(data,l)?dir*5:0);
    let d,arrow;
    if(Math.abs(z.index-a.index)===1){
     const x1=ax+dir*(tile/2+3),x2=zx-dir*(tile/2+3);
     d=`M ${x1} ${cy} L ${x2} ${cy}`;arrow=`M ${x2-dir*6} ${cy-3} L ${x2} ${cy} L ${x2-dir*6} ${cy+3}`;
    }else{
     const y=margin+high+2,base=y+6+distant.indexOf(l)*12;d=`M ${ax+dir*6} ${y} V ${base} H ${zx-dir*6} V ${y}`;arrow=`M ${zx-dir*6-3} ${y+5} L ${zx-dir*6} ${y} L ${zx-dir*6+3} ${y+5}`;
    }
    for(const path of [d,arrow])svg.append(svgEl('path',{d:path,stroke:c,'stroke-width':1.5,fill:'none','stroke-linejoin':'round','stroke-linecap':'round'}));
   }
   layer.append(svg);
   for(const sc of ordered){
    const title=sceneName(sc),seq=(song.parts||[]).find(p=>p.id===sc.partId),b=btn('',()=>changeMode(true,sc.id),'mobile166-tile');
    b.dataset.id=sc.id;b.style.left=(positions.get(sc.id).x+margin)+'px';b.style.top=margin+'px';b.style.setProperty('--scene-surface',StoryLayout.sceneColor(window.Artistic?.sceneColor(song,sc)||sc.color));b.style.setProperty('--scene-ink',StoryLayout.sceneInk(window.Artistic?.sceneColor(song,sc)||sc.color));
    b.title=title+(seq?' · '+seq.name:'');b.setAttribute('aria-label',b.title+' — ouvrir');
    b.append(el('span','mobile166-tile-title',title));if(seq)b.append(el('span','mobile166-tile-sequence',seq.name));if(sc.narrative)b.append(el('span','mobile169-preview',sc.narrative));layer.append(b);
   }
   viewport.append(layer);const summaries=el('div','mobile169-transition-strip');for(const l of edges.filter(l=>l.text||l.music)){const a=ordered.find(sc=>sc.id===l.from),z=ordered.find(sc=>sc.id===l.to),item=btn('',()=>window.MobileNarrativeEditor?.linkEditor(song,null,l.id),'mobile169-summary-transition');item.append(el('strong','',sceneName(a)+' → '+sceneName(z)),el('span','',l.text||l.music));summaries.append(item)}if(summaries.children.length)viewport.append(summaries);host.append(viewport);window.MobileNarrativeEditor?.mount(host,song,tools,true);
   const remember=()=>{if(viewport.isConnected&&!host.hidden&&viewport.clientWidth)dashboardScroll.set(song.id,viewport.scrollLeft)};
   let initialized=false;
   const init=()=>{if(initialized||host.hidden||!viewport.clientWidth||!viewport.isConnected)return;initialized=true;viewport.scrollLeft=dashboardScroll.get(song.id)||0};
   captureView=remember;viewport.addEventListener('scroll',remember,{passive:true});
   activate=()=>requestAnimationFrame(init);activate();return;
  }
  if(!freePlan){
   const tools=el('div','mobile157-toolbar');tools.append(btn('Vue synthétique',()=>changeMode(false),'mobile166-reduce'),btn('Plan libre',()=>{freePlan=true;render(song);activate()}));host.append(tools);window.MobileNarrativeEditor?.mount(host,song,tools);
   const sequence=el('div','mobile169-sequence'),lyrics=lyricLines(data),cards=new Map();
   for(const [i,sc] of ordered.entries()){
    const article=el('article','mobile169-story-card');article.style.setProperty('--scene-surface',StoryLayout.sceneColor(window.Artistic?.sceneColor(song,sc)||sc.color));article.style.setProperty('--scene-ink',StoryLayout.sceneInk(window.Artistic?.sceneColor(song,sc)||sc.color));article.dataset.id=sc.id;cards.set(sc.id,article);
    const head=el('div','mobile169-story-head'),part=(song.parts||[]).find(p=>p.id===sc.partId),title=el('strong','',sceneName(sc));
    head.append(title);if(part)head.append(el('span','mobile169-seq',part.name));article.append(head);
    const content=el('div','mobile169-story-content');content.hidden=verticalFold.has(sc.id)?verticalFold.get(sc.id):!!sc.folded&&focusedOpen!==sc.id;
    if(sc.narrative)content.append(el('p','mobile157-prose',sc.narrative));else content.append(el('p','mobile169-empty','Écrire la scène…'));
    if(sc.lyricRefs?.length){const d=el('details','mobile169-lyric-fold');d.open=openLyrics.has(sc.id);d.append(el('summary','',sc.lyricRefs.length+' ligne(s) associée(s)'));for(const ref of sc.lyricRefs)d.append(el('p','mobile157-lyric',lyrics.get(ref)||'Passage retiré des paroles'));d.ontoggle=()=>{if(d.open)openLyrics.add(sc.id);else openLyrics.delete(sc.id)};content.append(d)}
    if(sc.music)content.append(el('p','mobile157-music',sc.music));article.append(content);
    const actions=el('div','mobile169-card-actions');const toggle=btn(content.hidden?'Déplier':'Replier',()=>{content.hidden=!content.hidden;verticalFold.set(sc.id,content.hidden);toggle.textContent=content.hidden?'Déplier':'Replier'});actions.append(toggle);
    if(window.MobileNarrativeEditor?.ready()){
     const grip=btn('⋮⋮',()=>{},'mobileSceneMove');grip.setAttribute('aria-label','Glisser pour déplacer '+sceneName(sc));head.append(grip);
     grip.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();e.stopPropagation();grip.setPointerCapture(e.pointerId);const y=e.clientY;let target=i,moved=false;
      const paintTarget=()=>{for(const [id,node] of cards)node.classList.toggle('mobileSceneInsert',target!==i&&ordered[target]?.id===id)};
      const shift=a=>{if(a.pointerId!==e.pointerId)return;if(!moved&&Math.abs(a.clientY-y)<6)return;moved=true;article.classList.add('mobileSceneMoving');
       const h=window.innerHeight;if(a.clientY>h-65)window.scrollBy(0,25);else if(a.clientY<65)window.scrollBy(0,-25);
       target=i;let distance=Infinity;for(const [j,item] of ordered.entries()){const rect=cards.get(item.id)?.getBoundingClientRect();if(!rect)continue;const d=Math.abs(a.clientY-(rect.top+rect.bottom)/2);if(d<distance){distance=d;target=j}}
       paintTarget();
      };
      const end=a=>{if(a.pointerId!==e.pointerId)return;grip.removeEventListener('pointermove',shift);grip.removeEventListener('pointerup',end);grip.removeEventListener('pointercancel',end);article.classList.remove('mobileSceneMoving');for(const node of cards.values())node.classList.remove('mobileSceneInsert');if(a.type!=='pointercancel'&&moved&&target!==i)void window.MobileNarrativeEditor.moveTo(song,sc.id,target)};
      grip.addEventListener('pointermove',shift);grip.addEventListener('pointerup',end);grip.addEventListener('pointercancel',end);
     });
     actions.append(btn('Modifier',()=>window.MobileNarrativeEditor.editScene(song,sc.id)),btn('Relier',()=>window.MobileNarrativeEditor.linkEditor(song,sc.id)),btn('Dupliquer',()=>window.MobileNarrativeEditor.addScene(song,sc.id)),btn('×',()=>window.MobileNarrativeEditor.deleteScene(song,sc.id)));
    }
    article.append(actions);sequence.append(article);
    // Adjacent connections belong between scenes. Other links keep their exact endpoints.
    const next=ordered[i+1];const adjacent=next?edges.filter(l=>(l.from===sc.id&&l.to===next.id)||(l.from===next.id&&l.to===sc.id)):[];
    const other=edges.filter(l=>l.from===sc.id&&Math.abs(ordered.findIndex(x=>x.id===l.to)-i)>1);
    for(const l of [...adjacent,...other]){const a=ordered.find(x=>x.id===l.from),z=ordered.find(x=>x.id===l.to),transition=el('div','mobile169-story-transition');transition.style.borderLeftColor=l.color||'#91b2b6';const text=el('div','mobile169-transition-direction',sceneName(a)+' → '+sceneName(z));transition.append(text);if(l.text)transition.append(el('p','',l.text));if(l.music)transition.append(el('em','',l.music));if(window.MobileNarrativeEditor?.ready())transition.append(btn('Modifier',()=>window.MobileNarrativeEditor.linkEditor(song,null,l.id)));sequence.append(transition)}
   }
   host.append(sequence);const target=requestedFocus;requestedFocus=null;activate=()=>{if(target)requestAnimationFrame(()=>cards.get(target)?.scrollIntoView({block:'start'}))};activate();return;
  }
  host.append(el('p','mobile157-hint','Plan libre · glisser les scènes pour changer leur emplacement.'));
  const lyrical=lyricLines(data);
  const toolbar=el('div','mobile157-toolbar'),view=el('div','mobile157-view'),space=el('div','mobile157-space'),board=el('div','mobile157-board');
  const svg=svgEl('svg',{viewBox:'0 0 '+W+' '+H,width:W,height:H});svg.classList.add('mobile157-arrows');board.append(svg);
  const sceneMap=new Map(data.scenes.map(s=>[s.id,s])),cardMap=new Map(),linkCards=[];
  for(const scene of ordered){
   if(!scene?.id)continue;
   const card=el('article','mobile157-scene'),w=Math.max(230,finite(scene.width,330)),x=finite(scene.x,0),y=finite(scene.y,0);
   card.style.left=x+'px';card.style.top=y+'px';card.style.width=w+'px';card.style.setProperty('--scene-surface',StoryLayout.sceneColor(window.Artistic?.sceneColor(song,scene)||scene.color));card.style.setProperty('--scene-ink',StoryLayout.sceneInk(window.Artistic?.sceneColor(song,scene)||scene.color));
   const foldKey=song.id+'/'+scene.id;
   const isFolded=()=>focusedOpen===scene.id?false:overrides.has(foldKey)?overrides.get(foldKey):!!scene.folded;
   const body=el('div','mobile157-body');
   const header=btn(sceneName(scene),()=>{if(focusedOpen===scene.id){focusedOpen=null;if(scene.folded){render(song);return}}if(window.MobileNarrativeEditor?.ready()){void window.MobileNarrativeEditor.fold(song,scene.id);return}overrides.set(foldKey,!isFolded());body.hidden=isFolded();card.classList.toggle('is-folded',body.hidden);header.setAttribute('aria-expanded',String(!body.hidden));requestAnimationFrame(drawLinks)},'mobile157-header');
   header.setAttribute('aria-expanded',String(!isFolded()));card.append(header);
   const part=(song.parts||[]).find(p=>p.id===scene.partId);
   if(part)card.append(el('small','mobile157-sequence',part.name));
   if(scene.narrative)body.append(el('p','mobile157-prose',scene.narrative));
   for(const ref of scene.lyricRefs||[]){
    const line=lyrical.get(ref);
    body.append(el('p',line?'mobile157-lyric':'mobile157-lyric mobile157-missing',line||'Paroles absentes de la version synchronisée'));
   }
   if(scene.music)body.append(el('p','mobile157-music',scene.music));
   body.hidden=isFolded();card.classList.toggle('is-folded',body.hidden);
   card.append(body);window.MobileNarrativeEditor?.sceneTools(card,song,scene,drawLinks);board.append(card);cardMap.set(scene.id,card);
  }
  const marker=svgEl('marker',{id:'mobile158-arrow',viewBox:'0 0 12 12',refX:10,refY:6,markerWidth:8,markerHeight:8,orient:'auto'});
  marker.append(svgEl('path',{d:'M 1 1 L 11 6 L 1 11',fill:'none',stroke:'#9ec9c7','stroke-width':1.6}));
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
    const path=svgEl('path',{d:'M'+p.x+','+p.y+' C'+c1.x+','+c1.y+' '+c2.x+','+c2.y+' '+q.x+','+q.y,fill:'none',stroke:l.color||'#8aaca8','stroke-width':2,'marker-end':'url(#mobile158-arrow)'});
    path.classList.add('mobile158-path');svg.append(path);
    if(!l.text&&!l.music)continue;
    const label=el('section','mobile157-link mobile158-transition');
    label.style.borderLeftColor=l.color||'#8aaca8';
    label.append(el('strong','mobile158-transition-title',sceneName(a)+' → '+sceneName(b)));
    if(l.text)label.append(el('p','mobile157-prose',l.text));
    if(l.music)label.append(el('p','mobile157-music',l.music));
    const estimate=Math.max(80,52+Math.ceil((String(l.text||'').length+String(l.music||'').length)/65)*20);
    const rect=transitionBox(a,b,cardMap,estimate);
    let at=rect.y;for(let i=0;i<100;i++){const hit=placed.find(z=>rect.x<z.x+z.width&&rect.x+rect.width>z.x&&at<z.y+z.height+14&&at+rect.height>z.y-14);if(!hit)break;at=hit.y+hit.height+18}
    label.style.left=rect.x+'px';label.style.top=at+'px';label.style.width=rect.width+'px';
    if(window.MobileNarrativeEditor?.ready())label.append(btn('Modifier',()=>window.MobileNarrativeEditor.linkEditor(song,null,l.id),'mobile159-edit-link'));placed.push({...rect,y:at});board.append(label);linkCards.push(label);
   }
  }
  space.append(board);view.append(space);const zoomLabel=btn('100 %',()=>readable(),'mobile157-zoom');zoomLabel.title='Taille de lecture et première scène';let zoom=1,initialized=false;
  function setZoom(z){const old=zoom;zoom=Math.max(.12,Math.min(1.7,z));const cx=(view.scrollLeft+view.clientWidth/2)/old,cy=(view.scrollTop+view.clientHeight/2)/old;space.style.width=(W*zoom)+'px';space.style.height=(H*zoom)+'px';board.style.transform='scale('+zoom+')';board.dataset.zoom=String(zoom);zoomLabel.textContent=Math.round(zoom*100)+' %';view.scrollLeft=Math.max(0,cx*zoom-view.clientWidth/2);view.scrollTop=Math.max(0,cy*zoom-view.clientHeight/2);rememberView()}
  function rememberView(){if(initialized&&view.isConnected&&!host.hidden&&view.clientWidth)views.set(song.id,{zoom,left:view.scrollLeft,top:view.scrollTop})}
  function readable(target=null){
   if(!view.clientWidth)return;
   const first=target||ordered[0],width=finite(first?.width,330),reading=Math.max(.85,Math.min(1,(view.clientWidth-24)/width));
   setZoom(reading);view.scrollLeft=Math.max(0,finite(first?.x,900)*reading-12);view.scrollTop=Math.max(0,finite(first?.y,730)*reading-16);rememberView();
  }
  function fit(){
   if(!view.clientWidth||!view.clientHeight)return;
   drawLinks();
   const all=data.scenes,loX=Math.min(...all.map(s=>finite(s.x,0))),loY=Math.min(...all.map(s=>finite(s.y,0)));
   const hiX=Math.max(...all.map(s=>finite(s.x,0)+finite(s.width,330)),...linkCards.map(c=>parseFloat(c.style.left)+parseFloat(c.style.width)));
   const hiY=Math.max(...all.map(s=>finite(s.y,0)+(cardMap.get(s.id)?.offsetHeight||190)),...linkCards.map(c=>parseFloat(c.style.top)+(c.offsetHeight||90)));
   const z=Math.max(.12,Math.min(1.15,(view.clientWidth-48)/(hiX-loX+100),(view.clientHeight-50)/(hiY-loY+110)));
   setZoom(z);view.scrollLeft=Math.max(0,(loX-48)*zoom);view.scrollTop=Math.max(0,(loY-45)*zoom);rememberView();
  }
  toolbar.append(btn('Vue synthétique',()=>changeMode(false),'mobile166-reduce'),btn('Liste',()=>{freePlan=false;render(song);activate()}),btn('−',()=>setZoom(zoom/1.2)),zoomLabel,btn('+',()=>setZoom(zoom*1.2)),btn('Tout voir',fit));
  host.append(toolbar,view);window.MobileNarrativeEditor?.mount(host,song,toolbar);
  function initView(){if(!view.isConnected||host.hidden||!view.clientWidth)return;drawLinks();if(initialized)return;initialized=true;const target=requestedFocus&&sceneMap.get(requestedFocus);requestedFocus=null;const saved=views.get(song.id);if(target){readable(target)}else if(saved){setZoom(saved.zoom);view.scrollLeft=saved.left;view.scrollTop=saved.top;rememberView()}else readable()}
  captureView=rememberView;view.addEventListener('scroll',rememberView,{passive:true});
  activate=()=>requestAnimationFrame(initView);requestAnimationFrame(initView);
 }
 return Object.freeze({render,enter(song){if(song){expanded=true;freePlan=false;requestedFocus=null;render(song);activate()}},onTabShown:()=>activate(),lyricLines,transitionBox});
})();