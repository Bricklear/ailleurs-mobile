'use strict';
/* ailleurs. Mobile 1.5.9 — édition tactile du scénario, propositions Drive non destructives. */
window.MobileNarrativeEditor=(()=>{
 const key='mobile-narrative-edits-v1',format='ailleurs-mobile-narrative-edit-v1',type='mobile-narrative-edit-v1';
 const palette=StoryLayout.palette.map(([,hex])=>hex);
 let edits=[],ready=false,persistChain=Promise.resolve(),transferBusy=false;
 const clone=x=>x==null?null:JSON.parse(JSON.stringify(x));
 const el=(tag,cls='',text)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text!==undefined)a.textContent=String(text);return a};
 const btn=(name,fn,cls='mobile159-btn')=>{const b=el('button',cls,name);b.type='button';b.onclick=fn;return b};
 const rand=()=>crypto.randomUUID();

 // Même stratégie que NarrativeCore du Mac : ancrer d'abord les lignes inchangées
 // (sous-séquence commune), puis garder les ID des lignes simplement corrigées.
 // Ne jamais créer un ID à partir du seul numéro de ligne.
 function reconcile(existing,fresh){
  const old=(Array.isArray(existing)?existing:[]).filter(r=>r&&typeof r.id==='string'&&typeof r.text==='string');
  const N=old.length,M=fresh.length,matched=[];
  if(N*M<=40000){
   const dp=Array.from({length:N+1},()=>new Uint16Array(M+1));
   for(let i=N-1;i>=0;i--)for(let j=M-1;j>=0;j--)
    dp[i][j]=old[i].text===fresh[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
   let i=0,j=0;
   while(i<N&&j<M){if(old[i].text===fresh[j]){matched.push([i,j]);i++;j++}
    else if(dp[i+1][j]>=dp[i][j+1])i++;else j++}
  }
  const out=Array(M).fill(null),anchors=[[-1,-1],...matched,[N,M]];
  for(const [oi,nj] of matched)out[nj]={id:old[oi].id,text:fresh[nj]};
  const used=new Set(matched.map(([i])=>i));
  // Une ligne déplacée conserve son identifiant, même lorsque son groupe change de place.
  for(let j=0;j<M;j++){
   if(out[j])continue;let best=-1,distance=Infinity;
   for(let i=0;i<N;i++)if(!used.has(i)&&old[i].text===fresh[j]){
    const d=Math.abs(i-j);if(d<distance){distance=d;best=i}
   }
   if(best>=0){out[j]={id:old[best].id,text:fresh[j]};used.add(best)}
  }
  for(let k=1;k<anchors.length;k++){
   const [oldStart,newStart]=anchors[k-1],[oldEnd,newEnd]=anchors[k];
   let oi=oldStart+1,nj=newStart+1;
   while(oi<oldEnd&&nj<newEnd){if(!out[nj]&&!used.has(oi)){out[nj]={id:old[oi].id,text:fresh[nj]};used.add(oi)}oi++;nj++}
  }
  return out.map((line,i)=>line||{id:rand(),text:fresh[i]});
 }
 const current=s=>edits.filter(p=>p.song===s.id&&!(s.mobileNarrativeReceipts||[]).includes(p.id)&&!(state.mobileNarrativeReceipts||[]).includes(p.id)).at(-1);
 const visible=s=>current(s)?.next||s.narrative||null;
 const pending=s=>edits.filter(p=>p.song===s.id&&!(state.mobileNarrativeReceipts||[]).includes(p.id));
 function ensure(s){
  const n=clone(visible(s))||{version:1,nextNumber:1,scenes:[],links:[],lineRefs:{left:[],right:[]}};
  if(!Array.isArray(n.scenes))n.scenes=[];if(!Array.isArray(n.links))n.links=[];
  if(!Number.isSafeInteger(n.nextNumber)||n.nextNumber<1)n.nextNumber=1;
  if(!n.lineRefs||typeof n.lineRefs!=='object')n.lineRefs={left:[],right:[]};
  for(const [side,key] of [['left','lyrics'],['right','lyricsRight']]){
   const lines=String(typeof TextStyle!=='undefined'&&typeof TextStyle.plain==='function'?TextStyle.plain(typeof visibleText==='function'?visibleText(s,key):s[key]||''):(typeof visibleText==='function'?visibleText(s,key):s[key]||'')).replace(/\r\n?/g,'\n').split('\n').map(t=>t.trim()).filter(Boolean);
   const refs=Array.isArray(n.lineRefs[side])?n.lineRefs[side]:[];
   let mapped=refs;
   // Pending reorder proposals carry the exact permutation; identical refrains keep their own IDs.
   const relevant=pendingText().filter(p=>p.song===s.id&&p.field===key);
   const novel=current(s)?relevant.filter(p=>p.created>current(s).created):relevant;
   if(novel.length&&!Array.isArray(n.lyricGroups?.[side])){
    const oldRaw=novel[0].base;mapped=reconcile(mapped,LyricMargin.linesOf(oldRaw));
    n.lyricGroups={...(n.lyricGroups||{}),[side]:LyricMargin.storeRanges(mapped,LyricMargin.ranges(oldRaw,mapped))};
   }
   if(relevant.length&&!current(s)){
    for(const p of relevant){
     const precise=LyricMargin.refsForOrder(mapped,p.base,p.text,p.lineOrder);
     mapped=precise||reconcile(mapped,LyricMargin.linesOf(p.text));
    }
   }else if(relevant.length&&current(s)){
    // Only the pending text edits newer than the last narrative proposal can change its line refs.
    for(const p of relevant.filter(p=>p.created>current(s).created)){
     const precise=LyricMargin.refsForOrder(mapped,p.base,p.text,p.lineOrder);
     mapped=precise||reconcile(mapped,LyricMargin.linesOf(p.text));
    }
   }
   n.lineRefs[side]=reconcile(mapped,lines);
  }
  return n;
 }
 function groups(s,n){
  const out=[];
  for(const [side,key] of [['left','lyrics'],['right','lyricsRight']]){
   const refs=n.lineRefs[side],rs=LyricMargin.ranges(visibleText(s,key),refs,n.lyricGroups?.[side]);
   for(const [i,r] of rs.entries()){const rows=refs.slice(r.start,r.end+1);if(rows.length)out.push({id:rows[0].id,side,index:i+1,rows})}
  }return out;
 }
 function check(n){
  if(!n||!LyricMargin.validGroups(n.lyricGroups)||n.version!==1||!Array.isArray(n.scenes)||!Array.isArray(n.links)||n.scenes.length>3000||n.links.length>10000||!n.lineRefs)return false;
  const ids=new Set();
  for(const s of n.scenes){if(!s||typeof s.id!=='string'||ids.has(s.id)||typeof s.title!=='string'||typeof s.narrative!=='string'||typeof s.music!=='string'||!Number.isFinite(s.x)||!Number.isFinite(s.y)||!Number.isFinite(s.width)||s.width<200||s.width>900||!Array.isArray(s.lyricRefs))return false;ids.add(s.id)}
  return StoryLayout.valid(n)&&n.links.every(l=>l&&ids.has(l.from)&&ids.has(l.to)&&l.from!==l.to&&typeof l.text==='string'&&typeof l.music==='string')&&['left','right'].every(x=>Array.isArray(n.lineRefs[x]));
 }
 async function save(s,n,options={}){
  if(!ready){alert('Stockage local du scénario en cours de chargement.');return false}
  if(!check(n)){alert('Scénario invalide : modification annulée.');return false}
  const last=current(s),p={format,id:rand(),song:s.id,base:clone(last?last.next:s.narrative||null),next:clone(n),after:last?.id||null,created:new Date().toISOString(),sent:false};
  if(['left','right'].includes(options.groupSide)){p.groupSide=options.groupSide;p.groupBase=clone(options.groupBase)}
  const old=edits;edits=[...edits,p];
  try{persistChain=persistChain.catch(()=>{}).then(()=>write(key,edits));await persistChain}
  catch(e){edits=old;alert('Scénario non sauvegardé : '+(e.message||e));return false}
  status('Scénario enregistré sur cet appareil · à synchroniser avec le Mac');
  if((driveAccess||driveSession)&&!driveBusy&&navigator.onLine)void autoDrive();
  return true;
 }
 function redraw(s){window.MobileNarrative?.render(s);window.MobileNarrative?.onTabShown?.()}
 function dialog(title,build){
  const d=el('dialog','mobile150-dialog mobile159-dialog'),form=el('form','mobile159-form');
  const h=el('h3','',title);form.append(h);form.onsubmit=e=>e.preventDefault();const finish=()=>d.close();
  const close=btn('Annuler',finish);const actions=el('div','mobile159-form-buttons');actions.append(close);
  build(form,actions,finish);
  form.append(actions);d.append(form);d.onclose=()=>d.remove();document.body.append(d);d.showModal();return d;
 }
 function field(parent,label,init='',rows=0){
  const wrap=el('label','mobile159-field'),name=el('span','',label),input=el(rows?'textarea':'input');
  if(rows)input.rows=rows;input.value=String(init||'');wrap.append(name,input);parent.append(wrap);return input;
 }
 function partChoice(parent,s,selected){
  const label=el('label','mobile159-field'),select=el('select');label.append(el('span','','Séquence d’accords'));
  for(const [id,title] of [['','Aucune séquence'],...(s.parts||[]).map(p=>[p.id,p.name])]){const opt=el('option','',title);opt.value=id;select.append(opt)}select.value=selected||'';label.append(select);parent.append(label);return select;
 }
 function colorChoice(parent,value){
  const label=el('label','mobile159-field'),input=el('input');input.type='color';input.value=/^#[0-9a-f]{6}$/i.test(value||'')?value:'#b4c6bf';label.append(el('span','','Couleur'),input);parent.append(label);return input;
 }
 function sceneColorChoice(parent,value){
  const result={value:/^#[0-9a-f]{6}$/i.test(value||'')?value:'#4b5e63'},label=el('div','mobile159-field'),row=el('div','mobileScenePalette');
  label.append(el('span','','Couleur'),row);parent.append(label);
  const choices=[...StoryLayout.palette];if(!choices.some(([,hex])=>hex===result.value))choices.unshift(['Couleur actuelle',result.value]);
  for(const [name,hex] of choices){const b=btn('',()=>{result.value=hex;for(const choice of row.children)choice.setAttribute('aria-pressed',String(choice.dataset.color===hex))},'mobileSceneSwatch');b.dataset.color=hex;b.style.background=StoryLayout.sceneColor(hex);b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',String(result.value===hex));row.append(b)}
  return result;
 }
 function lyricChoice(parent,s,n,selected){
  let keys=[...(selected||[])];
  const columns=[{label:'Gauche',raw:visibleText(s,'lyrics'),refs:n.lineRefs.left},{label:'Droite',raw:visibleText(s,'lyricsRight'),refs:n.lineRefs.right}];
  const host=el('section','mobile159-lyrics lp-summary'),label=el('strong','','Paroles associées');
  const open=btn('Associer des paroles',()=>{
   const d=dialog('Associer des paroles',(form,actions,finish)=>{
    const box=el('div','lm-picker');form.append(box);
    const get=LyricMargin.picker(box,columns,keys);
    actions.append(btn('Valider',()=>{keys=get();refresh();finish()},'mobile159-primary'));
   });
   d.classList.add('lp-scene-dialog');
  });
  function refresh(){label.textContent=keys.length?keys.length+' ligne'+(keys.length===1?'':'s')+' associée'+(keys.length===1?'':'s'):'Paroles associées';open.textContent=keys.length?'Modifier les paroles associées':'Associer des paroles'}
  refresh();host.append(label,open);parent.append(host);return ()=>keys.slice();
 }
 function editScene(s,id){
  const n=ensure(s),sc=n.scenes.find(x=>x.id===id);if(!sc)return;
  dialog('Modifier '+StoryLayout.title(n,sc),(form,actions,finish)=>{
   const title=field(form,'Titre',StoryLayout.title(n,sc)),part=partChoice(form,s,sc.partId),story=field(form,'Narration',sc.narrative,5),music=field(form,'Comportement musical',sc.music,4),color=sceneColorChoice(form,sc.color),getLyrics=lyricChoice(form,s,n,sc.lyricRefs);
   const sizeBar=el('details','mobile159-placement');sizeBar.append(el('summary','','Position dans le plan libre'));
   const px=field(sizeBar,'Position horizontale',Math.round(sc.x)),py=field(sizeBar,'Position verticale',Math.round(sc.y)),width=field(sizeBar,'Largeur de la scène',Math.round(sc.width));
   for(const input of [px,py,width]){input.type='number';input.min='0';input.step='10'}width.min='200';width.max='900';form.append(sizeBar);
   const collapse=el('label','mobile159-checkbox'),fold=el('input');fold.type='checkbox';fold.checked=!!sc.folded;collapse.append(fold,el('span','','Scène repliée'));form.append(collapse);
   actions.append(btn('Conserver',async()=>{sc.title=title.value.trim()||'Scène';const oldX=sc.x,oldY=sc.y;sc.partId=part.value||null;sc.narrative=story.value;sc.music=music.value;sc.color=color.value;sc.lyricRefs=getLyrics();sc.folded=fold.checked;sc.x=Math.max(0,Math.min(6000,Number(px.value)||0));sc.y=Math.max(0,Math.min(4200,Number(py.value)||0));sc.width=Math.max(200,Math.min(900,Number(width.value)||330));if(oldX!==sc.x||oldY!==sc.y)StoryLayout.recalc(n);const ok=await save(s,n);if(ok){finish();redraw(s)}},'mobile159-primary'));
  });
 }
 async function addScene(s,originalId=null){
  const n=ensure(s),old=n.scenes.find(x=>x.id===originalId);
  let sc;if(old){sc=clone(old);sc.id=rand();sc.title='Scène '+n.nextNumber++;sc.x=Math.min(5800,sc.x+55);sc.y=Math.min(4200,sc.y+55);sc.lyricRefs=[...(old.lyricRefs||[])]}
  else {const last=n.scenes.at(-1),number=n.nextNumber++;sc={id:rand(),title:'Scène '+number,narrative:'',music:'',partId:null,lyricRefs:[],x:last?Math.min(5700,last.x+Math.max(390,last.width+90)):900,y:last?last.y:730,width:330,folded:false,color:palette[(number-1)%palette.length]}}
  StoryLayout.freeze(n);n.scenes.push(sc);if(await save(s,n)){redraw(s);editScene(s,sc.id)}
 }
 async function deleteScene(s,id){
  const n=ensure(s),sc=n.scenes.find(x=>x.id===id);if(!sc)return;
  if(!confirm('Supprimer '+sc.title+' et ses liens ? Les paroles et les accords seront conservés.'))return;
  n.scenes=n.scenes.filter(x=>x.id!==id);StoryLayout.freeze(n);n.links=n.links.filter(l=>l.from!==id&&l.to!==id);if(await save(s,n))redraw(s);
 }
 async function fold(s,id){
  const n=ensure(s),sc=n.scenes.find(x=>x.id===id);if(!sc)return;sc.folded=!sc.folded;if(await save(s,n))redraw(s);
 }
 async function reorder(s,id,delta){const n=ensure(s);if(StoryLayout.move(n,id,delta)&&await save(s,n))redraw(s)}
 async function moveTo(s,id,index){const n=ensure(s);if(StoryLayout.moveTo(n,id,index)&&await save(s,n))redraw(s)}
 function linkEditor(s,sourceId=null,linkId=null){
  const n=ensure(s),link=n.links.find(x=>x.id===linkId)||null,scenes=StoryLayout.ordered(n);
  if(scenes.length<2){alert('Crée au moins deux scènes pour établir une relation.');return}
  dialog(link?'Modifier la transition':'Relier deux scènes',(form,actions,finish)=>{
   function picker(label,value){const wrap=el('label','mobile159-field'),select=el('select');wrap.append(el('span','',label));for(const sc of scenes){const opt=el('option','',StoryLayout.title(n,sc));opt.value=sc.id;select.append(opt)}select.value=value||scenes[0].id;wrap.append(select);form.append(wrap);return select}
   const from=picker('Départ',link?.from||sourceId||scenes[0].id),to=picker('Arrivée',link?.to||scenes.find(x=>x.id!==(sourceId||scenes[0].id))?.id);
   const story=field(form,'Transition narrative',link?.text||'',4),music=field(form,'Comportement musical (italique)',link?.music||'',3),color=colorChoice(form,link?.color||'#96aaa9');
   if(link)actions.append(btn('Supprimer',async()=>{if(!confirm('Supprimer ce lien ?'))return;n.links=n.links.filter(x=>x.id!==link.id);if(await save(s,n)){finish();redraw(s)}},'mobile159-danger'));
   actions.append(btn('Conserver',async()=>{
    if(from.value===to.value){alert('Choisis deux scènes différentes.');return}
    const target=link||{id:rand(),from:from.value,to:to.value,text:'',music:'',color:'#96aaa9'};target.from=from.value;target.to=to.value;target.text=story.value;target.music=music.value;target.color=color.value;
    if(!link)n.links.push(target);if(await save(s,n)){finish();redraw(s)}
   },'mobile159-primary'));
  });
 }
 function transitions(s){
  const n=ensure(s);dialog('Transitions de '+s.name,(form,actions,finish)=>{
   const list=el('div','mobile159-link-list');
   if(!n.links.length)list.append(el('p','','Aucun lien pour cette chanson.'));
   for(const l of n.links){
    const from=n.scenes.find(x=>x.id===l.from),to=n.scenes.find(x=>x.id===l.to),b=btn(StoryLayout.title(n,from)+' → '+StoryLayout.title(n,to)+(l.text?' · '+l.text.slice(0,55):''),()=>{finish();linkEditor(s,null,l.id)});
    list.append(b);
   }form.append(list);actions.append(btn('+ Lien',()=>{finish();linkEditor(s)}));
  });
 }
 function sceneTools(parent,s,scene,onMoved){
  const tools=el('div','mobile159-card-tools');
  const move=btn('⠿',()=>{}, 'mobile159-move');move.onclick=null;move.setAttribute('aria-label','Déplacer '+scene.title);
  move.title='Glisser pour déplacer';move.style.touchAction='none';tools.append(move);
  tools.append(btn('Modifier',()=>editScene(s,scene.id)));
  tools.append(btn('↗',()=>linkEditor(s,scene.id)));
  tools.append(btn('⧉',()=>void addScene(s,scene.id)));
  tools.append(btn('×',()=>void deleteScene(s,scene.id)));
  parent.append(tools);
  move.addEventListener('pointerdown',e=>{
   if(e.button!==0)return;e.preventDefault();e.stopPropagation();
   move.setPointerCapture(e.pointerId);const n=ensure(s),sc=n.scenes.find(x=>x.id===scene.id);if(!sc)return;
   const sx=e.clientX,sy=e.clientY,ox=sc.x,oy=sc.y;let changed=false;
   const shift=a=>{if(a.pointerId!==e.pointerId)return;let z=Number(parent.closest('.mobile157-board')?.dataset.zoom)||1;sc.x=Math.max(0,Math.min(6000,ox+(a.clientX-sx)/z));sc.y=Math.max(0,Math.min(4200,oy+(a.clientY-sy)/z));parent.style.left=sc.x+'px';parent.style.top=sc.y+'px';changed=true;if(typeof onMoved==='function')requestAnimationFrame(onMoved)};
   const end=async a=>{if(a.pointerId!==e.pointerId)return;move.removeEventListener('pointermove',shift);move.removeEventListener('pointerup',end);move.removeEventListener('pointercancel',end);if(changed){StoryLayout.recalc(n);if(await save(s,n))redraw(s)}};
   move.addEventListener('pointermove',shift);move.addEventListener('pointerup',end);move.addEventListener('pointercancel',end);
  });
 }
 function mount(host,s,toolbar,compact=false){
  const bar=el('div','mobile159-editor-bar'),p=pending(s);
  bar.append(btn('+ Scène',()=>void addScene(s),'mobile159-primary'),btn('Transitions',()=>transitions(s)));
  if(p.length)bar.append(el('span','mobile159-pending',p.some(x=>!x.sent)?'Modifications locales à envoyer':'Envoyé à Drive · en attente du Mac'));
  else bar.append(el('span','mobile159-synced','Modifications du Mac synchronisées'));
  if(compact){const expand=toolbar.firstElementChild;bar.insertBefore(expand,bar.children[2]||null);toolbar.replaceWith(bar)}else toolbar.before(bar);
  const n=visible(s);if(!compact&&n?.scenes?.length){const list=el('details','mobile159-scene-list');list.append(el('summary','','Scènes · '+n.scenes.length));
   for(const sc of StoryLayout.ordered(n)){const row=el('div','mobile159-scene-row');row.append(btn(StoryLayout.title(n,sc)+' · modifier',()=>editScene(s,sc.id)));row.append(btn('Relier',()=>linkEditor(s,sc.id)));list.append(row)}
   bar.after(list)}
 }
 async function cleanAcknowledged(){
  if(!ready)return;const receipts=new Set(state.mobileNarrativeReceipts||[]);const other=edits.filter(x=>!receipts.has(x.id));
  if(other.length===edits.length)return;edits=other;persistChain=persistChain.catch(()=>{}).then(()=>write(key,edits));await persistChain;
 }
 async function send(f){
  if(transferBusy||!ready||!f||!driveAccess)return;transferBusy=true;
  try{
   const unsent=edits.filter(x=>!x.sent&&!new Set(state.mobileNarrativeReceipts||[]).has(x.id));
   if(!unsent.length)return;
   const existing=await driveList("trashed = false and '"+f+"' in parents and appProperties has { key='songbook' and value='"+type+"' }");
   for(const p of unsent){
    if(folder!==f)throw Error('Compte Google différent.');
    const {sent,...packet}=p,blob=new Blob([JSON.stringify(packet)],{type:'application/json'}),hash=await assetHash(blob);
    if(blob.size>3000000)throw Error('Scénario trop volumineux : envoi annulé.');
    const previous=existing.filter(x=>x.appProperties?.editId===p.id);
    if(previous.some(x=>x.appProperties.sha256!==hash))throw Error('Conflit de fichier scénario sur Drive.');
    if(!previous.length)await driveUploadBlob(f,blob,'SCENARIO_EDIT_'+p.id+'.json',{songbook:type,editId:p.id,songId:p.song,sha256:hash});
    edits=edits.map(x=>x.id===p.id?{...x,sent:true}:x);
    persistChain=persistChain.catch(()=>{}).then(()=>write(key,edits));await persistChain;
   }
   status('Scénarios envoyés à Drive · à réceptionner sur le Mac RC16.109');
  }finally{transferBusy=false}
 }
 async function initialize(){
  for(let i=0;i<150&&!db;i++)await new Promise(r=>setTimeout(r,40));
  if(!db)return;try{const stored=await read(key);edits=Array.isArray(stored)?stored.filter(x=>x&&x.format===format&&x.id&&x.song&&x.next):[]}catch(e){status('Scénarios locaux indisponibles : '+e.message);return}
  ready=true;
  if(typeof song==='function'&&song()&&!textEditorOpen())render();
 }
 const prevSync=sync;
 sync=async function(){await prevSync();try{await cleanAcknowledged();if(folder&&!driveBusy&&driveAccess)await send(folder)}catch(e){status('Scénario local en attente : '+(e.message||String(e)))}};
 void initialize();
 return Object.freeze({visible,ensure,groups,save,mount,sceneTools,editScene,linkEditor,fold,addScene,deleteScene,reorder,moveTo,transitions,pending,ready:()=>ready});
})();