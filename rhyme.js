/* French rhyme lookup from the adapted Lexique 3.83 data (CC BY-SA 4.0).
   The engine never writes to the editor or changes the library. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Rhyme=api})(globalThis,function(){
 'use strict';
 const wordRE=/[\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*/gu;
 const norm=w=>String(w||'').trim().normalize('NFC').toLocaleLowerCase('fr').replace(/[’‘]/g,"'").replace(/œ/g,'oe').replace(/æ/g,'ae').replace(/[‐‑]/g,'-');
 const folded=w=>norm(w).normalize('NFD').replace(/\p{M}/gu,'');
 const lastWord=text=>Array.from(String(text||'').matchAll(wordRE)).at(-1)?.[0]||'';
 function wordAt(text,offset){
  const n=Math.max(0,Math.min(text.length,offset));let preceding='';
  for(const m of text.matchAll(wordRE)){const start=m.index,end=start+m[0].length;if(n>=start&&n<=end)return m[0];if(end<n)preceding=m[0];if(start>n)break}
  return preceding;
 }
 const vowels=new Set('aeEiouOy@°§1259');
 function coda(phon){let i=phon.length-1;while(i>=0&&!vowels.has(phon[i]))i--;return i<0?'':phon.slice(i)}
 // In many French pronunciations, open/closed variants in the same coda rhyme.
 const close=p=>p.replace(/E/g,'e').replace(/O/g,'o').replace(/9/g,'2').replace(/1/g,'5');
 const suffixLength=(a,b)=>{let n=0;while(n<a.length&&n<b.length&&a[a.length-1-n]===b[b.length-1-n])n++;return n};
 function build(data){
  const byWord=new Map(),byFold=new Map(),exact=new Map(),near=new Map();
  const add=(map,key,row)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(row)};
  let count=0;
  for(const line of String(data).split('\n')){
   if(!line)continue;
   const [word,p,syll,freq]=line.split('\t'),s=Number(syll),f=Number(freq),ending=coda(p||'');
   if(!word||!ending||!Number.isInteger(s)||s<1||!Number.isFinite(f))continue;
   const row={word,p,s,f};add(byWord,word,row);add(byFold,folded(word),row);add(exact,ending,row);add(near,close(ending),row);count++;
  }
  if(!count)throw Error('Lexique vide');
  function pronunciations(query){
   const q=norm(lastWord(query)),tail=q.includes("'")?q.split("'").at(-1):q;
   return byWord.get(q)||byWord.get(tail)||byFold.get(folded(q))||byFold.get(folded(tail))||[];
  }
  function search(query,{syllables=0,includeNear=false}={}){
   const given=norm(lastWord(query)),from=pronunciations(given);
   if(!given||!from.length)return {word:given,found:false,rows:[],total:0};
   const matches=new Map(),own=new Set([given,...from.map(r=>r.word)]);
   const allow=s=>!syllables||(syllables===8?s>=8:s===syllables);
   const family=w=>w.replace(/[sx]$/,'');
   const ownFamilies=new Set([...own].map(family));
   for(const base of from){
    const ending=coda(base.p),candidates=(includeNear?near.get(close(ending)):exact.get(ending))||[];
    for(const row of candidates){
     if(own.has(row.word)||!allow(row.s)||ownFamilies.has(family(row.word))&&row.p===base.p)continue;
     const strict=coda(row.p)===ending;
     const strength=suffixLength(base.p,row.p),approx=suffixLength(close(base.p),close(row.p));
     const rank=(strict?1000000:0)+Math.min(strict?strength:approx,5)*2000+row.f;
     const key=family(row.word)+'|'+row.p;const previous=matches.get(key);
     if(!previous||rank>previous.rank)matches.set(key,{...row,rank,near:!strict});
    }
   }
   const sorted=[...matches.values()].sort((a,b)=>b.rank-a.rank||a.word.localeCompare(b.word,'fr'));
   const seen=new Set(),rows=[];for(const row of sorted){if(seen.has(row.word))continue;seen.add(row.word);rows.push(row)}
   return {word:given,found:true,rows,total:rows.length};
  }
  return {count,forms:byWord.size,pronunciations,search};
 }
 let loading=null;
 function load(){
  if(!loading)loading=fetch('rhyme-lexicon.tsv?v=3831',{cache:'force-cache'}).then(r=>{if(!r.ok)throw Error('Lexique HTTP '+r.status);return r.text()}).then(build).catch(e=>{loading=null;throw e});
  return loading;
 }
 return {norm,lastWord,wordAt,coda,build,load};
});
