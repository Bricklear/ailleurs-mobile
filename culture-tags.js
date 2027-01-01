'use strict';
/* Culture et réflexions — même schéma que sur Mac. */
window.CultureTags=(()=>{
 const defs=[['film','Film','#aab9cf'],['bd','BD','#d5bca4'],['livres','Livres','#e2c18f'],['photos','Photos','#9acbd1'],['peintures','Peintures','#d4a9bd'],['exposition','Exposition','#b2c9b0'],['serie','Série','#b9accc'],['artiste','Artiste','#c9b7ac'],['reflexion','Réflexion','#a5bcbc']].map(([id,label,color])=>({id,label,color}));
 const valid=tags=>[...new Set((Array.isArray(tags)?tags:[]).filter(id=>defs.some(t=>t.id===id)))];
 const display=tags=>{const box=document.createElement('div');box.className='mobile157-tags';for(const id of valid(tags)){const t=defs.find(x=>x.id===id);const badge=document.createElement('span');badge.className='mobile157-tag';badge.style.setProperty('--culture-accent',t.color);badge.textContent=t.label;box.append(badge)}return box};
 function mount(host,catSelect,initial=[]){const selected=new Set(valid(initial));host.className='mobile157-tag-editor';const label=document.createElement('small');label.textContent='Étiquettes culturelles (facultatives)';host.append(label);const list=document.createElement('div');list.className='mobile157-tags';host.append(list);
  function paint(){const cat=catSelect.value;host.hidden=!['culture','libre'].includes(cat);list.replaceChildren();if(host.hidden)return;for(const t of defs.filter(t=>cat==='culture'||t.id==='reflexion')){const b=document.createElement('button');b.type='button';b.className='mobile157-tag'+(selected.has(t.id)?' selected':'');b.style.setProperty('--culture-accent',t.color);b.textContent=t.label;b.setAttribute('aria-pressed',String(selected.has(t.id)));b.onclick=()=>{selected.has(t.id)?selected.delete(t.id):selected.add(t.id);paint()};list.append(b)}}catSelect.addEventListener('change',paint);paint();return{getTags:()=>valid([...selected])};}
 return Object.freeze({defs,valid,display,mount});
})();

/* Carnet / Expo : classification des fichiers (y compris les fichiers sans MIME). */
window.CarnetMedia=(()=>{
 const types={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',heic:'image/heic',heif:'image/heif',avif:'image/avif',bmp:'image/bmp',tif:'image/tiff',tiff:'image/tiff',wav:'audio/wav',aif:'audio/aiff',aiff:'audio/aiff',mp3:'audio/mpeg',m4a:'audio/mp4',aac:'audio/aac',flac:'audio/flac',ogg:'audio/ogg',opus:'audio/ogg',webm:'audio/webm',pdf:'application/pdf',txt:'text/plain',md:'text/markdown',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',rtf:'application/rtf',html:'text/html',htm:'text/html',epub:'application/epub+zip'};
 function mime(file,name=''){const t=file?.type||file?.asset?.type||'';return (!t||t==='application/octet-stream'||t.startsWith('application/x-')||t==='application/ogg')?(types[String(name||file?.name||'').split('.').pop().toLowerCase()]||t||'application/octet-stream'):t}
 function category(file){const t=mime(file);return t.startsWith('audio/')?'samples':/^(text\/|application\/(pdf|rtf|msword|epub|vnd\.openxmlformats))/.test(t)?'culture':'musique'}
 function validate(file,expo=false){const t=mime(file);if(!file.size||file.size>75*1024*1024)return 'Fichier vide ou supérieur à 75 Mo';if(expo&&!t.startsWith('image/'))return 'Photos accepte uniquement des images';if(!/^(image\/|audio\/|text\/|application\/(pdf|rtf|msword|epub\+zip|vnd\.openxmlformats-officedocument\.wordprocessingml\.document))/.test(t))return 'Format non accepté';return ''}
 const series=['Paysages','Architecture','Matières','Instants','Lumières','Errances'];
 const label=x=>String(x||'').trim().slice(0,80);
 function seriesOptions(items){return [...new Set([...series,...items.map(x=>label(x.photoSeries)).filter(Boolean).sort((a,b)=>a.localeCompare(b,'fr'))])]}
 function title(item){return item.originalName&&item.name===item.originalName.replace(/\.[^.]+$/,'')?'':item.name||''}
 return Object.freeze({mime,category,validate,series,label,seriesOptions,title});
})();

// Notes and cultural labels on a photo: metadata only, never touch the media.
window.CulturePhotoNote=(()=>{
 const fields=item=>({note:String(item.note||''),cultureTags:CultureTags.valid(item.cultureTags)});
 const equal=(a,b)=>Array.isArray(a)||Array.isArray(b)?JSON.stringify(a)===JSON.stringify(b):a===b;
 function changes(base,next){return Object.fromEntries(Object.keys(base).filter(k=>!equal(base[k],next[k])).map(k=>[k,next[k]]))}
 function matches(item,base,patch){const current=fields(item);return Object.keys(patch).every(k=>equal(current[k],base[k])||equal(current[k],patch[k]))}
 function mount(item,commit){
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
  const button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b};
  let saved=fields(item);
  const section=el('section',undefined,'culturePhotoNote'),read=el('div',undefined,'culturePhotoRead'),edit=el('div',undefined,'culturePhotoEdit');
  const label=el('label','Ma note'),note=el('textarea');note.rows=6;note.maxLength=50000;note.placeholder='Une idée, une impression, un détail à retenir…';label.append(note);
  const tagHost=el('div');
  let picker;
  const toggle=button('',()=>{edit.hidden=false;read.hidden=true;note.value=saved.note;tagHost.replaceChildren();const cat=el('select'),opt=el('option','Culture');opt.value='culture';cat.append(opt);cat.value='culture';picker=CultureTags.mount(tagHost,cat,saved.cultureTags);note.focus()});
  toggle.className='culturePhotoNoteButton';
  const reset=()=>{read.replaceChildren();if(saved.cultureTags.length)read.append(CultureTags.display(saved.cultureTags));if(saved.note)read.append(el('p',saved.note,'culturePhotoNoteText'));toggle.textContent=saved.note?'Modifier la note et les étiquettes':'+ Note et étiquettes';read.append(toggle);read.hidden=false;edit.hidden=true};
  const cancel=button('Annuler',reset),save=button('Enregistrer',async()=>{
   const next={note:note.value,cultureTags:picker.getTags()},patch=changes(saved,next);
   if(!Object.keys(patch).length){reset();return}
   // Preserve the existing note if it already exceeds the normal writing limit.
   if('note'in patch&&next.note.length>50000){alert('La note dépasse 50 000 caractères.');return}
   save.disabled=cancel.disabled=true;
   try{const actual=await commit(saved,patch);saved=fields(actual||{...saved,...patch});reset()}catch(e){alert(e?.message||String(e))}finally{save.disabled=cancel.disabled=false}
  });
  const actions=el('div',undefined,'culturePhotoNoteActions');actions.append(cancel,save);edit.append(label,tagHost,actions);section.append(read,edit);reset();return section;
 }
 return {fields,changes,matches,mount}
})();
