/* A sequence keeps its stable ID; its visible chords remain compatible with older libraries. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SequenceVariants=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const fields=['chords','chordPhrases','capo','variantNote','variantKey'],copy=x=>structuredClone(x);
const text=(v,max=120)=>typeof v==='string'?v.trim().slice(0,max):'';
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function current(p){const v={id:p.variantId,name:p.variantName||'Principale'};for(const k of fields)if(own(p,k))v[k]=p[k];return v}
function list(p){return p.variantId?[current(p),...(p.variants||[])].sort((a,b)=>(p.variantOrder||[]).indexOf(a.id)-(p.variantOrder||[]).indexOf(b.id)):[]}
function init(p,uid){if(p.variantId)return;p.variantId=uid();p.variantName='Originale';p.mainVariantId=p.variantId;p.variantOrder=[p.variantId];p.variants=[]}
function setCurrent(p,v){p.variantId=v.id;p.variantName=v.name;for(const k of fields){if(own(v,k))p[k]=v[k];else delete p[k]}}
function select(p,id){if(!p.variantId||p.variantId===id)return false;const i=(p.variants||[]).findIndex(v=>v.id===id);if(i<0)return false;const old=current(p),next=p.variants[i];p.variants.splice(i,1,old);setCurrent(p,next);return true}
function remapChords(v,ids,uid){for(const c of v.chords||[]){const old=c.id;if(!ids.has(old))ids.set(old,uid());c.id=ids.get(old)}for(const mark of v.chordPhrases||[])mark.ids=(mark.ids||[]).map(id=>ids.get(id)).filter(Boolean)}
function add(p,values,uid,{activate=true}={}){if(!values.length)return;init(p,uid);for(const data of values){const v=copy(data);v.id=uid();p.variants.push(v);p.variantOrder.push(v.id);if(activate)select(p,v.id)}}
function duplicate(p,name,uid,{sourceId=p.variantId||'',activate=true}={}){
 const source=sourceId?list(p).find(v=>v.id===sourceId):!p.variantId?current(p):null;
 if(!source)throw Error('Variante source indisponible.');
 const v=copy(source);v.name=name;remapChords(v,new Map(),uid);add(p,[v],uid,{activate});
}
function duplicatePacket(p,sourceId,name){const source=sourceId?list(p).find(v=>v.id===sourceId):!p.variantId?current(p):null;if(!source)throw Error('Variante source indisponible.');return JSON.stringify({sourceId:sourceId||'',name,base:source})}
function applyDuplicate(song,raw,dest,uid){
 if(typeof raw!=='string'||raw.length>500000||!dest)throw Error('Duplication invalide.');
 const d=JSON.parse(raw),p=song.parts.find(x=>x.id===dest);
 if(!d||typeof d.sourceId!=='string'||(d.sourceId&&!/^[a-zA-Z0-9-]{1,128}$/.test(d.sourceId))||typeof d.name!=='string'||!d.name.trim()||d.name.length>120||!d.base||typeof d.base!=='object')throw Error('Duplication invalide.');
 if(!p)return false;
 const source=d.sourceId?list(p).find(x=>x.id===d.sourceId):!p.variantId?current(p):null;
 if(!source||JSON.stringify(source)!==JSON.stringify(d.base))return false;
 duplicate(p,d.name.trim(),uid,{sourceId:d.sourceId,activate:false});return true
}
function remove(p,id){if(list(p).length<2||!list(p).some(v=>v.id===id))return false;if(id===p.variantId)select(p,list(p).find(v=>v.id!==id).id);p.variants=p.variants.filter(v=>v.id!==id);p.variantOrder=p.variantOrder.filter(v=>v!==id);if(p.mainVariantId===id)p.mainVariantId=p.variantId;return true}
function view(p,id){const target=list(p).find(v=>v.id===id);if(!target||target.id===p.variantId)return p;const v={...p};setCurrent(v,target);return v}
function primary(p){return view(p,p.mainVariantId)}
function remapAlternates(p,ids,uid){for(const v of p.variants||[])remapChords(v,ids,uid)}
function hasChords(p){return !!p.chords?.length||(p.variants||[]).some(v=>v.chords?.length)}
function parse(raw,uid,music){if(typeof raw!=='string'||raw.length>500000)throw Error('Fichier trop volumineux (500 Ko maximum).');let d;try{d=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{throw Error('JSON non valide. Colle le fichier .ailleurs-sequence complet.')}
 if(!d||d.format!=='ailleurs-sequence'||d.version!==1||!Array.isArray(d.variants)||!d.variants.length||d.variants.length>24)throw Error('Format .ailleurs-sequence v1 attendu (1 à 24 variantes).');
 const name=text(d.name)||'Séquence importée',warnings=[],variants=d.variants.map((v,i)=>{
  if(!v||!Array.isArray(v.chords)||!v.chords.length||v.chords.length>128)throw Error('Variante '+(i+1)+' : 1 à 128 accords attendus.');
  const n=text(v.name)||'Variante '+(i+1),capo=v.capo??d.capo??0;
  if(!Number.isInteger(capo)||capo<0||capo>12)throw Error(n+' : capo invalide.');
  const chords=v.chords.map((c,j)=>{
   const label=text(c?.name,90),f=c?.frets;
   if(!label||!Array.isArray(f)||f.length!==6||!f.every(x=>Number.isInteger(x)&&x>=-1&&x<=24-capo)||!f.some(x=>x>=0))throw Error(n+' · accord '+(j+1)+' : 6 cases valides nécessaires (−1 = corde muette).');
   const positive=f.filter(x=>x>0),first=positive.length?Math.min(...positive):1;const chord={id:uid(),name:label,frets:f.slice(),first:first<=4&&positive.every(x=>x<=5)?1:first,barre:null};
   // Import name denotes sound, convert to relative shape label while preserving target.
   const relative=music.transposeLabel(label,-capo);if(relative)chord.name=relative;chord.soundingName=label;
   if(!music.matchesVoicing(chord,label,capo))warnings.push(n+' · '+label+' : doigté à vérifier');
   return chord;
  });
  const result={name:n,capo,chords,variantNote:text(v.note,4000),variantKey:text(v.key||d.key,100)};
  const used=new Set();result.chordPhrases=(v.phrases??[]).map(r=>{if(!r||!['repeat','turnaround'].includes(r.kind)||!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.start<1||r.end<r.start||r.end>chords.length||!Number.isInteger(r.times)||r.times<(r.kind==='repeat'?2:1)||r.times>99)throw Error(n+' : repère de structure invalide.');const ids=chords.slice(r.start-1,r.end).map(c=>c.id);if(ids.some(id=>used.has(id)))throw Error(n+' : repères superposés.');ids.forEach(id=>used.add(id));return {kind:r.kind,times:r.times,ids}});
  return result;
 });return {name,variants,warnings};
}
function operationIds(id){let n=0;return ()=>id+"-v"+(++n)}
function importPart(parsed,uid){const [first,...rest]=parsed.variants,p={id:uid(),name:parsed.name};const v={...copy(first),id:uid()};setCurrent(p,v);p.mainVariantId=v.id;p.variantOrder=[v.id];p.variants=[];add(p,rest,uid,{activate:false});return p}
function applyImport(song,raw,dest,uid,music,color){const parsed=parse(raw,uid,music);let p;if(dest){p=song.parts.find(x=>x.id===dest);if(!p)throw Error('Séquence de destination supprimée');add(p,parsed.variants,uid,{activate:false})}else{p=importPart(parsed,uid);song.parts.push(p);if(color)p.color=color(song,p)}return {p,parsed}}
return {current,list,init,select,add,duplicate,duplicatePacket,applyDuplicate,remove,view,primary,remapChords,remapAlternates,hasChords,parse,importPart,applyImport,operationIds};
});
