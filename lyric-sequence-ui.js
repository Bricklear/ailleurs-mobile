(function(){
'use strict';
const LS=window.LyricSequences,entries=new Map(),el=(tag,cls,label)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(label!==undefined)n.textContent=label;return n};
let raf=0;const schedule=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;for(const [ed,e] of entries){if(!ed.isConnected){e.rail.remove();observer?.unobserve(ed);entries.delete(ed)}else paint(e)}})};
const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;window.addEventListener('resize',schedule);document.addEventListener('scroll',schedule,true);document.fonts?.ready?.then(schedule);
const color=p=>/^#[0-9a-f]{6}$/i.test(p.color||'')?p.color:'#97c9c5';
function selection(e){const sel=e.editor.ownerDocument.getSelection();if(!sel?.rangeCount||!e.editor.contains(sel.anchorNode)||!e.editor.contains(sel.focusNode))return null;
 const range=sel.getRangeAt(0),map=RepeatUI.mapDOM(e.editor),a=map.offset(range.startContainer,range.startOffset),b=map.offset(range.endContainer,range.endOffset),raw=TextStyle.plain(e.getRaw());if(a===null||b===null||map.length!==raw.length)return null;
 const rows=LyricRepeat.rows(raw),picked=LyricRepeat.selected(raw,a,b);
 if(a===b&&!picked)return {kind:'gap',at:rows.filter(r=>r.end<a).length};return picked?{kind:'lines',...picked}:null;
}
function gapMetrics(rows,map,at,ed,er){
 const previous=rows[at-1],next=rows[at],a=previous&&map.rect(previous.start,previous.end),b=next&&map.rect(next.start,next.end);
 const pad=Number.parseFloat(getComputedStyle(ed).paddingTop)||0,line=Number.parseFloat(getComputedStyle(ed).lineHeight)||20;
 const aBottom=a?.bottom??er.top+pad,bTop=b?.top??(a?a.bottom+line:er.top+pad+line),gap=bTop-aBottom;
 const open=gap>=14;
 return {y:Math.max(0,Math.min(Math.max(0,ed.clientHeight-17),(aBottom+bTop)/2-er.top-ed.clientTop-8)),open};
}
function paint(e){const {editor:ed,rail}=e,host=rail.parentElement,items=e.visible()?e.getItems():[],reserve=items.length>0;
 const changed=ed.classList.contains('sequenceText')!==reserve;ed.classList.toggle('sequenceText',reserve);e.repeatRail?.classList.toggle('withSequenceRail',reserve);if(changed)RepeatUI.refresh();const er=ed.getBoundingClientRect(),hr=host.getBoundingClientRect();if(!er.width||!er.height||!e.visible()){rail.hidden=true;return}
 rail.hidden=false;rail.style.left=(er.left-hr.left+host.scrollLeft-host.clientLeft+ed.clientLeft)+'px';rail.style.top=(er.top-hr.top+host.scrollTop-host.clientTop+ed.clientTop)+'px';rail.style.width=er.width+'px';rail.style.height=ed.clientHeight+'px';
 const map=RepeatUI.mapDOM(ed),rows=LyricRepeat.rows(TextStyle.plain(e.getRaw())),metrics=[];
 for(const m of items){if(m.kind==='lines'){const a=rows[m.start],b=rows[m.end];if(!a||!b)continue;const first=map.rect(a.start,a.end),last=map.rect(b.start,b.end);if(!first||!last)continue;metrics.push({...m,y:first.top-er.top-ed.clientTop,h:last.bottom-first.top})}else{if(m.at<0||m.at>rows.length)continue;metrics.push({...m,...gapMetrics(rows,map,m.at,ed,er)})}}
 const caret=e.editable&&e.active?selection(e):null,plus=caret?.kind==='gap'?gapMetrics(rows,map,caret.at,ed,er):null;
 const signature=JSON.stringify([metrics.map(m=>[m.kind,m.mark.id,m.mark.role,m.mark.count,m.part.name,m.part.color,m.y,m.h,m.open]),plus,caret?.at,er.width,reserve]);if(signature===e.signature)return;e.signature=signature;rail.replaceChildren();
 for(const m of metrics){const y=Math.max(0,m.y);if(y>ed.clientHeight||m.kind==='lines'&&m.y+m.h<0)continue;const tint=color(m.part),label=LS.shortName(m.part);
  if(m.kind==='lines'){const line=el('span','lyricSequenceLine');line.style.setProperty('--seq-color',tint);line.style.top=y+'px';line.style.height=Math.max(1,Math.min(ed.clientHeight,m.y+m.h)-y)+'px';rail.append(line)}
  const detailed=m.kind==='gap'&&m.open,txt=m.kind==='gap'?(detailed?[label,m.mark.role,m.mark.count>1?'×'+m.mark.count:''].filter(Boolean).join(' · '):label+(m.mark.count>1?'×'+m.mark.count:'')):label;
  const tag=el(e.editable?'button':'span','lyricSequenceTag'+(m.kind==='gap'?' lyricSequenceGap':'')+(detailed?' gapOpen':''),txt);tag.style.setProperty('--seq-color',tint);tag.style.top=(m.kind==='lines'?Math.max(0,Math.min(ed.clientHeight-18,y+Math.max(0,m.h-18)/2)):y)+'px';tag.title=m.part.name+(m.kind==='gap'?' · '+(m.mark.role||'Passage instrumental')+(m.mark.count>1?' ×'+m.mark.count:''):'');
  if(e.editable){tag.type='button';tag.onclick=()=>e.openMark?.(m)}rail.append(tag);
 }
 if(plus&&!items.some(m=>m.kind==='gap'&&m.at===caret.at)){const b=el('button','lyricSequencePlus','+');b.type='button';b.title='Insérer une séquence à cet endroit';b.style.top=plus.y+'px';b.onpointerdown=x=>x.preventDefault();b.onclick=()=>e.openMark?.(caret);rail.append(b)}
}
function attach(editor,options){if(!editor)return;const old=entries.get(editor);if(old){old.rail.remove();observer?.unobserve(editor)}const host=editor.parentElement;host.classList.add('sequenceHost');const rail=el('span','lyricSequenceRail');rail.hidden=true;host.append(rail);const e={editor,rail,signature:'',...options};entries.set(editor,e);observer?.observe(editor);
 if(!old)for(const type of ['input','scroll','keyup','pointerup','focusin','focusout'])editor.addEventListener(type,()=>{const current=entries.get(editor);if(!current)return;if(type==='focusin')current.active=true;if(type==='focusout')current.active=false;schedule()});schedule();return e}
function toolbar(host,editors,options){
 const d=el('details','metroDisclosure rhymeDisclosure lyricSequenceDisclosure'),summary=el('summary',null,'Séquences ▾'),panel=el('div','rhymePopover lyricSequencePopover');
 const info=el('p','rhymeInfo','Sélectionne des paroles ou place le curseur sur une ligne vide.'),parts=el('select');parts.setAttribute('aria-label','Séquence à associer');const role=el('input');role.placeholder='Instrumental, transition…';role.maxLength=80;role.setAttribute('aria-label','Rôle du passage');const count=el('input');count.type='number';count.min=1;count.max=99;count.value='1';count.setAttribute('aria-label','Nombre de passages');
 const gapRow=el('div','lyricSeqGapFields');gapRow.append(role,count);
 const actions=el('div','repeatButtons'),apply=el('button',null,'Associer'),remove=el('button',null,'Dissocier'),show=el('button',null,'Masquer les repères'),before=el('button',null,'Insérer avant'),after=el('button',null,'Insérer après');for(const b of [apply,remove,show,before,after])b.type='button';actions.append(apply,remove,before,after);panel.append(info,parts,gapRow,actions,show);d.append(summary,panel);host.append(d);let current=null;
 function update(){const last=parts.value;parts.replaceChildren();const blank=el('option',null,'Choisir une séquence');blank.value='';parts.append(blank);for(const p of options.parts()){const o=el('option',null,p.name);o.value=p.id;parts.append(o)}parts.value=current?.mark?.partId||last||'';const gap=current?.kind==='gap';gapRow.hidden=!gap;before.hidden=after.hidden=gap||!current;apply.textContent=gap?(current?.mark?'Modifier':'Insérer'):'Associer';apply.disabled=!current||!parts.value;remove.disabled=!current||gap&&!current.mark;info.textContent=current?(gap?'Passage sans paroles':(current.end-current.start+1)+' ligne(s) sélectionnée(s)'):'Sélectionne des paroles ou place le curseur sur une ligne vide.';show.textContent=options.visible()?'Masquer les repères':'Afficher les repères'}
 function capture(){for(const e of editors){const v=selection(e);if(v){current={...v,entry:e};role.value='';count.value='1';update();return}}}
 function open(e,m){current={...m,entry:e};role.value=m.mark?.role||'';count.value=String(m.mark?.count||1);update();d.open=true}
 for(const e of editors){if(!e)continue;e.openMark=m=>open(e,m);for(const ev of ['pointerup','keyup','touchend'])e.editor.addEventListener(ev,capture);e.editor.addEventListener('input',()=>{current=null;update()})}
 summary.addEventListener('pointerdown',capture);d.addEventListener('toggle',()=>{if(d.open){document.querySelectorAll('details.rhymeDisclosure[open]').forEach(x=>{if(x!==d)x.open=false});update();panel.style.removeProperty('left');panel.style.removeProperty('right');const box=panel.getBoundingClientRect(),w=document.documentElement.clientWidth;if(box.left<8||box.right>w-8){panel.style.right='auto';panel.style.left=(panel.offsetLeft+(box.left<8?8-box.left:w-8-box.right))+'px'}}});parts.onchange=()=>{apply.disabled=!current||!parts.value};
 function commit(partId){if(!current)return;options.commit(current,partId,role.value,Number(count.value));d.open=false;current=null;update();schedule()}
 apply.onclick=()=>commit(parts.value);remove.onclick=()=>commit(null);show.onclick=()=>{options.toggle();update();schedule()};
 function convert(isBefore){if(!current)return;current={kind:'gap',at:isBefore?current.start:current.end+1,entry:current.entry};role.value='';count.value='1';update()}
 before.onclick=()=>convert(true);after.onclick=()=>convert(false);update();return d
}
window.LyricSequenceUI={attach,toolbar,refresh:schedule,selection};
})();
