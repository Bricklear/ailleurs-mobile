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
 const active=new Map();let raf=0;
 const schedule=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;for(const [ed,entry] of active){if(!ed.isConnected){entry.destroy();continue}entry.paint()}})};
 const observer=new ResizeObserver(schedule);
 window.addEventListener('resize',schedule);document.addEventListener('scroll',schedule,true);
 // The rail is an absolutely positioned sibling; no extra editable text is introduced.
 function attach(editor,options={}){
  active.get(editor)?.destroy();
  const host=editor.parentElement;host.classList.add('lm-edit-host');editor.classList.add('lm-editor');
  const rail=el('div','lm-edit-rail');rail.setAttribute('aria-label','Marge des groupes de paroles');host.append(rail);
  let menu=null,drag=null,lastSignature='',dead=false;
  function refresh(){lastSignature='';schedule()}
  function change(result){
   if(result.value===editor.value)return;
   const before=editor.value;options.beforeChange?.(before,result.value,result.order);
   editor.value=result.value;editor.dispatchEvent(new Event('input',{bubbles:true}));refresh();
  }
  function doMove(i,j){const result=move(editor.value,i,j);change(result)}
  function paint(){
   if(dead||drag)return;
   const er=editor.getBoundingClientRect(),hr=host.getBoundingClientRect();
   if(!er.width||!er.height){rail.hidden=true;return}rail.hidden=false;
   rail.style.left=(er.left-hr.left+host.scrollLeft-host.clientLeft+editor.clientLeft)+'px';rail.style.top=(er.top-hr.top+host.scrollTop-host.clientTop+editor.clientTop)+'px';
   rail.style.height=editor.clientHeight+'px';
   const raw=editor.value,st=structure(raw),measure=domOffsets(editor),lineHeight=parseFloat(getComputedStyle(editor).lineHeight)||24;
   const metrics=st.visible.map(g=>g.lines.map(l=>{const r=measure(l.start,l.end);return r?{top:r.top-er.top-editor.clientTop+(r.bottom-r.top<lineHeight?(r.bottom-r.top-lineHeight)/2:0),bottom:r.bottom-er.top-editor.clientTop}:null}));
   const sig=JSON.stringify([raw,metrics,editor.clientHeight,editor.clientWidth]);
   if(sig===lastSignature)return;lastSignature=sig;rail.replaceChildren();menu=null;
   for(const [i,g] of st.visible.entries()){
    const rows=metrics[i],first=rows[0],last=rows.at(-1);if(!first||!last)continue;
    const bar=el('span','lm-edit-bar');bar.style.top=Math.max(0,first.top)+'px';bar.style.height=Math.max(0,Math.min(editor.clientHeight,last.bottom)-Math.max(0,first.top))+'px';rail.append(bar);
    if(first.top>=-2&&first.top<editor.clientHeight-5){
     const n=btn('lm-number lm-edit-number',number(i),'Groupe '+number(i)+' : déplacer ou réorganiser',()=>{
      if(menu){menu.remove();menu=null;return}
      menu=el('div','lm-move-menu');menu.style.top=Math.max(0,Math.min(editor.clientHeight-36,first.top))+'px';
      const up=btn('lm-menu-btn','↑','Déplacer le groupe vers le haut',()=>doMove(i,i-1)),down=btn('lm-menu-btn','↓','Déplacer le groupe vers le bas',()=>doMove(i,i+1));up.disabled=i===0;down.disabled=i===st.visible.length-1;menu.append(up,down);rail.append(menu);
     });
     n.style.top=Math.max(0,first.top)+'px';rail.append(n);
     n.addEventListener('pointerdown',e=>{if(e.button!==0)return;n.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,from:i,to:i,moved:false};});
     n.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8&&!drag.moved)return;drag.moved=true;
      const y=e.clientY-editor.getBoundingClientRect().top;let nearest=i,dist=Infinity;
      for(let j=0;j<metrics.length;j++){const row=metrics[j][0];if(row){const d=Math.abs(y-row.top);if(d<dist){dist=d;nearest=j}}}drag.to=nearest;
      rail.querySelectorAll('.lm-edit-number').forEach((a,k)=>a.classList.toggle('lm-drop-target',a.textContent===number(nearest)));
     });
     function finish(e,cancel){if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;rail.querySelectorAll('.lm-drop-target').forEach(x=>x.classList.remove('lm-drop-target'));if(d.moved){n.addEventListener('click',ev=>{ev.preventDefault();ev.stopImmediatePropagation()},{once:true,capture:true});if(!cancel)doMove(d.from,d.to);refresh()}}
     n.addEventListener('pointerup',e=>finish(e,false));n.addEventListener('pointercancel',e=>finish(e,true));
    }
    for(let k=1;k<g.lines.length;k++){const r=rows[k];if(!r||r.top<0||r.top>=editor.clientHeight-5)continue;
     const add=btn('lm-add','+','Commencer un groupe ici',()=>change({value:split(editor.value,g.lines[k].start),order:null}));
     add.style.top=r.top+'px';rail.append(add);
    }
   }
  }
  const input=()=>{options.onInput?.(editor.value);refresh()};editor.addEventListener('input',input);observer.observe(editor);observer.observe(host);
  const destroy=()=>{dead=true;editor.removeEventListener('input',input);observer.unobserve(editor);observer.unobserve(host);rail.remove();active.delete(editor);editor.classList.remove('lm-editor')};
  active.set(editor,{paint,destroy});refresh();return {refresh,destroy};
 }
 // Shared read-only and selection view. Identifiers remain independent of displayed numbers.
 function present(parent,raw,options={}){
  const st=structure(raw),selection=options.selection,refs=options.refs||[];
  const view=el('div','lm-read');if(!st.visible.length){view.append(el('p','lm-empty','Aucune parole.'));parent.append(view);return view}
  for(const [i,g] of st.visible.entries()){
   const section=el('div','lm-group'),margin=el('div','lm-group-margin'),body=el('div','lm-group-body'),ids=g.lines.map(l=>refs[l.index]?.id).filter(Boolean);
   const count=()=>ids.filter(id=>selection?.has(id)).length;
   let expanded=false;
   const marker=selection?btn('lm-number',number(i),'Sélectionner le groupe '+number(i),()=>{const all=count()===ids.length;for(const id of ids)all?selection.delete(id):selection.add(id);paint()}):el('span','lm-number',number(i));
   margin.append(marker);let expand;
   if(selection){expand=btn('lm-expand','⌄','Choisir les lignes du groupe '+number(i),()=>{expanded=!expanded;paint()});margin.append(expand)}
   const rows=g.lines.map(l=>{const id=refs[l.index]?.id,row=el('div','lm-line');TextStyle.fill(row,l.value);
    if(selection&&id){row.addEventListener('click',()=>{if(!expanded)return;selection.has(id)?selection.delete(id):selection.add(id);paint()});
     row.addEventListener('keydown',e=>{if(expanded&&(e.key===' '||e.key==='Enter')){e.preventDefault();row.click()}})}
    body.append(row);return {row,id};
   });
   function paint(){if(!selection)return;const n=count();marker.setAttribute('aria-pressed',String(n===ids.length&&n>0));marker.classList.toggle('lm-partial',n>0&&n<ids.length);section.classList.toggle('lm-all',n===ids.length&&n>0);expand.setAttribute('aria-expanded',String(expanded));expand.textContent=expanded?'⌃':'⌄';section.classList.toggle('lm-expanded',expanded);
    for(const {row,id} of rows){row.classList.toggle('lm-chosen',selection.has(id));if(expanded&&id){row.tabIndex=0;row.setAttribute('role','button');row.setAttribute('aria-pressed',String(selection.has(id)))}else{row.removeAttribute('tabindex');row.removeAttribute('role');row.removeAttribute('aria-pressed')}}
   }
   section.append(margin,body);view.append(section);paint();
  }parent.append(view);return view;
 }
 function picker(parent,columns,selected){
  const original=[...new Set(selected||[])],set=new Set(original),available=[];
  for(const col of columns){const st=structure(col.raw);if(!st.visible.length)continue;
   const box=el('div','lm-picker-column');if(columns.filter(c=>structure(c.raw).visible.length).length>1)box.append(el('small','lm-column-label',col.label));parent.append(box);present(box,col.raw,{selection:set,refs:col.refs});available.push(...col.refs.map(r=>r.id));
  }
  if(!available.length)parent.append(el('p','lm-empty','Écris d’abord des paroles dans la fiche de la chanson.'));
  // Preserve missing references and the existing sequence unless explicitly deselected.
  return ()=>[...original.filter(id=>set.has(id)),...available.filter(id=>set.has(id)&&!original.includes(id))];
 }
 return {structure,move,split,linesOf,validOrder,refsForOrder,attach,present,picker};
})();
