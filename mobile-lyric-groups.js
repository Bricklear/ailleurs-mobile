'use strict';
/* ailleurs. Mobile 1.6.0 — groupes de paroles.
   Aucun texte existant n'est transformé lors de l'ouverture.
   Une réorganisation explicite déplace les passages et leurs styles sans les recopier. */
window.MobileLyricGroups=(()=>{
 const fields=new Set(['lyrics','lyricsRight']);
 const el=(tag,cls='',text)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text!==undefined)a.textContent=String(text);return a};
 const plain=raw=>TextStyle.plain(raw);
 function structure(raw){
  const source=String(raw??''),text=plain(source),parts=[],separators=[];
  const re=/\r?\n[ \t]*\r?\n+/g;let pos=0,match;
  while((match=re.exec(text))!==null){
   parts.push({start:pos,end:match.index,value:TextStyle.slice(source,pos,match.index)});
   separators.push(TextStyle.slice(source,match.index,re.lastIndex));
   pos=re.lastIndex;
  }
  parts.push({start:pos,end:text.length,value:TextStyle.slice(source,pos)});
  const visible=parts.map((p,i)=>({...p,slot:i,plain:plain(p.value)})).filter(p=>p.plain.trim()!=='');
  return {source,parts,separators,visible,originalPlain:text};
 }
 function swap(source,from,to){
  const st=structure(source),a=st.visible[from]?.slot,b=st.visible[to]?.slot;
  if(a===undefined||b===undefined||a===b)return source;
  const reordered=st.parts.map(p=>p.value);
  [reordered[a],reordered[b]]=[reordered[b],reordered[a]];
  const runs=[];
  for(let i=0;i<reordered.length;i++){
   runs.push(...TextStyle.decode(reordered[i]));
   if(i<st.separators.length)runs.push(...TextStyle.decode(st.separators[i]));
  }
  const next=TextStyle.encode(runs);
  // Assertion de conservation : tous les caractères (y compris les styles) restent
  // présents, et seuls les passages explicitement déplacés changent de position.
  const before=st.visible.map(p=>p.value),after=structure(next).visible.map(p=>p.value);
  if(before.length!==after.length||before.some(v=>!after.includes(v)))throw Error('Conservation des paroles non vérifiée');
  return next;
 }
 function textGroups(source){
  return structure(source).visible.map((p,i)=>({index:i+1,value:p.value,text:p.plain}));
 }
 function presentPreview(parent,raw,options={}){
  const st=structure(raw),groups=st.visible;
  parent.replaceChildren();
  if(!groups.length){parent.append(el('p','mobile160-empty','Aucune parole dans cette colonne.'));return}
  for(let i=0;i<groups.length;i++){
   const group=groups[i],card=el('section','mobile160-group'),header=el('div','mobile160-group-head');
   header.append(el('strong','', 'Groupe '+(i+1)));
   const count=group.plain.split(/\r?\n/).filter(t=>t.trim()).length;
   header.append(el('small','',count+' ligne'+(count>1?'s':'')));
   if(options.move){
    const controls=el('div','mobile160-group-actions');
    const up=el('button','','↑'),down=el('button','','↓');
    for(const b of [up,down])b.type='button';
    up.disabled=i===0;down.disabled=i===groups.length-1;
    up.setAttribute('aria-label','Déplacer le groupe '+(i+1)+' vers le haut');
    down.setAttribute('aria-label','Déplacer le groupe '+(i+1)+' vers le bas');
    up.onclick=()=>options.move(i,i-1);down.onclick=()=>options.move(i,i+1);
    controls.append(up,down);header.append(controls);
   }
   card.append(header);
   const preview=el('div','mobile160-group-text');
   const block=el('p');TextStyle.fill(block,group.value);preview.append(block);card.append(preview);parent.append(card);
  }
 }
 function renderReadOnly(box,raw){
  const old=box.querySelector('pre');if(!old)return box;
  const view=el('div','mobile160-readonly');
  presentPreview(view,raw);old.replaceWith(view);
  return box;
 }
 function insertSeparator(editor,message){
  const sel=document.getSelection();
  if(!sel||!sel.rangeCount||!editor.contains(sel.anchorNode)){
   message.textContent='Place le curseur entre deux passages, puis utilise « Séparer ici ».';
   editor.focus();return false;
  }
  const ok=TextStyle.insertPlain(editor,'\n\n');
  if(!ok){message.textContent='Impossible de créer un groupe à cet endroit.';return false}
  editor.dispatchEvent(new Event('input',{bubbles:true}));
  message.textContent='Le nouveau groupe sera enregistré avec les paroles.';
  return true;
 }
 function editorControls(field){
  const dialog=document.getElementById('textDialog'),editor=document.getElementById('textValue');
  if(!dialog||!editor)return;
  dialog.querySelector('.mobile160-groups-panel')?.remove();
  if(!fields.has(field))return;
  const wrap=el('section','mobile160-groups-panel');
  wrap.append(el('h3','','Organiser les paroles pour le scénario'));
  wrap.append(el('p','mobile160-help','Une ligne vide sépare deux groupes. Les paroles restent dans leur chanson ; les scènes y font référence.'));
  const toolbar=el('div','mobile160-tools'),split=el('button','mobile160-split','+ Séparer ici');
  split.type='button';split.setAttribute('aria-label','Créer un groupe à la position du curseur');
  const msg=el('small','mobile160-status','Place le curseur entre deux passages pour créer un groupe.');
  split.addEventListener('pointerdown',e=>e.preventDefault());
  split.addEventListener('mousedown',e=>e.preventDefault());
  split.onclick=()=>insertSeparator(editor,msg);toolbar.append(split);
  const preview=el('div','mobile160-edit-preview');
  function paint(){
   try{presentPreview(preview,editor.value,{move:(from,to)=>{
    const original=editor.value,next=swap(original,from,to);
    if(next===original)return;
    editor.value=next;
    editor.dispatchEvent(new Event('input',{bubbles:true}));
    msg.textContent='Groupe déplacé. Enregistre pour conserver la nouvelle disposition.';
   }})}catch(e){msg.textContent='Impossible de préparer les groupes : '+e.message}
  }
  wrap.append(toolbar,msg,preview);
  editor.after(wrap);editor.addEventListener('input',paint,{signal:dialogSignal()});paint();
 }
 let oldController=null;
 function dialogSignal(){
  oldController?.abort();oldController=new AbortController();return oldController.signal;
 }
 const previousPanel=textPanel;
 textPanel=function(song,field){
  const box=previousPanel(song,field);
  if(fields.has(field))renderReadOnly(box,visibleText(song,field));
  return box;
 };
 const previousOpen=openTextEditor;
 openTextEditor=function(song,field){
  previousOpen(song,field);
  if(document.getElementById('textDialog')?.open)editorControls(field);
 };
 return Object.freeze({structure,swap,textGroups,renderReadOnly});
})();