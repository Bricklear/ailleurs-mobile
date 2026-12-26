/* ailleurs. — Étiquettes du Carnet, reconnaissance locale et non destructive.
   Aucun service externe et aucune analyse de l'audio. */
'use strict';
window.CarnetTags = (() => {
  const defs = [
    ['ensemble','Ensemble','#B7A58A',/(?:\bensemble\b|\bglobalite\b|\bmorceau\s+entier\b|\btout\s+(?:le\s+)?morceau\b|\bchanson\s+entiere\b)/],
    ['melodie','Mélodie','#d6a049',/(?:\bmelodi\w*|\bair\s+(?:principal|musical)|\btheme\s+melodique)/],
    ['rythme','Rythme','#cf8c52',/(?:\brythm\w*|\bbeat\b|\bgroove\b|\bpulsation\b|\btempo\b)/],
    ['percussion','Percussion','#d16f57',/(?:\bpercussion\w*|\bbatterie\b|\bdrum\w*|\bcloche\w*|\bcymbal\w*|\bcharley\b|\bhi[ -]?hat\b|\bsnare\b|\bkick\b|\bcaisse\s+claire\b|\bconga\w*)/],
    ['basse','Basse','#66a88c',/(?:\bbasse\b|\bbassline\b|\bligne\s+de\s+bass\w*|\bsub[ -]?bass\w*)/],
    ['voix','Voix','#b68bc5',/(?:\bvoi[xs]\b|\bvocal\w*|\bchant\w*|\bchante\w*)/],
    ['structure','Structure','#9782d0',/(?:\bstructur\w*|\bconstruction\b|\bcouplet\w*|\brefrain\w*|\bpre[ -]?refrain\w*|\bpont\b|\bintro\b|\boutro\b|\bbridge\b)/],
    ['son','Son','#4bafad',/(?:\bson\s+(?:de|du|des|global)|\btimbre\b|\btextur\w*|\bsound\s*design\b|\breverb\w*|\breverber\w*|\bsatur\w*)/],
    ['production','Production','#48a7b9',/(?:\bproducti\w*|\bprod\b|\bmix\b|\bmixage\b|\bmixe\b|\bmastering\b)/],
    ['harmonie','Harmonie','#829cc8',/(?:\bharmoni\w*|\baccord\w*|\bprogression\s+(?:harmonique|d.accords))/],
    ['accord','Accord','#f1b94c',/(?:\baccords?\b|\bdoigte\w*\b|\bvoicings?\b)/],
    ['paroles','Paroles','#b88773',/(?:\bparol\w*|\btexte\b|\bcitation\b|\bphrase\s+(?:du|de|chantee|qui|et)|\bvers\s+(?:du|de|qui))/],
    ['interpretation','Interprétation','#ad81b8',/(?:\binterpret\w*|\bphrase\w*\s+(?:vocal|du\s+chant)|\bmaniere\s+(?:de\s+chanter|dont\s+(?:elle|il|on)\s+(?:est\s+)?chante\w*)|\bdiction\b|\bexpressiv\w*)/],
    ['arrangement','Arrangement','#8baa9b',/(?:\barrangement\w*|\binstrumentation\b|\borchestration\b|\bsuperpos\w*|\bentree\s+des?\s+instrument\w*)/]
  ].map(([id,label,color,pattern])=>({id,label,color,pattern}));
  const allowed = new Set(defs.map(t=>t.id));
  const fold = x => String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['’]/g,"'");
  const valid = a => [...new Set((Array.isArray(a)?a:[]).filter(x=>typeof x==='string'&&allowed.has(x)))];
  function suggest(note) {
    const text=fold(note);
    if(!text.trim())return [];
    const result=new Set();
    for(const t of defs)if(t.pattern.test(text))result.add(t.id);
    if(result.has('percussion'))result.add('rythme');
    if(result.has('production'))result.add('son');
    return defs.filter(t=>result.has(t.id)).map(t=>t.id);
  }
  function makeChip(tag,selected=false,onClick=null) {
    const el=document.createElement(onClick?'button':'span');
    el.className='carnetSemanticChip'+(selected?' active':'');
    if(onClick){el.type='button';el.setAttribute('aria-pressed',String(selected));el.onclick=()=>onClick(tag.id);}
    const dot=document.createElement('span');dot.className='carnetSemanticDot';dot.style.backgroundColor=tag.color;dot.setAttribute('aria-hidden','true');
    el.append(dot,document.createTextNode(tag.label));return el;
  }
  function display(tags){
    const e=document.createElement('div');e.className='carnetSemanticList';
    for(const id of valid(tags)){const t=defs.find(x=>x.id===id);if(t)e.append(makeChip(t,true));}
    return e;
  }
  function mount(textarea,host,initial=[],opts={}){
    const on=new Set(valid(initial)),off=new Set(),proposed=new Set(opts.suggestInitially?suggest(textarea.value):[]);
    host.classList.add('carnetTagPicker');
    const label=document.createElement('div');label.className='carnetTagPickerTitle';label.textContent='Étiquettes · facultatives';
    const help=document.createElement('div');help.className='carnetTagHelp';help.textContent='Écris une remarque pour recevoir des propositions, ou choisis directement des étiquettes.';
    const chips=document.createElement('div');chips.className='carnetTagChoices';host.append(label,chips,help);
    const selection=()=>defs.filter(t=>!off.has(t.id)&&(on.has(t.id)||proposed.has(t.id))).map(t=>t.id);
    function draw(){chips.replaceChildren();const active=new Set(selection());for(const tag of defs)chips.append(makeChip(tag,active.has(tag.id),id=>{
      if(active.has(id)){on.delete(id);off.add(id)}else{off.delete(id);on.add(id)}draw();
    }));}
    textarea.addEventListener('input',()=>{proposed.clear();for(const id of suggest(textarea.value))proposed.add(id);draw()});
    draw();return {getTags:selection};
  }
  return Object.freeze({defs,valid,suggest,mount,display});
})();