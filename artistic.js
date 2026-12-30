/* Shared visual vocabulary and non-owning references. No media or lyric mutations. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Artistic=api})(globalThis,function(){
 const families=[['Soleil',[['Jaune','#f3cc56'],['Orange','#f29d49'],['Corail','#e76f51'],['Rouge','#d94b58']]],['Nature',[['Citron vert','#becf70'],['Sauge','#83b879'],['Jade','#3da88b'],['Turquoise','#46c4bb']]],['Horizon',[['Bleu ciel','#78cee8'],['Bleu','#549fda'],['Indigo','#647cd4'],['Violet','#9386cf']]],['Matière',[['Lilas','#c99acb'],['Rose','#dc83a5'],['Sable','#cbb395'],['Ardoise','#a7b7c7']]]];
 const defaults=[['lumiere','Lumière','#f3cc56'],['mouvement','Mouvement','#f29d49'],['tension','Tension','#d94b58'],['intimite','Intimité','#dc83a5'],['introspection','Introspection','#9386cf'],['melancolie','Mélancolie','#549fda'],['evasion','Évasion','#78cee8'],['contemplation','Contemplation','#83b879'],['quotidien','Le quotidien','#cbb395'],['ombre','Ombre','#a7b7c7']];
 const hex=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)?v.toLowerCase():null;
 const palette=families.flatMap(x=>x[1]);
 const sequencePalette=[['Jaune pastel','#efda91'],['Pêche','#e7b58a'],['Vert tendre','#b7cc9a'],['Menthe','#8cc9b8'],['Bleu ciel','#9dd4e7'],['Bleu pervenche','#9dafd9'],['Lavande','#b8a7d6'],['Rose poudré','#d5b3cc']];
 const themes=lib=>Array.isArray(lib.artisticThemes)?lib.artisticThemes.filter(t=>t&&typeof t.id==='string'&&typeof t.name==='string'&&hex(t.color)):defaults.map(([id,name,color])=>({id,name,color}));
 const emotionPalette=[['emotion-joie','Joie','#e9c84c'],['emotion-elan','Élan','#ec964b'],['emotion-colere','Colère','#d95757'],['emotion-tendresse','Tendresse','#d28da8'],['emotion-serenite','Sérénité','#84b879'],['emotion-evasion','Évasion','#65c3dd'],['emotion-melancolie','Mélancolie','#578ac8'],['emotion-nostalgie','Nostalgie','#9981cb'],['emotion-intimite','Intimité','#b99d7e'],['emotion-inquietude','Inquiétude','#77869b']];
 const emotions=lib=>emotionPalette.map(([id,name,color])=>({id,name:typeof lib.songEmotionNames?.[id]==='string'&&lib.songEmotionNames[id].trim()?lib.songEmotionNames[id].trim().slice(0,60):name,color}));
 function songEmotion(lib,s){return emotions(lib).find(t=>t.id===s?.themeId)}
 function emotionCollections(lib){return [...emotions(lib),...themes(lib).filter(t=>(lib.songs||[]).some(s=>s.themeId===t.id)).map(t=>({...t,legacy:true}))]}
 function assignEmotion(lib,s,choice){if(choice==='keep')return false;const before=s.themeId,oldColor=s.color;const current=songColor(lib,s);const e=emotions(lib).find(x=>x.id===choice);if(e){s.themeId=e.id;s.color=e.color}else if(choice==='none'){delete s.themeId;s.color=current}else return false;return before!==s.themeId||oldColor!==s.color}
 const playlists=lib=>Array.isArray(lib.playlists)?lib.playlists.filter(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&Array.isArray(p.songIds)):[];
 function songTheme(lib,s){return songEmotion(lib,s)||themes(lib).find(t=>t.id===s?.themeId)}
 function songColor(lib,s){return hex(songTheme(lib,s)?.color)||hex(s?.color)||'#49b8b0'}
 function partColor(s,p){return hex(p?.color)}
 function sceneColor(s,sc){return partColor(s,s?.parts?.find(p=>p.id===sc?.partId))||hex(sc?.color)||'#4b5e63'}
 function clipColors(s,c){return [...new Set((s?.parts||[]).filter(p=>(c?.chordPartIds||[]).includes(p.id)).map(p=>partColor(s,p)).filter(Boolean))]}
 function entries(lib,category){if(category?.startsWith('playlist:')){const p=playlists(lib).find(p=>p.id===category.slice(9));return [...new Set(p?.songIds||[])].map(id=>lib.songs.find(s=>s.id===id)).filter(Boolean)}if(category?.startsWith('theme:'))return lib.songs.filter(s=>s.themeId===category.slice(6));return null}
 const isCollection=category=>typeof category==='string'&&/^(playlist|theme):/.test(category);
 function defaultPartColor(s,p){return sequencePalette[Math.max(0,s.parts.indexOf(p))%sequencePalette.length][1]}
 // Choose only cuts between nonempty lines, never within a repeated group.
 function cuts(text,ranges,rows){const out=[];for(let i=1;i<rows.length;i++){if(ranges.some(r=>r.start<i&&i<=r.end))continue;const a=rows[i-1].end,b=rows[i].start;out.push({a,b,index:i,stanza:/\n[ \t\r]*\n/.test(text.slice(a,b))})}return out}
 function splitRanges(ranges,index){return [ranges.filter(r=>r.end<index).map(r=>({...r})),ranges.filter(r=>r.start>=index).map(r=>({...r,start:r.start-index,end:r.end-index}))]}
 // One quiet photo-derived accent shared by the surround and title.
 function photoSurroundColor(col,amount=75){
  const base=[8,23,33],clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const rgb=base.map((v,i)=>Number.isFinite(col?.[i])?clamp(col[i],0,255):v);
  const chroma=Math.max(...rgb)-Math.min(...rgb),strength=Number.isFinite(amount)?clamp(amount/100,0,1):.75;
  const t=strength*(1-.50*clamp((chroma-55)/120,0,1));
  let mixed=base.map((v,i)=>v+(rgb[i]-v)*t);
  const spread=Math.max(...mixed)-Math.min(...mixed),mean=mixed.reduce((a,b)=>a+b,0)/3;
  if(spread>70)mixed=mixed.map(v=>mean+(v-mean)*70/spread);
  const peak=Math.max(...mixed);if(peak>150)mixed=mixed.map(v=>v*150/peak);
  return `rgb(${mixed.map(v=>Math.round(clamp(v,0,255))).join(', ')})`;
 }
 return {photoSurroundColor,families,palette,sequencePalette,emotionPalette,emotions,songEmotion,emotionCollections,assignEmotion,themes,playlists,hex,songTheme,songColor,partColor,sceneColor,clipColors,entries,isCollection,defaultPartColor,cuts,splitRanges};
});
