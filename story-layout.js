/* One narrative order for every view. Geometry and stable scene IDs remain independent. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.StoryLayout=api})(globalThis,function(){
 const emotions=[['Apaisement','#a8c6b5'],['Introspection','#97b4ce'],['Ouverture','#dfcf9e'],['Tension','#d8ac8b'],['Intensité','#c98e91'],['Étrangeté','#b7a3d0']];
 const palette=[['Orange','#f2994a'],['Jaune','#f2d04f'],['Bleu ciel','#7dbfeb'],['Turquoise','#50c9b5'],['Vert','#89cb76'],['Corail','#f17c70'],['Framboise','#d96a9e'],['Violet','#ae91db'],['Bleu','#6488de'],['Sable','#ddc4a0']];
 // Use the chosen color without dimming it. Adapt the ink to preserve
 // contrast for both the bright palette and any previously stored color.
 function sceneColor(value){return /^#[0-9a-f]{6}$/i.test(value||'')?value.toLowerCase():'#4b5e63'}
 function luminance(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0)}
 function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
 function sceneInk(value){const surface=sceneColor(value),dark='#102632',light='#f3f8fa',d=contrast(surface,dark),l=contrast(surface,light);if(Math.max(d,l)>=4.5)return d>=l?dark:light;return contrast(surface,'#000000')>=contrast(surface,'#ffffff')?'#000000':'#ffffff'}
 function moveTo(n,id,index){const ids=ordered(n).map(s=>s.id),at=ids.indexOf(id);const to=Math.max(0,Math.min(ids.length-1,Math.round(index)));if(at<0||!Number.isFinite(to)||at===to)return false;ids.splice(at,1);ids.splice(to,0,id);n.storyOrder=ids;return true}
 const spatial=n=>[...(n?.scenes||[])].sort((a,b)=>(a.x-b.x)||(a.y-b.y));
 function ordered(n){const all=n?.scenes||[],ids=Array.isArray(n?.storyOrder)?n.storyOrder:null;if(!ids)return spatial(n);const map=new Map(all.map(s=>[s.id,s])),out=[];for(const id of ids){if(map.has(id)){out.push(map.get(id));map.delete(id)}}return out.concat([...map.values()])}
 function title(n,s){if(!s)return 'Scène';return !s.title?.trim()||/^scène(?:\s+\d+)?$/i.test(s.title.trim())?'Scène '+(ordered(n).findIndex(x=>x.id===s.id)+1||1):s.title}
 function freeze(n){n.storyOrder=ordered(n).map(s=>s.id);return n.storyOrder}
 function move(n,id,delta){const ids=freeze(n),i=ids.indexOf(id),j=i+delta;if(i<0||j<0||j>=ids.length)return false;[ids[i],ids[j]]=[ids[j],ids[i]];return true}
 function recalc(n){n.storyOrder=spatial(n).map(s=>s.id)}
 function links(n){const p=new Map(ordered(n).map((s,i)=>[s.id,i]));return [...(n?.links||[])].sort((a,b)=>Math.min(p.get(a.from)??Infinity,p.get(a.to)??Infinity)-Math.min(p.get(b.from)??Infinity,p.get(b.to)??Infinity)|| (p.get(a.from)??Infinity)-(p.get(b.from)??Infinity))}
 function reverse(n,l){return (n?.links||[]).some(a=>a.from===l.to&&a.to===l.from)}
 function valid(n){return (!('storyOrder' in n)||Array.isArray(n.storyOrder)&&n.storyOrder.length<=3000&&new Set(n.storyOrder).size===n.storyOrder.length&&n.storyOrder.every(id=>typeof id==='string'&&id.length<=140))&&(n.scenes||[]).every(s=>!('emotion'in s)||typeof s.emotion==='string'&&s.emotion.length<=60)}
 return {emotions,palette,sceneColor,sceneInk,moveTo,ordered,title,freeze,move,recalc,links,reverse,valid};
});
