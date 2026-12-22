/* Labels in an external, non-editable margin; source contenteditable stays untouched. */
(function(){
 'use strict';
 const el=(tag,cls,label)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(label!==undefined)a.textContent=label;return a};
 const active=new Map(),blocks=new Set(['DIV','P','LI','UL','OL','BLOCKQUOTE','PRE','H1','H2','H3','H4','H5','H6']);let raf=0;
 // Walk the same logical stream as TextStyle.read, including browser-generated
 // editing blocks. Record native DOM boundary offsets as well as text offsets:
 // serializing a partial DOM range loses empty blocks and implicit breaks.
 function mapDOM(root){
  const spans=[],bounds=new WeakMap(),texts=new WeakMap();let pos=0;
  function walk(parent){
   const all=Array.from(parent.childNodes||[]),nodes=all.filter(n=>n.nodeType===1||n.nodeType===3);
   const offsets=new Array(all.length+1);bounds.set(parent,offsets);
   if(nodes.length===1&&nodes[0].tagName==='BR'){offsets.fill(pos);bounds.set(nodes[0],[pos]);return}
   let seen=false,prev=false;
   for(let i=0;i<all.length;i++){
    const n=all[i];offsets[i]=pos;if(n.nodeType!==1&&n.nodeType!==3)continue;
    const block=n.nodeType===1&&blocks.has(n.tagName);
    if(seen&&(prev||block))pos++;
    offsets[i]=pos;
    if(n.nodeType===3){const span={n,start:pos,end:pos+(n.nodeValue||'').length};spans.push(span);texts.set(n,span);pos=span.end}
    else if(n.tagName==='BR'){bounds.set(n,[pos]);pos++}else walk(n);
    seen=true;prev=block;
   }
   offsets[all.length]=pos;
  }
  walk(root);
  function offset(node,o){
   if(!Number.isInteger(o)||o<0)return null;
   const span=texts.get(node);if(span)return o<=span.end-span.start?span.start+o:null;
   const offsets=bounds.get(node);return offsets&&o<offsets.length?offsets[o]:null;
  }
  function rect(start,end){
   // A per-text-node range avoids extra element boxes and the zero-width
   // rectangle WebKit can return at the beginning of the following line.
   const rs=[];
   for(const span of spans){
    const a=Math.max(start,span.start),b=Math.min(end,span.end);
    if(a>=b)continue;
    try{const range=root.ownerDocument.createRange();range.setStart(span.n,a-span.start);range.setEnd(span.n,b-span.start);
     for(const r of range.getClientRects())if(r.width>0.1&&r.height>0)rs.push(r);
    }catch{}
   }
   if(!rs.length)return null;
   return {top:Math.min(...rs.map(r=>r.top)),bottom:Math.max(...rs.map(r=>r.bottom))};
  }
  return {offset,rect,length:pos};
 }
 function selection(entry){
  const ed=entry.editor,sel=ed.ownerDocument.getSelection();
  if(!sel?.rangeCount||!ed.contains(sel.anchorNode)||!ed.contains(sel.focusNode))return null;
  const r=sel.getRangeAt(0),map=mapDOM(ed),a=map.offset(r.startContainer,r.startOffset),b=map.offset(r.endContainer,r.endOffset),raw=TextStyle.plain(entry.getRaw());
  if(a===null||b===null||map.length!==raw.length)return null;
  return LyricRepeat.selected(raw,a,b);
 }
 function schedule(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;for(const [ed,e] of active){if(!ed.isConnected){e.rail.remove();observer?.unobserve(ed);active.delete(ed);continue}paint(e)}})}
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
 window.addEventListener('resize',schedule);document.addEventListener('scroll',schedule,true);document.fonts?.ready?.then(schedule);
 function paint(e){
  const ed=e.editor,rail=e.rail,host=rail.parentElement,er=ed.getBoundingClientRect(),hr=host.getBoundingClientRect(),ranges=e.getRanges();
  if(!er.width||!er.height||!ranges.length){rail.hidden=true;return}
  rail.hidden=false;rail.style.left=(er.left-hr.left+host.scrollLeft-host.clientLeft+ed.clientLeft)+'px';rail.style.top=(er.top-hr.top+host.scrollTop-host.clientTop+ed.clientTop)+'px';rail.style.height=ed.clientHeight+'px';
  const map=mapDOM(ed),rows=LyricRepeat.rows(TextStyle.plain(e.getRaw()));
  const metrics=ranges.map(r=>{const a=rows[r.start],b=rows[r.end];if(!a||!b)return null;const first=map.rect(a.start,a.end),last=map.rect(b.start,b.end);return first&&last?{top:first.top-er.top-ed.clientTop,bottom:last.bottom-er.top-ed.clientTop,count:r.count,start:r.start,end:r.end}:null});
  const signature=JSON.stringify(metrics);if(signature===e.signature)return;e.signature=signature;rail.replaceChildren();
  for(const r of metrics){if(!r||r.bottom<0||r.top>ed.clientHeight)continue;const bracket=el('span','lyricRepeatBracket');bracket.style.top=Math.max(0,r.top)+'px';bracket.style.height=Math.max(1,Math.min(ed.clientHeight,r.bottom)-Math.max(0,r.top))+'px';rail.append(bracket);
   const mark=el(e.onChange?'button':'span','lyricRepeatMark','×'+r.count);
   mark.title='Répéter ce passage '+r.count+' fois'+(e.onChange?' · modifier':'');
   mark.style.top=Math.min(ed.clientHeight-20,Math.max(0,(r.top+r.bottom)/2-10))+'px';
   if(e.onChange){mark.type='button';mark.setAttribute('aria-label',mark.title);mark.onclick=()=>e.openMark?.(r)}rail.append(mark)}
 }
 function attach(editor,options){
  if(!editor)return null;const old=active.get(editor);if(old){old.rail.remove();observer?.unobserve(editor)}
  const host=editor.parentElement;host.classList.add('repeatHost');editor.classList.add('repeatText');
  const rail=el('span','lyricRepeatRail');rail.hidden=true;host.append(rail);
  const entry={editor,rail,...options,signature:''};active.set(editor,entry);observer?.observe(editor);
  editor.addEventListener('input',schedule);editor.addEventListener('scroll',schedule);schedule();return entry;
 }
 function toolbar(host,entries){
  let current=null;const d=el('details','metroDisclosure rhymeDisclosure repeatDisclosure'),summary=el('summary',null,'Répéter '),caret=el('span','metroCaret','▾');summary.append(caret);summary.title='Sélectionner un passage et indiquer son nombre de répétitions';
  const panel=el('div','rhymePopover repeatPopover'),info=el('p','rhymeInfo','Sélectionne les lignes à répéter.'),preview=el('p','repeatPreview'),label=el('label',null,'Nombre de passages '),count=el('input');count.type='number';count.min=2;count.max=99;count.value='2';count.setAttribute('aria-label','Nombre de répétitions');label.append(count);
  const buttons=el('div','repeatButtons'),apply=el('button',null,'Appliquer'),remove=el('button',null,'Retirer');apply.type=remove.type='button';buttons.append(apply,remove);panel.append(info,preview,label,buttons);d.append(summary,panel);host.append(d);
  function update(){
   const n=current?current.end-current.start+1:0;
   info.textContent=current?n+' ligne'+(n===1?' sélectionnée':'s sélectionnées'):'Sélectionne les lignes à répéter.';
   preview.hidden=!current;
   preview.textContent=current?LyricRepeat.rows(TextStyle.plain(current.entry.getRaw())).slice(current.start,current.end+1).map(r=>r.text).join('\n'):'';
   apply.disabled=remove.disabled=!current;
  }
  function capture(){
   for(const entry of entries){
    if(!entry)continue;
    const sel=entry.editor.ownerDocument.getSelection();
    if(!sel?.rangeCount||!entry.editor.contains(sel.anchorNode)||!entry.editor.contains(sel.focusNode))continue;
    const r=selection(entry);current=r?{...r,entry}:null;update();return;
   }
   // The native selection can disappear as the toolbar gets focus. Keep
   // the last deliberate selection; never let a blur replace it by a caret.
  }
  for(const entry of entries){
   if(!entry)continue;
   for(const ev of ['pointerup','keyup','touchend'])entry.editor.addEventListener(ev,capture);
   entry.editor.addEventListener('focusout',()=>{const sel=entry.editor.ownerDocument.getSelection();if(sel?.rangeCount&&!sel.isCollapsed)capture()});
   entry.editor.addEventListener('input',()=>{current=null;update()});
   entry.openMark=r=>{current={...r,entry};count.value=String(r.count);update();d.open=true};
  }
  summary.addEventListener('pointerdown',capture);d.addEventListener('toggle',()=>{if(d.open){document.querySelectorAll('details.rhymeDisclosure[open]').forEach(x=>{if(x!==d)x.open=false});update();panel.style.removeProperty('left');panel.style.removeProperty('right');const box=panel.getBoundingClientRect(),w=document.documentElement.clientWidth;if(box.left<8||box.right>w-8){panel.style.right='auto';panel.style.left=(panel.offsetLeft+(box.left<8?8-box.left:w-8-box.right))+'px'}}});
  function commit(n){if(!current||!Number.isInteger(n)||n<1||n>99)return;const {entry,start,end}=current;const max=LyricRepeat.lines(TextStyle.plain(entry.getRaw())).length;if(end>=max)return;entry.onChange?.(LyricRepeat.edit(entry.getRanges(),start,end,n));entry.signature='';schedule();d.open=false;current=null;update()}
  apply.onclick=()=>commit(Number(count.value));remove.onclick=()=>commit(1);update();
  return {element:d,reset(available=true){current=null;count.value='2';d.hidden=!available;d.open=false;update();schedule()}};
 }
 window.RepeatUI={attach,toolbar,refresh:schedule,selection,mapDOM};
})();
