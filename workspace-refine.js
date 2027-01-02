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
 // The old folder and category data remain intact; maturity is derived from the sheet.
 const sketch=(lib,s)=>isSketch(lib,s.folder)||s.atelierSong===true||!!s.audioVersions?.length||!!s.scenes?.length;
 const atelierFilter=cat=>['all','ideas','esquisses'].includes(cat)?cat:'all';
 function atelierMatch(lib,s,cat){cat=atelierFilter(cat);return cat==='all'||(cat==='esquisses'?sketch(lib,s):!sketch(lib,s))}
 const potential=s=>{const v=s?.atelierPotential;return v!==null&&v!==undefined&&v!==''&&/^\d+$/.test(String(v))&&Number(v)<=100?Number(v):null};
 const comment=(s,plain=x=>String(x||''))=>typeof s.atelierComment==='string'?s.atelierComment:plain(s.notes||'');
 function date(lib,s){const clips=(lib.clips||[]).filter(c=>c.song===s.id).map(c=>Date.parse(c.created||'')).filter(Number.isFinite);const d=Date.parse(s.created||s.createdAt||'');return Number.isFinite(d)?d:clips.length?Math.min(...clips):null}
 const sorts=[['recent','Date · récente'],['old','Date · ancienne'],['potential-high','Potentiel · décroissant'],['potential-low','Potentiel · croissant']];
 function order(lib,items,sort){const byDate=(a,b)=>{const x=date(lib,a),y=date(lib,b);return x===null?y===null?0:1:y===null?-1:sort==='old'?x-y:y-x};return [...items].sort((a,b)=>{if(sort.startsWith('potential')){const x=sketch(lib,a)?null:potential(a),y=sketch(lib,b)?null:potential(b);if(x!==null||y!==null){if(x===null)return 1;if(y===null)return -1;if(x!==y)return sort==='potential-low'?x-y:y-x}}return byDate(a,b)})}
 function nextName(lib,kind='Idée',reserve=false){const key=kind==='Esquisse'?'atelierSketchCounter':'atelierIdeaCounter';let n=Number.isSafeInteger(lib[key])?lib[key]:0;for(const s of lib.songs||[]){const match=String(s.name||'').match(new RegExp('^'+kind+' (\\d+)$','i'));if(match&&Number.isSafeInteger(+match[1]))n=Math.max(n,+match[1]);}if(n>=Number.MAX_SAFE_INTEGER)throw Error('Numérotation épuisée');if(reserve)lib[key]=n+1;return kind+' '+String(n+1).padStart(3,'0')}
 const fields=['atelierComment','atelierPotential','atelierName'];
 function fieldValid(field,v){return typeof v==='string'&&(field==='atelierPotential'?(v===''||/^(?:0|[1-9]\d?|100)$/.test(v)):field==='atelierName'?v.trim()===v&&v.length>0&&v.length<=160:field==='atelierComment'&&v.length<=200000)}
 function fieldValue(s,field){return String(s[field==='atelierName'?'name':field]??'')}
 function matches(s,q,plain){return !q||[s.name,comment(s,plain)].some(v=>String(v||'').toLocaleLowerCase().includes(q))}
 const duration=c=>c?Math.max(0,Number(c.cropEnd??c.duration??0)-Number(c.cropStart||0)):0;
 function meta(lib,s,c){const d=date(lib,s),seconds=Math.round(duration(c));return [c?Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'',d===null?'':new Date(d).toLocaleDateString('fr-FR')].filter(Boolean).join(' · ')}
 function packetValid(p,m){const id=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,128}$/.test(x);return p?.format==='ailleurs-mobile-song-move-v1'&&p.id===m.editId&&/^[a-f0-9-]{36}$/i.test(p.id)&&id(p.song)&&p.song===m.songId&&p.field==='song-folder'&&(p.base===null||id(p.base))&&(p.next===null||p.next==='@esquisses'||id(p.next))}
 function decision(lib,s,current,p){if(p.next==='@esquisses'){if(isSketch(lib,current))return 'same'}else{if(p.next&&(!lib.folders.some(f=>f.id===p.next)||desc(lib,p.next,ATELIER)||isSketch(lib,p.next)))return 'invalid';if((current||null)===p.next)return 'same'}return (current||null)===p.base?'apply':'conflict'}
 const validHash=h=>typeof h==='string'&&/^[a-f0-9]{64}$/i.test(h);
 async function photos(lib,items,loadSong,loadItem,hash,validPhoto){const groups=new Map();const refHash=x=>[x?.nativePhoto?.hash,x?.asset?.hash,x?.file?.hash,x?.file?.asset?.hash].find(validHash);
 async function add(x,source,loader,fallback){let key=refHash(x);if(!key)try{key=await hash(await loader(x))}catch{}key=validHash(key)?key.toLowerCase():fallback;let g=groups.get(key);if(!g){g={key,standalone:[],uses:[],series:new Set()};groups.set(key,g)}if(source.song)g.uses.push(source);else g.standalone.push(x);if(x.photoSeries)g.series.add(x.photoSeries)}
 for(const x of items.filter(x=>x.category==='photographies'&&x.kind==='file'))await add(x,{},loadItem,'item:'+x.id);
 for(const song of lib.songs.filter(s=>repertoire(lib,s)))for(const im of (song.images||[]).filter(validPhoto))await add(im,{song,im},loadSong,'song:'+song.id+':'+im.id);
 return [...groups.values()]}
 return {desc,isSketch,ensure,migrate,repertoire,songs,atelierMatch,atelierFilter,sketch,potential,comment,date,sorts,order,nextName,fields,fieldValid,fieldValue,matches,meta,packetValid,decision,photos}
})();
