/* Guitare -> piano. Read-only projections of the actual fingered pitches. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PianoTools=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const tuning=[40,45,50,55,59,64],names=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
 const mod=n=>(n%12+12)%12,uniq=arr=>[...new Set(arr)].sort((a,b)=>a-b),pitchClasses=arr=>uniq(arr.map(mod));
 function noteName(n){return names[mod(n)]+(Math.floor(n/12)-1)}
 function exact(c,capo=0){
  if(!Number.isInteger(capo)||capo<0||capo>12||!Array.isArray(c?.frets)||c.frets.length!==6||!c.frets.every(f=>Number.isInteger(f)&&f>=-1&&f<=24-capo))throw Error('Doigté ou capodastre invalide.');
  const played=c.frets.flatMap((f,i)=>f<0?[]:[tuning[i]+f+capo]),notes=uniq(played);
  return {notes,left:[],right:[],doubled:played.length-notes.length,bass:notes.length?mod(notes[0]):null,pcs:pitchClasses(notes)};
 }
 function positions(pcs,bass,style='adapted',limit=3){
  pcs=uniq(pcs);if(!pcs.length||!pcs.includes(bass)||pcs.some(p=>!Number.isInteger(p)||p<0||p>11))return [];
  const all=[],seen=new Set(),aim={adapted:63,jazz:64,bossa:62,funk:67}[style]||63;
  for(let b=36;b<=51;b++){if(mod(b)!==bass)continue;
   const leftOptions=[[b]];
   for(let f=b+3;f<=b+12;f++)if(pcs.includes(mod(f))&&(f<=59))leftOptions.push([b,f]);
   for(const left of leftOptions){
    const covered=new Set(left.map(mod)),remaining=pcs.filter(p=>!covered.has(p));
    const groups=[remaining.length?remaining:[bass]];
    if(remaining.length>0&&remaining.length<5)groups.push(uniq([...remaining,bass]));
    for(const group of groups){if(group.length>5)continue;
     for(let start=Math.max(50,left.at(-1)+3);start<=71;start++){
      const right=group.map(p=>start+mod(p-mod(start))).sort((a,b)=>a-b);
      if(right.at(-1)>82||right[0]<=left.at(-1)+2||right.at(-1)-right[0]>11)continue;
      const notes=uniq([...left,...right]),id=left.join(',')+'|'+right.join(',');if(seen.has(id))continue;seen.add(id);
      const span=right.at(-1)-right[0],center=right.reduce((x,y)=>x+y,0)/right.length,voices=right.length;
      let score=Math.abs(b-43)*.45+Math.abs(center-aim)*.47+span*.23+Math.max(0,voices-4)*1.5+Math.abs(voices-3)*.65+(left.length-1)*.5;
      if(style==='bossa')score+=left.length===2&&[7,12].includes(left[1]-b)?-2.7:left.length===2?.8:1.9;
      if(style==='funk')score+=span*.31+(left.length-1)*2.1+Math.abs(voices-3.5)*.8;
      if(style==='jazz')score+=Math.abs(span-8)*.21+(left.length-1)*.25+Math.abs(voices-4)*.7;
      all.push({left,right,notes,bass,pcs,score,doubled:0});
     }
    }
   }
  }
  all.sort((a,b)=>a.score-b.score||a.notes.length-b.notes.length||a.notes.join(',').localeCompare(b.notes.join(',')));
  // Show different right-hand formations, rather than five near-identical octave copies.
  const selected=[],patterns=new Set();
  for(const item of all){const p=item.right.map(n=>n-item.right[0]).join(',')+'|'+mod(item.right[0]);if(patterns.has(p))continue;patterns.add(p);selected.push(item);if(selected.length>=limit)break}
  if(selected.length<limit)for(const item of all){if(selected.includes(item))continue;selected.push(item);if(selected.length>=limit)break}
  return selected;
 }
 function voicings(c,capo=0,mode='exact'){const source=exact(c,capo);return mode==='exact'?[source]:!source.notes.length?[source]:positions(source.pcs,source.bass,mode)}
 function samePCS(a,b){return a.length===b.length&&a.every(p=>b.includes(p))}
 function variations(label,source,mode,mt){
  if(!['jazz','bossa','funk'].includes(mode)||!mt||!source.notes.length)return [];
  const info=mt.explorerChordInfo(label);if(!info||!samePCS(info.pcs,source.pcs)||(info.bass!==null&&info.bass!==source.bass))return [];
  // A named variation must not silently substitute for the played notes. Offer it separately.
  let actualLabel=info.label;
  if(info.bass===null&&source.bass!==info.root)actualLabel+='/'+names[source.bass].replace('♯','#').replace('♭','b');
  return mt.explorerVariants(actualLabel,mode).map(v=>{
   const target=mt.explorerChordInfo(v.label);if(!target||!target.pcs.includes(source.bass))return null;
   const shapes=positions(target.pcs,source.bass,mode);
   return shapes.length?{label:v.label,added:target.pcs.filter(p=>!source.pcs.includes(p)),removed:source.pcs.filter(p=>!target.pcs.includes(p)),shapes}:null;
  }).filter(Boolean);
 }
 const whitePC=[0,2,4,5,7,9,11];
 function keyboard(shape){
  if(!shape?.notes?.length)return '<div class="pianoEmpty">Aucune note jouée</div>';
  const notes=shape.notes,lo=Math.floor(notes[0]/12)*12,hi=Math.floor(notes.at(-1)/12)*12+11,active=new Set(notes),left=new Set(shape.left||[]);
  const whites=[],blacks=[];for(let n=lo;n<=hi;n++){if(whitePC.includes(mod(n)))whites.push(n);else blacks.push(n)}
  const w=whites.length*20,fill=n=>active.has(n)?left.has(n)?'#efb16b':'#64c9bf':whitePC.includes(mod(n))?'#e7edf0':'#182733',where=n=>whites.indexOf(n)*20;
  let out='<svg xmlns="http://www.w3.org/2000/svg" class="pianoKeyboard" viewBox="0 0 '+w+' 110" role="img" aria-label="Clavier piano">';
  for(const n of whites){out+='<rect x="'+(where(n)+.5)+'" y=".5" width="19" height="96" rx="1.5" fill="'+fill(n)+'" stroke="#607983" stroke-width=".65"/>'}
  for(const n of blacks){const xp=where(n-1)+14;out+='<rect x="'+xp+'" y="0" width="12" height="62" rx="1.5" fill="'+fill(n)+'" stroke="#182733" stroke-width=".6"/>'}
  for(const n of whites.filter(p=>mod(p)===0))out+='<text x="'+(where(n)+10)+'" y="106" text-anchor="middle" fill="#9ab4be" font-size="8">'+noteName(n)+'</text>';
  for(const n of notes){const black=!whitePC.includes(mod(n)),x=black?where(n-1)+20:where(n)+10,y=black?54:87;out+='<circle cx="'+x+'" cy="'+y+'" r="2.8" fill="#12323b"/>'}
  return out+'</svg>';
 }
 function tempo(value){const n=Number(value);return Number.isFinite(n)&&n>=20&&n<=400?n:120}
 function midi(chords,bpm=120,beats=4){
  if(!Array.isArray(chords)||!chords.length||!chords.some(x=>x.length)||!Number.isInteger(beats)||beats<1||beats>16)throw Error('Aucun accord à exporter ou durée incorrecte.');
  const ppq=480,us=Math.round(60000000/tempo(bpm));let track=[0,255,81,3,(us>>16)&255,(us>>8)&255,us&255,0,192,0],rest=0;
  function vlq(n){if(!Number.isSafeInteger(n)||n<0||n>0x0fffffff)throw Error('Séquence trop longue.');let arr=[n&127];while(n>>=7)arr.unshift((n&127)|128);return arr}
  function event(delta,...bytes){track.push(...vlq(delta),...bytes)}
  for(const chord of chords){
   if(!Array.isArray(chord)||!chord.every(n=>Number.isInteger(n)&&n>=0&&n<=127))throw Error('Note MIDI invalide.');
   const notes=uniq(chord);if(!notes.length){rest+=beats*ppq;continue}
   notes.forEach((n,i)=>event(i?0:rest,144,n,78));rest=0;
   notes.forEach((n,i)=>event(i?0:beats*ppq,128,n,0));
  }
  event(rest,255,47,0);
  const len=track.length;return new Uint8Array([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,(len>>>24)&255,(len>>>16)&255,(len>>>8)&255,len&255,...track]);
 }
 function sequence(p,capo,mode){return (p.chords||[]).map((c,i)=>{try{return voicings(c,capo,mode)[0].notes}catch(e){throw Error('Accord '+(i+1)+' : '+e.message)}})}
 return {exact,positions,voicings,variations,noteName,pitchClasses,keyboard,tempo,midi,sequence};
});
/* Shared UI. Projection and choices live outside song data. */
(function(){
 if(typeof window==='undefined'||typeof document==='undefined')return;
 const pt=window.PianoTools, modes=[['exact','Identique'],['adapted','Adapté'],['jazz','Jazz'],['bossa','Bossa'],['funk','Funk']];
 let instrument='guitar',mode='exact',beats=4,preview=null,voiceToken=0;
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
 const btn=(text,action,cls)=>{const n=el('button',cls,text);n.type='button';n.onclick=action;return n};
 const option=(value,text)=>{const n=el('option','',text);n.value=String(value);return n};
 function selectMode(value,changed){const s=el('select');s.setAttribute('aria-label','Position au piano');for(const [id,label] of modes)s.append(option(id,label));s.value=value;s.onchange=()=>changed(s.value);return s}
 function numberOfBeats(value,changed){const s=el('select');s.setAttribute('aria-label','Temps par accord');for(const n of [1,2,3,4,8])s.append(option(n,n+' temps / accord'));s.value=String(value);s.onchange=()=>changed(Number(s.value));return s}
 function mountToolbar(host,{song,onChange}){
  if(!host)return;host.replaceChildren();
  const bar=el('div','pianoToolbar'),toggle=el('div','pianoSwitch');
  for(const [id,label] of [['guitar','Guitare'],['piano','Piano']]){const b=btn(label,()=>{if(instrument===id)return;instrument=id;stopPreview();onChange()});b.classList.toggle('active',instrument===id);b.setAttribute('aria-pressed',String(instrument===id));toggle.append(b)}
  bar.append(toggle);
  if(instrument==='piano'){
   bar.append(selectMode(mode,n=>{mode=n;stopPreview();onChange()}),numberOfBeats(beats,n=>{beats=n;onChange()}));
   bar.append(el('small','pianoTempo',pt.tempo(song?.bpm)+' BPM · export MIDI'));
   if(mode!=='exact'){const hands=el('span','pianoHands');hands.append(el('span','pianoLH','Main gauche'),el('span','pianoRH','Main droite'));bar.append(hands)}
  }
  host.append(bar);
 }
 function setInstrument(id){instrument=id==='piano'?'piano':'guitar'}
 function isPiano(){return instrument==='piano'}
 function spanNotes(shape){return shape.notes.map(pt.noteName).join(' · ')}
 function labelMismatch(label,source){
  const info=window.MusicTools?.explorerChordInfo(label);
  return !!info&&(!source.pcs.length||info.pcs.length!==source.pcs.length||info.pcs.some(p=>!source.pcs.includes(p))||(info.bass!==null&&info.bass!==source.bass));
 }
 function previewCard(host,c,capo,label){
  host.classList.add('pianoChordCard');
  host.append(el('strong','pianoChordName',label));
  try{
   const chosen=pt.voicings(c,capo,mode)[0];const pic=el('div','pianoCardKeyboard');pic.innerHTML=pt.keyboard(chosen);host.append(pic,el('small','pianoNotes',spanNotes(chosen)||'Aucune note'));if(labelMismatch(label,pt.exact(c,capo)))host.append(el('small','pianoMismatch','Notes du doigté réel'));host.append(el('small','pianoCardHint','Voir / écouter'));
  }catch(e){host.append(el('small','pianoNotes',e.message))}
 }
 function stopPreview(){voiceToken++;if(!preview)return;const {ctx,master,nodes}=preview;try{master.gain.cancelScheduledValues(ctx.currentTime);master.gain.setTargetAtTime(0,ctx.currentTime,.015);for(const n of nodes)try{n.stop(ctx.currentTime+.08)}catch{}}catch{}preview=null}
 let audioContext;
 async function listen(notes){
  if(!notes.length)return;stopPreview();const token=voiceToken;
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error('Lecture audio non disponible.');
  audioContext=audioContext||new AC();await audioContext.resume();if(token!==voiceToken)return;
  const ctx=audioContext,t=ctx.currentTime+.015,master=ctx.createGain(),nodes=[];master.gain.setValueAtTime(.32/Math.sqrt(notes.length),t);master.connect(ctx.destination);
  for(const note of notes){const f=440*2**((note-69)/12);for(const [multiple,level] of [[1,1],[2,.20],[3,.08]]){
   const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.value=f*multiple;gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(.25*level,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+1.55);osc.connect(gain);gain.connect(master);osc.start(t);osc.stop(t+1.6);nodes.push(osc);
  }}
  preview={ctx,master,nodes};setTimeout(()=>{if(preview?.master===master)preview=null;try{master.disconnect()}catch{}},1800);
 }
 function safeName(s){return String(s||'Accord').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').trim().slice(0,100)||'Accord'}
 function download(blob,name,writer){
  if(writer){writer(blob,name);return}
  const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 function exportMIDI(chords,song,partName,filename,duration,writer){
  const bytes=pt.midi(chords,pt.tempo(song?.bpm),duration);
  download(new Blob([bytes],{type:'audio/midi'}),safeName(song?.name)+' - '+safeName(partName)+' - '+safeName(filename)+'.mid',writer);
 }
 function exportSequence(song,p,capo,writer){try{exportMIDI(pt.sequence(p,capo,mode),song,p.name,'Piano '+modes.find(x=>x[0]===mode)[1],beats,writer)}catch(e){alert(e.message)}}
 function openChord({song,part,chord,capo,label,writer}){
  const previous=document.querySelector('.pianoDialog');if(previous?.open)previous.close();
  const dlg=el('dialog','pianoDialog');dlg.setAttribute('aria-label','Accord au piano');
  const top=el('div','pianoDialogTop'),heading=el('h2','',label),close=btn('Fermer',()=>dlg.close());top.append(heading,close);
  const form=el('div','pianoDialogControls'),source=el('div','pianoOriginal'),colors=el('div','pianoColors'),positions=el('div','pianoPositions'),message=el('p','pianoMessage');
  let chosenMode=mode,chosenVariant='',duration=beats,original;
  const selector=selectMode(chosenMode,v=>{chosenMode=v;chosenVariant='';stopPreview();render()});
  form.append(selector,numberOfBeats(duration,n=>{duration=n}));
  function positionCard(title,shape,actualLabel,kind){
   const card=el('div','pianoPosition');card.append(el('strong','',title));
   const pic=el('div','pianoPositionKeyboard');pic.innerHTML=pt.keyboard(shape);card.append(pic,el('small','pianoNotes',spanNotes(shape)||'Aucune note'));
   if(shape.left?.length){const hands=el('div','pianoHands');hands.append(el('span','pianoLH','MG · '+shape.left.map(pt.noteName).join(' ')),el('span','pianoRH','MD · '+shape.right.map(pt.noteName).join(' ')));card.append(hands)}
   const actions=el('div','pianoPositionActions'),play=btn('▶ Écouter',async()=>{try{await listen(shape.notes)}catch(e){message.textContent=e.message}}),save=btn('MIDI',()=>{try{exportMIDI([shape.notes],song,part.name,actualLabel+' '+kind,duration,writer)}catch(e){message.textContent=e.message}});
   play.disabled=save.disabled=!shape.notes.length;actions.append(play,save);card.append(actions);return card;
  }
  function render(){
   colors.replaceChildren();positions.replaceChildren();source.replaceChildren();message.textContent='';
   try{original=pt.exact(chord,capo)}catch(e){message.textContent=e.message;return}
   source.append(positionCard('Doigté guitare · notes exactes',original,label,'Exact'));if(labelMismatch(label,original))source.append(el('small','pianoMismatch','Le nom de la grille diffère des notes réellement frettées : le piano suit le doigté.'));
   if(original.doubled)source.append(el('small','pianoMessage','Les cordes jouant la même note utilisent une seule touche au piano.'));
   if(chosenMode==='exact')return;
   const v=pt.variations(label,original,chosenMode,window.MusicTools);
   if(v.length){colors.append(el('small','pianoMessage','Variantes harmoniques (facultatives)'));const row=el('div','pianoColorButtons');
    for(const item of [{label:'Mêmes notes',key:''},...v.map(i=>({...i,key:i.label}))]){const b=btn(item.label,()=>{chosenVariant=item.key;stopPreview();render()});b.classList.toggle('active',chosenVariant===item.key);b.setAttribute('aria-pressed',String(chosenVariant===item.key));row.append(b)}colors.append(row);
   }
   const selected=v.find(x=>x.label===chosenVariant),shapes=selected?selected.shapes:pt.voicings(chord,capo,chosenMode);
   if(selected)colors.append(el('small','pianoMessage',[selected.added.length?'Ajout : '+selected.added.map(n=>pt.noteName(n+60).replace(/-?\d+$/,'')).join(', '):'',selected.removed.length?'Retrait : '+selected.removed.map(n=>pt.noteName(n+60).replace(/-?\d+$/,'')).join(', '):''].filter(Boolean).join(' · ')));
   if(!shapes[0]?.notes.length){message.textContent='Aucune position disponible.';return}
   shapes.forEach((shape,i)=>positions.append(positionCard((selected?.label||'Position')+' '+(i+1),shape,selected?.label||label,modes.find(x=>x[0]===chosenMode)[1])));
  }
  dlg.append(top,form,source,colors,positions,message);dlg.addEventListener('close',()=>{stopPreview();dlg.remove()},{once:true});dlg.addEventListener('keydown',e=>{if(e.key!=='Escape')e.stopPropagation()});
  document.body.append(dlg);dlg.showModal();render();
 }
 window.PianoUI={mountToolbar,isPiano,setInstrument,previewCard,openChord,exportSequence,stopPreview};
})();
