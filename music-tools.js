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
 for(const p of parts)for(let i=0;i<(p.chords||[]).length;i++){const c=p.chords[i];total++;try{const v=transposeChord(c,delta,capo,getName);p.chords[i]=v.chord;if(!v.exact)alternate++;if(v.custom)custom++}catch(e){failures.push((p.name||'Partie')+' · '+(c.name||getName?.(c)||'accord '+(i+1))+' : '+e.message)}}
 if(!total)throw Error('Aucun accord à transposer.');
 if(failures.length)throw Error('Aucune modification effectuée. '+failures.join('\n'));
 const translated=transposeLabel(song.key,delta,'key'),key=translated===null?song.key:translated;
 return {parts,key,total,alternate,custom,manualKey:translated===null};
}
return {analyze,chordInfo,transposeLabel,planTranspose,transposeChord,displayKey,notes};
});
