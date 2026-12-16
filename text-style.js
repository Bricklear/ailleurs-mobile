/* Ailleurs text styling. Existing plain strings are never interpreted as markup.
   Only explicitly formatted text receives a versioned, reversible encoding. */
'use strict';
const TextStyle=(()=>{
 const PREFIX='\u2063ailleurs-style-v1\n',I=1,S=2;
 function compact(runs){const out=[];for(const item of runs){const t=String(item.t??''),m=Number(item.m)&3;if(!t)continue;const last=out.at(-1);if(last&&last.m===m)last.t+=t;else out.push({t,m})}return out}
 function decode(value){const text=String(value??'');if(!text.startsWith(PREFIX))return text?[{t:text,m:0}]:[];try{const a=JSON.parse(text.slice(PREFIX.length));if(Array.isArray(a)&&a.every(r=>Array.isArray(r)&&r.length===2&&Number.isInteger(r[0])&&r[0]>=0&&r[0]<=3&&typeof r[1]==='string'))return compact(a.map(([m,t])=>({t,m})))}catch{}return [{t:text,m:0}]}
 function encode(runs){const a=compact(runs),text=a.map(r=>r.t).join('');if(!a.some(r=>r.m)&&!text.startsWith(PREFIX))return text;return PREFIX+JSON.stringify(a.map(r=>[r.m,r.t]))}
 function plain(value){return decode(value).map(r=>r.t).join('')}
 function join(values,separator='\n\n'){const out=[];values.forEach((v,i)=>{if(i)out.push({t:separator,m:0});out.push(...decode(v))});return encode(out)}
 function slice(value,start,end=Infinity){let at=0;const out=[];for(const r of decode(value)){const lo=Math.max(0,start-at),hi=Math.min(r.t.length,end-at);if(hi>lo)out.push({t:r.t.slice(lo,hi),m:r.m});at+=r.t.length;if(at>=end)break}return encode(out)}
 function escape(t){return String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
 function html(value){return decode(value).map(({t,m})=>{let h=escape(t);if(m&I)h='<em>'+h+'</em>';if(m&S)h='<s>'+h+'</s>';return h}).join('')}
 function fill(el,value){el.replaceChildren();const doc=el.ownerDocument||document;for(const {t,m} of decode(value)){let n=doc.createTextNode(t);if(m&I){let x=doc.createElement('em');x.append(n);n=x}if(m&S){let x=doc.createElement('s');x.append(n);n=x}el.append(n)}}
 const block=new Set(['DIV','P','LI','UL','OL','BLOCKQUOTE','PRE','H1','H2','H3','H4','H5','H6']);
 // WebKit and Chromium insert DIVs/BRs differently. Preserve each visible line and
 // treat a sole BR in an empty editing block as its caret placeholder.
 function read(root){
  const out=[];function push(t,m){if(t)out.push({t,m})}
  function flags(node,m){const tag=node.tagName,st=node.style||{};if(st.fontStyle==='normal')m&=~I;else if(tag==='I'||tag==='EM'||/italic|oblique/.test(st.fontStyle||''))m|=I;if(tag==='S'||tag==='STRIKE'||tag==='DEL'||/line-through/.test((st.textDecorationLine||'')+' '+(st.textDecoration||'')))m|=S;return m}
  function children(parent,m){let nodes=Array.from(parent.childNodes||[]).filter(n=>n.nodeType===1||n.nodeType===3);if(nodes.length===1&&nodes[0].tagName==='BR')return;
   let prevBlock=false,seen=false;for(const n of nodes){let currentBlock=n.nodeType===1&&block.has(n.tagName);if(seen&&(prevBlock||currentBlock))push('\n',m);walk(n,m);prevBlock=currentBlock;seen=true}}
  function walk(n,m){if(n.nodeType===3){push(n.nodeValue||'',m);return}if(n.nodeType!==1)return;if(n.tagName==='BR'){push('\n',m);return}children(n,flags(n,m))}
  children(root,0);return encode(out)
 }
 const ranges=new WeakMap();
 function selectionRange(editor){const sel=editor.ownerDocument.getSelection();if(sel?.rangeCount&&editor.contains(sel.anchorNode)&&editor.contains(sel.focusNode))return sel.getRangeAt(0).cloneRange();return null}
 function remember(editor){const range=selectionRange(editor);if(range)ranges.set(editor,range)}
 function format(editor,kind){if(!editor?.isConnected)return false;const doc=editor.ownerDocument,range=selectionRange(editor)||ranges.get(editor),before=editor.value;editor.focus();const sel=doc.getSelection();if(range&&editor.contains(range.startContainer)&&editor.contains(range.endContainer)){sel.removeAllRanges();sel.addRange(range)}else if(!selectionRange(editor)){let r=doc.createRange();r.selectNodeContents(editor);r.collapse(false);sel.removeAllRanges();sel.addRange(r)}
  let fired=false,listen=()=>{fired=true};editor.addEventListener('input',listen,{once:true});let ok=false;try{doc.execCommand('styleWithCSS',false,false);ok=doc.execCommand(kind,false,null)}finally{editor.removeEventListener('input',listen)}
  if(!fired&&editor.value!==before)editor.dispatchEvent(new Event('input',{bubbles:true}));remember(editor);return ok
 }
 function key(e,editor){if(!(e.metaKey||e.ctrlKey)||e.altKey||e.isComposing)return;const k=e.key.toLowerCase();if(k==='i'&&!e.shiftKey||k==='x'&&e.shiftKey){e.preventDefault();e.stopPropagation();format(editor,k==='i'?'italic':'strikeThrough')}}
 function insertPlain(editor,text){const doc=editor.ownerDocument;let old=editor.value,fired=false,mark=()=>{fired=true};editor.addEventListener('input',mark,{once:true});let ok=false;try{ok=doc.execCommand('insertText',false,text)}finally{editor.removeEventListener('input',mark)}
  if(!ok){const sel=doc.getSelection();if(sel?.rangeCount&&editor.contains(sel.anchorNode)&&editor.contains(sel.focusNode)){const r=sel.getRangeAt(0);r.deleteContents();const n=doc.createTextNode(text);r.insertNode(n);r.setStartAfter(n);r.collapse(true);sel.removeAllRanges();sel.addRange(r);ok=true}}
  if(!fired&&old!==editor.value)editor.dispatchEvent(new Event('input',{bubbles:true}));return ok
 }
 function editorFrom(field,value=field.value){
  const doc=field.ownerDocument,editor=doc.createElement('div');for(const a of Array.from(field.attributes))if(!['rows','maxlength','placeholder','wrap'].includes(a.name))editor.setAttribute(a.name,a.value);
  editor.classList.add('styledTextEditor');editor.setAttribute('contenteditable','true');editor.setAttribute('role','textbox');editor.setAttribute('aria-multiline','true');editor.dataset.placeholder=field.placeholder||'';
  Object.defineProperty(editor,'value',{get:()=>read(editor),set:v=>fill(editor,v),configurable:true});
  editor.value=value;field.replaceWith(editor);
  editor.addEventListener('keydown',e=>key(e,editor));
  for(const name of ['pointerup','keyup','focusout','touchend'])editor.addEventListener(name,()=>remember(editor));
  editor.addEventListener('paste',e=>{e.preventDefault();insertPlain(editor,e.clipboardData?.getData('text/plain')||'')});
  editor.addEventListener('drop',e=>{if(Array.from(e.dataTransfer?.types||[]).includes('Files'))return;e.preventDefault();const text=e.dataTransfer?.getData('text/plain');if(text)insertPlain(editor,text)});return editor
 }
 function toolbar(editors){const list=Array.isArray(editors)?editors:[editors],doc=list[0].ownerDocument,bar=doc.createElement('div');bar.className='textStyleTools';bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Mise en forme du texte');let current=list[0];
  for(const ed of list)ed.addEventListener('focusin',()=>{current=ed});
  for(const [kind,label,title] of [['italic','I','Italique · sélectionner le texte · Cmd/Ctrl + I'],['strikeThrough','Ab','Barrer le texte · Cmd/Ctrl + Maj + X']]){
   const b=doc.createElement('button');b.type='button';b.textContent=label;b.className='textStyleButton '+(kind==='italic'?'italicButton':'strikeButton');b.title=title;b.setAttribute('aria-label',kind==='italic'?'Italique':'Texte barré');
   b.addEventListener('pointerdown',e=>{remember(current);e.preventDefault()});b.addEventListener('mousedown',e=>{remember(current);e.preventDefault()});b.addEventListener('click',()=>format(current,kind));bar.append(b)
  }return bar
 }
 // Style-preserving word wrapping for PDF rasterization. Never interpret literal markup.
 function wrap(value,measure,width){const lines=[];let row=[],used=0,token=[],kind=null;
  const add=(part)=>{const prev=row.at(-1);if(prev&&prev.m===part.m)prev.t+=part.t;else row.push({...part});used+=measure(part.t,part.m)};
  function finish(){lines.push(compact(row));row=[];used=0}
  function flush(){if(!token.length)return;const p=compact(token),w=p.reduce((n,r)=>n+measure(r.t,r.m),0);if(used+w>width&&row.length)finish();if(w<=width){for(const r of p)add(r)}else for(const r of p)for(const ch of Array.from(r.t)){const n=measure(ch,r.m);if(used+n>width&&row.length)finish();add({t:ch,m:r.m})}token=[];kind=null}
  for(const r of decode(value)){for(const part of r.t.replace(/\r\n?/g,'\n').match(/\n|[^\S\n]+|[^\s]+/gu)||[]){if(part==='\n'){flush();finish();continue}let k=/^\s/u.test(part);if(kind!==null&&k!==kind)flush();token.push({t:part,m:r.m});kind=k}}
  flush();finish();return lines
 }
 return {I,S,decode,encode,plain,join,slice,html,fill,read,editorFrom,toolbar,format,insertPlain,wrap}
})();
