'use strict';
window.WorkspaceRefine=(()=>{
 const ATELIER='atelier-ideas',SKETCH='atelier-esquisses';
 const named=f=>String(f?.name||'').trim().toLowerCase()==='esquisses';
 function desc(lib,id,root){const seen=new Set();while(id&&!seen.has(id)){if(id===root)return true;seen.add(id);id=lib.folders.find(f=>f.id===id)?.parent}return false}
 const isSketch=(lib,id)=>lib.folders.some(f=>named(f)&&desc(lib,id,f.id));
 function ensure(lib){if(!lib.folders.some(f=>f.id===ATELIER))lib.folders.push({id:ATELIER,name:'Atelier',parent:null});let f=lib.folders.find(f=>named(f)&&desc(lib,f.id,ATELIER));if(!f){let id=SKETCH;while(lib.folders.some(f=>f.id===id))id+='-x';f={id,name:'ESQUISSES',parent:ATELIER};lib.folders.push(f)}return f.id}
 function migrate(lib){let changed=false;for(const f of lib.folders.filter(f=>named(f)&&f.id!==ATELIER)){for(const s of lib.songs.filter(s=>desc(lib,s.folder,f.id)))if(s.atelierSong!==true){s.atelierSong=true;changed=true}if(!desc(lib,f.id,ATELIER)&&!desc(lib,ATELIER,f.id)){if(!lib.folders.some(x=>x.id===ATELIER))lib.folders.push({id:ATELIER,name:'Atelier',parent:null});f.parent=ATELIER;changed=true}}return changed}
 const repertoire=(lib,s)=>!desc(lib,s.folder,ATELIER)&&!isSketch(lib,s.folder);
 function songs(lib,cat,emotion){return (Artistic.entries(lib,cat)||lib.songs).filter(s=>repertoire(lib,s)&&(cat==='all'||Artistic.isCollection(cat)||desc(lib,s.folder,cat))&&(emotion==='all'||s.themeId===emotion))}
 function atelierMatch(lib,s,cat){return cat==='all'||(cat==='esquisses'?isSketch(lib,s.folder):!isSketch(lib,s.folder)&&s.ideaCategory===cat)}
 function packetValid(p,m){const id=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,128}$/.test(x);return p?.format==='ailleurs-mobile-song-move-v1'&&p.id===m.editId&&/^[a-f0-9-]{36}$/i.test(p.id)&&id(p.song)&&p.song===m.songId&&p.field==='song-folder'&&(p.base===null||id(p.base))&&(p.next===null||p.next==='@esquisses'||id(p.next))}
 function decision(lib,s,current,p){if(p.next==='@esquisses'){if(isSketch(lib,current))return 'same'}else{if(p.next&&(!lib.folders.some(f=>f.id===p.next)||desc(lib,p.next,ATELIER)||isSketch(lib,p.next)))return 'invalid';if((current||null)===p.next)return 'same'}return (current||null)===p.base?'apply':'conflict'}
 const validHash=h=>typeof h==='string'&&/^[a-f0-9]{64}$/i.test(h);
 async function photos(lib,items,loadSong,loadItem,hash,validPhoto){const groups=new Map();const refHash=x=>[x?.nativePhoto?.hash,x?.asset?.hash,x?.file?.hash,x?.file?.asset?.hash].find(validHash);
 async function add(x,source,loader,fallback){let key=refHash(x);if(!key)try{key=await hash(await loader(x))}catch{}key=validHash(key)?key.toLowerCase():fallback;let g=groups.get(key);if(!g){g={key,standalone:[],uses:[],series:new Set()};groups.set(key,g)}if(source.song)g.uses.push(source);else g.standalone.push(x);if(x.photoSeries)g.series.add(x.photoSeries)}
 for(const x of items.filter(x=>x.category==='photographies'&&x.kind==='file'))await add(x,{},loadItem,'item:'+x.id);
 for(const song of lib.songs.filter(s=>repertoire(lib,s)))for(const im of (song.images||[]).filter(validPhoto))await add(im,{song,im},loadSong,'song:'+song.id+':'+im.id);
 return [...groups.values()]}
 return {desc,isSketch,ensure,migrate,repertoire,songs,atelierMatch,packetValid,decision,photos}
})();
