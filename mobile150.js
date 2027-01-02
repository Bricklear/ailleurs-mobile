'use strict';
// ailleurs. Mobile 1.5.0 — quatre espaces et ajout Carnet sans écriture de snapshot Drive.
(function(){
 const SPACES=[['repertoires','Répertoires'],['atelier','Atelier'],['labo','Labo'],['carnet','Carnet'],['expo','Photos']];
 const CATEGORIES={carnet:[['all','Tout'],['musique','Musique'],['culture','Culture'],['samples','Samples'],['libre','Réflexions']],expo:[['all','Toutes les photos']]};
 const SAMPLE_TAGS=[['all','Tous'],['drum','Drum'],['synth','Synth'],['bass','Bass'],['ambient','Ambient'],['paysage','Paysage']];
 const OLD_INSP=new Set(['inspiration-rhythm','inspiration-cover','inspiration-sounds']);
 const DATA_TYPES=/^(image\/|audio\/|text\/|application\/(pdf|rtf|msword|octet-stream|vnd\.openxmlformats-officedocument\.wordprocessingml\.document))/;
 let musicTagFilter='all',cultureTagFilter='all',emotionFilter='all',atelierSort='recent';try{atelierSort=localStorage.getItem('ailleurs-atelier-sort')||'recent'}catch{}
 let frontPage='home',area='repertoires',category={repertoires:'all',atelier:'all',carnet:'all',expo:'all'},sampleTag='all',last={repertoires:null,atelier:null,carnet:null,expo:null};
 let storageTail=Promise.resolve(),outboxReady;
 const locked=fn=>{const work=storageTail.then(fn);storageTail=work.catch(()=>{});return work};
 let carnetOutbox=[],carnetEdits=[],carnetTransferBusy=false,panel=null,dialog=null,fileInput=null,photoInput=null,attachments=[],activeObjectURL=null,initialized=false,addMenu=null;
 try{const p=JSON.parse(localStorage.getItem('ailleurs-mobile-workspace-150')||'{}');area=SPACES.some(x=>x[0]===p.area)?p.area:area;category={...category,...(p.category||{})};last={...last,...(p.last||{})};sampleTag=p.sampleTag||'all';emotionFilter=p.emotionFilter||'all';if(String(category.repertoires).startsWith('theme:')){emotionFilter=category.repertoires.slice(6);category.repertoires='all'}}catch{}
 const saveView=()=>{try{localStorage.setItem('ailleurs-mobile-workspace-150',JSON.stringify({area,category,last,sampleTag,emotionFilter}))}catch{}};
 const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
 const act=(text,fn,cls)=>{let b=node('button',cls,text);b.type='button';b.onclick=fn;return b};
 const clean=()=>{if(activeObjectURL){URL.revokeObjectURL(activeObjectURL);activeObjectURL=null}};
 const baseRender=render,baseChoose=choose,baseUnpack=driveUnpack,baseSync=sync;
 const idMap=new Set(SPACES.map(x=>x[0]));
 const isLegacy=s=>isIdea(s)&&OLD_INSP.has(s.ideaCategory);
 const isAtelierEntry=s=>isIdeaFolder(s.folder)&&!isLegacy(s);
 const isSongEntry=s=>WorkspaceRefine.repertoire(state,s);
 function atelierView(s){const item={...s};for(const field of WorkspaceRefine.fields){const p=lastText(s,field);if(p)item[field==='atelierName'?'name':field]=p.text}return item}
 function atelierSortFor(cat){return WorkspaceRefine.sorts.some(x=>x[0]===atelierSort)&&!(cat==='esquisses'&&atelierSort.startsWith('potential'))?atelierSort:'recent'}
 function atelierPending(s){return pendingText().some(p=>p.song===s.id&&WorkspaceRefine.fields.includes(p.field))}
 function editAtelierCard(s){
  if(!mobileReady||!folder||driveAuthBusy||driveBusy){status('Attends la fin de la synchronisation.');return}
  const d=node('dialog','mobile150-dialog'),form=node('form','mobile150-note-form'),item=atelierView(s),sketch=WorkspaceRefine.sketch(state,s),account=folder;
  const name=node('input'),note=node('textarea'),potential=node('input');name.required=true;name.maxLength=160;name.value=item.name;note.rows=4;note.value=WorkspaceRefine.comment(item,TextStyle.plain);
  potential.type='number';potential.min='0';potential.max='100';potential.step='1';potential.placeholder='Non renseigné';potential.value=String(WorkspaceRefine.potential(item)??'');
  form.append(node('h3',null,'Modifier · '+item.name));for(const [label,control] of [['Titre',name],['Commentaire',note],...(!sketch?[['Potentiel (%)',potential]]:[])]){const l=node('label',null,label);l.append(control);form.append(l)}
  const base=Object.fromEntries(WorkspaceRefine.fields.map(f=>[f,WorkspaceRefine.fieldValue(item,f)])),displayedNote=note.value,displayedPotential=potential.value;
  const submit=node('button',null,'Enregistrer');submit.type='submit';form.append(submit,act('Annuler',()=>d.close()));
  form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;
   try{await LyricWatermark.waitForIdle(()=>driveBusy||driveAuthBusy,()=>{});const current=state.songs.find(x=>x.id===s.id);if(!current||!isAtelierEntry(current)||folder!==account||WorkspaceRefine.sketch(state,current)!==sketch||WorkspaceRefine.fields.some(f=>WorkspaceRefine.fieldValue(atelierView(current),f)!==base[f]))throw Error('La fiche a changé. Réessaie.');
    const values={atelierName:name.value.trim(),atelierComment:note.value===displayedNote?base.atelierComment:note.value,atelierPotential:sketch||potential.value===displayedPotential?base.atelierPotential:potential.value};
    const packets=[];for(const f of WorkspaceRefine.fields){if(values[f]===base[f])continue;if(!WorkspaceRefine.fieldValid(f,values[f]))throw Error('Valeur invalide.');packets.push({format:'ailleurs-mobile-text-v1',id:uid(),song:s.id,field:f,base:base[f],text:values[f],after:lastText(s,f)?.id||null,created:now(),folder:account,sent:false})}
    if(packets.length){const next=[...textOutbox,...packets];await write('text-outbox-v1',next);textOutbox=next}window.MobileAtelierEditing=false;d.close();render();if(packets.length){status('Modification enregistrée · à synchroniser');if(driveSession||driveAccess)void autoDrive()}
   }catch(err){alert(err.message);submit.disabled=false}
  };d.append(form);d.onclose=()=>{window.MobileAtelierEditing=false;d.remove()};document.body.append(d);d.showModal();window.MobileAtelierEditing=true
 }

 const categoryLabel=(id)=>({libre:'Réflexion personnelle',culture:'Culture',articles:'Culture',films:'Culture',musique:'Musique',samples:'Samples',photographies:'Photographies'})[id]||'Musique';
 function rootFolders(){return state.folders.filter(f=>!isIdeaFolder(f.id)&&!f.parent)}
 function folderDesc(s,root){if(!root)return true;let id=s.folder;const seen=new Set();while(id&&!seen.has(id)){if(id===root)return true;seen.add(id);id=state.folders.find(f=>f.id===id)?.parent||null}return false}
 function options(){
  if(area==='repertoires')return [['all','Tout'],...rootFolders().map(f=>[f.id,PhotoTransfer.folderName(f.name)]),...(window.Artistic?.playlists(state)||[]).map(p=>['playlist:'+p.id,'Playlist · '+p.name])];
  if(area==='atelier')return [['all','Tout'],['ideas','Idées'],['esquisses','Esquisses']];
  if(area==='expo')return [['all','Toutes les photos'],...[...new Set([...CarnetMedia.seriesOptions(currentItems().filter(x=>x.category==='photographies')),...state.songs.filter(s=>WorkspaceRefine.repertoire(state,s)).flatMap(s=>(s.images||[]).map(im=>im.photoSeries).filter(Boolean))])].map(x=>[x,x])];
  return CATEGORIES[area]||[['all','Tout']];
 }
 function remember(id){if(id){last[area]=id;saveView()}}
 function areaFor(id){const s=state.songs.find(x=>x.id===id);if(!s)return area;return isLegacy(s)?'carnet':isAtelierEntry(s)?'atelier':'repertoires'}
 function enter(next){
  if(!idMap.has(next))return;
  frontPage=null;closeAdd();if(selected&&['repertoires','atelier'].includes(area))last[area]=selected;
  area=next;
  // Carnet et Expo sont des collections : ne jamais rouvrir automatiquement
  // un échantillon ou un document en cliquant sur leur onglet.
  const collection=next==='carnet'||next==='expo'||next==='atelier'||next==='labo'||(next==='repertoires'&&window.Artistic?.isCollection(category.repertoires));
  if(collection)last[next]=null;
  saveView();
  const resume=collection?null:last[next];
  if(resume&&state.songs.some(s=>s.id===resume)&&areaFor(resume)===next){baseChoose(resume);update();return}
  if(selected){stop();stopScene();selected=null;document.body.classList.remove('songOpen')}
  update();window.scrollTo(0,0)
 }
 function openEntry(id){if(!id)return;frontPage=null;area=areaFor(id);remember(id);saveView();baseChoose(id);update()}
 choose=function(id){frontPage=null;if(id){area=areaFor(id);remember(id)}baseChoose(id);update()};
 function showFront(page){
  if($('recordDialog').open||textEditorOpen())return;
  closeAdd();stop();stopScene();selected=null;tab='drafts';frontPage=page;
  if(page==='home')window.MobileIdentity?.resetHome();else window.MobileIdentity?.resetArtist();
  document.body.classList.remove('songOpen');update();window.scrollTo(0,0);
 }
 showMobileHome=()=>showFront('home');
 render=function(){WorkspaceRefine.migrate(state);baseRender();const s=song();if(s?.images?.length&&(isIdea(s)||!mobilePhoto(s)))$('details').append(act('Galerie · '+s.images.length,()=>songPhotoGallery(s),'mobile150-photo-gallery'));if(s&&isAtelierEntry(s)){$('details').append(act('Commentaire'+(isIdea(s)?' / potentiel':''),()=>editAtelierCard(s),'mobile150-photo-gallery'));if(isIdea(s)){const develop=act('Développer en esquisse',()=>void mobileMove(s),'mobile150-photo-gallery');develop.disabled=pendingText().some(p=>p.song===s.id&&p.field==='song-folder');$('details').append(develop)}}if(s&&!isIdea(s)){const pending=pendingText().some(p=>p.song===s.id&&p.field==='song-folder');const move=act(pending?'Déplacement en attente du Mac':isAtelierEntry(s)?'Intégrer au répertoire…':'Déplacer vers Esquisses…',()=>void mobileMove(s),'mobile150-photo-gallery');move.disabled=pending;$('details').append(move)}update()};
 // Le manifeste du Mac contient des refs de fichiers Carnet, jamais des blobs inline.
 driveUnpack=async function(packed){
  const lib=await baseUnpack(packed);WorkspaceRefine.migrate(lib);
  if(lib.carnet&&Array.isArray(lib.carnet.items))for(const item of lib.carnet.items){
   if(item.kind==='file'&&item.asset&&!item.file){
    if(!mobileAssetOK(item.asset))throw Error('Carnet Drive : média invalide.');
    item.file={mobileRef:true,asset:item.asset};
   }
  }
  return lib;
 };
 let photoTransfers=[];
 const photoPending=src=>photoTransfers.some(p=>!(state.mobilePhotoTransferReceipts||[]).includes(p.id)&&p.src.owner===src.owner&&p.src.id===src.id);
 const photoSource=it=>({owner:'carnet',id:it.id,category:it.category});
 const transferablePhoto=it=>it.kind==='file'&&PhotoTransfer.imageType(CarnetMedia.mime(it.file||it.asset,it.originalName));
 function mobilePhotoTransfer(src,mode,item){
  if(photoPending(src)){alert('Transfert déjà en attente du Mac. La photo reste à sa place jusqu’à confirmation.');return}
  PhotoTransfer.dialog(state,src,mode,async dest=>{
   await outboxReady;if(!db||!mobileReady||!folder)throw Error('Connecte Google Drive avant le transfert.');
   const actual=src.owner==='carnet'?currentItems().find(x=>x.id===src.id&&x.category===src.category):PhotoTransfer.item(state,src);
   if(!actual)throw Error('Photo source absente.');
   let hash=actual.asset?.hash||actual.file?.asset?.hash;
   if(!hash){const blob=actual.file instanceof Blob?actual.file:await (await fetch(actual.data)).blob();hash=await assetHash(blob)}
   const p={format:'ailleurs-mobile-photo-transfer-v1',id:uid(),src,dest:{owner:dest.owner,...(dest.category?{category:dest.category}:{})},mode,hash,created:now(),driveFolder:folder,sent:false};
   if(!PhotoTransfer.valid(p))throw Error('Transfert invalide.');
   await locked(async()=>{if(photoPending(src))throw Error('Transfert déjà en attente.');const next=[...photoTransfers,p];await write('photo-transfers-v1',next);photoTransfers=next});
   update();status('Transfert photo enregistré · en attente du Mac');
   if(driveSession||driveAccess)void autoDrive();
  })
 }
 function mobilePhotoButtons(src,item){
  const box=node('div','photoTransferButtons');
  if(photoPending(src)){box.append(node('small',null,'Transfert en attente du Mac'));return box}
  box.append(act('Déplacer vers…',()=>mobilePhotoTransfer(src,'move',item)),act('Copier vers…',()=>mobilePhotoTransfer(src,'copy',item)));return box
 }
 function songPhotoGallery(s,first=null){
  const d=node('dialog','mobile150-dialog mobile150-preview'),wrap=node('div');
  wrap.append(node('h3',null,'Galerie · '+s.name));
  for(const im of [...(s.images||[])].sort((a,b)=>Number(b.id===first)-Number(a.id===first)).filter(im=>PhotoTransfer.imageType(im.asset?.type)||/^data:image\/(png|jpeg|webp|gif);base64,/.test(im.data||''))){
   const card=node('div','mobileTransferPhoto'),img=node('img','mobile150-image');img.alt=im.name||'Photo';card.append(PhotoCrop.preview(img,im.photoCrop));
   if(im.data)img.src=im.data;else if(im.thumb)img.src=im.thumb;else void mobileMedia({mobileRef:true,asset:im.asset}).then(async blob=>{if(img.isConnected)img.src=await blob64(blob)}).catch(()=>{img.alt='Aperçu indisponible'});
   card.append(node('strong',null,im.name||'Photo'),mobilePhotoButtons({owner:s.id,id:im.id},im));wrap.append(card)
  }
  wrap.append(act('Fermer',()=>d.close()));d.append(wrap);d.onclose=()=>d.remove();document.body.append(d);d.showModal()
 }
 async function sendPhotoTransfers(f){
  const ack=new Set(state.mobilePhotoTransferReceipts||[]);
  await locked(async()=>{const next=photoTransfers.filter(p=>!ack.has(p.id));if(next.length!==photoTransfers.length){await write('photo-transfers-v1',next);photoTransfers=next}});
  const pending=photoTransfers.filter(p=>!p.sent);if(!pending.length)return;
  const existing=await driveList("trashed = false and '"+f+"' in parents and appProperties has { key='songbook' and value='mobile-photo-transfer-v1' }");
  for(const p of pending){
   if(folder!==f||p.driveFolder!==f)throw Error('Transfert photo : compte Drive différent.');
   // A local import/edit must be published before the transfer request.
   if(p.src.owner==='carnet'&&(carnetOutbox.some(x=>x.id===p.src.id&&!x.sent)||carnetEdits.some(x=>x.entryId===p.src.id&&!x.sent)))continue;
   const {sent,driveFolder,...proposal}=p,blob=new Blob([JSON.stringify(proposal)],{type:'application/json'}),hash=await assetHash(blob);
   const other=existing.filter(x=>x.appProperties?.editId===p.id);
   if(other.some(x=>x.appProperties.sha256!==hash))throw Error('Transfert photo distant différent.');
   if(!other.length)await driveUploadBlob(f,blob,'PHOTO_TRANSFER_'+p.id+'.json',{songbook:'mobile-photo-transfer-v1',editId:p.id,sha256:hash});
   await locked(async()=>{const next=photoTransfers.map(x=>x.id===p.id?{...x,sent:true}:x);await write('photo-transfers-v1',next);photoTransfers=next})
  }
  status('Transferts photo envoyés · en attente du Mac');update()
 }
 window.MobilePhotoTransfer={open:songPhotoGallery};

 function currentItems(){
  const local=new Set((state.carnet?.items||[]).map(x=>x.id));
  const remote=(state.carnet?.items||[]).filter(x=>x&&x.id);
  const receipts=new Set(state.mobileCarnetEditReceipts||[]);
  const acknowledged=new Set(state.mobileCarnetReceipts||[]);
  const merged=[...carnetOutbox.filter(x=>!local.has(x.id)&&!acknowledged.has(x.id)).map(x=>({...x,pending:true})),...remote];
  return merged.map(x=>{
    const item={...x};
    for(const edit of carnetEdits){
      if(edit.entryId!==item.id||receipts.has(edit.id))continue;
      if(edit.action==='delete')return null;
      Object.assign(item,edit.changes);item.pending=true;
    }
    return item;
  }).filter(Boolean).sort((a,b)=>String(b.added||'').localeCompare(String(a.added||'')));
 }
 function fileItem(file,cat){return {id:uid(),kind:'file',category:cat,name:(file.name||'Capture').replace(/\.[^.]+$/,'').slice(0,160)||'Capture',originalName:file.name||'Capture',note:'',url:'',added:now(),sampleTag:cat==='samples'&&sampleTag!=='all'?sampleTag:'',file,sent:false}}
 async function keepItems(items){
  await outboxReady;
  if(!db||!mobileReady)throw Error('Bibliothèque locale indisponible : réessaie.');
  if(!folder)throw Error('Connecte Google Drive une première fois avant d’ajouter au Carnet.');
  await locked(async()=>{const seen=new Set([...carnetOutbox.map(x=>x.id),...(state.mobileCarnetReceipts||[]),...(state.carnet?.items||[]).map(x=>x.id)]);const next=[...carnetOutbox,...items.filter(x=>!seen.has(x.id)).map(x=>({...x,driveFolder:folder}))];await write('carnet-outbox-v1',next);carnetOutbox=next});
  update();status(items.length+' élément(s) conservé(s) sur cet appareil · à synchroniser');
  if(driveSession||driveAccess)void autoDrive();
 }
 async function keepItem(item){await keepItems([item]);}
 function resetCarnetFilters(){sampleTag=musicTagFilter=cultureTagFilter='all'}
 function revealNewItems(target){if(area!==target)return;category[target]='all';resetCarnetFilters();$('search').value='';globalSearch.value='';saveView();update()}
 // Mac owns the snapshot. The mobile queues immutable edit proposals (no media re-upload).
 async function changeCarnetItem(item,changes=null,remove=false){
  if(!item||!item.id)return;
  await outboxReady;await locked(async()=>{
  const queued=!carnetTransferBusy&&carnetOutbox.find(x=>x.id===item.id&&!x.sent);
  if(queued){
   const next=remove?carnetOutbox.filter(x=>x.id!==item.id):carnetOutbox.map(x=>x.id===item.id?{...x,...changes}:x);
   await write('carnet-outbox-v1',next);carnetOutbox=next;
  }else{
   const nextEdits=[...carnetEdits];
   const pending=nextEdits.filter(x=>x.entryId===item.id&&!(state.mobileCarnetEditReceipts||[]).includes(x.id));
   const lastEdit=pending[pending.length-1];
   const proposal={
    format:'ailleurs-mobile-carnet-edit-v1',id:uid(),entryId:item.id,
    action:remove?'delete':'update',
    base:{name:String(item.name||''),category:item.category,sampleTag:item.sampleTag||'',note:item.note||'',tags:CarnetTags.valid(item.tags),cultureTags:CultureTags.valid(item.cultureTags),photoSeries:CarnetMedia.label(item.photoSeries),photoCrop:PhotoCrop.normalize(item.photoCrop),moments:Array.isArray(item.moments)?item.moments:[]},
    ...(remove?{}:{changes}),...(lastEdit?{after:lastEdit.id}:{}),
    created:now(),sent:false
   };
   const {sent,...wire}=proposal;if(new Blob([JSON.stringify(wire)]).size>262144)throw Error('Cette modification est trop volumineuse pour être synchronisée. Raccourcis la note.');
   nextEdits.push(proposal);
   await write('carnet-edits-v1',nextEdits);carnetEdits=nextEdits;
  }
  });
  if(changes?.category){area=changes.category==='photographies'?'expo':'carnet';category[area]=area==='expo'?'all':changes.category;resetCarnetFilters();saveView()}update();status(remove?'Suppression enregistrée sur le téléphone · à synchroniser':'Modification enregistrée sur le téléphone · à synchroniser');
  if(driveSession||driveAccess)void autoDrive();
 }
 // Laisser le texte grandir sans recréer la note, ni toucher au curseur.
 function noteWritingSpace(note){
  note.rows=10;note.classList.add('carnet-writing-area');
  const fit=()=>{if(!note.isConnected||!note.clientWidth)return;note.style.height='auto';note.style.height=(note.scrollHeight+2)+'px'};
  note.addEventListener('input',fit);requestAnimationFrame(fit);
  return fit;
 }
 function editCarnetItem(item,existingDialog=null){
  const d=existingDialog||node('dialog','mobile150-dialog'),form=node('form','mobile150-note-form');
  if(existingDialog)d.replaceChildren();d.classList.add('carnet-note-dialog');form.classList.add('carnet-writing-form');
  const title=node('h3',null,'Modifier « '+item.name+' »');form.append(title);
  const nameLabel=node('label',null,'Nom'),name=node('input');name.required=true;name.maxLength=160;name.value=item.name;nameLabel.append(name);form.append(nameLabel);
  const categoryLabel=node('label',null,'Emplacement'),cat=node('select');
  const choices=[['photographies','PHOTOS'],['libre','CARNET · Note personnelle'],['musique','CARNET · Musique'],['culture','CARNET · Culture'],['samples','CARNET · Samples']];
  for(const [value,text] of choices){const option=node('option',null,text);option.value=value;cat.append(option)}
  cat.value=categoryForItem(item)==='photographies'?'photographies':categoryForItem(item);
  categoryLabel.append(cat);
  const noteLabel=node('label',null,'Ma remarque (facultative)'),note=node('textarea');note.value=item.note||'';noteLabel.append(note);form.append(noteLabel);noteWritingSpace(note);
  const details=node('details','carnet-note-options'),summary=node('summary',null,'Étiquettes et classement');details.append(summary,categoryLabel);details.open=item.kind==='file';form.append(details);
  const seriesLabel=node('label',null,'Label photo (facultatif)'),series=node('input');series.maxLength=80;series.value=item.photoSeries||'';series.placeholder='Paysages, Lumières…';series.setAttribute('list','expoSeriesSuggestions');const choicesList=node('datalist');choicesList.id='expoSeriesSuggestions';for(const val of [...new Set([...CarnetMedia.series,...CarnetMedia.seriesOptions(currentItems())])]){const opt=node('option');opt.value=val;choicesList.append(opt)}const seriesSelect=node('select');const emptySeries=node('option',null,'Choisir un label…');emptySeries.value='';seriesSelect.append(emptySeries);for(const val of [...new Set([...CarnetMedia.series,...CarnetMedia.seriesOptions(currentItems())])]){const opt=node('option',null,val);opt.value=val;seriesSelect.append(opt)}seriesSelect.onchange=()=>{if(seriesSelect.value)series.value=seriesSelect.value};seriesLabel.append(series,seriesSelect,choicesList);details.append(seriesLabel);
  const tagHost=node('div','mobile151-tags');details.append(tagHost);const tagsPicker=CarnetTags.mount(note,tagHost,item.tags||[]);const cultureHost=node('div');details.append(cultureHost);const culturePicker=CultureTags.mount(cultureHost,cat,cultureLabels(item));
  const typeLabel=node('label',null,'Type de sample (facultatif)'),tag=node('select');
  for(const [value,text] of [['','Sans sous-catégorie'],...SAMPLE_TAGS.filter(x=>x[0]!=='all')]){const opt=node('option',null,text);opt.value=value;tag.append(opt)}
  tag.value=item.sampleTag||'';typeLabel.append(tag);details.append(typeLabel);
  const typeVisibility=()=>{typeLabel.hidden=cat.value!=='samples';tagHost.hidden=cat.value!=='musique';seriesLabel.hidden=cat.value!=='photographies'};cat.onchange=typeVisibility;typeVisibility();
  const buttons=node('div','mobile150-form-buttons');buttons.append(act('Annuler',()=>d.close()));
  const saveButton=act('Enregistrer',async()=>{
   const nextName=name.value.trim()||((cat.value==='libre'&&note.value.trim())?'Réflexion · '+new Date().toLocaleDateString('fr-FR'):'');if(!nextName){name.focus();return}
   const changes={};
   if(cat.value==='photographies'&&CarnetMedia.label(series.value)!==CarnetMedia.label(item.photoSeries))changes.photoSeries=CarnetMedia.label(series.value);
   if(nextName!==item.name)changes.name=nextName;
   if(cat.value!==item.category)changes.category=cat.value;
   const nextTag=cat.value==='samples'?tag.value:'';
   if(nextTag!==(item.sampleTag||''))changes.sampleTag=nextTag;
   if(note.value!==(item.note||''))changes.note=note.value;
   const tagIds=cat.value==='musique'?tagsPicker.getTags():CarnetTags.valid(item.tags),oldTags=CarnetTags.valid(item.tags);if(JSON.stringify(tagIds)!==JSON.stringify(oldTags))changes.tags=tagIds;const cultureIds=['culture','libre'].includes(cat.value)?culturePicker.getTags():CultureTags.valid(item.cultureTags),oldCulture=CultureTags.valid(item.cultureTags);if(JSON.stringify(cultureIds)!==JSON.stringify(oldCulture))changes.cultureTags=cultureIds;
   if(!Object.keys(changes).length){d.close();return}
   saveButton.disabled=true;
   try{await changeCarnetItem(item,changes);d.close()}catch(e){alert(e.message);saveButton.disabled=false}
  });
  buttons.append(saveButton);form.append(buttons);d.append(form);if(!existingDialog){d.onclose=()=>d.remove();document.body.append(d);d.showModal()}
 }
 async function deleteCarnetItem(item){
  if(!confirm('Supprimer définitivement « '+item.name+' » du Carnet et de Photos ?'))return;
  try{await changeCarnetItem(item,null,true)}catch(e){alert(e.message)}
 }
 function showCarnetActions(card,item){
  const previous=card.querySelector('.mobile151-actions');
  if(previous){previous.remove();return}
  const actions=node('div','mobile151-actions');
  if(transferablePhoto(item))actions.append(mobilePhotoButtons(photoSource(item),item));
  actions.append(act('Renommer ou déplacer',()=>{actions.remove();editCarnetItem(item)}));
  actions.append(act('Supprimer',()=>{actions.remove();void deleteCarnetItem(item)},'mobile151-danger'));
  card.append(actions);
 }
 async function cleanAcknowledgedCarnetEdits(){
  const accepted=new Set(state.mobileCarnetEditReceipts||[]);
  if(!accepted.size)return;
  await locked(async()=>{const remaining=carnetEdits.filter(x=>!accepted.has(x.id));if(remaining.length!==carnetEdits.length){await write('carnet-edits-v1',remaining);carnetEdits=remaining;update()}});
 }
 async function sendCarnetEdits(f){
  const pending=carnetEdits.filter(x=>!x.sent);
  if(!pending.length)return;
  const existing=await driveList("trashed = false and '"+f+"' in parents and appProperties has { key='songbook' and value='mobile-carnet-edit-v1' }");
  for(const p of pending){
   if(folder!==f)throw Error('Modifications Carnet : compte Drive différent.');
   const {sent,...edit}=p;
   const data=new Blob([JSON.stringify(edit)],{type:'application/json'});
   const hash=await assetHash(data);
   const other=existing.filter(x=>x.appProperties?.editId===p.id);
   if(other.some(x=>x.appProperties.sha256!==hash))throw Error('Conflit de correction Carnet : aucune modification.');
   if(!other.length)await driveUploadBlob(f,data,'CARNET_EDIT_'+p.id+'.json',{songbook:'mobile-carnet-edit-v1',editId:p.id,entryId:p.entryId,sha256:hash});
   await locked(async()=>{const next=carnetEdits.map(x=>x.id===p.id?{...x,sent:true}:x);await write('carnet-edits-v1',next);carnetEdits=next});
  }
  status('Modifications du Carnet envoyées vers Drive · en attente du Mac');
  update();
 }
 function categoryForItem(it){if(it.category==='photographies')return 'photographies';if(it.category==='libre'||it.category==='notes')return 'libre';if(['inspiration-rhythm','inspiration-cover','inspiration-sounds'].includes(it.category))return 'samples';if(['articles','films','liens','link','culture'].includes(it.category))return 'culture';if(['musique','samples'].includes(it.category))return it.category;return 'musique'}
 function cultureLabels(it){const ids=CultureTags.valid(it.cultureTags);if(it.category==='films'&&!ids.includes('film'))ids.push('film');return ids;}
 function categoryForLegacy(s){return 'samples'}
 function musicLabels(it){return CarnetTags.valid([...(it.tags||[]),...(Array.isArray(it.moments)?it.moments.flatMap(m=>m.tags||[]):[])]);}
 function primaryMusicColor(it){return CarnetTags.defs.find(t=>t.id===musicLabels(it)[0])?.color||null}
 function totalVisible(){
  const cat=category[area]||'all',q=$('search').value.toLocaleLowerCase().trim();
  if(area==='repertoires')return WorkspaceRefine.songs(state,cat,emotionFilter).filter(s=>isSongEntry(s)&&!isLegacy(s)&&(!q||s.name.toLocaleLowerCase().includes(q))).map(s=>({kind:'song',s,id:s.id,name:s.name}));
  if(area==='atelier')return WorkspaceRefine.order(state,state.songs.filter(s=>isAtelierEntry(s)&&WorkspaceRefine.atelierMatch(state,s,cat)).map(atelierView).filter(s=>WorkspaceRefine.matches(s,q,TextStyle.plain)),atelierSortFor(cat)).map(s=>({kind:'song',s,id:s.id,name:s.name}));
  const all=currentItems().filter(i=>!AilleursLabo.isRecord(i)).filter(i=>area==='expo'?(categoryForItem(i)==='photographies'&&(cat==='all'||i.photoSeries===cat)):categoryForItem(i)!=='photographies'&&(cat==='all'||categoryForItem(i)===cat)&&(cat!=='samples'||sampleTag==='all'||i.sampleTag===sampleTag)&&(cat!=='musique'||musicTagFilter==='all'||musicLabels(i).includes(musicTagFilter))&&(cat!=='culture'||cultureTagFilter==='all'||cultureLabels(i).includes(cultureTagFilter))).map(i=>({kind:'carnet',i,id:i.id,name:i.name}));
  if(area==='carnet')all.push(...state.songs.filter(isLegacy).filter(s=>(cat==='all'||cat==='samples')&&(cat==='all'||sampleTag==='all'||s.sampleTag===sampleTag)).map(s=>({kind:'song',s,id:s.id,name:s.name,legacy:true})));
  return all.filter(v=>!q||[v.name,v.i?.note,v.i?.originalName,v.i?.photoSeries,v.i?.url,v.s?.ideaCategory].some(x=>String(x||'').toLocaleLowerCase().includes(q)));
 }

 function captureExisting(ref){return currentItems().find(it=>CaptureMoment.same(it,ref))}
 async function addMusicMoment(ref,title,record,stableId=null,metadata={}){
  const moment=CaptureMoment.moment(record);if(stableId)moment.id=stableId;
  const old=captureExisting(ref);
  if(stableId&&(state.mobileCarnetReceipts||[]).includes(stableId))return;
  if(old){
   if(stableId&&(old.moments||[]).some(m=>m.id===stableId))return;
   const list=[...(old.moments||[]),moment];
   await changeCarnetItem(old,{moments:list,tags:CarnetTags.valid([...(old.tags||[]),...(record.tags||[])])});
  }else{
   await keepItem({id:stableId||uid(),kind:'link',category:'musique',name:title,url:ref.url,added:now(),note:'',
    mediaIdentity:ref.identity,sourceProvider:ref.provider,...(metadata.artwork?{sourceArtwork:metadata.artwork}:{}),...(metadata.artist?{sourceArtist:metadata.artist}:{}),moments:[moment],tags:CarnetTags.valid(record.tags),sent:false});
  }
  frontPage=null;area='carnet';category.carnet='musique';resetCarnetFilters();saveView();update();
  status('Moment enregistré · '+ref.provider+' · Carnet / Musique');
 }
 async function captureMusicMobile(sharedLink='',sharedTitle=''){
  let text=sharedLink;
  if(!text){try{text=(await navigator.clipboard?.readText?.())||''}catch{}}
  const parsed=CaptureMoment.parse(text);let metadata={};
  const d=node('dialog','mobile150-dialog'),form=node('form','mobile150-note-form');
  const h=node('h3',null,'Capturer un moment · Spotify / YouTube');form.append(h);
  const urlLabel=node('label',null,'Lien du morceau ou de la vidéo'),url=node('input');url.type='url';url.required=true;url.placeholder='https://youtu.be/…';url.value=parsed?.url?text:'';urlLabel.append(url);form.append(urlLabel);
  const titleLabel=node('label',null,'Titre / artiste'),title=node('input');title.required=true;title.maxLength=160;title.placeholder='Titre du morceau — Artiste';title.value=(sharedTitle||'').replace(/\s*[-–]\s*YouTube$/i,'').slice(0,160);
  titleLabel.append(title);form.append(titleLabel);if(parsed)void CarnetVisual.metadata(parsed).then(m=>{metadata=m;if(d.open&&!title.value&&m.title)title.value=[m.title,m.artist].filter(Boolean).join(' — ').slice(0,160)});
  const timeBox=node('div','mobile153-time'),startLabel=node('label',null,'Début (mm:ss)'),start=node('input');start.placeholder='Ex. 1:04';start.value=CaptureMoment.display(parsed?.seconds);startLabel.append(start);
  const endLabel=node('label',null,'Fin (facultative)'),end=node('input');end.placeholder='Ex. 1:14';endLabel.append(end);timeBox.append(startLabel,endLabel);form.append(timeBox);
  const wholeLabel=node('label','mobile150-inline'),whole=node('input');whole.type='checkbox';wholeLabel.append(whole,document.createTextNode(' Morceau entier'));form.append(wholeLabel);
  const tip=node('small','mobile153-help','YouTube : le partage horodaté renseigne le temps. Spotify : indique-le manuellement si nécessaire.');form.append(tip);
  const noteLabel=node('label',null,'Pourquoi ? (facultatif)'),note=node('textarea');note.rows=3;note.placeholder='Ou choisis seulement une étiquette…';noteLabel.append(note);form.append(noteLabel);
  const host=node('div','mobile151-tags');form.append(host);const picker=CarnetTags.mount(note,host);
  whole.onchange=()=>{start.disabled=whole.checked;end.disabled=whole.checked};
  const buttons=node('div','mobile150-form-buttons');buttons.append(act('Annuler',()=>d.close()));const submit=node('button',null,'Conserver');submit.type='submit';buttons.append(submit);form.append(buttons);
  const parseURL=()=>CaptureMoment.parse(url.value);
  url.addEventListener('change',()=>{let p=parseURL();if(p&&start.value===''&&p.seconds!==null)start.value=CaptureMoment.display(p.seconds)});
  form.onsubmit=async e=>{
   e.preventDefault();const p=parseURL();if(!p){alert('Colle un lien de morceau Spotify ou une vidéo YouTube.');url.focus();return}
   const label=title.value.trim();if(!label){title.focus();return}
   const begin=start.value.trim()?CaptureMoment.time(start.value):p.seconds;
   const finish=end.value.trim()?CaptureMoment.time(end.value):null;
   if(!whole.checked&&(start.value.trim()&&begin===null||end.value.trim()&&(finish===null||begin===null||finish<=begin))){alert('Temps invalide. Utilise mm:ss.');return}
   submit.disabled=true;
   try{await addMusicMoment(p,label,{seconds:begin,end:finish,whole:whole.checked,note:note.value.trim(),tags:picker.getTags()},null,metadata);d.close()}
   catch(err){alert('Capture : '+err.message);submit.disabled=false}
  };
  d.append(form);d.onclose=()=>d.remove();document.body.append(d);d.showModal();if(!parsed)url.focus();else if(!title.value)title.focus();else note.focus();
 }
 function displayMusicMoments(item){
  const d=node('dialog','mobile150-dialog mobile153-moments'),inner=node('div');
  inner.append(node('h3',null,item.name));
  if(item.reprise)inner.append(node('small','mobile150-reprise','À reprendre'));
  const noteCategory=categoryForItem(item);
  if(['culture','libre'].includes(noteCategory)){if(cultureLabels(item).length)inner.append(CultureTags.display(cultureLabels(item)))}else if(musicLabels(item).length)inner.append(CarnetTags.display(musicLabels(item)));
  if(item.note)inner.append(node('p','mobile-carnet-full-note',item.note));
  const reference=CaptureMoment.parse(item.url);
  if(item.url){const a=node('a',null,reference?.provider==='spotify'?'Écouter sur Spotify':reference?.provider==='youtube'?'Voir sur YouTube':'Ouvrir la source');a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';inner.append(a)}
  if(item.moments?.length)inner.append(node('h4',null,'Mes moments · '+item.moments.length));
  for(const m of item.moments||[]){
   const row=node('div','mobile153-moment'),start=m.scope==='whole'?'Morceau entier':CaptureMoment.display(m.start)||'Moment sans horaire';
   const label=node('strong',null,start+(m.end!==null&&m.end!==undefined?' – '+CaptureMoment.display(m.end):''));row.append(label);
   if(m.note)row.append(node('p',null,m.note));if(CarnetTags.valid(m.tags).length)row.append(CarnetTags.display(m.tags));
   if(m.scope!=='whole'&&m.start!==null){
    const u=CaptureMoment.link(item.url,m.start);
    if(u){const a=node('a',null,reference?.provider==='youtube'?'Ouvrir au repère':'Ouvrir le morceau');a.href=u;a.target='_blank';a.rel='noopener noreferrer';row.append(a)}
   }
   inner.append(row);
  }
  const actions=node('div','mobile156-dialog-actions');
  actions.append(act(item.kind==='note'?'Modifier la note':'Modifier la référence',()=>editCarnetItem(item,d)));
  actions.append(act('Supprimer',async()=>{
   if(!confirm('Supprimer définitivement « '+item.name+' » ?'))return;
   try{await changeCarnetItem(item,null,true);d.close()}catch(err){alert(err.message)}
  },'mobile151-danger'));
  if(reference)actions.append(act('+ Marquer un autre moment',()=>{d.close();void captureMusicMobile(item.url,item.name)}));
  actions.append(act('Fermer',()=>d.close()));
  inner.append(actions);
  d.append(inner);document.body.append(d);d.onclose=()=>d.remove();d.showModal();
 }
 let sharedRecords=[],shareDialog=null;
 async function refreshShareInbox(){sharedRecords=(await ShareInbox.all()).sort((a,b)=>a.created.localeCompare(b.created));update()}
 async function finishShared(record){await ShareInbox.remove(record.id);await refreshShareInbox()}
 async function openShared(record){
  if(shareDialog?.open)return;
  if(!(record.files||[]).length&&window.AilleursLabo?.looksSession(record.text)){
   shareDialog=AilleursLabo.importDialog({items:currentItems,id:uid,keep:keepItems,load:it=>it.file instanceof Blob?Promise.resolve(it.file):mobileMedia(it.file||{mobileRef:true,asset:it.asset})},record.text,async()=>{await finishShared(record);selected=null;frontPage=null;area='labo';saveView();update()},()=>{shareDialog=null});return;
  }
  const d=node('dialog','mobile150-dialog carnet-note-dialog'),form=node('form','mobile150-note-form carnet-writing-form');shareDialog=d;
  const files=record.files||[],url=ShareInbox.urlFrom(record),ref=CaptureMoment.parse(url),raw=ShareInbox.cleanText(record,url);
  const title=node('input');title.maxLength=160;title.value=record.title||((!files.length&&raw.length<=160)?raw:'')||(!files.length&&url?new URL(url).hostname:'');title.placeholder=files.length?'Titre facultatif':'Titre';
  const note=node('textarea');note.rows=5;note.maxLength=200000;note.value=files.length?'':raw===title.value?'':raw;note.placeholder='Mon idée / annotation';
  const field=(label,el)=>{const l=node('label',null,label);l.append(el);form.append(l)};
  form.append(node('h3',null,files.length?'Importer '+files.length+' photo(s)':ref?'Ajouter une référence '+(ref.provider==='spotify'?'Spotify':'YouTube'):'Ajouter au Carnet'));
  field('Titre',title);if(url){const a=node('a',null,url);a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.className='sharedSource';form.append(a)}
  const dest=node('select'),choices=files.length?PhotoTransfer.targets(state,{owner:'none',id:'none'}):[{owner:'carnet',category:'musique',group:'Carnet',label:'Musique'},{owner:'carnet',category:'culture',group:'Carnet',label:'Culture'},{owner:'carnet',category:'libre',group:'Carnet',label:'Réflexions'}];
  const groups=new Map();for(const [i,t] of choices.entries()){if(!groups.has(t.group)){const g=node('optgroup');g.label=t.group;groups.set(t.group,g);dest.append(g)}let o=node('option',null,t.label);o.value=String(i);groups.get(t.group).append(o)}
  const defaultIndex=choices.findIndex(t=>t.category===(files.length?'photographies':ref?'musique':url?'culture':'libre'));dest.value=String(Math.max(0,defaultIndex));field('Destination',dest);
  const objectURLs=[],crops=new Map();
  if(files.length){const previews=node('div','sharePhotoPreviews');form.append(previews);
   for(const entry of files){const f=entry.file,frame=node('div','sharePhotoPreview'),img=node('img');img.alt=entry.name;const obj=URL.createObjectURL(f);objectURLs.push(obj);img.src=obj;frame.append(img);
    const crop=act('Recadrer',async()=>{try{const next=await PhotoCrop.open(f,crops.get(entry.id)||[]);if(next!==null){crops.set(entry.id,next);crop.textContent=next.length?'Recadrage choisi':'Recadrer'}}catch(e){alert(e.message)}});
    frame.append(crop);previews.append(frame)}
  }
  field('Annotation',note);
  const tagHost=node('div','mobile151-tags');form.append(tagHost);const tagPicker=CarnetTags.mount(note,tagHost);
  const cultureHost=node('div');form.append(cultureHost);const cultureSelect=node('select');for(const c of ['culture','libre','musique']){const o=node('option',null,c);o.value=c;cultureSelect.append(o)}const culturePicker=CultureTags.mount(cultureHost,cultureSelect);
  const series=node('input');series.maxLength=80;series.placeholder='Paysages, Lumières…';field('Label photo (facultatif)',series);const seriesLabel=series.parentElement;
  const show=()=>{const t=choices[Number(dest.value)];cultureSelect.value=t.category||'culture';cultureSelect.dispatchEvent(new Event('change'));tagHost.hidden=t.category!=='musique';cultureHost.hidden=!['culture','libre'].includes(t.category);seriesLabel.hidden=!files.length||t.category!=='photographies'};dest.onchange=show;show();
  let meta={};if(ref){const original=title.value;void CarnetVisual.metadata(ref).then(m=>{meta=m;if(d.open&&title.value===original&&m.title)title.value=[m.title,m.artist].filter(Boolean).join(' — ').slice(0,160)})}
  const actions=node('div','mobile150-form-buttons');const later=act('Plus tard',()=>d.close());const discard=act('Abandonner',async()=>{if(confirm('Abandonner ce partage non importé ?')){try{await finishShared(record);d.close()}catch(e){alert(e.message)}}});const submit=node('button',null,'Conserver');submit.type='submit';actions.append(later,discard,submit);form.append(actions);
  form.onsubmit=async e=>{e.preventDefault();if(submit.disabled)return;submit.disabled=later.disabled=discard.disabled=true;try{
   const target=choices[Number(dest.value)],cat=target.category||'culture',tags=cat==='musique'?tagPicker.getTags():[],cultureTags=['culture','libre'].includes(cat)?culturePicker.getTags():[];
   const items=[];
   if(files.length){for(const entry of files){const f=entry.file,mime=CarnetMedia.mime(f,entry.name);if(!mime.startsWith('image/')||!f.size||f.size>75*1024*1024)throw Error('Photo non compatible : '+entry.name);if(target.owner!=='carnet'&&(!PhotoTransfer.imageType(mime)||f.size>64*1024*1024))throw Error('Pour cette chanson, utilise PNG, JPEG, WebP ou GIF (64 Mo maximum).');
    const normalized=f.type===mime?f:new File([f],entry.name,{type:mime});
    items.push({...fileItem(normalized,cat),id:entry.id,name:(title.value.trim()&&files.length===1?title.value.trim():entry.name.replace(/\.[^.]+$/,'')).slice(0,160)||'Photo',originalName:entry.name,note:note.value.trim(),tags,cultureTags,photoCrop:crops.get(entry.id)||[],...(series.value.trim()?{photoSeries:CarnetMedia.label(series.value)}:{}),...(target.owner!=='carnet'?{shareSongId:target.owner}:{})});
   }}else{
    const label=title.value.trim()||ref?.provider||'Note partagée';
    if(ref&&cat==='musique'){await addMusicMoment(ref,label,{seconds:ref.seconds,whole:ref.seconds===null,note:note.value.trim(),tags},record.id,meta)}
    else items.push({id:record.id,kind:url?'link':'note',category:cat,name:label,note:note.value.trim(),url,added:record.created,tags,cultureTags,sent:false});
   }
   if(items.length)await keepItems(items);await finishShared(record);d.close();if(target.owner==='carnet'){selected=null;frontPage=null;area=cat==='photographies'?'expo':'carnet';category[area]='all';resetCarnetFilters();saveView();update()}else status('Photo enregistrée · ajout à la chanson en attente du Mac');
  }catch(err){alert(err.message);submit.disabled=later.disabled=discard.disabled=false}};
  d.append(form);d.onclose=()=>{for(const u of objectURLs)URL.revokeObjectURL(u);d.remove();shareDialog=null};document.body.append(d);d.showModal();d.oncancel=e=>{if(submit.disabled)e.preventDefault()};
 }
 async function resumeSharedCapture(){
  const p=new URLSearchParams(location.search);if(p.has('code')||p.has('error'))return;
  try{
   if(p.has('shareError'))alert('Partage non enregistré : '+p.get('shareError'));
   if(p.has('capture')&&(p.get('url')||p.get('text'))){const form=new FormData();for(const k of ['url','text','title'])form.set(k,p.get(k)||'');await ShareInbox.put(ShareInbox.fromForm(form))}
   if(p.has('share')||p.has('shareError')||p.has('capture'))history.replaceState(null,'',location.pathname+location.hash);
   await outboxReady;await refreshShareInbox();
   if(sharedRecords.length)await openShared(sharedRecords.find(r=>r.id===p.get('share'))||sharedRecords[0])
  }catch(e){status('Partage : '+e.message)}
 }
 function closeAdd(){if(addMenu){addMenu.remove();addMenu=null}}
 function createAddMenu(anchor){
  closeAdd();const m=node('div','mobile150-add-menu');addMenu=m;
  let actions=area==='repertoires'?[['Nouvel enregistrement',()=>openRecord(true)]]:area==='atelier'?[['Enregistrer un son',()=>openRecord(true)]]:area==='expo'?[['Prendre une photo',()=>photoInput.click()],['Importer des photos',()=>{fileInput.accept='image/*,.heic,.heif,.avif';fileInput.click()}]]:[['Capturer un moment Spotify / YouTube',()=>captureMusicMobile()],['Noter une idée de reprise',()=>editNote(true)],['Écrire une note',()=>editNote(false)],['Ajouter un lien',()=>editNote(false,true)],['Enregistrer un son',()=>recordCarnet()],['Prendre une photo',()=>photoInput.click()],['Importer un fichier',()=>{fileInput.accept='image/*,audio/*,.wav,.mp3,.m4a,.flac,.ogg,.aif,.aiff,.pdf,.txt,.md,.doc,.docx,.rtf,.epub';fileInput.click()}]];
  for(const [name,fn] of actions)m.append(act(name,()=>{closeAdd();fn()}));
  anchor.after(m);
 }
 function editNote(reprise=false,link=false){
  const form=node('form','mobile150-note-form carnet-writing-form');form.innerHTML='<h3>'+(reprise?'Noter une reprise':'Nouvelle note')+'</h3><label>Titre (facultatif pour une réflexion)<input name="name" maxlength="160" placeholder="Titre ou artiste"></label><label>Mon idée<textarea name="note" rows="10" placeholder="Une phrase, une pensée, une observation…"></textarea></label><details class="carnet-note-options"><summary>Étiquettes, lien et classement</summary><div class="mobile151-tags"></div><div class="mobile157-culture-host"></div><label>Lien facultatif<input name="url" type="url" placeholder="https://…"></label><label>Emplacement<select name="category"><option value="libre">Note personnelle · sans catégorie</option><option value="musique">Musique</option><option value="culture">Culture</option><option value="samples">Samples</option></select></label><label class="mobile150-inline"><input type="checkbox" name="reprise"> À reprendre</label></details><div class="mobile150-form-buttons"><button type="button" class="cancel">Annuler</button><button type="submit">Conserver</button></div>';
  const tagsPicker=CarnetTags.mount(form.elements.note,form.querySelector('.mobile151-tags'));form.elements.category.value=reprise?'musique':(area==='carnet'&&category.carnet!=='all'?category.carnet:link?'culture':'libre');const culturePicker=CultureTags.mount(form.querySelector('.mobile157-culture-host'),form.elements.category,(!reprise&&!link&&form.elements.category.value==='libre')?['reflexion']:[]);const sync=()=>form.querySelector('.mobile151-tags').hidden=form.elements.category.value!=='musique';form.elements.category.addEventListener('change',sync);sync();
  form.elements.reprise.checked=reprise;const d=node('dialog','mobile150-dialog carnet-note-dialog');d.append(form);document.body.append(d);form.querySelector('details').open=link;noteWritingSpace(form.elements.note);
  form.querySelector('.cancel').onclick=()=>d.close();
  form.onsubmit=async e=>{e.preventDefault();const n=form.elements.name.value.trim()||((form.elements.category.value==='libre'&&form.elements.note.value.trim())?'Réflexion · '+new Date().toLocaleDateString('fr-FR'):''),u=form.elements.url.value.trim();if(!n)return;if(u&&!/^https?:\/\/[^\s]+$/i.test(u)){alert('Lien invalide');return}
   const item={id:uid(),kind:u?'link':'note',category:form.elements.category.value,name:n,note:form.elements.note.value.trim(),url:u,added:now(),reprise:form.elements.reprise.checked,selectedFrom:'mobile',tags:form.elements.category.value==='musique'?tagsPicker.getTags():[],cultureTags:['culture','libre'].includes(form.elements.category.value)?culturePicker.getTags():[],sent:false};
   const submit=form.querySelector('button[type=submit]');if(submit.disabled)return;submit.disabled=true;
   try{await keepItem(item);revealNewItems('carnet');d.close()}catch(err){alert(err.message);submit.disabled=false}
  };
  d.onclose=()=>d.remove();d.showModal();if(link)form.elements.url.focus();else form.elements.name.focus();
 }
 async function fileImported(input){
  const files=Array.from(input.files||[]),target=area,chosen=category.carnet,chosenSeries=category.expo;input.value='';if(!files.length)return;
  const items=[],errors=[];
  for(const file of files){const error=CarnetMedia.validate(file,target==='expo');if(error){errors.push(file.name+' : '+error);continue}
   const mime=CarnetMedia.mime(file),normalized=file.type===mime?file:new File([file],file.name,{type:mime,lastModified:file.lastModified});
   const cat=target==='expo'?'photographies':chosen==='all'?CarnetMedia.category(normalized):chosen;
   const item=fileItem(normalized,cat);
   if(mime.startsWith('image/')&&files.length===1){
    try{const crop=await PhotoCrop.open(normalized,[],{importing:true});if(crop===null)continue;if(crop.length)item.photoCrop=crop}
    catch(e){if(!confirm(e.message+' Conserver la photo entière ?'))continue}
   }
   if(target==='expo'&&chosenSeries!=='all')item.photoSeries=chosenSeries;items.push(item);
  }
  if(items.length)try{await keepItems(items);revealNewItems(target)}catch(err){errors.push('Import non enregistré : '+err.message)}
  if(errors.length)alert(errors.join('\n'));
 }
 let recStream=null,recorder=null,recChunks=[];
 async function recordCarnet(){
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){alert('Micro indisponible sur cet appareil.');return}
  const d=node('dialog','mobile150-dialog'),content=node('div','mobile150-record');content.append(node('h3',null,'Enregistrer dans le Carnet'));
  const name=node('input');name.placeholder='Nom du son';name.value='Capture '+new Date().toLocaleString('fr-FR');
  const msg=node('p',null,'Prêt');const start=act('● Enregistrer',async()=>{try{recStream=await navigator.mediaDevices.getUserMedia({audio:true});recChunks=[];recorder=new MediaRecorder(recStream);recorder.ondataavailable=e=>{if(e.data.size)recChunks.push(e.data)};recorder.onstop=async()=>{try{const blob=new Blob(recChunks,{type:recorder.mimeType||'audio/webm'});const b=await decode(blob);const wavBlob=wav(b,0,b.duration,false);const file=new File([wavBlob],(name.value.trim()||'Capture')+'.wav',{type:'audio/wav'});const cat=category.carnet==='all'?'samples':category.carnet;await keepItem(fileItem(file,cat));revealNewItems('carnet');d.close()}catch(e){msg.textContent=e.message}finally{recStream?.getTracks().forEach(x=>x.stop())}};recorder.start();msg.textContent='Enregistrement en cours';start.disabled=true;stopButton.disabled=false}catch(e){msg.textContent=e.message}});
  const stopButton=act('■ Arrêter',()=>{if(recorder?.state==='recording')recorder.stop()});stopButton.disabled=true;
  const close=act('Annuler',()=>{if(recorder?.state==='recording'){recorder.onstop=null;recorder.stop()}recStream?.getTracks().forEach(t=>t.stop());d.close()});
  content.append(name,msg,start,stopButton,close);d.append(content);document.body.append(d);d.onclose=()=>d.remove();d.showModal();
 }
 async function showFile(item){
  clean();const d=node('dialog','mobile150-dialog mobile150-preview'),wrap=node('div');
  wrap.append(node('h3',null,item.name));
  const type=CarnetMedia.mime(item.file||item.asset,item.originalName),photoNoteInline=type.startsWith('image/')&&categoryForItem(item)==='culture';
  if(item.note&&!photoNoteInline)wrap.append(node('p',null,item.note));
  try{
   let file=item.file instanceof Blob?item.file:item.file?.mobileRef?await mobileMedia(item.file):item.asset?await mobileMedia({mobileRef:true,asset:item.asset}):null;
   if(!file)throw Error('Fichier non disponible sur cet appareil');
   activeObjectURL=URL.createObjectURL(file.type===type?file:file.slice(0,file.size,type));
   if(type.startsWith('image/')){
    const photo=node('div','mobile150-photo-display');
    const draw=()=>{const im=node('img','mobile150-image');im.alt=item.name;im.onerror=()=>{photo.replaceChildren(node('p',null,'Aperçu non compatible avec cet appareil. Le fichier original est conservé.'))};photo.replaceChildren(PhotoCrop.preview(im,item.photoCrop));im.src=activeObjectURL};
    draw();wrap.append(photo);
    const cropButton=act('Recadrer',async()=>{cropButton.disabled=true;try{const next=await PhotoCrop.open(file,item.photoCrop);if(next!==null&&!PhotoCrop.same(next,item.photoCrop)){await changeCarnetItem(item,{photoCrop:next});item.photoCrop=next;draw()}}catch(e){alert(e.message)}finally{cropButton.disabled=false}});
    wrap.append(cropButton);if(transferablePhoto(item))wrap.append(mobilePhotoButtons(photoSource(item),item));
   }
   else if(type.startsWith('audio/')){let audio=node('audio');audio.src=activeObjectURL;audio.controls=true;wrap.append(audio)}
   else {const link=node('a',null,'Ouvrir le document');link.href=activeObjectURL;link.target='_blank';link.rel='noopener';wrap.append(link)}
  }catch(e){wrap.append(node('p',null,e.message))}
  if(photoNoteInline){const editor=CulturePhotoNote.mount(item,async(base,patch)=>{
   const current=currentItems().find(x=>x.id===item.id);
   if(!current||categoryForItem(current)!=='culture'||!CulturePhotoNote.matches(current,base,patch))throw Error('Cette note ou ses étiquettes ont changé. Rouvre la photo.');
   await changeCarnetItem(current,patch);Object.assign(item,patch);return currentItems().find(x=>x.id===item.id)||item;
  });const photo=wrap.querySelector('.mobile150-photo-display');if(photo)photo.after(editor);else wrap.append(editor)}
  if(activeObjectURL){const a=node('a',null,'Télécharger l’original');a.href=activeObjectURL;a.download=item.originalName||item.name;wrap.append(a)}
  wrap.append(act('Fermer',()=>d.close()));d.append(wrap);document.body.append(d);d.onclose=()=>{clean();d.remove()};d.showModal();
 }
 const thumbURLs=new Set();
 let thumbObserver=null,thumbQueue=[],thumbActive=0;
 function clearThumbs(){thumbObserver?.disconnect();thumbObserver=null;thumbQueue=[];for(const u of thumbURLs)URL.revokeObjectURL(u);thumbURLs.clear()}
 function pumpThumbs(){while(thumbActive<2&&thumbQueue.length){const [item,host]=thumbQueue.shift();if(!host.isConnected)continue;thumbActive++;void (async()=>{try{const blob=await mobileMedia(item.file||{mobileRef:true,asset:item.asset});if(!host.isConnected)return;const type=CarnetMedia.mime(blob,item.originalName),u=URL.createObjectURL(blob.type===type?blob:blob.slice(0,blob.size,type));thumbURLs.add(u);const img=node('img');img.alt=CarnetMedia.title(item)||'Photographie';img.onerror=()=>{if(host.isConnected)host.replaceChildren(node('span',null,'Aperçu indisponible'));URL.revokeObjectURL(u);thumbURLs.delete(u)};host.replaceChildren(PhotoCrop.preview(img,item.photoCrop,true));img.src=u}catch{if(host.isConnected)host.replaceChildren(node('span',null,'Toucher pour ouvrir'))}finally{thumbActive--;pumpThumbs()}})()}}
 function queueThumb(item,host){if('IntersectionObserver' in window){if(!thumbObserver)thumbObserver=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){thumbObserver?.unobserve(e.target);thumbQueue.push([e.target.__expoItem,e.target]);pumpThumbs()}},{rootMargin:'100px'});host.__expoItem=item;thumbObserver.observe(host)}else setTimeout(()=>{if(host.isConnected){thumbQueue.push([item,host]);pumpThumbs()}},0)}
 function photoPreview(item,cls){
  const preview=act('Chargement…',()=>void showFile(item),cls);
  preview.setAttribute('aria-label','Ouvrir '+item.name);
  queueThumb(item,preview);return preview;
 }
 function customPhotoLabel(initial){
  return new Promise(resolve=>{
   const d=node('dialog','mobile150-dialog'),form=node('form','mobile150-note-form'),input=node('input');
   input.maxLength=80;input.value=initial||'';input.placeholder='Nom du label';input.required=true;
   form.append(node('h3',null,'Label personnalisé'),input);
   const actions=node('div','mobile150-form-buttons');actions.append(act('Annuler',()=>d.close()));
   const save=node('button',null,'Enregistrer');save.type='submit';actions.append(save);form.append(actions);
   let result=null;form.onsubmit=e=>{e.preventDefault();const label=CarnetMedia.label(input.value);if(!label)return;result=label;d.close()};
   d.append(form);d.onclose=()=>{d.remove();resolve(result)};document.body.append(d);d.showModal();input.focus();
  })
 }
 function photoLabelPicker(item){
  const select=node('select','expo-label-picker'),old=CarnetMedia.label(item.photoSeries);
  select.setAttribute('aria-label','Label de '+item.name);
  const option=(value,text)=>{const o=node('option',null,text);o.value=value;select.append(o)};
  option('none',old?'Sans label':'＋ Label');
  for(const name of CarnetMedia.seriesOptions([...currentItems(),item]))option('label:'+name,name);
  option('custom','＋ Nouveau label…');select.value=old?'label:'+old:'none';if(old)select.classList.add('has-label');
  select.onchange=async()=>{
   const value=select.value;select.disabled=true;
   try{const next=value==='custom'?await customPhotoLabel(''):value==='none'?'':CarnetMedia.label(value.slice(6));
    if(next!==null&&next!==old)await changeCarnetItem(item,{photoSeries:next});
   }catch(e){alert(e.message)}finally{select.value=old?'label:'+old:'none';select.disabled=false}
  };
  return select
 }
 async function mobileMove(s){
  if(!mobileReady||!folder||driveAuthBusy||pendingText().some(p=>p.song===s.id&&p.field==='song-folder'))return;
  const d=node('dialog','mobile150-dialog'),box=node('div'),select=node('select');const base=s.folder||null,account=folder,toSketch=!isAtelierEntry(s)||isIdea(s);
  box.append(node('h3',null,toSketch?'Déplacer vers Esquisses':'Intégrer au répertoire'),node('p',null,'La fiche complète sera déplacée, sans copie.'));
  if(!toSketch){for(const [id,title] of [['','Répertoires · racine'],...state.folders.filter(f=>WorkspaceRefine.repertoire(state,{folder:f.id})).map(f=>[f.id,PhotoTransfer.folderName(f.name)])]){const opt=node('option',null,title);opt.value=id;select.append(opt)}box.append(select)}
  const go=act('Déplacer',async()=>{go.disabled=true;try{await LyricWatermark.waitForIdle(()=>driveBusy||driveAuthBusy,()=>{});const current=state.songs.find(x=>x.id===s.id);if(!current||(current.folder||null)!==base||folder!==account||pendingText().some(p=>p.song===s.id&&p.field==='song-folder'))throw Error('La fiche a changé. Réessaie.');const p={format:'ailleurs-mobile-song-move-v1',id:uid(),song:s.id,field:'song-folder',base,next:toSketch?'@esquisses':select.value||null,created:now(),folder:account,sent:false};const next=[...textOutbox,p];await write('text-outbox-v1',next);textOutbox=next;d.close();render();status('Déplacement enregistré · en attente du Mac');if(driveSession||driveAccess)void autoDrive()}catch(e){go.disabled=false;alert(e.message)}});
  box.append(go,act('Annuler',()=>d.close()));d.append(box);d.onclose=()=>d.remove();document.body.append(d);d.showModal()
 }
 async function renderPhotoMirrors(list){
  const valid=im=>PhotoTransfer.imageType(im.asset?.type)||/^data:image\/(png|jpeg|webp|gif);base64,/.test(im.data||'');
  const groups=await WorkspaceRefine.photos(state,currentItems().filter(it=>it.kind==='file'&&PhotoTransfer.imageType(CarnetMedia.mime(it.file,it.originalName))),im=>im.data?fetch(im.data).then(r=>r.blob()):mobileMedia({mobileRef:true,asset:im.asset}),it=>it.file instanceof Blob?Promise.resolve(it.file):mobileMedia(it.file||{mobileRef:true,asset:it.asset}),assetHash,valid);
  if(!list.isConnected||area!=='expo')return;const cat=category.expo||'all',q=$('search').value.toLowerCase().trim();
  for(const g of groups.filter(g=>(cat==='all'||g.series.has(cat))&&(!q||g.standalone.some(x=>x.name?.toLowerCase().includes(q))||g.uses.some(u=>u.song.name.toLowerCase().includes(q)||u.im.name?.toLowerCase().includes(q))))){
   const item=g.standalone[0],use=g.uses[0],card=item?photoCard(item):node('div','mobile150-card expo-card');
   if(!item){const img=node('img','mobile150-image');img.alt=use.im.name||'Photo';const view=act('',()=>songPhotoGallery(use.song,use.im.id),'expo-preview');view.append(PhotoCrop.preview(img,use.im.photoCrop));card.append(view);if(use.im.thumb||use.im.data)img.src=use.im.thumb||use.im.data;else void mobileMedia({mobileRef:true,asset:use.im.asset}).then(async blob=>{if(img.isConnected)img.src=await blob64(blob)}).catch(()=>{img.alt='Aperçu indisponible'})}
   for(const duplicate of g.standalone.slice(1))card.append(act('Autre fiche personnelle · '+duplicate.name,()=>showCarnetActions(card,duplicate)));
   const seen=new Set();for(const u of g.uses){if(seen.has(u.song.id))continue;seen.add(u.song.id);card.append(act('↗ '+u.song.name,()=>openEntry(u.song.id),'mirrorSongLink'))}list.append(card)
  }
  if(list.children.length===1)list.append(node('p','mobile150-empty','Aucune photo dans cette catégorie.'));window.AilleursMasonry?.mount(list,'.mobile150-card')
 }
 function photoCard(item){
  const c=node('div','mobile150-card expo-card');c.append(photoPreview(item,'expo-preview'));
  const title=CarnetMedia.title(item);if(title)c.append(node('strong',null,title));if(item.note)c.append(node('p','mobile150-summary',item.note));
  const foot=node('div','expo-foot');foot.append(photoLabelPicker(item));const menu=act('⋯',()=>showCarnetActions(c,item),'mobile151-menu-button');menu.setAttribute('aria-label','Options pour '+item.name);foot.append(menu);c.append(foot);
  if(photoPending(photoSource(item)))c.append(node('small',null,'Transfert en attente du Mac'));if(item.pending)c.append(node('small',null,item.sent?'En attente du Mac':'À synchroniser'));return c
 }
 function writtenNoteTile(i){
  const cat=categoryForItem(i),cultural=['culture','libre'].includes(cat),defs=cultural?CultureTags.defs:CarnetTags.defs;
  const tags=(cultural?cultureLabels(i):musicLabels(i)).map(id=>defs.find(x=>x.id===id)).filter(Boolean);
  const c=act('',()=>displayMusicMoments(i),'mobile150-card carnet-note-tile');
  c.setAttribute('aria-label','Ouvrir la note '+i.name);
  if(tags.length){c.style.setProperty('--music-tint',tags[0].color);c.classList.add('mobile154-tinted')}
  const artwork=window.CarnetVisual?.visual(i);if(artwork)c.append(artwork);c.append(node('span','carnet-note-tile-title',i.name));
  if(String(i.note||'').trim())c.append(node('span','carnet-note-tile-text',i.note.trim()));
  const foot=node('span','carnet-note-tile-foot'),tagRow=node('span','carnet-note-tile-tags');
  for(const tag of tags.slice(0,2)){const chip=node('span','carnet-note-tile-tag',tag.label);chip.style.setProperty('--note-tag',tag.color);tagRow.append(chip)}
  if(tags.length>2){const more=node('span','carnet-note-tile-more','+'+(tags.length-2));more.setAttribute('aria-label',(tags.length-2)+' autres étiquettes');tagRow.append(more)}
  if(tags.length)foot.append(tagRow);
  const meta=[categoryLabel(cat),...(i.reprise?['À reprendre']:[]),...(i.moments?.length?[i.moments.length+' moment'+(i.moments.length>1?'s':'')]:[])];
  foot.append(node('span','carnet-note-tile-meta',meta.join(' · ')));
  if(i.pending)foot.append(node('span','carnet-note-tile-sync',i.sent?'En attente du Mac':'À synchroniser'));
  c.append(foot);return c;
 }
 function card(item){
  const c=node('div','mobile150-card');
  if(item.kind==='song'&&area==='atelier'){
   const s=item.s,original=state.songs.find(x=>x.id===s.id),sketch=WorkspaceRefine.sketch(state,s),audio=primaryIdea(s);
   c.classList.add('atelierCard');if(sketch){c.classList.add('atelierSketch');c.style.setProperty('--item-color',Artistic.songColor(state,s))}
   const row=node('div','atelierCardHead'),title=act(s.name,()=>openEntry(s.id),'mobile150-card-title');row.append(title);
   const more=act('⋯',()=>editAtelierCard(original),'atelierCardMore');more.setAttribute('aria-label','Modifier '+s.name);row.append(more);c.append(row);
   const note=WorkspaceRefine.comment(s,TextStyle.plain);if(note)c.append(node('p','atelierComment',note));
   const meta=WorkspaceRefine.meta(state,s,audio);if(meta)c.append(node('small',null,meta));
   const value=WorkspaceRefine.potential(s);if(!sketch&&value!==null){const meter=node('div','atelierPotential'),bar=node('progress');bar.max=100;bar.value=value;bar.setAttribute('aria-label','Potentiel');meter.append(bar,node('span',null,value+' %'));c.append(meter)}
   if(audio)c.append(act('▶ Écouter',()=>void playNavIdea(audio),'mobile150-play'));
   if(atelierPending(s))c.append(node('small',null,'En attente du Mac'));
   return c;
  }
  if(item.kind==='song'){
   const cat=IDEA_CATEGORIES.find(x=>x[0]===item.s.ideaCategory)?.[1];
   const b=act(item.name,()=>openEntry(item.id),'mobile150-card-title');
   c.append(b);if(window.Artistic){const tint=Artistic.songColor(state,item.s);c.style.borderLeft='4px solid '+tint;b.style.color=tint;const t=Artistic.songTheme(state,item.s);if(t)c.append(node('small',null,t.name))}if(item.legacy)c.append(node('small',null,'Sample · ancienne inspiration'));
   else if(cat)c.append(node('small',null,cat));
   const a=primaryIdea(item.s);if(a)c.append(act('▶ Écouter',()=>void playNavIdea(a),'mobile150-play'));
  }else{
   const i=item.i;
   if(area==='carnet'&&(i.kind==='note'||i.kind==='link'&&String(i.note||'').trim()))return writtenNoteTile(i);
   const isPhoto=i.kind==='file'&&CarnetMedia.mime(i.file||i.asset,i.originalName).startsWith('image/');
   if(area==='expo'&&isPhoto)return photoCard(i);
   if(area==='carnet'&&isPhoto){c.classList.add('carnet-photo-card');c.append(photoPreview(i,'carnet-mini-photo'));if(photoPending(photoSource(i)))c.append(node('small',null,'Transfert en attente du Mac'))}
   if(categoryForItem(i)==='musique'&&i.kind!=='file'){
    const tint=primaryMusicColor(i);
    if(tint){c.style.setProperty('--music-tint',tint);c.classList.add('mobile154-tinted')}
    c.classList.add('mobile156-music-card');
    const title=act(i.name,()=>displayMusicMoments(i),'mobile156-music-title');
    title.setAttribute('aria-label','Ouvrir la référence '+i.name);
    const artwork=window.CarnetVisual?.visual(i);if(artwork)c.append(artwork);c.append(title);if(musicLabels(i).length)c.append(CarnetTags.display(musicLabels(i)));const opts=act('⋯',()=>showCarnetActions(c,i),'mobile151-menu-button');opts.setAttribute('aria-label','Options pour '+i.name);c.append(opts);return c;
   }
   const tint=primaryMusicColor(i);if(tint){c.style.setProperty('--music-tint',tint);c.classList.add('mobile154-tinted')}
   const visibleName=isPhoto?(window.CarnetVisual?.photoTitle(i)??i.name):i.name;if(visibleName)c.append(node('strong',null,visibleName));c.append(node('small',null,(i.pending?(i.sent?'En attente du Mac · ':'À synchroniser · '):'')+categoryLabel(categoryForItem(i))+(i.sampleTag?' · '+i.sampleTag:'')));
   if(i.note)c.append(node('p','mobile150-summary',i.note));
   if(i.reprise)c.append(node('small','mobile150-reprise','À reprendre'));if(['culture','libre'].includes(categoryForItem(i))&&cultureLabels(i).length)c.append(CultureTags.display(cultureLabels(i)));else if(musicLabels(i).length)c.append(CarnetTags.display(musicLabels(i)));if(i.moments?.length)c.append(act(i.moments.length+' moment'+(i.moments.length>1?'s':'')+' · Voir',()=>displayMusicMoments(i),'mobile153-open-moments'));
   if(i.kind==='file'&&!isPhoto)c.append(act(CarnetMedia.mime(i.file||i.asset,i.originalName).startsWith('audio/')?'▶ Écouter':'Ouvrir',()=>void showFile(i)));
   /* L'adresse complète n'apparaît pas sur la vignette. Elle reste dans la référence. */
   if(i.url){const a=node('a',null,'Ouvrir la source');a.href=i.url;a.target='_blank';a.rel='noopener noreferrer';c.append(a)}
   const options=act('⋯',()=>showCarnetActions(c,i),'mobile151-menu-button');
   options.setAttribute('aria-label','Options pour '+i.name);c.append(options);
  }
  return c;
 }
 function update(){
  if(!initialized)return;
  if(selected){frontPage=null;if(area!==areaFor(selected))area=areaFor(selected)}
  const oldLab=panel.querySelector('.laboRoot');if(oldLab&&(area!=='labo'||frontPage))AilleursLabo.stop();clearThumbs();window.AilleursMasonry?.clear();panel.replaceChildren();
  window.MobileIdentity?.renderPortrait($('mobileArtist'),state,frontPage==='artist');
  const carnetDetail=area==='carnet'&&!!selected&&state.songs.some(x=>x.id===selected);
  searchWrap.hidden=!!frontPage||carnetDetail;
  const top=node('div','mobile150-top'),tabs=node('div','mobile150-tabs');
  for(const [key,name] of SPACES){const b=act(name,()=>enter(key),!frontPage&&area===key?'active':'');b.setAttribute('aria-pressed',String(!frontPage&&area===key));tabs.append(b)}
  top.append(tabs);if(sharedRecords.length)top.append(act('Partages à importer · '+sharedRecords.length,()=>void openShared(sharedRecords[0]),'sharePendingButton'));
  if(frontPage){
   panel.append(top);document.body.classList.remove('mobile-v150-detail');document.body.classList.add('mobile-v150-overview');
   if(frontPage==='home')window.MobileIdentity?.renderHome(panel,state,openHomeCapture);
   else window.MobileIdentity?.renderArtist(panel,state);
   return;
  }
  if(area==='labo'){
   panel.append(top);searchWrap.hidden=true;document.body.classList.remove('mobile-v150-detail');document.body.classList.add('mobile-v150-overview');
   const lab=oldLab||node('section','laboRoot');panel.append(lab);
   AilleursLabo.mount(lab,{items:currentItems,id:uid,keep:keepItems,load:it=>it.file instanceof Blob?Promise.resolve(it.file):mobileMedia(it.file||{mobileRef:true,asset:it.asset})});
   saveView();return;
  }
  if(!carnetDetail){
  const strip=node('div','mobile150-choices'),label=node('label','mobile150-picker-wrap');
  const pick=node('select','mobile150-picker');
  for(const [id,title] of options()){const o=node('option',null,title);o.value=id;pick.append(o)}
  if(!options().some(x=>x[0]===category[area]))category[area]='all';
  pick.value=category[area];
  pick.onchange=()=>{category[area]=pick.value;resetCarnetFilters();saveView();if(selected){stop();stopScene();selected=null;document.body.classList.remove('songOpen')}update()};
  if(area==='carnet'){const chips=node('div','carnetCategoryChips');for(const [id,title] of options()){const b=act(title,()=>{category.carnet=id;resetCarnetFilters();saveView();update()},id===category.carnet?'active':'');b.setAttribute('aria-pressed',String(id===category.carnet));chips.append(b)}strip.append(chips)}else{label.append(node('span',null,area==='expo'?'Label':area==='atelier'?'Afficher':'Catégorie'),pick);strip.append(label)}
  const add=act('+',()=>addMenu?closeAdd():createAddMenu(add),'mobile150-add');add.setAttribute('aria-label','Ajouter dans '+area);
  strip.append(add);top.append(strip);if(area==='atelier'&&!selected){const sort=node('select','atelierSort');sort.setAttribute('aria-label','Trier l’Atelier');for(const [id,title] of WorkspaceRefine.sorts.filter(([id])=>category.atelier!=='esquisses'||!id.startsWith('potential'))){const opt=node('option',null,title);opt.value=id;sort.append(opt)}sort.value=atelierSortFor(category.atelier);sort.onchange=()=>{atelierSort=sort.value;try{localStorage.setItem('ailleurs-atelier-sort',atelierSort)}catch{}update()};top.append(sort)}
  if(area==='repertoires'){const row=node('div','emotionFilterRow'),filter=act('☷',()=>{const d=node('dialog','mobile150-dialog'),box=node('div');box.append(node('h3',null,'Filtrer par émotion'));for(const t of [{id:'all',name:'Toutes les émotions'},...Artistic.emotionCollections(state)]){const b=act(t.name,()=>{emotionFilter=t.id;selected=null;stop();stopScene();d.close();update()},'emotionOption');if(t.color)b.style.color=t.color;box.append(b)}box.append(act('Fermer',()=>d.close()));d.append(box);d.onclose=()=>d.remove();document.body.append(d);d.showModal()},'emotionFilterButton');filter.setAttribute('aria-label','Filtrer par émotion');row.append(filter);const e=Artistic.emotionCollections(state).find(x=>x.id===emotionFilter);if(e){const b=act(e.name+' ×',()=>{emotionFilter='all';selected=null;update()},'emotionFilterButton');if(e.color)b.style.color=e.color;row.append(b)}strip.insertBefore(row,add)}
  if(area==='carnet'&&category.carnet==='musique'){
   const filters=node('div','mobile154-music-filters');
   for(const option of [{id:'all',label:'Tout',color:null},...CarnetTags.defs]){
    const b=act(option.label,()=>{musicTagFilter=option.id;update()},'mobile154-tag-filter'+(musicTagFilter===option.id?' selected':''));
    b.setAttribute('aria-pressed',String(musicTagFilter===option.id));
    if(option.color)b.style.setProperty('--music-tint',option.color);
    filters.append(b);
   }
   top.append(filters);
  }
  if(area==='carnet'&&category.carnet==='culture'){const tags=node('div','mobile154-music-filters');for(const opt of [{id:'all',label:'Tout',color:null},...CultureTags.defs]){const b=act(opt.label,()=>{cultureTagFilter=opt.id;update()},'mobile154-tag-filter'+(cultureTagFilter===opt.id?' selected':''));if(opt.color)b.style.setProperty('--music-tint',opt.color);tags.append(b)}top.append(tags)}
  if(area==='carnet'&&category.carnet==='samples'){
   const tags=node('div','mobile150-sample-tags');for(const [id,title] of SAMPLE_TAGS){tags.append(act(title,()=>{sampleTag=id;saveView();update()},id===sampleTag?'active':''))}top.append(tags);
  }
  }
  panel.append(top);
  const main=document.querySelector('main');
  if(selected&&state.songs.some(x=>x.id===selected)){document.body.classList.add('mobile-v150-detail');document.body.classList.remove('mobile-v150-overview');main.hidden=false;
   const back=act('‹ '+(SPACES.find(x=>x[0]===area)?.[1]||'Retour'),()=>{selected=null;stop();stopScene();document.body.classList.remove('songOpen');update()},'mobile150-back');
   panel.append(back);
  }else{
   document.body.classList.remove('mobile-v150-detail');document.body.classList.add('mobile-v150-overview');
   const list=node('section','mobile150-list'+(area==='expo'?' expo-grid':'')),head=node('h2',null,SPACES.find(x=>x[0]===area)?.[1]||'');
   list.append(head);if(area==='expo'){panel.append(list);void renderPhotoMirrors(list);saveView();return}const results=totalVisible();
   if(!results.length)list.append(node('p','mobile150-empty','Aucun élément dans cette catégorie.'));
   else for(const i of results)list.append(card(i));
   panel.append(list);
   if(area==='carnet'||area==='expo')window.AilleursMasonry?.mount(list,'.mobile150-card');
  }
  saveView();
 }
 async function sendCarnetProposals(f){
  const pending=carnetOutbox.filter(i=>!i.sent);if(!pending.length)return;
  const existing=await driveList("trashed = false and '"+f+"' in parents and appProperties has { key='songbook' and value='mobile-carnet-v1' }");
  const assets=await driveList("trashed = false and '"+f+"' in parents and appProperties has { key='songbook' and value='mobile-carnet-media-v1' }");
  const failures=[];for(const item of pending){
   try{if(!folder||folder!==f||item.driveFolder&&item.driveFolder!==f)throw Error('Carnet : compte Drive différent.');
   let asset=null;
   if(item.kind==='file'){
    if(!(item.file instanceof Blob))throw Error('Carnet : fichier local absent.');
    const hash=await assetHash(item.file);
    let old=assets.find(x=>x.appProperties?.entryId===item.id);
    if(old&&old.appProperties.sha256!==hash)throw Error('Carnet : fichier distant différent.');
    const id=old?.id||await driveUploadBlob(f,item.file,item.originalName||item.name,{songbook:'mobile-carnet-media-v1',entryId:item.id,sha256:hash});
    asset={id,hash,size:item.file.size,type:item.file.type||'application/octet-stream'};
   }
   const {file,sent,pending,selectedFrom,driveFolder,...cleanItem}=item;
   const entry={format:'ailleurs-mobile-carnet-v1',...cleanItem,...(asset?{asset}:{})};
   const blob=new Blob([JSON.stringify(entry)],{type:'application/json'}),hash=await assetHash(blob);
   const other=existing.find(x=>x.appProperties?.entryId===item.id);
   if(other&&other.appProperties.sha256!==hash)throw Error('Carnet : proposition distante différente.');
   if(!other)await driveUploadBlob(f,blob,'CARNET_'+item.id+'.json',{songbook:'mobile-carnet-v1',entryId:item.id,sha256:hash});
   await locked(async()=>{const next=carnetOutbox.map(x=>x.id===item.id?{...x,sent:true}:x);await write('carnet-outbox-v1',next);carnetOutbox=next});
   }catch(e){failures.push(item.name+' : '+e.message)}
  }
  if(failures.length){update();throw Error(failures.length+' import(s) à réessayer · '+failures[0])}
  status('Carnet envoyé vers Drive · en attente de réception sur le Mac');update();
 }
 sync=async function(){await outboxReady;await baseSync();try{await cleanAcknowledgedCarnetEdits()}catch(e){status('Carnet local : '+e.message)}if(!driveBusy&&folder&&mobileReady&&driveAccess&&!carnetTransferBusy){carnetTransferBusy=true;try{let failure=null;try{await sendCarnetProposals(folder)}catch(e){failure=e}try{await sendCarnetEdits(folder)}catch(e){failure=failure||e}try{await sendPhotoTransfers(folder)}catch(e){failure=failure||e}if(failure)throw failure}catch(e){status('Carnet non synchronisé : '+e.message)}finally{carnetTransferBusy=false}}};
 // Barre commune hors de l’ancien panneau des dossiers.
 panel=node('section','mobile150-workspaces');
 document.querySelector('main').before(panel);
 const searchWrap=node('div','mobile150-searchbar'),globalSearch=node('input');globalSearch.type='search';globalSearch.placeholder='Rechercher partout…';globalSearch.setAttribute('aria-label','Rechercher des chansons, idées, articles et samples');globalSearch.oninput=()=>{$('search').value=globalSearch.value;if(!selected)update()};searchWrap.append(globalSearch);panel.after(searchWrap);
 dialog=node('dialog','mobile150-dialog');
 fileInput=node('input');fileInput.type='file';fileInput.multiple=true;fileInput.accept='image/*,audio/*,.wav,.mp3,.m4a,.flac,.ogg,.pdf,.txt,.md,.doc,.docx';
 photoInput=node('input');photoInput.type='file';photoInput.accept='image/*';photoInput.capture='environment';
 fileInput.hidden=photoInput.hidden=true;document.body.append(fileInput,photoInput);
 fileInput.onchange=()=>void fileImported(fileInput);photoInput.onchange=()=>void fileImported(photoInput);
 $('back').onclick=()=>{selected=null;document.body.classList.remove('songOpen');update()};
 $('homeBrand').onclick=()=>showFront('home');$('mobileArtist').onclick=()=>showFront('artist');
 $('search').addEventListener('input',()=>{if(!selected)update()});
 // Actualisation après l’ouverture asynchrone de la bibliothèque.
 const loadOutbox=async()=>{for(let n=0;n<40&&!db;n++)await new Promise(r=>setTimeout(r,50));if(db){try{carnetOutbox=await read('carnet-outbox-v1')||[];carnetEdits=await read('carnet-edits-v1')||[];photoTransfers=await read('photo-transfers-v1')||[]}catch(e){console.warn('Carnet local',e)}}update()};
 initialized=true;outboxReady=loadOutbox();void resumeSharedCapture();
 update();
})();