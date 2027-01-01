(function(root){
'use strict';
const categories=[['culture','Carnet · Culture'],['musique','Carnet · Musique'],['libre','Carnet · Réflexions'],['photographies','Photos']];
const imageType=t=>/^image\/(png|jpeg|webp|gif)$/.test(t||'');
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,120}$/.test(x);
function item(lib,src){return src.owner==='carnet'?(lib.carnet?.items||[]).find(x=>x.id===src.id&&x.kind==='file'&&x.category===src.category):lib.songs.find(s=>s.id===src.owner)?.images?.find(x=>x.id===src.id)}
function valid(p){return p&&validId(p.id)&&['move','copy'].includes(p.mode)&&validId(p.src?.owner)&&validId(p.src?.id)&&validId(p.dest?.owner)&&/^[a-f0-9]{64}$/.test(p.hash||'')&&(p.dest.owner!=='carnet'||categories.some(c=>c[0]===p.dest.category))&&!(p.src.owner===p.dest.owner&&(p.src.owner!=='carnet'||p.src.category===p.dest.category))}
function folderName(name){return /^en[ -]cours$/i.test(String(name).trim())?'EN COURS':String(name||'')}
function folderGroup(lib,s){
 const path=[],seen=new Set();let id=s.folder;
 while(id&&!seen.has(id)){seen.add(id);if(id==='atelier-ideas')return 'Atelier'+(path.length?' · '+path.join(' / '):'');
 const f=lib.folders?.find(x=>x.id===id);if(!f)break;path.unshift(folderName(f.name));id=f.parent}
 return 'Répertoires'+(path.length?' · '+path.join(' / '):'');
}
function targets(lib,src){return [...categories.map(([category,label])=>({owner:'carnet',category,group:category==='photographies'?'Photos':'Carnet',label:label.split(' · ').at(-1)})),...lib.songs.filter(s=>s.id!==src.owner).map(s=>({owner:s.id,group:folderGroup(lib,s),label:s.name}))].filter(d=>!(d.owner===src.owner&&d.category===src.category))}
function dialog(lib,src,mode,run,preferred){
 const d=document.createElement('dialog');d.className='photoTransferDialog';const h=document.createElement('h3');h.textContent=mode==='move'?'Déplacer la photo':'Copier la photo';const form=document.createElement('form');const select=document.createElement('select');select.setAttribute('aria-label','Destination');
 const opts=targets(lib,src),groups=new Map();for(const [i,t] of opts.entries()){if(!groups.has(t.group)){const g=document.createElement('optgroup');g.label=t.group;groups.set(t.group,g);select.append(g)}const o=document.createElement('option');o.value=i;o.textContent=t.label;groups.get(t.group).append(o);if(preferred&&t.owner===preferred.owner&&t.category===preferred.category)select.value=i}
 const actions=document.createElement('div');actions.className='photoTransferActions';const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Annuler';cancel.onclick=()=>d.close();const go=document.createElement('button');go.textContent=mode==='move'?'Déplacer':'Copier';go.type='submit';go.disabled=!opts.length;actions.append(cancel,go);form.append(h,select,actions);d.append(form);d.onclose=()=>d.remove();form.onsubmit=async e=>{e.preventDefault();go.disabled=cancel.disabled=select.disabled=true;try{await run(opts[Number(select.value)]);d.close()}catch(err){alert(err.message);go.disabled=cancel.disabled=select.disabled=false}};d.addEventListener('cancel',e=>{if(go.disabled)e.preventDefault()});document.body.append(d);d.showModal();
}
root.PhotoTransfer={categories,imageType,item,valid,targets,dialog,folderName,folderGroup};
})(globalThis);
