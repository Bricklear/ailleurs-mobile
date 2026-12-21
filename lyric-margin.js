/* ailleurs. — one continuous lyric editor, with controls outside the text. */
'use strict';
window.LyricMargin=(()=>{
 const el=(tag,cls='',text)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text!==undefined)a.textContent=String(text);return a};
 const number=i=>String(i+1).padStart(2,'0');
 const plain=x=>TextStyle.plain(x);
 const linesOf=x=>plain(x).replace(/\r\n?/g,'\n').split('\n').map(t=>t.trim()).filter(Boolean);
 function structure(raw){
  const source=String(raw??''),text=plain(source),parts=[],separators=[];
  const re=/(?:\r\n|\n|\r(?!\n))[ \t]*(?:\r\n|\n|\r(?!\n))(?:(?:\r\n|\n|\r(?!\n)))*/g;
  let pos=0,m;
  while((m=re.exec(text))!==null){parts.push({start:pos,end:m.index,value:TextStyle.slice(source,pos,m.index)});separators.push(TextStyle.slice(source,m.index,re.lastIndex));pos=re.lastIndex}
  parts.push({start:pos,end:text.length,value:TextStyle.slice(source,pos)});
  let cursor=0;
  const visible=parts.map((p,slot)=>{
   const str=plain(p.value),lines=[];let offset=0;
   for(const line of str.split(/(\r\n|\r|\n)/)){
    if(line.trim())lines.push({start:p.start+offset,end:p.start+offset+line.length,index:cursor++,text:line,value:TextStyle.slice(source,p.start+offset,p.start+offset+line.length)});
    offset+=line.length;
   }
   return {...p,slot,plain:str,lines};
  }).filter(p=>p.lines.length);
  return {source,parts,separators,visible,originalPlain:text};
 }
 function move(raw,from,to){
  const st=structure(raw),groups=st.visible;if(!groups[from]||!groups[to]||from===to)return {value:raw,order:null};
  const reordered=groups.slice();reordered.splice(to,0,reordered.splice(from,1)[0]);
  const slots=groups.map(p=>p.slot),parts=st.parts.map(p=>p.value);
  for(let i=0;i<slots.length;i++)parts[slots[i]]=reordered[i].value;
  const runs=[];parts.forEach((v,i)=>{runs.push(...TextStyle.decode(v));if(i<st.separators.length)runs.push(...TextStyle.decode(st.separators[i]))});
  return {value:TextStyle.encode(runs),order:reordered.flatMap(p=>p.lines.map(l=>l.index))};
 }
 function split(raw,offset){const st=structure(raw);if(!st.visible.some(g=>g.lines.slice(1).some(l=>l.start===offset)))return raw;
  return TextStyle.join([TextStyle.slice(raw,0,offset),TextStyle.slice(raw,offset)],st.originalPlain.includes('\r\n')?'\r\n':'\n');
 }
 function validOrder(base,next,order){const a=linesOf(base),b=linesOf(next);return Array.isArray(order)&&order.length===a.length&&a.length===b.length&&new Set(order).size===a.length&&order.every((n,i)=>Number.isInteger(n)&&n>=0&&n<a.length&&a[n]===b[i]);}
 function refsForOrder(refs,base,next,order){const lines=linesOf(base);if(!validOrder(base,next,order)||!Array.isArray(refs)||refs.length!==order.length||!refs.every((r,i)=>r&&r.text===lines[i]))return null;return order.map(i=>({...refs[i]}))}
 const btn=(cls,label,title,fn)=>{const b=el('button',cls,label);b.type='button';b.title=title;b.setAttribute('aria-label',title);if(fn)b.onclick=fn;return b};
 // Mirror TextStyle.read's logical offsets, without replacing editing DOM or its caret.
 function domOffsets(root){
  const spans=[];let pos=0;const blocks=new Set(['DIV','P','LI','UL','OL','BLOCKQUOTE','PRE','H1','H2','H3','H4','H5','H6']);
  function walk(parent){const nodes=Array.from(parent.childNodes).filter(n=>n.nodeType===1||n.nodeType===3);if(nodes.length===1&&nodes[0].tagName==='BR')return;
   let seen=false,prev=false;
   for(const n of nodes){const block=n.nodeType===1&&blocks.has(n.tagName);if(seen&&(prev||block))pos++;
    if(n.nodeType===3){const len=n.nodeValue.length;spans.push({n,start:pos,end:pos+len});pos+=len}
    else if(n.tagName==='BR')pos++;else walk(n);
    seen=true;prev=block;
   }
  }walk(root);
  return (start,end)=>{
   const a=spans.find(s=>s.start<=start&&s.end>start),b=spans.find(s=>s.start<end&&s.end>=end);
   if(!a||!b)return null;const range=document.createRange();range.setStart(a.n,start-a.start);range.setEnd(b.n,end-b.start);const rects=Array.from(range.getClientRects());if(!rects.length)return null;
   return {top:Math.min(...rects.map(r=>r.top)),bottom:Math.max(...rects.map(r=>r.bottom))};
  }
 }
 // Group metadata is independent of the text. Undefined means legacy blank-line groups.
 // Each explicit group contains only immutable line IDs. A scene continues to store its own selected line IDs.
 function ranges(raw,refs,stored){
  if(!Array.isArray(stored))return structure(raw).visible.map(g=>({start:g.lines[0].index,end:g.lines.at(-1).index}));
  const index=new Map((refs||[]).map((r,i)=>[r.id,i])),used=new Set(),out=[],owner=new Map();
  stored.forEach((ids,k)=>{if(Array.isArray(ids))for(const id of ids){const i=index.get(id);if(Number.isInteger(i)&&!owner.has(i))owner.set(i,k)}});
  for(const [k,ids] of stored.entries()){
   if(!Array.isArray(ids))continue;
   const places=ids.map(id=>index.get(id)).filter(i=>Number.isInteger(i)&&owner.get(i)===k).sort((a,b)=>a-b);
   if(!places.length)continue;
   // Insertions inside a passage are included, but another group's existing lines are never absorbed.
   let start=null;
   for(let i=places[0];i<=places.at(-1);i++){
    if(used.has(i)||(owner.has(i)&&owner.get(i)!==k)){if(start!==null){out.push({start,end:i-1});start=null}}
    else{used.add(i);if(start===null)start=i}
   }
   if(start!==null)out.push({start,end:places.at(-1)});
  }
  return out.sort((a,b)=>a.start-b.start);
 }
 function editRanges(current,action,a,b,which=-1){
  const source=current.map(x=>({...x})),old=source[which];
  if(action==='remove')return source.filter((_,i)=>i!==which);
  if(action==='resize-start'&&old){a=Math.min(a,old.end);b=old.end}
  if(action==='resize-end'&&old){b=Math.max(a,old.start);a=old.start}
  const start=Math.min(a,b),end=Math.max(a,b);
  if(!Number.isInteger(start)||!Number.isInteger(end)||start<0)return source;
  const out=[];
  for(let i=0;i<source.length;i++){
   const r=source[i];if(i===which)continue;
   if(r.end<start||r.start>end){out.push(r);continue}
   if(r.start<start)out.push({start:r.start,end:start-1});
   if(r.end>end)out.push({start:end+1,end:r.end});
  }
  out.push({start,end});return out.sort((a,b)=>a.start-b.start);
 }
 function storeRanges(refs,rs){return rs.map(r=>refs.slice(r.start,r.end+1).map(l=>l.id)).filter(x=>x.length)}
 function validGroups(value){
  if(value===undefined)return true;
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['left','right'].includes(k)))return false;
  return Object.values(value).every(groups=>{
   if(!Array.isArray(groups)||groups.length>3000)return false;const seen=new Set();
   return groups.every(g=>Array.isArray(g)&&g.length>0&&g.length<=3000&&g.every(id=>typeof id==='string'&&/^[\w-]{1,140}$/.test(id)&&!seen.has(id)&&!!seen.add(id)));
  });
 }
 // Actual logical lines, including blank lines, so reading and selection retain the original layout.
 function textRows(raw){
  const str=plain(raw),rows=[];let offset=0,index=0;
  const rowparts=str.split(/(\r\n|\n|\r)/);
  for(let i=0;i<rowparts.length;i+=2){
   const line=rowparts[i];rows.push({start:offset,end:offset+line.length,index:line.trim()?index++:null,value:TextStyle.slice(raw,offset,offset+line.length)});
   offset+=line.length+(rowparts[i+1]?.length||0);
  }return rows;
 }
 const active=new Map();let raf=0;
 const schedule=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;for(const [ed,entry] of active){if(!ed.isConnected){entry.destroy();continue}entry.paint()}})};
 const observer=new ResizeObserver(schedule);
 window.addEventListener('resize',schedule);document.addEventListener('scroll',schedule,true);
 // The entire gutter is a single touch surface. Number taps open a tiny contextual menu.
 // A drag on empty gutter creates a passage; a drag at either endpoint adjusts it.
 function attach(editor,options={}){
  active.get(editor)?.destroy();
  const host=editor.parentElement;host.classList.add('lm-edit-host');editor.classList.add('lm-editor');
  const rail=el('div','lm-edit-rail');rail.setAttribute('aria-label','Marge des groupes : glisser pour délimiter');host.append(rail);
  let menu=null,gesture=null,lastSignature='',dead=false,busy=false,metrics=[],groupRanges=[];
  const raw=()=>options.getRaw?options.getRaw():editor.value;
  const refresh=()=>{lastSignature='';schedule()};
  function current(){return options.getRanges?options.getRanges(raw()):ranges(raw(),[],undefined)}
  function paint(){
   if(dead||gesture||busy)return;
   const er=editor.getBoundingClientRect(),hr=host.getBoundingClientRect();
   if(!er.width||!er.height){rail.hidden=true;return}rail.hidden=false;
   rail.style.left=(er.left-hr.left+host.scrollLeft-host.clientLeft+editor.clientLeft)+'px';rail.style.top=(er.top-hr.top+host.scrollTop-host.clientTop+editor.clientTop)+'px';
   rail.style.height=editor.clientHeight+'px';
   const value=raw(),measure=domOffsets(editor),lineHeight=parseFloat(getComputedStyle(editor).lineHeight)||24;
   metrics=textRows(value).filter(l=>l.index!==null).map(l=>{const r=measure(l.start,l.end);return r?{top:r.top-er.top-editor.clientTop+(r.bottom-r.top<lineHeight?(r.bottom-r.top-lineHeight)/2:0),bottom:r.bottom-er.top-editor.clientTop}:null});
   groupRanges=current();
   const sig=JSON.stringify([value,metrics,groupRanges,editor.clientHeight,editor.clientWidth,!!options.onChange]);
   if(sig===lastSignature)return;lastSignature=sig;rail.replaceChildren();menu=null;
   if(options.onChange){const area=el('div','lm-draw-zone');area.title='Faire glisser de la première à la dernière ligne pour créer un groupe';rail.append(area)}
   for(const [i,g] of groupRanges.entries()){
    const first=metrics[g.start],last=metrics[g.end];if(!first||!last||last.bottom<0||first.top>editor.clientHeight)continue;
    const bar=el('span','lm-edit-bar');bar.style.top=Math.max(0,first.top)+'px';bar.style.height=Math.max(0,Math.min(editor.clientHeight,last.bottom)-Math.max(0,first.top))+'px';rail.append(bar);
    if(first.top>=-2&&first.top<editor.clientHeight-5){
     const n=btn('lm-number lm-edit-number',number(i),'Groupe '+number(i)+(options.onChange?' · toucher pour supprimer':''));
     n.style.top=Math.max(0,first.top)+'px';n.dataset.group=String(i);n.dataset.kind='number';if(!options.onChange)n.disabled=true;else n.onclick=e=>{if(e.detail===0)openMenu(i,n)};
     rail.append(n);
    }
    if(options.onChange){
     const middle=(first.top+last.bottom)/2;
     for(const [kind,at] of [['resize-start',first.top],['resize-end',last.bottom]]){
      if(at<0||at>editor.clientHeight)continue;
      const handle=btn('lm-handle '+kind,'',kind==='resize-start'?'Ajuster le début du groupe '+number(i):'Ajuster la fin du groupe '+number(i));
      // One-line passages keep two non-overlapping hit targets.
      const one=g.start===g.end;
      handle.style.top=(one?(kind==='resize-start'?first.top:middle):Math.max(0,kind==='resize-start'?first.top:last.bottom-16))+'px';handle.style.height=(one?Math.max(10,(last.bottom-first.top)/2):16)+'px';handle.dataset.kind=kind;handle.dataset.group=String(i);rail.append(handle);
      handle.addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const step=e.key==='ArrowUp'?-1:1,idx=kind==='resize-start'?g.start:g.end;void commit(editRanges(groupRanges,kind,Math.max(0,Math.min(metrics.length-1,idx+step)),0,i))});
     }
    }
   }
  }
  async function commit(next){
   if(!options.onChange||busy||JSON.stringify(next)===JSON.stringify(groupRanges))return;
   busy=true;rail.classList.add('lm-saving');menu?.remove();menu=null;
   try{await options.onChange(next,raw())}catch(e){console.error('Groupes de paroles',e);alert('Impossible d’enregistrer les groupes. Les paroles sont intactes.')}
   finally{busy=false;rail.classList.remove('lm-saving');refresh()}
  }
  function openMenu(i,node){
   if(!options.onChange||busy)return;if(menu){menu.remove();menu=null;return}
   // Menu sits over the gutter's right edge only while explicitly opened.
   menu=el('div','lm-group-menu');menu.style.top=Math.max(0,Math.min(editor.clientHeight-33,parseFloat(node.style.top)))+'px';
   const del=btn('lm-remove','×','Supprimer le groupe sans effacer les paroles',()=>void commit(editRanges(groupRanges,'remove',0,0,i)));menu.append(del);rail.append(menu);
  }
  function nearest(y){
   // Snap to the closest actual logical line, including all wrapped visual rows.
   let best=-1,dist=Infinity;
   for(let i=0;i<metrics.length;i++){const m=metrics[i];if(!m)continue;const d=y<m.top?m.top-y:y>m.bottom?y-m.bottom:0;if(d<dist){dist=d;best=i}}
   return best;
  }
  function preview(a,b){
   rail.querySelector('.lm-preview')?.remove();const start=metrics[Math.min(a,b)],end=metrics[Math.max(a,b)];if(!start||!end)return;
   const x=el('span','lm-preview');x.style.top=Math.max(0,start.top)+'px';x.style.height=Math.max(4,Math.min(editor.clientHeight,end.bottom)-Math.max(0,start.top))+'px';rail.append(x);
  }
  rail.addEventListener('pointerdown',e=>{
   if(!options.onChange||busy||e.button!==0||e.target.closest('.lm-group-menu'))return;
   const target=e.target.closest('[data-kind]'),kind=target?.dataset.kind||'create',which=target?Number(target.dataset.group):-1;
   if(!target&&!e.target.closest('.lm-draw-zone'))return;
   const y=e.clientY-editor.getBoundingClientRect().top-editor.clientTop;
   const from=nearest(y);if(from<0)return;
   menu?.remove();menu=null;e.preventDefault();rail.setPointerCapture(e.pointerId);
   gesture={id:e.pointerId,kind:kind==='number'?'create':kind,which:kind==='number'?-1:which,number:kind==='number'?which:null,node:target,from,to:from,y:e.clientY,moved:false};rail.classList.add('lm-dragging');
  });
  rail.addEventListener('pointermove',e=>{
   if(!gesture||gesture.id!==e.pointerId)return;
   const idx=nearest(e.clientY-editor.getBoundingClientRect().top-editor.clientTop);if(idx<0)return;
   if(Math.abs(e.clientY-gesture.y)>4||idx!==gesture.from)gesture.moved=true;
   gesture.to=idx;const g=groupRanges[gesture.which];
   if(gesture.kind==='resize-start'&&g)preview(Math.min(idx,g.end),g.end);
   else if(gesture.kind==='resize-end'&&g)preview(g.start,Math.max(idx,g.start));
   else preview(gesture.from,idx);
  });
  function finish(e,cancel){
   if(!gesture||gesture.id!==e.pointerId)return;const g=gesture;gesture=null;rail.classList.remove('lm-dragging');rail.querySelector('.lm-preview')?.remove();
   if(!cancel&&g.number!==null&&!g.moved){openMenu(g.number,g.node);return}
   if(!cancel&&(g.moved||g.kind==='create'))void commit(editRanges(groupRanges,g.kind,g.kind==='create'?g.from:g.to,g.to,g.which));else refresh();
  }
  rail.addEventListener('pointerup',e=>finish(e,false));rail.addEventListener('pointercancel',e=>finish(e,true));rail.addEventListener('lostpointercapture',e=>finish(e,true));
  const input=()=>{options.onInput?.(raw());refresh()};editor.addEventListener('input',input);observer.observe(editor);observer.observe(host);
  const destroy=()=>{dead=true;editor.removeEventListener('input',input);observer.unobserve(editor);observer.unobserve(host);rail.remove();active.delete(editor);editor.classList.remove('lm-editor')};
  active.set(editor,{paint,destroy});refresh();return {refresh,destroy};
 }
 // Read and select in one continuous text, with group rails spanning the real lines.
 function present(parent,raw,options={}){
  const rows=textRows(raw),refs=options.refs||[],selection=options.selection;
  const view=el('div','lm-read');if(!rows.some(r=>r.index!==null)){view.append(el('p','lm-empty','Aucune parole.'));parent.append(view);return view}
  const rs=options.ranges??ranges(raw,refs,options.stored);
  const indexToRow=new Map(),nodes=new Map(),expanded=new Set(),groupNodes=[];
  rows.forEach((l,i)=>{
   const row=el('div','lm-line');row.style.gridRow=String(i+1);row.style.gridColumn='2';TextStyle.fill(row,l.value);
   if(l.index!==null){indexToRow.set(l.index,i+1);nodes.set(l.index,{row,id:refs[l.index]?.id});}
   view.append(row);
  });
  function repaint(){
   if(!selection)return;
   for(const {g,marker,expand,margin} of groupNodes){
    const ids=refs.slice(g.start,g.end+1).map(x=>x.id),n=ids.filter(id=>selection.has(id)).length;
    marker.setAttribute('aria-pressed',String(n===ids.length&&n>0));marker.classList.toggle('lm-partial',n>0&&n<ids.length);margin.classList.toggle('lm-all',n===ids.length&&n>0);
    expand.setAttribute('aria-expanded',String(expanded.has(g)));expand.textContent=expanded.has(g)?'⌃':'⌄';
   }
   for(const [i,{row,id}] of nodes){
    const g=rs.find(r=>i>=r.start&&i<=r.end),enabled=!!id&&(!g||expanded.has(g));
    row.classList.toggle('lm-chosen',selection.has(id));row.classList.toggle('lm-line-action',enabled);
    if(enabled){row.tabIndex=0;row.setAttribute('role','button');row.setAttribute('aria-pressed',String(selection.has(id)))}else{row.removeAttribute('tabindex');row.removeAttribute('role');row.removeAttribute('aria-pressed')}
   }
  }
  if(selection)for(const [i,{row,id}] of nodes){row.onclick=()=>{if(!row.classList.contains('lm-line-action'))return;selection.has(id)?selection.delete(id):selection.add(id);repaint()};row.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();row.click()}}}
  for(const [i,g] of rs.entries()){
   const start=indexToRow.get(g.start),end=indexToRow.get(g.end);if(!start||!end)continue;
   const margin=el('div','lm-group-margin');margin.style.gridColumn='1';margin.style.gridRow=start+' / '+(end+1);
   const marker=selection?btn('lm-number',number(i),'Sélectionner le groupe '+number(i),()=>{
    const ids=refs.slice(g.start,g.end+1).map(x=>x.id),all=ids.every(id=>selection.has(id));for(const id of ids)all?selection.delete(id):selection.add(id);repaint();
   }):el('span','lm-number',number(i));
   margin.append(marker);
   if(selection){const expand=btn('lm-expand','⌄','Choisir les lignes du groupe '+number(i),()=>{expanded.has(g)?expanded.delete(g):expanded.add(g);repaint()});margin.append(expand);groupNodes.push({g,marker,expand,margin})}
   view.append(margin);
  }
  parent.append(view);repaint();return view;
 }
 // The only selection surface is inside a scene. Direct taps on the lyric lines,
 // not on groups or margins. The persisted result is still the existing line-ID array.
 function picker(parent,columns,selected){
  const original=[...new Set(selected||[])],chosen=new Set(original),available=[],rows=[];
  const valid=columns.filter(c=>linesOf(c.raw).length);
  let anchor=null,changed=false;
  parent.classList.add('lp-picker');
  const controls=el('div','lp-controls'),hint=el('p','lp-hint','');
  hint.setAttribute('aria-live','polite');
  const cancel=btn('lp-action','Annuler le choix','Annuler le début de sélection',()=>{anchor=null;paint()});
  const clear=btn('lp-action','Tout désélectionner','Retirer toutes les paroles de cette scène',()=>{anchor=null;chosen.clear();changed=true;paint()});
  controls.append(hint,cancel,clear);parent.append(controls);
  const paper=el('div','lp-paper');parent.append(paper);
  for(const [ci,col] of valid.entries()){
   const column=el('div','lp-column');if(valid.length>1)column.append(el('small','lp-column-label',col.label));paper.append(column);
   for(const row of textRows(col.raw)){
    const ref=row.index===null?null:col.refs[row.index];
    if(!ref){const space=el('div','lp-space');if(row.index!==null)TextStyle.fill(space,row.value);column.append(space);continue}
    const line=el('button','lp-line');line.type='button';TextStyle.fill(line,row.value);
    const item={ci,index:row.index,id:ref.id,line};rows.push(item);available.push(ref.id);column.append(line);
    line.onclick=()=>choose(item);
    line.onmouseenter=()=>{if(anchor&&anchor.ci===ci)preview(item)};
    line.onmouseleave=()=>{if(anchor)preview(anchor)};
   }
  }
  if(!available.length)paper.append(el('p','lp-hint','Écris d’abord des paroles dans la fiche de la chanson.'));
  function inRange(a,b,x){return a.ci===x.ci&&x.index>=Math.min(a.index,b.index)&&x.index<=Math.max(a.index,b.index)}
  function preview(end){for(const x of rows)x.line.classList.toggle('lp-preview',!!anchor&&inRange(anchor,end,x))}
  function choose(item){
   if(!anchor||anchor.ci!==item.ci){anchor=item;paint();return}
   const passage=rows.filter(x=>inRange(anchor,item,x)),remove=passage.every(x=>chosen.has(x.id));
   for(const x of passage)remove?chosen.delete(x.id):chosen.add(x.id);
   anchor=null;changed=true;paint();
  }
  function paint(){
   const count=chosen.size;
   hint.textContent=anchor?'Choisis la dernière ligne (la même pour une seule).':(count?count+' ligne'+(count===1?'':'s')+' associée'+(count===1?'':'s')+' · ':'')+'Choisis la première puis la dernière ligne.'+(count?' Retouche un passage pour le retirer.':'');
   cancel.hidden=!anchor;clear.hidden=!count&&!anchor;
   for(const x of rows){const on=chosen.has(x.id);x.line.classList.toggle('lp-selected',on);x.line.classList.toggle('lp-anchor',anchor===x);x.line.classList.remove('lp-preview');x.line.setAttribute('aria-pressed',String(on))}
  }
  paint();
  // Accepting with just the first line chosen associates (or removes) that single
  // line. An untouched dialog returns exactly its original references, including missing ones.
  return ()=>{
   const final=new Set(chosen);
   if(anchor){if(final.has(anchor.id))final.delete(anchor.id);else final.add(anchor.id)}
   if(!changed&&!anchor)return original.slice();
   if(final.size===original.length&&original.every(id=>final.has(id)))return original.slice();
   return [...available.filter(id=>final.has(id)),...original.filter(id=>final.has(id)&&!available.includes(id))];
  };
 }
 return {structure,move,split,linesOf,validOrder,refsForOrder,ranges,editRanges,storeRanges,validGroups,textRows,attach,present,picker};
})();
