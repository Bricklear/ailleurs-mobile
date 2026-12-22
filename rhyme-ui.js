/* Discreet rhyme selector; opening or searching never changes the source text. */
(function(){
 'use strict';
 const create=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
 function wordIn(ed){
  if(!ed||!ed.isConnected)return '';
  if(typeof ed.selectionStart==='number'){
   if(ed!==document.activeElement)return '';
   const a=ed.selectionStart,b=ed.selectionEnd;
   return a!==b?Rhyme.lastWord(ed.value.slice(a,b)):Rhyme.wordAt(ed.value,a);
  }
  const sel=ed.ownerDocument.getSelection();
  if(!sel?.rangeCount||!ed.contains(sel.anchorNode)||!ed.contains(sel.focusNode))return '';
  if(!sel.isCollapsed)return Rhyme.lastWord(sel.toString());
  if(sel.focusNode.nodeType===3)return Rhyme.wordAt(sel.focusNode.nodeValue||'',sel.focusOffset);
  try{const r=ed.ownerDocument.createRange();r.selectNodeContents(ed);r.setEnd(sel.focusNode,sel.focusOffset);return Rhyme.lastWord(r.toString())}catch{return ''}
 }
 function mount(toolbar,editors,options={}){
  if(!toolbar)return null;
  let remembered='',queryVersion=0,visible=60,result=null;
  const list=Array.isArray(editors)?editors:[editors];
  const d=create('details','metroDisclosure rhymeDisclosure'),summary=create('summary',null,'Rimes ');
  summary.title='Chercher des rimes françaises';summary.setAttribute('aria-label','Afficher ou masquer le dictionnaire de rimes');
  const caret=create('span','metroCaret','▾');caret.setAttribute('aria-hidden','true');summary.append(caret);
  const panel=create('div','rhymePopover'),filters=create('div','rhymeFilters');
  const search=create('input','rhymeQuery');search.type='search';search.placeholder='Chercher un mot';search.setAttribute('aria-label','Mot à faire rimer');search.autocomplete='off';search.spellcheck=false;
  const syll=create('select','rhymeSyllables');syll.setAttribute('aria-label','Nombre de syllabes');
  for(const [v,label] of [[0,'Toutes les syllabes'],...Array.from({length:7},(_,i)=>[i+1,(i+1)+' syllabe'+(i?'s':'')]),[8,'8 syllabes et +']]){const opt=create('option',null,label);opt.value=v;syll.append(opt)}
  filters.append(search,syll);
  const similar=create('label','rhymeNear'),check=create('input');check.type='checkbox';similar.append(check,document.createTextNode(' Inclure les sons proches'));
  const info=create('p','rhymeInfo','Choisis un mot dans les paroles ou saisis-le ici.');info.setAttribute('role','status');
  const words=create('div','rhymeWords');
  const more=create('button','rhymeMore','Afficher plus');more.type='button';more.hidden=true;
  const source=create('small','rhymeSource','Lexique 3.83 · CC BY-SA 4.0');
  panel.append(filters,similar,info,words,more,source);d.append(summary,panel);toolbar.append(d);
  function paint(){
   words.replaceChildren();if(!result){info.textContent='Choisis un mot dans les paroles ou saisis-le ici.';more.hidden=true;return}
   if(!result.found){info.textContent=result.word?'Mot absent du lexique. Essaie une forme simple.':'Choisis un mot dans les paroles ou saisis-le ici.';more.hidden=true;return}
   info.textContent=result.total?result.total+' résultat'+(result.total===1?'':'s')+' · '+result.word:'Aucune rime avec ce filtre.';
   const frag=document.createDocumentFragment();
   for(const row of result.rows.slice(0,visible)){
    const chip=create('span','rhymeWord'+(row.near?' rhymeApprox':''),row.word);chip.title=row.s+' syllabe'+(row.s===1?'':'s')+(row.near?' · son proche':'');frag.append(chip)
   }
   words.append(frag);more.hidden=visible>=result.total;
  }
  async function run(){
   const version=++queryVersion;visible=60;result=null;words.replaceChildren();more.hidden=true;
   if(!Rhyme.lastWord(search.value)){info.textContent='Choisis un mot dans les paroles ou saisis-le ici.';return}
   info.textContent='Recherche…';try{
    const lex=await Rhyme.load();if(version!==queryVersion||!d.open||!d.isConnected)return;
    result=lex.search(search.value,{syllables:Number(syll.value),includeNear:check.checked});paint();
   }catch{if(version===queryVersion)info.textContent='Dictionnaire indisponible. Recharge l’application une fois connecté.'}
  }
  function capture(){for(const ed of list){const word=wordIn(ed);if(word){remembered=word;return word}}return ''}
  for(const ed of list)for(const ev of ['pointerup','keyup','focusout','touchend','select'])ed.addEventListener(ev,capture);
  summary.addEventListener('pointerdown',capture);
  summary.addEventListener('keydown',capture);
  d.addEventListener('toggle',()=>{
   if(!d.open){queryVersion++;return}
   document.querySelectorAll('details.rhymeDisclosure[open]').forEach(x=>{if(x!==d)x.open=false});
   if(remembered){search.value=remembered;remembered=''}
   // Keep panel within viewport. It is an overlay, not an extra editor row.
   panel.style.removeProperty('left');panel.style.removeProperty('right');
   const box=panel.getBoundingClientRect(),width=document.documentElement.clientWidth;
   if(box.left<8){panel.style.right='auto';panel.style.left=(panel.offsetLeft+8-box.left)+'px'}
   else if(box.right>width-8){panel.style.right='auto';panel.style.left=(panel.offsetLeft+width-8-box.right)+'px'}
   void run();
  });
  search.addEventListener('input',run);syll.addEventListener('change',run);check.addEventListener('change',run);
  search.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();run()}});
  more.addEventListener('click',()=>{visible+=60;paint()});
  return {element:d,reset(available=true){remembered='';search.value='';syll.value='0';check.checked=false;d.open=false;d.hidden=!available;queryVersion++;result=null;paint()}};
 }
 document.addEventListener('pointerdown',e=>document.querySelectorAll('details.rhymeDisclosure[open]').forEach(d=>{if(!d.contains(e.target))d.open=false}));
 document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const open=document.querySelector('details.rhymeDisclosure[open]');if(open){e.preventDefault();e.stopImmediatePropagation();open.open=false;open.querySelector('summary')?.focus()}},true);
 window.RhymeUI={mount,wordIn};
})();
