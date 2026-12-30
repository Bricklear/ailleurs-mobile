/* Pure harmonic analysis / guitar transposition. All frets are relative to the capo. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MusicTools=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const midi=[40,45,50,55,59,64], mod=n=>((n%12)+12)%12;
const sharp=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'],flat=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
const majorNames=['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'],minorNames=['C','C#','D','Eb','E','F','F#','G','G#','A','Bb','B'];
const bases={C:0,D:2,E:4,F:5,G:7,A:9,B:11,DO:0,RE:2,'RÉ':2,MI:4,FA:5,SOL:7,LA:9,SI:11};
function noteMatch(v){return String(v||'').trim().match(/^(Sol|Do|Ré|Re|Mi|Fa|La|Si|[A-G])([#♯b♭]?)(.*)$/i)}
function rootOf(m){return mod(bases[m[1].toUpperCase()]+('#♯'.includes(m[2])&&m[2]?1:'b♭'.includes(m[2])&&m[2]?-1:0))}
function chordInfo(label){
 const m=noteMatch(label);if(!m)return null;
 const root=rootOf(m),suffix=m[3].replace(/♯/g,'#').replace(/♭/g,'b').replace(/\s+/g,'');
 const bassMatch=suffix.match(/\/(Sol|Do|Ré|Re|Mi|Fa|La|Si|[A-G])([#b]?)$/i);
 const bass=bassMatch?rootOf([null,bassMatch[1],bassMatch[2]]):null;
 const q=bassMatch?suffix.slice(0,bassMatch.index):suffix;
 if(!/^(?:M(?:7|9|13)?|maj(?:7|9|13)?|min(?:7|9|11|13)?|m(?:\(maj7\)|maj7|add(?:9|11)|6(?:\/9)?|7(?:b5)?|9|11|13)?|dim7?|°7?|ø7?|aug(?:maj7)?|\+|sus[24]|7sus[24]|9sus4|add(?:9|11|13)|[5679]|6\/9|11|13|7(?:b5|#5|b9|#9|#11|add13)|maj7(?:#11|add13)|-)?$/.test(q))return null;
 const dim=/^(dim|°|ø|m7b5)/.test(q),minor=!dim&&/^(m(?!aj)|min|-)/.test(q),aug=/^(aug|\+)/.test(q),sus=/sus/.test(q),power=q==='5';
 const quality=dim?'dim':minor?'minor':aug?'aug':sus||power?'neutral':'major', dominant=/^(7|9|11|13)/.test(q)&&!sus;
 let intervals=dim?[0,3,6]:aug?[0,4,8]:sus?[0,q.includes('sus2')?2:5,7]:power?[0,7]:[0,minor?3:4,7];
 if(/(?:7|9|11|13)/.test(q)&&!/^m?add/.test(q)&&!/^6\//.test(q))intervals.push(/maj|^M/.test(q)?11:dim&&/^(dim7|°7)$/.test(q)?9:10);
 if(/6/.test(q))intervals.push(9);if(/9/.test(q))intervals.push(q.includes('b9')?1:q.includes('#9')?3:2);if(/11/.test(q))intervals.push(q.includes('#11')?6:5);if(/13/.test(q))intervals.push(9);
 if(q.includes('b5'))intervals=intervals.map(v=>v===7?6:v);if(q.includes('#5'))intervals=intervals.map(v=>v===7?8:v);
 const pcs=[...new Set(intervals.map(v=>mod(root+v)).concat(bass===null?[]:[bass]))];
 return {root,quality,dominant,pcs,bass};
}
function notes(frets){return frets.flatMap((f,i)=>Number.isInteger(f)&&f>=0?[midi[i]+f]:[])}
function chordOf(c,getName){const actual=notes(c.frets||[]);let named=chordInfo(c.name),derived=!named&&getName?chordInfo(getName(c)):null;if(named)return named;if(derived){if(actual.length)derived.pcs=[...new Set(actual.map(mod))];return derived}return null}
function keyLabel(root,minor){return (minor?minorNames:majorNames)[mod(root)]+(minor?' mineur':' majeur')}
function displayKey(root,minor){const nm=(minor?minorNames:majorNames)[mod(root)];const fr={C:'Do','C#':'Do#',Db:'Réb',D:'Ré',Eb:'Mib',E:'Mi',F:'Fa','F#':'Fa#',G:'Sol','G#':'Sol#',Ab:'Lab',A:'La',Bb:'Sib',B:'Si'};return fr[nm]+(minor?' mineur':' majeur')}
function analyze(s,getName){
 const groups=(s?.parts||[]).map(p=>(p.chords||[]).map(c=>chordOf(c,getName)).filter(Boolean)).filter(g=>g.length),chords=groups.flat();
 if(new Set(chords.map(c=>c.root+':'+c.quality)).size<2)return null;
 const candidates=[];
 for(let tonic=0;tonic<12;tonic++)for(const minor of [false,true]){
  const degrees=minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11], qualities=minor?['minor','dim','major','minor','minor','major','major']:['major','minor','minor','major','major','minor','dim'], scale=new Set(degrees.map(n=>mod(tonic+n)));
  const home=c=>c.root===tonic&&c.quality===(minor?'minor':'major'), dominant=c=>mod(c.root-tonic)===7&&c.quality==='major';
  let fit=0,rest=0,cadences=0,closures=0,homeCount=0,outsideTotal=0;
  for(const c of chords){const d=mod(c.root-tonic),i=degrees.indexOf(d),harmonicV=minor&&d===7&&c.quality==='major',leading=minor&&d===11&&c.quality==='dim';
   const outside=c.pcs.filter(n=>!scale.has(n)&&!((harmonicV||leading)&&n===mod(tonic+11))).length;outsideTotal+=outside;
   fit+=1.2-1.6*outside+(i>=0||leading?.45:-.8);
   if(i>=0&&c.quality!=='neutral')fit+=qualities[i]===c.quality||harmonicV?1.05:-.75;else if(leading)fit+=.8;
   if(home(c))homeCount++;
  }
  for(const g of groups){
   if(home(g[0]))rest+=1.7;
   if(g.length>1&&home(g.at(-1))){rest+=2.5;closures++}
   for(let i=1;i<g.length;i++)if(home(g[i])&&dominant(g[i-1])){rest+=g[i-1].dominant?4.4:3.3;cadences++}
   // A progression may loop back to its first chord, but this is weaker than a written cadence.
   if(g.length>2&&home(g[0])&&dominant(g.at(-1)))rest+=1.45;
  }
  if(home(chords[0]))rest+=.8;if(home(chords.at(-1)))rest+=1.1;
  let score=fit+homeCount*1.25+rest;
  candidates.push({root:tonic,minor,key:keyLabel(tonic,minor),score,cadences,closures,homeCount,outsideTotal});
 }
 candidates.sort((a,b)=>b.score-a.score);const best=candidates[0],margin=best.score-candidates[1].score;
 // Avoid promising certainty, especially for relative major/minor and short loops.
 if(!best.homeCount&&margin<3)return null;
 const confidence=(best.cadences>0||best.closures>0)&&margin>=Math.max(3.2,chords.length*.26)?'probable':'à confirmer';
 const capo=Number.isInteger(s?.capo)?Math.max(0,Math.min(12,s.capo)):0, actualRoot=mod(best.root+capo);
 const cadence=best.cadences>0, reason=cadence?'La dominante revient sur cet accord.':best.closures?'Une partie se termine sur cet accord.':best.homeCount?'Cet accord constitue un centre harmonique plausible.':'Les notes des accords correspondent à cette gamme.';
 const tonicChord=(best.minor?minorNames:majorNames)[actualRoot]+(best.minor?'m':'');
 return {...best,actualRoot,actualKey:keyLabel(actualRoot,best.minor),display:displayKey(actualRoot,best.minor),confidence,reason,tonicChord,margin};
}
function transposeLabel(label,delta,kind='chord'){
 const raw=String(label||'').trim();if(!raw||!delta)return raw;
 const m=noteMatch(raw);if(!m)return null;
 if(kind==='key'){if(!/^(?:\s*(?:majeur|mineur|major|minor|maj|min|m|M))?$/i.test(m[3]))return null;}
 else if(!chordInfo(raw))return null;
 function shift(match){const pc=mod(rootOf(match)+delta),useSharp=match[2]==='#'||match[2]==='♯'||[1,6,8].includes(pc)&&match[2]!=='b'&&match[2]!=='♭',nm=(useSharp?sharp:flat)[pc];if(match[1].length===1)return nm;const frBase={C:'Do',D:'Ré',E:'Mi',F:'Fa',G:'Sol',A:'La',B:'Si'};return frBase[nm[0]]+nm.slice(1)}
 return shift(m)+m[3].replace(/\/(Sol|Do|Ré|Re|Mi|Fa|La|Si|[A-G])([#♯b♭]?)$/i,(_,r,a)=>'/'+shift([null,r,a]));
}
function barreFor(frets){
 let best=null,save=0;
 for(const f of new Set(frets.filter(x=>x>0))){const indices=frets.map((x,i)=>x===f?i:-1).filter(i=>i>=0);for(let a of indices)for(let b of indices){if(b<=a||frets.slice(a,b+1).some(x=>x<f))continue;const gain=frets.slice(a,b+1).filter(x=>x===f).length-1;if(gain>save){save=gain;best={from:a,to:b,fret:f}}}}
 return {barre:best,fingers:frets.filter(f=>f>0).length-save};
}
function visibleFirst(frets,capo){let pos=frets.filter(x=>x>0);return pos.length&&Math.max(...pos)>5?Math.max(1,Math.min(20,24-capo,Math.min(...pos))):1}
function voicing(frets,delta,capo,slides){
 const max=24-capo,oldNotes=notes(frets),want=oldNotes.map(n=>n+delta).sort((a,b)=>a-b),pitchMask=want.reduce((m,p)=>m|1<<mod(p),0),bass=mod(want[0]);
 const direct=frets.map(f=>f<0?-1:f+delta);
 const slideOK=shape=>slides.every(v=>shape[v.string]>0&&mod(midi[v.string]+shape[v.string])===mod(midi[v.string]+v.from+delta)&&shape[v.string]+v.to-v.from>0&&shape[v.string]+v.to-v.from<=max);
 if(direct.every((f,i)=>frets[i]<0||f>=0&&f<=max)&&slideOK(direct)){
  return {frets:direct,barre:barreFor(direct).barre,exact:true};
 }
 // Prefer familiar guitar grips when they retain every pitch class and the inversion.
 const canonical=new Set(),bases=[
 [-1,3,2,0,1,0],[-1,-1,0,2,3,2],[0,2,2,1,0,0],[3,2,0,0,0,3],[-1,0,2,2,2,0],
 [-1,0,2,2,1,0],[-1,-1,0,2,3,1],[0,2,2,0,0,0],
 [-1,0,2,0,2,0],[0,2,0,1,0,0],[-1,-1,0,2,1,2],[3,2,0,0,0,1],[-1,3,2,3,1,0],
 [-1,0,2,0,1,0],[0,2,0,0,0,0],[-1,-1,0,2,1,1],
 [-1,0,2,1,2,0],[0,2,1,1,0,0],[-1,3,2,0,0,0],[-1,-1,0,2,2,2],
 [-1,0,2,2,0,0],[-1,-1,0,2,3,3],[0,2,2,2,0,0],
 [-1,0,2,2,3,0],[-1,-1,0,2,3,0],[0,2,4,1,0,0]
 ];
 for(const b of bases)for(let k=0;k<=11;k++){const v=b.map(f=>f<0?-1:f+k);if(v.every(f=>f<=max))canonical.add(v.join(','));}
 // Often-used concise F, Gm and B-flat grips.
 for(const b of [[1,3,3,2,1,1],[1,3,3,2,1,-1],[-1,-1,3,2,1,1],[3,5,5,3,3,3],[-1,1,3,3,3,1],[-1,1,3,3,3,-1]])canonical.add(b.join(','));
 let best=null,score=Infinity,seen=new Set(),a=new Array(6);
 for(let start=1;start<=max;start++){
  const end=Math.min(max,start+4);
  const choices=midi.map((n,i)=>{
   let candidates=[-1];if(pitchMask&1<<mod(n))candidates.push(0);
   for(let f=start;f<=end;f++)if(pitchMask&1<<mod(n+f))candidates.push(f);
   const v=slides.find(v=>v.string===i);if(v)candidates=candidates.filter(f=>f>0&&mod(n+f)===mod(n+v.from+delta)&&f+v.to-v.from>0&&f+v.to-v.from<=max);
   return candidates;
  });
  const remaining=Array(7).fill(0);for(let i=5;i>=0;i--)remaining[i]=remaining[i+1]|choices[i].reduce((mask,f)=>f<0?mask:mask|1<<mod(midi[i]+f),0);
  function visit(i,mask){
   if((mask|remaining[i])!==pitchMask)return;
   if(i===6){
    if(mask!==pitchMask)return;const tag=a.join(',');if(seen.has(tag))return;seen.add(tag);
    const nn=notes(a).sort((x,y)=>x-y);if(!nn.length||mod(nn[0])!==bass||!slideOK(a))return;
    const finger=barreFor(a);if(finger.fingers>4)return;
    const pos=a.filter(f=>f>0),low=pos.length?Math.min(...pos):0,high=pos.length?Math.max(...pos):0;
    let v=2.3*Math.abs(nn.length-want.length)+Math.abs(nn[0]-want[0])*.65+Math.abs(nn.at(-1)-want.at(-1))*.35+low*.23+(high-low)*.22+finger.fingers*.35;
    for(const n of nn)v+=Math.min(...want.map(x=>Math.abs(x-n)))*.32;
    for(const n of want)v+=Math.min(...nn.map(x=>Math.abs(x-n)))*.26;
    for(let j=0;j<6;j++){if(a[j]>=0&&frets[j]>=0)v+=Math.min(12,Math.abs(a[j]-direct[j]))*.12;else if((a[j]>=0)!==(frets[j]>=0))v+=.4;}
    // Open strings may coexist with a higher grip, but favor ordinary low-position chords.
    if(low>5&&a.includes(0))v+=.4;if(canonical.has(tag))v-=4.2;
    const first=a.findIndex(f=>f>=0),last=a.findLastIndex?a.findLastIndex(f=>f>=0):a.length-1-[...a].reverse().findIndex(f=>f>=0);v+=a.slice(first,last+1).filter(f=>f<0).length*.6;
    if(v<score){score=v;best={frets:a.slice(),barre:finger.barre,exact:false}}
    return;
   }
   for(const f of choices[i]){a[i]=f;visit(i+1,f<0?mask:mask|1<<mod(midi[i]+f))}
  }
  visit(0,0);
 }
 return best;
}
function transposeChord(c,delta,capo,getName){
 if(!Array.isArray(c.frets)||c.frets.length!==6||!c.frets.every(f=>Number.isInteger(f)&&f>=-1&&f<=24-capo)||!notes(c.frets).length)throw Error('Doigté vide ou invalide');
 const slides=Array.isArray(c.slides)?c.slides:[],max=24-capo;
 if(slides.some(v=>!Number.isInteger(v.string)||v.string<0||v.string>5||!Number.isInteger(v.from)||!Number.isInteger(v.to)||v.from!==c.frets[v.string]||v.from<=0||v.to<=0||v.from>max||v.to>max||v.from===v.to))throw Error('Slide invalide');
 const shape=voicing(c.frets,delta,capo,slides);if(!shape)throw Error('Aucun doigté jouable trouvé sans modifier les notes ou la basse');
 const next=structuredClone(c);next.frets=shape.frets;next.first=visibleFirst(next.frets,capo);
 if(shape.exact&&c.barre&&c.barre.fret+delta>0&&c.barre.fret+delta<=max)next.barre={...c.barre,fret:c.barre.fret+delta};else next.barre=shape.barre;
 if(slides.length)next.slides=slides.map(v=>({...v,from:next.frets[v.string],to:next.frets[v.string]+v.to-v.from}));
 const custom=!!String(c.name||'').trim()&&transposeLabel(c.name,delta)===null;
 if(c.name&&!custom)next.name=transposeLabel(c.name,delta);
 // Empty labels remain automatic; their detector sees the new pitches.
 return {chord:next,exact:shape.exact,custom};
}
function planTranspose(song,delta,getName){
 if(!Number.isInteger(delta)||!delta||Math.abs(delta)>12)throw Error('Choisir entre −12 et +12 demi-tons.');
 const capo=Number.isInteger(song.capo)?Math.max(0,Math.min(12,song.capo)):0,parts=structuredClone(song.parts||[]),failures=[];let total=0,alternate=0,custom=0;
 for(const p of parts)for(let i=0;i<(p.chords||[]).length;i++){const c=p.chords[i];total++;try{const actualCapo=Number.isInteger(p.capo)?p.capo:capo;const v=transposeChord(c,delta,actualCapo,getName);if(c.soundingName){const heard=transposeLabel(c.soundingName,delta);if(!heard)throw Error('Accord entendu personnalisé non transposable');v.chord.soundingName=heard}p.chords[i]=v.chord;if(!v.exact)alternate++;if(v.custom)custom++}catch(e){failures.push((p.name||'Partie')+' · '+(c.name||getName?.(c)||'accord '+(i+1))+' : '+e.message)}}
 if(!total)throw Error('Aucun accord à transposer.');
 if(failures.length)throw Error('Aucune modification effectuée. '+failures.join('\n'));
 const translated=transposeLabel(song.key,delta,'key'),key=translated===null?song.key:translated;
 return {parts,key,total,alternate,custom,manualKey:translated===null};
}
function matchesVoicing(c,label,capo=0){
 const info=chordInfo(label);if(!info||!Array.isArray(c.frets))return false;
 const all=notes(c.frets).sort((a,b)=>a-b);if(!all.length)return false;
 const actual=[...new Set(all.map(n=>mod(n+capo)))],required=info.pcs,root=info.root,fifth=mod(root+7);
 if(actual.some(x=>!required.includes(x)))return false;
 if(info.bass!==null&&mod(all[0]+capo)!==info.bass)return false;
 return required.every(x=>actual.includes(x)||x===fifth&&required.length>=4);
}
function suggestFingerings(label,capo=0,limit=6){
 const info=chordInfo(label),out=[];
 if(!info)return out;
 capo=Number.isInteger(capo)&&capo>=0&&capo<=12?capo:0;
 const required=info.pcs.map(x=>mod(x-capo)),root=mod(info.root-capo),bass=mod((info.bass??info.root)-capo),fifth=mod(root+7);
 let candidates=[];
 const requiredMask=required.reduce((v,p)=>v|1<<p,0),ignoreFifth=required.length>=4&&required.includes(fifth);
 const acceptableMasks=new Set([requiredMask]);
 if(ignoreFifth)acceptableMasks.add(requiredMask&~(1<<fifth));
 const base=[40,45,50,55,59,64];
 const seen=new Set(),a=new Array(6),max=Math.min(15,24-capo);
 for(let low=0;low<=Math.min(11,max);low++){
  const high=Math.min(max,low+4);
  const choices=base.map(m=>{
   const vals=[-1];if(low<=1&&required.includes(mod(m)))vals.push(0);
   for(let f=Math.max(1,low);f<=high;f++)if(required.includes(mod(m+f)))vals.push(f);
   return vals;
  });
  function walk(i,mask,voices){
   if(i===6){
    if(voices<3||!acceptableMasks.has(mask))return;
    const signature=a.join(',');if(seen.has(signature))return;seen.add(signature);
    const vv=notes(a).sort((a,b)=>a-b),lowNote=mod(vv[0]),bar=barreFor(a);
    if(lowNote!==bass||bar.fingers>4)return;
    const positive=a.filter(x=>x>0),spread=positive.length?Math.max(...positive)-Math.min(...positive):0;
    const score=(mask===requiredMask?0:12)+(positive.length?Math.min(...positive):0)*.10+spread*.65+bar.fingers*.9+
        a.filter(x=>x<0).length*.65+Math.max(0,low-4)*1.3+Math.max(0,a.filter(x=>x>0).length-4)*.3;
    candidates.push({frets:a.slice(),first:visibleFirst(a,capo),barre:bar.barre,score});
    return;
   }
   for(const f of choices[i]){
    a[i]=f;walk(i+1,f<0?mask:mask|1<<mod(base[i]+f),voices+(f>=0?1:0));
   }
  }
  walk(0,0,0);
 }
 candidates.sort((a,b)=>a.score-b.score);
 return candidates.slice(0,Math.max(1,Math.min(12,limit)));
}
/* Guitar explorer: pitch-class exactness, real capo, standard EADGBE. */
const explorerFormulas={
 '':[0,4,7],m:[0,3,7],'5':[0,7],dim:[0,3,6],dim7:[0,3,6,9],aug:[0,4,8],augmaj7:[0,4,8,11],m7b5:[0,3,6,10],
 sus2:[0,2,7],sus4:[0,5,7],'7sus2':[0,2,7,10],'7sus4':[0,5,7,10],'9sus4':[0,2,5,7,10],
 '6':[0,4,7,9],m6:[0,3,7,9],'6/9':[0,2,4,7,9],'m6/9':[0,2,3,7,9],
 '7':[0,4,7,10],maj7:[0,4,7,11],m7:[0,3,7,10],'m(maj7)':[0,3,7,11],
 add9:[0,2,4,7],madd9:[0,2,3,7],add11:[0,4,5,7],madd11:[0,3,5,7],add13:[0,4,7,9],
 '9':[0,2,4,7,10],maj9:[0,2,4,7,11],m9:[0,2,3,7,10],
 '11':[0,2,4,5,7,10],m11:[0,2,3,5,7,10],maj11:[0,2,4,5,7,11],
 '13':[0,2,4,5,7,9,10],m13:[0,2,3,5,7,9,10],maj13:[0,2,4,5,7,9,11],
 '7b5':[0,4,6,10],'7#5':[0,4,8,10],'7b9':[0,1,4,7,10],'7#9':[0,3,4,7,10],'7#11':[0,4,6,7,10],
 'maj7#11':[0,4,6,7,11],'7add13':[0,4,7,9,10],'maj7add13':[0,4,7,9,11]
};
function explorerChordInfo(label){
 const m=noteMatch(label);if(!m)return null;
 const root=rootOf(m),raw=m[3].replace(/♯/g,'#').replace(/♭/g,'b').trim();
 const bassMatch=raw.match(/\s*\/\s*(Sol|Do|Ré|Re|Mi|Fa|La|Si|[A-G])([#b]?)$/i);
 const bass=bassMatch?rootOf([null,bassMatch[1],bassMatch[2]]):null;
 let q=(bassMatch?raw.slice(0,bassMatch.index):raw).replace(/\s/g,'');
 q=q.replace(/^M(?=\d|$)/,'maj').replace(/^Δ/,'maj').replace(/^majeur/i,'maj').replace(/^major/i,'maj').replace(/^mineur/i,'m').replace(/^minor/i,'m').replace(/^min/i,'m').replace(/^-/,'m').replace(/^ø7?$/,'m7b5').replace(/^°/,'dim').replace(/^\+$/,'aug').replace(/^mmaj7$/,'m(maj7)').replace(/^(7|maj7)\((b5|#5|b9|#9|#11)\)$/,'$1$2');
 if(q==='maj')q='';
 if(!Object.prototype.hasOwnProperty.call(explorerFormulas,q))return null;
 const rootName=m[2]==='b'||m[2]==='♭'?flat[root]:m[2]==='#'||m[2]==='♯'?sharp[root]:flat[root];
 const noteNames=m[2]==='#'||m[2]==='♯'?sharp:flat, labelName=rootName+q+(bass===null?'':'/'+noteNames[bass]);
 const intervals=explorerFormulas[q],pcs=[...new Set(intervals.map(x=>mod(root+x)).concat(bass===null?[]:[bass]))];
 return {root,rootName,q,bass,pcs,intervals:intervals.slice(),label:labelName};
}
const explorerMask=pcs=>pcs.reduce((m,p)=>m|1<<p,0);
function explorerChord(label,capo=0,style='all'){
 const info=explorerChordInfo(label);if(!info)return null;
 capo=Number.isInteger(capo)&&capo>=0&&capo<=12?capo:0;
 const required=explorerMask(info.pcs),root=info.root,baseBass=info.bass??root,fifth=mod(root+7),max=24-capo;
 const optional=info.intervals.length>=4&&info.intervals.includes(7)&&baseBass!==fifth?[fifth]:[];
 if(info.intervals.length>=6){for(const i of [2,5])if(info.intervals.includes(i)&&mod(root+i)!==baseBass)optional.push(mod(root+i))}
 const acceptable=new Set([required]);for(const p of optional)for(const mask of [...acceptable])acceptable.add(mask&~(1<<p));
 const mandatory=required & ~explorerMask(optional);
 const common={
 'm7':[[0,2,2,0,3,0],[0,-1,5,4,3,-1],[-1,-1,2,4,3,3],[-1,7,9,7,8,7],[-1,7,5,7,5,7],[-1,7,5,7,8,7],[12,14,12,12,12,12]],
 'm9':[[0,2,0,0,0,2],[-1,7,5,7,7,-1],[0,-1,5,7,7,-1]],
 '7':[[0,2,0,1,0,0],[0,-1,0,1,3,-1],[-1,7,9,7,9,7],[-1,7,6,7,5,-1]],
 'maj7':[[0,2,1,1,0,0],[-1,7,9,8,9,7],[-1,7,6,8,5,-1]],
 '':[[0,2,2,1,0,0],[-1,7,9,9,9,7],[-1,7,6,4,5,4]],
 'm':[[0,2,2,0,0,0],[-1,7,9,9,8,7],[-1,7,5,4,5,-1]]
 };
 const shift=mod(root-capo-4),preferred=new Set((common[info.q]||[]).flatMap(f=>[shift,shift+12].map(d=>f.map(n=>n<0?n:n+d).join(','))));
 let buckets=new Map(),seen=new Set(),a=new Array(6);
 for(let start=1;start<=max;start++){
  const choices=midi.map((n,string)=>{const out=[-1];if((start<=4||string<=1)&&(required&(1<<mod(n+capo))))out.push(0);for(let f=start;f<=Math.min(start+4,max);f++)if(required&(1<<mod(n+f+capo)))out.push(f);return out});
  const remaining=Array(7).fill(0);for(let i=5;i>=0;i--)remaining[i]=remaining[i+1]|choices[i].reduce((mask,f)=>f<0?mask:mask|1<<mod(midi[i]+f+capo),0);
  function walk(i,mask,voices){
   if((mandatory & ~(mask|remaining[i]))!==0)return;
   if(i===6){
    if(voices<(info.q==='5'?2:3)||!acceptable.has(mask))return;
    const id=a.join(',');if(seen.has(id))return;seen.add(id);
    const nn=notes(a).map(n=>n+capo).sort((a,b)=>a-b),bass=mod(nn[0]);
    if(info.bass!==null&&bass!==info.bass)return;
    const finger=barreFor(a);if(finger.fingers>4)return;
    const missing=info.pcs.filter(p=>!(mask&1<<p)),category=missing.length?'reduced':bass===baseBass?'exact':'inversions';
    const pos=a.filter(f=>f>0),low=pos.length?Math.min(...pos):0,high=pos.length?Math.max(...pos):0;
    const position=low+capo,zone=Math.min(5,Math.max(0,Math.floor((Math.max(1,position)-1)/4)));
    const from=a.findIndex(f=>f>=0),to=5-[...a].reverse().findIndex(f=>f>=0),gaps=a.slice(from,to+1).filter(x=>x<0).length,open=a.filter(x=>x===0).length;
    let score=(high-low)*1.25+finger.fingers*.85+gaps*1.15+missing.length*2+Math.max(0,high+capo-12)*.6+(finger.barre?Math.max(0,finger.barre.to-finger.barre.from-1)*.32:0);
    if(high-low===4&&low<=4)score+=2.8;if(open&&high>5)score+=2.4+open*.8;if(gaps>1)score+=4;score+=Math.max(0,high+capo-8)*.25;if(preferred.has(id))score-=3.4;
    if(style==='funk')score+=Math.abs(voices-3.5)*2+open*2.7+Math.max(0,3-from)*.55+(finger.barre?.to-finger.barre?.from>3?1:0);
    else if(style==='bossa')score+=Math.abs(voices-4)*1.6+(bass===baseBass?0:3)+Math.max(0,from-1)*1.5+open*.2;
    else if(style==='jazz')score+=Math.abs(voices-4)*1.3+open*.7+Math.max(0,from-2)*.4;
    else score+=(6-voices)*.42-open*.15;if(style==='all'&&finger.fingers<=1&&high>3)score+=4;
    const nm=info.rootName+info.q+(info.bass!==null||bass!==root?'/'+flat[bass]:'');
    const shape={frets:a.slice(),first:visibleFirst(a,capo),barre:finger.barre,category,zone,bass,position,score,label:nm,missing,voices};
    const key=category+':'+zone,arr=buckets.get(key)||[];arr.push(shape);arr.sort((x,y)=>x.score-y.score||x.position-y.position);if(arr.length>28)arr.pop();buckets.set(key,arr);
    return;
   }
   for(const f of choices[i]){a[i]=f;walk(i+1,f<0?mask:mask|1<<mod(midi[i]+f+capo),voices+(f>=0?1:0))}
  }
  walk(0,0,0);
 }
 const shapes=[...buckets.values()].flat().sort((a,b)=>a.zone-b.zone||a.score-b.score);
 return {info,capo,style,shapes};
}
// Reduce exhaustive pitch-correct search to a useful, diverse choice of voicings.
function recommendExplorerShapes(data,category='exact',options={}){
 if(!data)return [];const cap=data.capo||0,limit=options.limit||8,advanced=!!options.advanced,neighbors=(options.neighbors||[]).filter(f=>Array.isArray(f)&&f.length===6);
 const physicalMax=s=>Math.max(0,...s.frets)+cap;
 let pool=data.shapes.filter(s=>s.category===category&&(advanced||physicalMax(s)<=12));
 const current=options.current?.frets?.join(',');if(pool.some(s=>s.frets.join(',')!==current))pool=pool.filter(s=>s.frets.join(',')!==current);
 const pitched=s=>notes(s.frets).map(n=>n+cap).sort((a,b)=>a-b);
 const hand=f=>{const v=f.filter(x=>x>0);return v.length?Math.min(...v):1};
 function cost(s){const pos=hand(s.frets);let score=s.score+Math.max(0,s.position-8)*.16;
 if(neighbors.length){score+=neighbors.reduce((sum,n)=>{const a=notes(n).sort((a,b)=>a-b),b=notes(s.frets).sort((a,b)=>a-b);return sum+Math.abs(hand(n)-pos)*.35+(a.length&&b.length?Math.abs(a.at(-1)-b.at(-1))*.13:0)},0)/neighbors.length}
 return score}
 const chosen=[],keys=new Set();while(chosen.length<limit&&pool.length){let best=-1,value=Infinity;
 for(let i=0;i<pool.length;i++){const c=pool[i],n=pitched(c),key=n.join(',');if(keys.has(key))continue;let score=cost(c);
 let similarity=0;for(const old of chosen){const prev=pitched(old),shared=n.filter(x=>prev.includes(x)).length/Math.max(n.length,prev.length),changed=c.frets.filter((v,j)=>v!==old.frets[j]).length;similarity=Math.max(similarity,(shared>.7?5*shared:shared*1.2)+(changed<=1?5:0)+(Math.abs(hand(c.frets)-hand(old.frets))<=1?.8:0))}score+=similarity;
 if(score<value){value=score;best=i}}
 if(best<0)break;const c=pool.splice(best,1)[0];chosen.push(c);keys.add(pitched(c).join(','))
 }return chosen
}
function explorerVariants(label,style){
 const i=explorerChordInfo(label);if(!i||style==='all')return [];
 // Harmonically related colors, never silently change the original chord.
 const families={
  major:{jazz:['maj7','maj9','6/9','maj7#11'],bossa:['6','maj7','6/9','maj9'],funk:['6','add9','maj7','6/9']},
  minor:{jazz:['m7','m9','m11','m6'],bossa:['m7','m6','m9','m6/9'],funk:['m7','m9','m11','madd9']},
  dominant:{jazz:['9','13','7b9','7#9'],bossa:['9','7add13','7b9','13'],funk:['9','7add13','13','7#9']},
  halfdim:{jazz:['m7b5','dim7'],bossa:['m7b5'],funk:['m7b5']},
  sus:{jazz:['7sus4','9sus4'],bossa:['sus4','9sus4'],funk:['7sus4','9sus4']}
 };
 const q=i.q,family=q==='m7b5'?'halfdim':q.includes('sus')?'sus':/^m(?!aj)/.test(q)?'minor':/^(7|9|11|13)/.test(q)?'dominant':(!q||/^(maj|6|add)/.test(q))?'major':null;
 const options=family?families[family][style]||[]:[];
 return options.filter(v=>v!==q).map(v=>{const label=i.rootName+v+(i.bass!==null?'/'+flat[i.bass]:'');const info=explorerChordInfo(label);
  return {label,added:info.pcs.filter(p=>!i.pcs.includes(p)),removed:i.pcs.filter(p=>!info.pcs.includes(p))};
 });
}
return {explorerChordInfo,explorerChord,recommendExplorerShapes,explorerVariants,analyze,chordInfo,transposeLabel,planTranspose,transposeChord,suggestFingerings,matchesVoicing,displayKey,notes};
});

/* Shared standalone chord explorer, no changes to song data while browsing. */
(function(){
 if(typeof window==='undefined'||typeof document==='undefined')return;
 const mt=window.MusicTools,pcNames=['Do','Do♯','Ré','Mi♭','Mi','Fa','Fa♯','Sol','La♭','La','Si♭','Si'];
 const make=(tag,cls,content)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(content!==undefined)e.textContent=content;return e};
 const control=(name,fn,cls)=>{const b=make('button',cls,name);b.type='button';b.onclick=fn;return b};
 function drawing(shape,capo){
  const first=shape.first,strings=['E','A','D','G','B','e'],x=i=>28+16*i,y=f=>27+(f-first+.5)*18;
  let svg='<svg viewBox="0 0 136 140" role="img" aria-label="Diagramme du doigté" xmlns="http://www.w3.org/2000/svg"><g stroke="#64838e" stroke-width=".8">';
  for(let i=0;i<6;i++)svg+='<path d="M'+x(i)+' 27V117"/>';
  for(let i=0;i<=5;i++)svg+='<path d="M28 '+(27+i*18)+'H108"/>';
  svg+='</g>';if(first===1)svg+='<path d="M28 27H108" stroke="#c3d6da" stroke-width="3"/>';
  for(let f=first;f<first+5&&f+capo<=24;f++)svg+='<text x="19" y="'+(y(f)+3)+'" fill="#9eb8c2" font-size="8" text-anchor="end">'+(f+capo)+'</text>';
  if(shape.barre){const b=shape.barre;svg+='<path d="M'+x(b.from)+' '+y(b.fret)+'H'+x(b.to)+'" stroke="#64cec2" stroke-width="8" stroke-linecap="round"/>'}
  shape.frets.forEach((f,i)=>{
   if(f<0)svg+='<text x="'+x(i)+'" y="19" fill="#9eb8c2" font-size="10" text-anchor="middle">×</text>';
   else if(!f)svg+='<circle cx="'+x(i)+'" cy="15" r="3.5" stroke="#64cec2" fill="none" stroke-width="1.5"/>';
   else svg+='<circle cx="'+x(i)+'" cy="'+y(f)+'" r="4.3" fill="#64cec2"/>';
   svg+='<text x="'+x(i)+'" y="131" font-size="9" fill="#adc4ca" text-anchor="middle">'+strings[i]+'</text>';
  });return svg+'</svg>';
 }
 function open(options={}){
  document.querySelector('.chordExplorerDialog')?.close();
  const d=make('dialog','chordExplorerDialog');d.setAttribute('aria-label','Autres positions d’accords');
  const top=make('div','ceTop'),title=make('h2','','Autres positions'),close=control('Fermer',()=>d.close(),'ceClose');top.append(title,close);
  const form=make('form','ceForm'),nameWrap=make('label','ceField','Accord entendu'),input=make('input');input.type='text';input.placeholder='Ex. Am9, Cmaj7, Sol7';input.value=options.initial||'';input.autocapitalize='off';input.spellcheck=false;nameWrap.append(input);
  const capoWrap=make('label','ceField','Capodastre'),capo=make('select');
  for(let c=0;c<=12;c++){const t=make('option','',c?'Case '+c:'Sans capo');t.value=String(c);capo.append(t)}capo.value=String(options.capo||0);capo.disabled=!!options.lockedCapo;capoWrap.append(capo);
  const submit=control('Rechercher',()=>{},'ceSearch');submit.type='submit';submit.onclick=null;form.append(nameWrap,capoWrap,submit);
  const targetWrap=make('label','ceField ceTarget','Ajouter à la séquence'),target=make('select');
  if(options.targets?.length){for(const p of options.targets){const t=make('option','',p.name+(p.capo?' · Capo '+p.capo:''));t.value=p.id;target.append(t)}target.value=options.targetId||options.targets[0].id;targetWrap.append(target);form.append(targetWrap)}
  const styles=make('div','ceTabs'),variants=make('div','ceVariants'),types=make('div','ceTabs ceTypes'),status=make('p','ceStatus'),results=make('div','ceResults');
  const references=make('div','ceReferences');
  function reference(title,shape){
   if(!shape||!Array.isArray(shape.frets)||shape.frets.length!==6)return;
   const cell=make('div','ceReference'),pic=make('div','ceReferenceDiagram'),desc=make('div','ceReferenceText');
   pic.innerHTML=drawing(shape,Number(shape.capo)||0);
   desc.append(make('strong','',title),make('span','',shape.label||''),make('small','',shape.frets.map(f=>f<0?'×':String(f)).join('  ')),make('small','',shape.capo?'Capo '+shape.capo:'Sans capo'));
   cell.append(pic,desc);references.append(cell);
  }
  if(options.original){reference('Doigté original',options.original);if(options.current&&!options.sameOriginal)reference('Doigté actuel',options.current)}
  else if(options.current)reference('Doigté actuel',options.current);
  let resetChosenCard=null,applying=false;

  let style='all',filter='exact',query='',chosen='',data=null,choices=[],limit=8,advanced=false;
  const styleNames=[['all','Conseillées'],['jazz','Jazz'],['bossa','Bossa'],['funk','Funk']];
  const filters=[['exact','Même accord'],['inversions','Renversements'],['reduced','Allégés']];
  function tabs(host,records,current,callback){host.replaceChildren();for(const [id,label] of records){const b=control(label,()=>callback(id));b.classList.toggle('active',current===id);b.setAttribute('aria-pressed',String(current===id));host.append(b)}}
  const cache=new Map();
  function get(label){const k=[label,capo.value,style].join('|');if(!cache.has(k))cache.set(k,mt.explorerChord(label,Number(capo.value),style));return cache.get(k)}
  function showVariants(){
   variants.replaceChildren();if(style==='all'||!query)return;
   choices=mt.explorerVariants(query,style);
   const p=make('p','ceVariantDescription','Couleurs harmoniques · à essayer dans le contexte de la chanson');variants.append(p);
   const row=make('div','ceTabs');
   for(const v of [{label:query,original:true},...choices]){
    const b=control(v.original?query+' (original)':v.label,()=>{chosen=v.original?'':v.label;filter='exact';limit=8;advanced=false;render()});
    const selected=(chosen||query)===v.label;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected));row.append(b);
   }
   variants.append(row);
   const v=choices.find(v=>v.label===chosen);
   if(v)variants.append(make('p','ceVariantDescription',[v.added?.length?'Notes ajoutées : '+v.added.map(p=>pcNames[p]).join(', '):'',v.removed?.length?'Notes retirées : '+v.removed.map(p=>pcNames[p]).join(', '):''].filter(Boolean).join(' · ')||'Autre couleur harmonique'));
  }
  function card(shape){
   const tile=make('div','ceCard'),head=make('strong','',shape.label),sub=make('small','',shape.position?'Case '+shape.position:'Cordes à vide');
   if(shape.missing.length)sub.textContent+=' · sans '+shape.missing.map(p=>pcNames[p]).join(', ');
   tile.append(head,sub);const diagram=make('div','ceDiagram');diagram.innerHTML=drawing(shape,Number(capo.value));tile.append(diagram);
   const fretText=shape.frets.map(f=>f<0?'×':String(f)).join('  ');tile.append(make('div','ceFrets',fretText));
   if(options.onApply&&options.canApply?.(shape,Number(capo.value))!==false){
    const confirmButton=control('Choisir',()=>{},'ceApply'),cancel=control('Annuler',()=>{},'ceCancel'),feedback=make('small','ceApplyFeedback');
    cancel.hidden=true;feedback.hidden=true;
    function reset(){tile.classList.toggle('ceSelected',false);confirmButton.textContent='Choisir';cancel.hidden=true;feedback.hidden=true;confirmButton.onclick=choose}
    function choose(){
     if(applying)return;resetChosenCard?.();tile.classList.toggle('ceSelected',true);confirmButton.textContent='Appliquer ce doigté';cancel.hidden=false;feedback.hidden=false;feedback.textContent='L’original reste conservé.';resetChosenCard=reset;
     confirmButton.onclick=async()=>{
      if(applying)return;applying=true;confirmButton.disabled=true;cancel.disabled=true;
      try{await options.onApply(shape,Number(capo.value));d.close()}catch(e){feedback.textContent=e.message||'Impossible de modifier cet accord.';confirmButton.disabled=false;cancel.disabled=false}finally{applying=false}
     };
    }
    confirmButton.onclick=choose;cancel.onclick=()=>{if(!applying){reset();resetChosenCard=null}};
    tile.append(confirmButton,cancel,feedback);
   }
   if(!options.onApply&&options.onAdd&&options.targets?.length){
    const t=options.targets.find(t=>t.id===target.value),can=t&&Number(capo.value)===t.capo&&options.canAdd?.(shape,t.capo)!==false;
    if(can){const add=control('Ajouter',async()=>{add.disabled=true;try{await options.onAdd(shape,Number(capo.value),target.value);status.textContent=shape.label+' ajouté à '+t.name+'.';add.textContent='Ajouté';}catch(e){status.textContent=e.message||'Impossible d’ajouter cet accord.';add.disabled=false}});tile.append(add)}
   }
   if(!tile.querySelector('button')){const copy=control('Copier',async()=>{const text=shape.label+' · '+(Number(capo.value)?'Capo '+capo.value+' · ':'')+fretText;try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(text);status.textContent='Doigté copié.'}catch{status.textContent=text}});tile.append(copy)}
   return tile;
  }
  function render(){
   resetChosenCard=null;
   tabs(styles,styleNames,style,id=>{style=id;chosen='';filter='exact';limit=8;advanced=false;render()});
   showVariants();results.replaceChildren();types.replaceChildren();
   if(!query){status.textContent='Entre le nom d’un accord pour explorer le manche.';return}
   data=get(chosen||query);
   if(!data){status.textContent='Accord non reconnu. Essaie par exemple C, Am9, Bbmaj7, D7, G6/9 ou C/E.';return}
   const available=id=>mt.recommendExplorerShapes(data,id,{advanced,limit:8,current:options.current,neighbors:options.neighbors});
   const counts=Object.fromEntries(filters.map(([id])=>[id,available(id).length]));
   if(!counts[filter]&&!data.shapes.some(s=>s.category===filter))filter=filters.find(([id])=>counts[id])?.[0]||'exact';
   tabs(types,filters.map(([id,label])=>[id,label]),filter,id=>{filter=id;limit=8;render()});
   const explanation=filter==='exact'?'Même accord et même basse, doigtés diversifiés.':filter==='inversions'?'Mêmes notes, autre note à la basse.':'Certaines notes sont omises, sans modifier volontairement la tierce ni la septième.';
   const shapes=mt.recommendExplorerShapes(data,filter,{advanced,limit,current:options.current,neighbors:options.neighbors});
   status.textContent=shapes.length?explanation+(advanced?' · Manche entier':' · Jusqu’à la 12e case'):'Aucune position pratique dans cette catégorie. Essaie le manche entier ou un autre voicing.';
   const grid=make('div','ceRecommended');for(const shape of shapes)grid.append(card(shape));results.append(grid);
   const actions=make('div','ceTabs');actions.append(control(advanced?'Revenir aux positions ≤ 12':'Explorer aussi au-delà de la 12e case',()=>{advanced=!advanced;limit=8;render()}));if(shapes.length===limit&&limit<24)actions.append(control('Autres propositions',()=>{limit+=8;render()}));results.append(actions);
   if(options.targets?.length&&target.value&&Number(capo.value)!==options.targets.find(p=>p.id===target.value)?.capo)status.textContent+=' · Capo différent de la séquence : consultation uniquement.';
  }
  function search(){const info=mt.explorerChordInfo(input.value);query=info?.label||input.value.trim();chosen='';filter='exact';limit=8;advanced=false;render()}
  form.onsubmit=e=>{e.preventDefault();search()};capo.onchange=()=>{if(input.value.trim()!==query&&mt.explorerChordInfo(input.value)?.label!==query)search();else render()};target.onchange=()=>{capo.value=String(options.targets.find(x=>x.id===target.value)?.capo||0);render()};
  d.append(top,form);if(references.children.length)d.append(references);d.append(styles,variants,types,status,results);d.addEventListener('close',()=>d.remove(),{once:true});
  // Prevent Mac document-level chord keyboard shortcuts while this tool is open.
  d.addEventListener('keydown',e=>{if(e.key!=='Escape')e.stopPropagation()});
  document.body.append(d);d.showModal();if(input.value)search();else{render();input.focus()}
 }
 window.ChordExplorer={open};
})();
