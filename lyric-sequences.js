/* Sequence references use immutable narrative line IDs, not lyric text offsets. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LyricSequences=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const sides=['left','right'],safeId=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,128}$/.test(x);
function valid(list){return Array.isArray(list)&&list.length<=3000&&list.every(x=>x&&safeId(x.id)&&safeId(x.partId)&&sides.includes(x.side)&&(x.kind==='lines'?Array.isArray(x.ids)&&x.ids.length>0&&x.ids.length<=3000&&x.ids.every(safeId)&&new Set(x.ids).size===x.ids.length:x.kind==='gap'&&(!x.before||safeId(x.before))&&(!x.after||safeId(x.after))&&['before','after','empty'].includes(x.anchor)&&typeof x.role==='string'&&x.role.length<=80&&Number.isInteger(x.count)&&x.count>=1&&x.count<=99))&&new Set(list.map(x=>x.id)).size===list.length}
function get(song){const list=song?.lyricSequences||[];return valid(list)?list:[]}
function set(song,list){if(!valid(list))throw Error('Repères de séquence invalides');song.lyricSequences=structuredClone(list)}
function assign(list,side,ids,partId,uid){const selected=new Set(ids);const result=list.flatMap(m=>{if(m.kind!=='lines'||m.side!==side)return [m];const remain=m.ids.filter(id=>!selected.has(id));return remain.length?[{...m,ids:remain}]:[]});if(partId&&ids.length)result.push({id:uid(),kind:'lines',side,ids:[...new Set(ids)],partId});return result}
function insert(list,side,position,refs,partId,role,count,uid,existing=null){
 const result=list.filter(x=>x.id!==existing&&!(partId&&x.side===side&&x.kind==='gap'&&gapIndex(x,refs)===position)),after=refs[position-1]?.id||null,before=refs[position]?.id||null;
 if(partId)result.push({id:existing||uid(),kind:'gap',side,partId,before,after,anchor:before?'before':after?'after':'empty',role:String(role||'').trim().slice(0,80),count:Math.max(1,Math.min(99,Math.round(Number(count)||1)))});
 return result;
}
function gapIndex(mark,refs){const before=refs.findIndex(x=>x.id===mark.before),after=refs.findIndex(x=>x.id===mark.after);
 if(mark.anchor==='before'&&before>=0)return before;if(mark.anchor==='after'&&after>=0)return after+1;if(before>=0)return before;if(after>=0)return after+1;if(mark.anchor==='empty')return 0;return -1}
function view(song,side,refs){const parts=new Map((song?.parts||[]).map(p=>[p.id,p])),marks=get(song).filter(x=>x.side===side&&parts.has(x.partId)),index=new Map(refs.map((r,i)=>[r.id,i])),owned=new Set(),out=[];
 for(const m of marks){const part=parts.get(m.partId);if(m.kind==='gap'){const at=gapIndex(m,refs);if(at>=0)out.push({kind:'gap',at,mark:m,part});continue}
 const indices=m.ids.map(id=>index.get(id)).filter(i=>Number.isInteger(i)&&!owned.has(i)).sort((a,b)=>a-b);let start=-1,last=-1;for(const i of indices){if(start<0||i!==last+1){if(start>=0)out.push({kind:'lines',start,end:last,mark:m,part});start=i}last=i;owned.add(i)}if(start>=0)out.push({kind:'lines',start,end:last,mark:m,part});
 }return out;
}
function split(items,cut){const left=[],right=[];for(const m of items){if(m.kind==='gap'){if(m.at<cut)left.push(m);else right.push({...m,at:m.at-cut})}else{if(m.start<cut)left.push({...m,end:Math.min(m.end,cut-1)});if(m.end>=cut)right.push({...m,start:Math.max(0,m.start-cut),end:m.end-cut})}}return [left,right]}
function shortName(part){const n=String(part?.name||'Séquence').trim();return n.replace(/^Séquence\s+/i,'')||n}
function remapParts(song,map){if(!song?.lyricSequences)return; song.lyricSequences=get(song).map(x=>({...x,partId:map.get(x.partId)||x.partId}))}
// Align display of pending mobile text without writing or creating permanent lyric IDs.
function align(refs,lines){const old=refs||[],n=old.length,m=lines.length,out=Array(m).fill(null),used=new Set();
 if(n===m&&old.every((x,i)=>x.text===lines[i]))return old;
 if(n*m<=40000){const dp=Array.from({length:n+1},()=>new Uint16Array(m+1));for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)dp[i][j]=old[i].text===lines[j]?1+dp[i+1][j+1]:Math.max(dp[i+1][j],dp[i][j+1]);let i=0,j=0;while(i<n&&j<m){if(old[i].text===lines[j]){out[j]=old[i];used.add(i);i++;j++}else if(dp[i+1][j]>=dp[i][j+1])i++;else j++}}
 for(let j=0;j<m;j++)if(!out[j]){let best=-1;for(let i=0;i<n;i++)if(!used.has(i)&&old[i].text===lines[j]&&(best<0||Math.abs(i-j)<Math.abs(best-j)))best=i;if(best>=0){out[j]=old[best];used.add(best)}}
 return out.map((r,i)=>r||{id:'',text:lines[i]});
}
return {valid,get,set,assign,insert,gapIndex,view,split,shortName,remapParts,align};
});
