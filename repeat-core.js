/* Structural repetition marks, separate from the lyrics and scenario. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LyricRepeat=api})(globalThis,function(){
 'use strict';
 const rows=text=>{let offset=0,index=0,out=[];const a=String(text||'').split(/(\r\n|\r|\n)/);for(let i=0;i<a.length;i+=2){const t=a[i];if(t.trim())out.push({start:offset,end:offset+t.length,index:index++,text:t.trim()});offset+=t.length+(a[i+1]?.length||0)}return out};
 const lines=t=>rows(t).map(r=>r.text);
 function valid(list,n=3000){if(!Array.isArray(list)||list.length>3000)return false;let last=-1;return list.every(r=>{const ok=r&&Number.isInteger(r.start)&&Number.isInteger(r.end)&&r.start>last&&r.start>=0&&r.end>=r.start&&r.end<n&&Number.isInteger(r.count)&&r.count>=2&&r.count<=99;last=r?.end;return ok})}
 function get(song,side,plain){const list=song?.lyricRepeats?.[side]||[];return valid(list,lines(plain).length)?list.map(r=>({...r})):[]}
 function set(song,side,list){if(!valid(list))throw Error('Répétition invalide');song.lyricRepeats={...(song.lyricRepeats||{}),[side]:list.map(r=>({...r}))}}
 function equal(a,b){return JSON.stringify(a||[])===JSON.stringify(b||[])}
 function edit(list,start,end,count){const a=Math.min(start,end),b=Math.max(start,end);if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||!Number.isInteger(count)||count<1||count>99)return list;
  const out=list.filter(r=>r.end<a||r.start>b).map(r=>({...r}));if(count>1)out.push({start:a,end:b,count});return out.sort((x,y)=>x.start-y.start)}
 function remap(list,before,after,order=null){
  const old=lines(before),fresh=lines(after);if(!valid(list,old.length)||!list.length)return [];
  if(Array.isArray(order)&&order.length===old.length&&order.length===fresh.length&&new Set(order).size===old.length&&order.every((n,i)=>Number.isInteger(n)&&n>=0&&old[n]===fresh[i]))return fromMapping(list,new Map(order.map((oldIx,newIx)=>[oldIx,newIx])));
  if(old.length===fresh.length&&old.every((x,i)=>x===fresh[i]))return list.map(r=>({...r}));
  const N=old.length,M=fresh.length,pairs=[],used=new Set(),mapped=new Map();
  if(N*M<=40000){const dp=Array.from({length:N+1},()=>new Uint16Array(M+1));for(let i=N-1;i>=0;i--)for(let j=M-1;j>=0;j--)dp[i][j]=old[i]===fresh[j]?1+dp[i+1][j+1]:Math.max(dp[i+1][j],dp[i][j+1]);let i=0,j=0;while(i<N&&j<M){if(old[i]===fresh[j]){pairs.push([i,j]);mapped.set(i,j);used.add(j);i++;j++}else if(dp[i+1][j]>=dp[i][j+1])i++;else j++}}
  const candidates=new Map();for(let j=0;j<M;j++)if(!used.has(j)){if(!candidates.has(fresh[j]))candidates.set(fresh[j],[]);candidates.get(fresh[j]).push(j)}
  for(let i=0;i<N;i++)if(!mapped.has(i)){const c=candidates.get(old[i]);if(c?.length){let best=0;for(let k=1;k<c.length;k++)if(Math.abs(c[k]-i)<Math.abs(c[best]-i))best=k;const j=c.splice(best,1)[0];mapped.set(i,j);used.add(j)}}
  // Preserve a rewritten line in its slot only inside the same two known anchors.
  const anchors=[[-1,-1],...pairs,[N,M]];
  for(let k=1;k<anchors.length;k++){const a=anchors[k-1],b=anchors[k];let i=a[0]+1,j=a[1]+1;while(i<b[0]&&j<b[1]){while(i<b[0]&&mapped.has(i))i++;while(j<b[1]&&used.has(j))j++;if(i<b[0]&&j<b[1]){mapped.set(i++,j);used.add(j++)}}}
  return fromMapping(list,mapped);
 }
 function fromMapping(list,mapped){
  const inverse=new Map([...mapped].map(([a,b])=>[b,a])),out=[];
  for(const r of list){const places=[];for(let i=r.start;i<=r.end;i++)if(mapped.has(i))places.push(mapped.get(i));if(!places.length)continue;
   const start=Math.min(...places),end=Math.max(...places);
   // New lines inserted inside a marked block belong to it. Do not silently
   // absorb an old, unrelated line that was moved between its endpoints.
   let contiguous=true;for(let i=start;i<=end;i++){const old=inverse.get(i);if(old!==undefined&&(old<r.start||old>r.end)){contiguous=false;break}}
   if(contiguous)out.push({start,end,count:r.count});
  }out.sort((a,b)=>a.start-b.start);
  const clean=[];for(const r of out)if(!clean.length||clean.at(-1).end<r.start)clean.push(r);return clean;
 }
 function selected(text,start,end){const rr=rows(text);if(!rr.length)return null;const a=Math.min(start,end),b=Math.max(start,end);
  if(a===b){const row=rr.find(r=>r.start<=a&&r.end>=a);return row?{start:row.index,end:row.index}:null}
  const picked=rr.filter(r=>r.end>a&&r.start<b);return picked.length?{start:picked[0].index,end:picked.at(-1).index}:null
 }
 return {rows,lines,valid,get,set,equal,edit,remap,selected};
});
