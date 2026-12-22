/* One narrative order for every view. Geometry and stable scene IDs remain independent. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.StoryLayout=api})(globalThis,function(){
 const emotions=[['Apaisement','#a8c6b5'],['Introspection','#97b4ce'],['Ouverture','#dfcf9e'],['Tension','#d8ac8b'],['Intensité','#c98e91'],['Étrangeté','#b7a3d0']];
 const spatial=n=>[...(n?.scenes||[])].sort((a,b)=>(a.x-b.x)||(a.y-b.y));
 function ordered(n){const all=n?.scenes||[],ids=Array.isArray(n?.storyOrder)?n.storyOrder:null;if(!ids)return spatial(n);const map=new Map(all.map(s=>[s.id,s])),out=[];for(const id of ids){if(map.has(id)){out.push(map.get(id));map.delete(id)}}return out.concat([...map.values()])}
 function title(n,s){if(!s)return 'Scène';return !s.title?.trim()||/^scène(?:\s+\d+)?$/i.test(s.title.trim())?'Scène '+(ordered(n).findIndex(x=>x.id===s.id)+1||1):s.title}
 function freeze(n){n.storyOrder=ordered(n).map(s=>s.id);return n.storyOrder}
 function move(n,id,delta){const ids=freeze(n),i=ids.indexOf(id),j=i+delta;if(i<0||j<0||j>=ids.length)return false;[ids[i],ids[j]]=[ids[j],ids[i]];return true}
 function recalc(n){n.storyOrder=spatial(n).map(s=>s.id)}
 function links(n){const p=new Map(ordered(n).map((s,i)=>[s.id,i]));return [...(n?.links||[])].sort((a,b)=>Math.min(p.get(a.from)??Infinity,p.get(a.to)??Infinity)-Math.min(p.get(b.from)??Infinity,p.get(b.to)??Infinity)|| (p.get(a.from)??Infinity)-(p.get(b.from)??Infinity))}
 function reverse(n,l){return (n?.links||[]).some(a=>a.from===l.to&&a.to===l.from)}
 function valid(n){return (!('storyOrder' in n)||Array.isArray(n.storyOrder)&&n.storyOrder.length<=3000&&new Set(n.storyOrder).size===n.storyOrder.length&&n.storyOrder.every(id=>typeof id==='string'&&id.length<=140))&&(n.scenes||[]).every(s=>!('emotion'in s)||typeof s.emotion==='string'&&s.emotion.length<=60)}
 return {emotions,ordered,title,freeze,move,recalc,links,reverse,valid};
});
