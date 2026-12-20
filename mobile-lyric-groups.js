'use strict';
/* Mobile 1.6.3: precise tap-to-set boundaries; no dragging, tiny handles or pointer capture. */
window.MobileLyricGroups=(()=>{
 const fields=new Set(['lyrics','lyricsRight']);
 let groupingBusy=false,activeEditor=null;
 const el=(tag,cls='',label)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(label!==undefined)a.textContent=label;return a};
 const button=(label,cls,accessible,run)=>{
  const b=el('button',cls,label);b.type='button';b.setAttribute('aria-label',accessible);b.onclick=run;return b;
 };
 const num=i=>String(i+1).padStart(2,'0');
 // All interactions are click/tap actions in logical rows, not pixel coordinates.
 // Group metadata is calculated independently of the visible text and saved by the narrative outbox.
 function makeEditor(parent,raw,options){
  const rows=LyricMargin.textRows(raw);
  const items=rows.filter(r=>r.index!==null);
  if(!items.length){const empty=el('div','lm-static-text');TextStyle.fill(empty,raw);parent.append(empty);return null}
  const shell=el('div','lm-tap-editor'),grid=el('div','lm-tap-rows'),toolbar=el('div','lm-tap-toolbar');
  toolbar.hidden=true;toolbar.setAttribute('aria-live','polite');shell.append(grid,toolbar);parent.append(shell);
  const nodes=rows.map(row=>{
   const wrap=el('div','lm-tap-row'),gutter=el('div','lm-tap-gutter'),body=el('div','lm-tap-text');
   TextStyle.fill(body,row.value);wrap.append(gutter,body);grid.append(wrap);
   if(row.index===null){wrap.classList.add('lm-tap-blank');return {row,wrap,gutter,body,hit:null}}
   const hit=button('','lm-tap-hit','Délimiter un groupe à la ligne '+(row.index+1),()=>chooseLine(row.index,true));
   gutter.append(hit);
   // After selecting an action, the entire corresponding lyric line becomes a large target.
   body.onclick=()=>{if(mode&&mode.kind!=='menu'&&!busy)chooseLine(row.index,false)};
   body.onkeydown=e=>{if(mode&&mode.kind!=='menu'&&(e.key===' '||e.key==='Enter')){e.preventDefault();chooseLine(row.index,false)}};
   return {row,wrap,gutter,body,hit};
  });
  let current=options.getRanges(),mode=null,busy=false;
  const instance={reset};
  function showMessage(label){const p=el('span','lm-tap-prompt',label);toolbar.append(p)}
  function reset(){mode=null;if(activeEditor===instance)activeEditor=null;paint()}
  function setMode(next){if(activeEditor&&activeEditor!==instance)activeEditor.reset();activeEditor=instance;mode=next;paint()}
  function action(kind,g){setMode({kind,group:g})}
  function paint(){
   const selecting=mode&&mode.kind!=='menu';shell.classList.toggle('lm-tap-selecting',!!selecting);
   shell.classList.toggle('lm-tap-saving',busy);shell.classList.toggle('lm-tap-context',!!mode||busy);
   // Compute the bar for physical rows, leaving original blank lines in place.
   let startRow=new Map(),endRow=new Map();
   for(let i=0;i<rows.length;i++)if(rows[i].index!==null){startRow.set(rows[i].index,i);endRow.set(rows[i].index,i)}
   const bars=current.map((g,i)=>({...g,i,from:startRow.get(g.start),to:endRow.get(g.end)}));
   for(const [physical,n] of nodes.entries()){
    const bar=bars.find(x=>physical>=x.from&&physical<=x.to);
    n.gutter.classList.toggle('lm-tap-bar',!!bar);
    n.gutter.classList.toggle('lm-tap-active',!!bar&&mode?.group===bar.i);
    n.wrap.classList.toggle('lm-tap-anchor',mode?.kind==='create'&&n.row.index===mode.start);
    n.wrap.classList.toggle('lm-tap-choice',!!selecting&&n.row.index!==null);
    if(!n.hit)continue;
    const i=n.row.index,first=bar?.start===i;
    n.hit.textContent=first?num(bar.i):'';
    n.hit.classList.toggle('lm-tap-number',first);
    n.hit.classList.toggle('lm-tap-point',!first);
    n.hit.disabled=busy;
    n.hit.setAttribute('aria-label',first?(selecting?'Choisir cette ligne':'Groupe '+num(bar.i)+' · options'):'Choisir la ligne '+(i+1));
    if(selecting){n.body.tabIndex=0;n.body.setAttribute('role','button');n.body.setAttribute('aria-label','Choisir la ligne '+(i+1)+': '+LyricMargin.linesOf(n.row.value)[0])}
    else{n.body.removeAttribute('tabindex');n.body.removeAttribute('role');n.body.removeAttribute('aria-label')}
   }
   toolbar.replaceChildren();toolbar.hidden=!mode&&!busy;
   if(busy){showMessage('Enregistrement du groupe…');return}
   if(!mode)return;
   if(mode.kind==='menu'){
    const g=current[mode.group];if(!g){reset();return}
    showMessage('Groupe '+num(mode.group));
    toolbar.append(
     button('Début','lm-tap-action','Modifier le début du groupe',()=>action('resize-start',mode.group)),
     button('Fin','lm-tap-action','Modifier la fin du groupe',()=>action('resize-end',mode.group)),
     button('Nouveau','lm-tap-action','Créer un nouveau groupe à partir de cette ligne',()=>setMode({kind:'create',start:g.start})),
     button('Supprimer','lm-tap-action lm-tap-danger','Supprimer le groupe sans effacer le texte',()=>void commit(LyricMargin.editRanges(current,'remove',0,0,mode.group)))
    );
   }else{
    showMessage(mode.kind==='create'?'Touche la dernière ligne du groupe.':mode.kind==='resize-start'?'Touche le nouveau début.':'Touche la nouvelle fin.');
   }
   toolbar.append(button('Annuler','lm-tap-cancel','Annuler la sélection',reset));
  }
  function chooseLine(index,fromMargin){
   if(busy)return;
   if(mode?.kind==='create'){void commit(LyricMargin.editRanges(current,'create',mode.start,index));return}
   if(mode?.kind==='resize-start'||mode?.kind==='resize-end'){void commit(LyricMargin.editRanges(current,mode.kind,index,index,mode.group));return}
   if(!fromMargin)return;
   const group=current.findIndex(g=>g.start===index);
   if(group>=0){if(mode?.kind==='menu'&&mode.group===group)reset();else setMode({kind:'menu',group});return}
   setMode({kind:'create',start:index});
  }
  async function commit(next){
   if(busy)return;
   if(JSON.stringify(next)===JSON.stringify(current)){reset();return}
   busy=true;paint();
   try{
    const okay=await options.save(next,current);
    if(okay){current=options.getRanges();mode=null;if(activeEditor===instance)activeEditor=null}
    else{const latest=options.getRanges();if(JSON.stringify(latest)!==JSON.stringify(current)){current=latest;mode=null;if(activeEditor===instance)activeEditor=null}}
   }catch(e){console.error('Groupes de paroles',e);options.onError?.(e)}
   finally{busy=false;paint()}
  }
  paint();return {reset,refresh:()=>{current=options.getRanges();paint()},getRanges:()=>current};
 }
 const previousPanel=textPanel;
 textPanel=function(song,field){
  const box=previousPanel(song,field);
  if(!fields.has(field))return box;
  box.classList.add('lm-text-panel');const pre=box.querySelector('pre');if(!pre)return box;
  const raw=visibleText(song,field),side=field==='lyrics'?'left':'right';
  const wrap=el('div','lm-tap-wrap');pre.replaceWith(wrap);
  const api=window.MobileNarrativeEditor;
  if(!api){TextStyle.fill(wrap,raw);return box}
  const latest=()=>state.songs.find(x=>x.id===song.id)||song;
  const getRanges=()=>{const n=api.ensure(latest());return LyricMargin.ranges(raw,n.lineRefs[side],n.lyricGroups?.[side])};
  makeEditor(wrap,raw,{
   getRanges,
   save:async(rs,before)=>{
    const target=latest();
    if(groupingBusy||!api.ready()||visibleText(target,field)!==raw){status('Le texte a changé ou un groupe est en cours d’enregistrement. Réessaie.');return false}
    groupingBusy=true;
    try{
     const n=api.ensure(target),baseline=LyricMargin.ranges(raw,n.lineRefs[side],n.lyricGroups?.[side]);
     if(JSON.stringify(baseline)!==JSON.stringify(before)){status('Les groupes ont changé pendant la synchronisation. Réessaie.');return false}
     const groupBase=LyricMargin.storeRanges(n.lineRefs[side],baseline);
     n.lyricGroups={...(n.lyricGroups||{}),[side]:LyricMargin.storeRanges(n.lineRefs[side],rs)};
     const ok=await api.save(target,n,{groupSide:side,groupBase});
     if(ok)window.MobileNarrative?.render(target);
     return ok;
    }finally{groupingBusy=false}
   },
   onError:()=>status('Groupe non enregistré · paroles intactes')
  });
  return box;
 };
 return Object.freeze({structure:LyricMargin.structure,makeEditor});
})();
