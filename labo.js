/* ailleurs. Labo — journal append-only dans les références synchronisées. */
'use strict';
window.AilleursLabo=(()=>{
 const FORMAT='ailleurs-labo-v1', marker='ailleurs-labo-record-v1', seedId='signature-acoustique';
 const colors=['#c8b2df','#e6bf78','#9dc6af'];
 const seed={format:FORMAT,title:'Trouver ma signature sonore acoustique',intent:'Une voix intime et présente, une guitare ample, un espace commun naturel.',axes:[
 {name:'La voix',tests:[
 {title:'Comparer les microphones de voix',question:'Quel micro me donne la voix brute la plus naturelle et présente ?',protocol:'Chanter la même courte phrase, sans guitare ni effets, avec le RØDE puis le Shure. Garder la position, la pièce et le niveau de jeu aussi constants que possible. Régler le gain sans saturer et comparer à niveau d’écoute rapproché.',equipment:['rode','shure','h5'],configuration:'RØDE NT2-A cardioïde / Shure dynamique · Zoom H5 · Ableton, pistes brutes',source:'Écoute de référence : Kings of Convenience, 24-25 — présence et intimité des voix.',minutes:30},
 {title:'Placement et distance',question:'À quelle distance ma voix reste-t-elle intime sans devenir sourde ou agressive ?',protocol:'Garder le microphone préféré. Comparer 15, 25 et 40 cm, même angle et même phrase. Écouter les consonnes, les graves et la pièce.',equipment:['rode','shure','h5'],minutes:30},
 {title:'Traitement et espace vocal',question:'Quelle intervention améliore la voix sans dénaturer le timbre ?',protocol:'Partir d’une même prise brute. Comparer le brut puis un seul traitement à la fois, à niveau d’écoute comparable.',equipment:['ableton','dbx'],minutes:30}]},
 {name:'La guitare',tests:[
 {title:'Placement sur la guitare',question:'Où la guitare nylon est-elle la plus équilibrée ?',protocol:'Même motif, distance et directivité. Comparer le micro vers la 12e frette, vers le chevalet et vers le manche. Éviter la saturation.',equipment:['taylor','rode','h5'],source:'Sound On Sound — How To Record A Great Acoustic Guitar Sound (ressource à consulter).',minutes:30},
 {title:'Distance de captation',question:'Comment trouver le bon rapport entre corps et précision ?',protocol:'Garder le placement choisi et comparer trois distances, à gain ajusté sans saturer.',equipment:['taylor','rode','h5'],minutes:25},
 {title:'Directivité',question:'Quelle directivité restitue le mieux la guitare dans ma pièce ?',protocol:'Même placement et distance. Comparer cardioïde, omnidirectionnelle et figure en 8 du RØDE. Écouter la part de la pièce.',equipment:['taylor','rode','h5'],minutes:30}]},
 {name:'L’ensemble',tests:[
 {title:'Équilibre guitare-voix et repisse',question:'Comment garder une voix intelligible avec la guitare jouée simultanément ?',protocol:'Comparer une configuration voix Shure / guitare RØDE et une configuration adaptée à tes résultats précédents. Écouter les pistes seules puis ensemble.',equipment:['taylor','shure','rode','h5'],source:'Sound On Sound — How To Record Singing Guitarists ; étude de Thomas Rumbold (références de nos recherches).',minutes:40},
 {title:'Phase et cohérence',question:'La combinaison des microphones appauvrit-elle le son ?',protocol:'Écouter les deux pistes seules, ensemble puis en mono. Modifier un seul placement à la fois; ne pas déplacer automatiquement les pistes.',equipment:['rode','shure','h5','ableton'],minutes:30},
 {title:'Ambiance et profondeur',question:'Comment créer de l’espace sans perdre l’intimité ?',protocol:'Garder le dispositif retenu. Comparer sans ambiance, puis avec la capsule XY du H5 à différents niveaux. Écouter aussi en mono.',equipment:['h5','taylor','rode','shure','ableton'],minutes:35}]}]};
 const gear=[
 {id:'rode',name:'RØDE NT2-A',details:'Microphone statique à large diaphragme. Cardioïde, omni, figure en 8. Alimentation fantôme 48 V. Filtre coupe-bas et atténuateur commutables.',notes:'',url:''},
 {id:'shure',name:'Shure dynamique',details:'Micro de chant dynamique. Modèle exact (SM58 ou Beta) à préciser ; vérifier la directivité réelle avant les essais.',notes:'',url:''},
 {id:'h5',name:'Zoom H5',details:'Enregistreur / interface audio. Capsule XY stéréo, deux entrées XLR/TRS. Alimentation fantôme disponible sur les entrées.',notes:'',url:''},
 {id:'taylor',name:'Taylor Academy nylon',details:'Guitare acoustique à cordes nylon. Modèle exact, cordes et accordage à préciser.',notes:'',url:''},
 {id:'dbx',name:'DBX 286s',details:'Préampli micro, compresseur, de-esser, enhancer, expandeur/gate. Comparer au signal brut avant de retenir un réglage.',notes:'',url:''},
 {id:'ableton',name:'Ableton Live 12',details:'Enregistrement multipiste, comparaison brute/traitée, écoute mono et contrôle des niveaux.',notes:'',url:''}];
 const clone=x=>JSON.parse(JSON.stringify(x)), str=(x,n=4000)=>typeof x==='string'?x.trim().slice(0,n):'', id=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,128}$/.test(x);
 function normalizePlan(p){if(p?.format!==FORMAT||!str(p.title,160)||!Array.isArray(p.axes)||p.axes.length<1||p.axes.length>3)throw Error('Format attendu : ailleurs-labo-v1, de 1 à 3 axes.');
  return {format:FORMAT,title:str(p.title,160),intent:str(p.intent,2000),axes:p.axes.map(a=>{if(!str(a.name,100)||!Array.isArray(a.tests)||a.tests.length<1||a.tests.length>3)throw Error('Chaque axe doit contenir de 1 à 3 expériences.');return {name:str(a.name,100),tests:a.tests.map(t=>{if(!str(t.title,160)||!str(t.question)||!str(t.protocol,12000))throw Error('Chaque expérience doit avoir un titre, une question et un protocole.');return {title:str(t.title,160),question:str(t.question),protocol:str(t.protocol,12000),configuration:str(t.configuration),source:str(t.source,4096),equipment:Array.isArray(t.equipment)?[...new Set(t.equipment.filter(id))].slice(0,20):[],minutes:Math.max(5,Math.min(90,Math.round(Number(t.minutes)||30)))}})}})};
 }
 const isRecord=x=>x?.laboRecord===marker;
 function parse(x){if(!isRecord(x))return null;try{const p=JSON.parse(x.note);return validEvent(p,x.kind)?p:null}catch{return null}}
 function validEvent(p,kind='note'){if(!p||typeof p!=='object'||!id(p.project))return false;
  try{if(typeof p.op==='string'&&p.op.endsWith('-v2'))return validV2(p,kind);if(kind==='file')return p.op==='media'&&id(p.test)&&['audio','photo'].includes(p.media);
  if(p.op==='plan'){normalizePlan(p.plan);return true}
  if(p.op==='activate')return id(p.test);
  if(p.op==='edit')return id(p.test)&&p.patch&&typeof p.patch==='object'&&Object.keys(p.patch).every(k=>['title','question','protocol','configuration','source','observations','conclusion','equipment','done'].includes(k))&&Object.entries(p.patch).every(([k,v])=>k==='done'?typeof v==='boolean':k==='equipment'?Array.isArray(v)&&v.length<=20&&v.every(id):typeof v==='string'&&v.length<=12000);
  if(p.op==='gear')return id(p.gear?.id)&&!!str(p.gear.name,160)&&['name','details','notes','url'].every(k=>typeof p.gear[k]==='string'&&p.gear[k].length<=12000);
  if(p.op==='later')return id(p.item)&&typeof p.text==='string'&&p.text.length<=4000;
  if(p.op==='select')return true;
  return false}catch{return false}
 }
 function record(p,newId,added,file){if(JSON.stringify(p).length>195000||!id(newId)||!validEvent(p,file?'file':'note'))throw Error('Élément Labo invalide');let name=file?(file.name||'Prise').slice(0,160):'Labo · '+p.op;return {id:newId,category:'musique',kind:file?'file':'note',laboRecord:marker,name,originalName:file?.name||undefined,added,note:JSON.stringify(p),url:'',...(file?{file}:{})}}
 function model(items){const projects=new Map();const equipment=new Map(gear.map(g=>[g.id,clone(g)])),later=new Map();let selected=seedId;
  function make(project,p){const plan=normalizePlan(p);return {id:project,...plan,active:null,axes:plan.axes.map((a,i)=>({...a,color:colors[i],tests:a.tests.map((t,j)=>({...t,id:'t'+(i+1)+'-'+(j+1),observations:'',conclusion:'',done:false,history:[],media:[]}))}))}}
  projects.set(seedId,make(seedId,seed));const sorted=items.filter(isRecord).slice().sort((a,b)=>String(a.added).localeCompare(String(b.added))||String(a.id).localeCompare(String(b.id)));
  for(const item of sorted){const e=parse(item);if(!e)continue;if(e.op==='plan'){if(!projects.has(e.project))projects.set(e.project,make(e.project,e.plan));selected=e.project;continue}
   if(e.op==='gear'){equipment.set(e.gear.id,clone(e.gear));continue}if(e.op==='later'){if(e.text)later.set(e.item,e.text);else later.delete(e.item);continue}
   if(e.op==='select'){if(projects.has(e.project))selected=e.project;continue}const p=projects.get(e.project);if(!p)continue;
   const t=p.axes.flatMap(a=>a.tests).find(t=>t.id===e.test);if(!t)continue;
   if(e.op==='activate'&&!t.done)p.active=t.id;
   if(e.op==='edit'){t.history.push({added:item.added,patch:clone(e.patch)});Object.assign(t,e.patch);if(t.done&&p.active===t.id)p.active=null}
   if(e.op==='media')t.media.push({...item,media:e.media});
  }
  for(const p of projects.values()){const tests=p.axes.flatMap(a=>a.tests);if(!tests.some(t=>t.id===p.active&&!t.done))p.active=tests.find(t=>!t.done)?.id||null}
  return {projects,project:projects.get(selected)||projects.get(seedId),equipment,later};
 }
 // Labo v2: free research journal, immutable events. Legacy plans remain readable.
 const SESSION='ailleurs-labo-session-v1',palette=['#9ed0d7','#e7c98a','#bcb0d9','#a8cbb1','#d5a9bd','#b8c5d5'];
 const kinds={note:'Note libre',knowledge:'Connaissance',experiment:'Expérimentation',observation:'Observation',discovery:'Découverte',preference:'Préférence sonore',trail:'Piste',reference:'Référence',question:'Question'};
 const trailStates=['open','explored','parked','abandoned','research'];
 const trim=(v,n=12000)=>typeof v==='string'?v.trim().slice(0,n):'';
 const textField=(v,n)=>{if(v===undefined||v===null)return '';if(typeof v!=='string'||v.length>n)throw Error('Texte invalide ou trop long');return v.trim()};
 const dateField=v=>{if(v===undefined||v==='')return '';if(typeof v!=='string'||v.length>40||!Number.isFinite(Date.parse(v)))throw Error('Date de session invalide');return v};
 const rowText=x=>typeof x==='string'?x:[x?.title,x?.text].filter(Boolean).join(' — ');
 function normalizeEntry(x,type){
  if(typeof x==='string')x={text:x};if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Rubrique de synthèse invalide');
  const title=textField(x.title,160),text=textField(x.text??x.note??x.description??x.summary,12000),url=textField(x.url,4096);
  if(!title&&!text&&!url)throw Error('Rubrique vide.');
  if(url&&!/^https?:\/\/[^\s]+$/i.test(url))throw Error('Lien non valide.');
  return {type,title,text,url,...(type==='experiment'?{proposed:x.proposed===true||x.status==='proposed'}:{}),...(type==='trail'?{status:'open'}:{})};
 }
 const configKeys=['title','material','placement','settings','treatments','notes'];
 function normalizeConfig(x){if(typeof x==='string')x={notes:x};if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Configuration invalide');const out=Object.fromEntries(configKeys.map(k=>[k,textField(x[k],k==='title'?160:12000)]));if(!Object.values(out).some(Boolean))throw Error('Configuration vide');return out}
 const sections={knowledge:'knowledge',experiments:'experiment',observations:'observation',discoveries:'discovery',preferences:'preference',nextTrails:'trail',references:'reference',questions:'question',notes:'note'};
 function normalizeSession(p){
  if(p?.format!==SESSION)throw Error('Format attendu : '+SESSION);
  const researchId=p.researchId||'';if(researchId&&!id(researchId))throw Error('Identifiant de recherche invalide.');
  const sessionId=p.sessionId||'';if(sessionId&&!id(sessionId))throw Error('Identifiant de session invalide.');
  const researchTitle=textField(p.researchTitle,160);if(!researchTitle&&!researchId)throw Error('Indique le titre ou l’identifiant de la recherche.');
  const out={format:SESSION,researchId,researchTitle,sessionId,date:dateField(p.date),subject:textField(p.subject,160),summary:textField(p.summary,30000)};
  for(const [key,type] of Object.entries(sections)){const values=p[key]??[];if(!Array.isArray(values)||values.length>80)throw Error('Rubrique '+key+' invalide');out[key]=values.map(x=>normalizeEntry(x,type))}
  const cfg=p.configurations??[];if(!Array.isArray(cfg)||cfg.length>20)throw Error('Configurations invalides');out.configurations=cfg.map(normalizeConfig);
  if(!out.subject&&!out.summary&&!Object.keys(sections).some(k=>out[k].length)&&!out.configurations.length)throw Error('La synthèse est vide.');
  if(JSON.stringify(out).length>145000)throw Error('Synthèse trop volumineuse. Divise-la en plusieurs sessions.');
  return out;
 }
 function parseSessionText(raw){const text=String(raw||'').trim();if(text.length>200000)throw Error('Texte trop volumineux.');let json=text;const fenced=text.match(/```(?:json)?\s*([\s\S]*?)```/i);if(fenced)json=fenced[1].trim();else if(!text.startsWith('{')){const start=text.indexOf('{'),end=text.lastIndexOf('}');if(start>=0&&end>start)json=text.slice(start,end+1)}return normalizeSession(JSON.parse(json))}
 const looksSession=x=>String(x||'').includes(SESSION);
 function sessionKey(p){const {researchId,researchTitle,sessionId,...body}=normalizeSession(p);return JSON.stringify(body)}
 function validV2(p,kind){
  if(!id(p.project))return false;
  const keys=(o,list)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length>0&&Object.keys(o).every(k=>list.includes(k));
  if(kind==='file')return p.op==='media-v2'&&id(p.target)&&['research','entry','config'].includes(p.targetType)&&['audio','photo'].includes(p.media);
  if(p.op==='research-v2')return keys(p.patch,['title','intent','color','archived','rank','parent'])&&Object.entries(p.patch).every(([k,v])=>k==='title'?typeof v==='string'&&!!v.trim()&&v.length<=160:k==='intent'?typeof v==='string'&&v.length<=12000:k==='color'?palette.includes(v):k==='archived'?typeof v==='boolean':k==='rank'?Number.isFinite(v):v===''||id(v));
  if(p.op==='duplicate-v2')return id(p.source)&&p.source!==p.project&&typeof p.title==='string'&&!!p.title.trim()&&p.title.length<=160;
  if(p.op==='session-v2'){normalizeSession(p.session);return true}
  if(p.op==='session-patch-v2')return id(p.session)&&keys(p.patch,['subject','summary','date'])&&Object.entries(p.patch).every(([k,v])=>typeof v==='string'&&(k==='date'?dateField(v)===v:v.length<=(k==='subject'?160:30000)));
  if(p.op==='entry-v2'){if(!id(p.entry?.id)||!kinds[p.entry.type])return false;normalizeEntry(p.entry,p.entry.type);return true}
  if(p.op==='entry-patch-v2')return id(p.entry)&&keys(p.patch,['title','text','url','status','linkedResearchId','proposed'])&&Object.entries(p.patch).every(([k,v])=>k==='title'?typeof v==='string'&&v.length<=160:k==='text'?typeof v==='string'&&v.length<=12000:k==='url'?typeof v==='string'&&v.length<=4096&&(!v||/^https?:\/\/[^\s]+$/i.test(v)):k==='status'?trailStates.includes(v):k==='proposed'?typeof v==='boolean':v===''||id(v));
  if(p.op==='config-v2'){if(!id(p.config?.id))return false;normalizeConfig(p.config);return true}
  if(p.op==='current-config-v2')return p.config===''||id(p.config);
  return false
 }
 function researchModel(items){
  const legacy=model(items),researches=new Map(),configs=new Map(),seenSessions=new Map(),records=items.filter(isRecord).slice().sort((a,b)=>String(a.added).localeCompare(String(b.added))||String(a.id).localeCompare(String(b.id)));
  const make=(key,title,intent='',added='')=>({id:key,title,intent,color:palette[researches.size%palette.length],archived:false,rank:researches.size,added,parent:'',entries:new Map(),sessions:[],media:[]});
  // Project files and historical edits are not rewritten. Their projection is free-form.
  const legacyUsed=new Set(records.map(parse).filter(e=>e&&!e.op.endsWith('-v2')&&e.op!=='gear').map(e=>e.project));
  for(const p of legacy.projects.values()){
   if(p.id===seedId&&!legacyUsed.has(seedId))continue;
   const r=make(p.id,p.title,p.intent);researches.set(r.id,r);
   for(const axis of p.axes)for(const t of axis.tests){
    const text=[t.question,t.protocol,t.configuration&&'Réglages : '+t.configuration,t.equipment.length&&'Matériel : '+t.equipment.map(k=>legacy.equipment.get(k)?.name||k).join(', '),t.source&&'Référence : '+t.source].filter(Boolean).join('\n\n');
    r.entries.set(t.id,{id:t.id,type:'experiment',title:t.title,text,url:'',proposed:!t.done&&!t.observations&&!t.conclusion,added:t.history.at(-1)?.added||'',media:t.media,history:t.history,legacy:true});
    if(t.observations)r.entries.set(t.id+'-observation',{id:t.id+'-observation',type:'observation',title:t.title,text:t.observations,added:t.history.at(-1)?.added||'',media:[]});
    if(t.conclusion)r.entries.set(t.id+'-discovery',{id:t.id+'-discovery',type:'discovery',title:t.title,text:t.conclusion,added:t.history.at(-1)?.added||'',media:[]});
   }
  }
  // An empty journal offers one starting question, without a prescribed path.
  if(!researches.size&&!records.some(x=>parse(x)?.op==='research-v2'&&parse(x).project!==seedId))researches.set(seedId,make(seedId,'Trouver un son guitare-voix qui me plaît','Trouver un son naturel, ample et agréable lorsque je joue dans mon studio.'));
  if(records.some(x=>{const e=parse(x);return e?.project===seedId&&!['gear','config-v2','current-config-v2'].includes(e.op)&&!(e.op==='media-v2'&&e.targetType==='config')})&&!researches.has(seedId))researches.set(seedId,make(seedId,'Trouver un son guitare-voix qui me plaît',''));
  // Legacy later ideas preserve their original source, including cleared items.
  for(const x of records){const e=parse(x);if(e?.op!=='later')continue;const r=researches.get(e.project);if(!r)continue;const prior=r.entries.get(e.item);if(e.text)r.entries.set(e.item,{id:e.item,type:'trail',title:'',text:e.text,status:'open',added:x.added,media:[]});else if(prior)prior.status='abandoned'}
  let currentConfig='';
  function add(r,entry,added,sessionId=''){if(r.entries.has(entry.id))return;r.entries.set(entry.id,{...entry,added,sessionId,media:[]})}
  for(const item of records){const e=parse(item);if(!e||!e.op.endsWith('-v2'))continue;let r=researches.get(e.project);
   if(e.op==='research-v2'){if(!r){r=make(e.project,e.patch.title||'Recherche',e.patch.intent||'',item.added);researches.set(r.id,r)}Object.assign(r,e.patch);continue}
   if(e.op==='duplicate-v2'){const src=researches.get(e.source);if(src&&!r){const copy={...src,id:e.project,title:e.title,archived:false,rank:researches.size,added:item.added,entries:new Map([...src.entries].map(([k,v])=>[k,{...v,media:[...v.media]}])),sessions:src.sessions.map(s=>({...s})),media:[...src.media]};researches.set(copy.id,copy);for(const session of copy.sessions)seenSessions.set(copy.id+'\u0000'+(session.originalKey||sessionKey(session)),session.id);let ci=0;for(const c of [...configs.values()])if(c.project===src.id){const cid=item.id+'-config-'+ci++;configs.set(cid,{...c,id:cid,project:copy.id,media:[...c.media]})}}continue}
   if(e.op==='config-v2'){const previous=configs.get(e.config.id);configs.set(e.config.id,{...normalizeConfig(e.config),id:e.config.id,project:e.project,added:item.added,media:previous?.media||[],source:previous?.source||''});continue}
   if(e.op==='current-config-v2'){if(!e.config||configs.has(e.config))currentConfig=e.config;continue}
   if(e.op==='media-v2'&&e.targetType==='config'){const dest=configs.get(e.target);if(dest&&!dest.media.some(x=>x.id===item.id))dest.media.push({...item,media:e.media});continue}
   if(!r)continue;
   if(e.op==='entry-v2'){add(r,{...normalizeEntry(e.entry,e.entry.type),id:e.entry.id},item.added);continue}
   if(e.op==='entry-patch-v2'){const entry=r.entries.get(e.entry);if(entry)Object.assign(entry,e.patch);continue}
   if(e.op==='session-patch-v2'){const s=r.sessions.find(x=>x.id===e.session);if(s)Object.assign(s,e.patch);continue}
   if(e.op==='session-v2'){
    const s=normalizeSession(e.session),key=r.id+'\u0000'+sessionKey(s);if(seenSessions.has(key))continue;seenSessions.set(key,item.id);
    r.sessions.push({id:item.id,...s,originalKey:sessionKey(s),added:item.added});
    for(const [key,type] of Object.entries(sections))s[key].forEach((v,i)=>add(r,{...v,id:item.id+'-'+key+'-'+i},s.date||item.added,item.id));
    s.configurations.forEach((v,i)=>{const key=item.id+'-config-'+i;configs.set(key,{...v,id:key,project:r.id,added:s.date||item.added,media:[],source:item.id})});continue;
   }
   if(e.op==='media-v2'){const dest=e.targetType==='research'?r:e.targetType==='entry'?r.entries.get(e.target):configs.get(e.target);if(dest&&!dest.media.some(x=>x.id===item.id))dest.media.push({...item,media:e.media});}
  }
  const discoveries=[],trails=[];for(const r of researches.values())for(const entry of r.entries.values()){const line={r,entry};if(['knowledge','observation','discovery','preference'].includes(entry.type))discoveries.push(line);if(entry.type==='trail')trails.push(line)}
  const byRecent=(a,b)=>String(b.entry.added).localeCompare(String(a.entry.added));discoveries.sort(byRecent);trails.sort(byRecent);
  return {researches,configs,currentConfig,equipment:legacy.equipment,discoveries,trails,seenSessions}
 }
 function contextFor(m,r){
  const list=[...r.entries.values()],group=(header,types,filter=()=>true)=>{const vals=list.filter(e=>types.includes(e.type)&&filter(e));return vals.length?'\n'+header+'\n'+vals.map(e=>'• '+[e.title,e.text,e.url,e.type==='trail'?'('+e.status+')':'',e.media.length?e.media.map(x=>x.name).join(', '):''].filter(Boolean).join(' — ')).join('\n'):''};
  const sessions=r.sessions.map(s=>'• '+[s.date||s.added,s.subject,s.summary].filter(Boolean).join(' — ')).join('\n');
  const configurations=[...m.configs.values()].filter(c=>c.project===r.id||c.id===m.currentConfig).map(c=>[c.title,...configKeys.slice(1).map(k=>c[k])].filter(Boolean).join(' · ')).join('\n');
  return ['Je reprends une recherche sonore dans ailleurs.','Recherche : '+r.title,'Identifiant : '+r.id,'Intention : '+(r.intent||'Non précisée'),sessions?'\nSessions précédentes\n'+sessions:'',group('Découvertes et connaissances',['knowledge','observation','discovery','preference']),group('Expérimentations',['experiment']),group('Notes et références',['note','reference']),group('Questions ouvertes et pistes à explorer',['question','trail'],e=>e.type!=='trail'||e.status==='open'),configurations?'\nConfigurations pertinentes\n'+configurations:'','\nAide-moi à poursuivre cette exploration, sans refaire inutilement les étapes déjà réalisées. À la fin, propose une synthèse importable (JSON seul dans un bloc de code) au format '+SESSION+'. Indique researchId="'+r.id+'", researchTitle, date ISO, subject, summary. Rubriques facultatives sous forme de tableaux de chaînes ou objets {title,text,url} : knowledge, experiments (proposed:true si proposé), observations, discoveries, preferences, nextTrails, references, questions, notes. configurations : objets {title,material,placement,settings,treatments,notes}. Ne présente pas une hypothèse comme une découverte.'].filter(Boolean).join('\n');
 }
 function gainFor(rms,peak){return Math.min(10**(12/20),10**(-24/20)/Math.max(rms,1e-8),10**(-1/20)/Math.max(peak,1e-8))}
 const node=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el};
 const btn=(txt,fn,cls)=>{let b=node('button',cls,txt);b.type='button';b.onclick=fn;return b};
 const row=(...els)=>{const d=node('div','laboRow');d.append(...els);return d};
 let player=null,epoch=0,ctx=null,urls=[],view=null;
 function stopAudio(){epoch++;if(player){try{player.stop()}catch{}player=null}document.querySelectorAll('.laboPlaying').forEach(b=>{b.classList.remove('laboPlaying');b.textContent='▶ '+b.dataset.label})}
 function stop(){stopAudio();for(const u of urls)URL.revokeObjectURL(u);urls=[];view=null}
 async function play(item,adapter,b,match){stopAudio();const token=epoch;b.classList.add('laboPlaying');b.textContent='Chargement…';try{ctx??=new (window.AudioContext||window.webkitAudioContext)();await ctx.resume();const blob=await adapter.load(item),buffer=await ctx.decodeAudioData(await blob.arrayBuffer());if(token!==epoch)return;
  let peak=0,sum=0,n=0;for(let i=0;i<buffer.numberOfChannels;i++){const ch=buffer.getChannelData(i);for(let j=0;j<ch.length;j++){const v=ch[j];peak=Math.max(peak,Math.abs(v));sum+=v*v;n++}}
  const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=buffer;g.gain.value=match?gainFor(Math.sqrt(sum/Math.max(1,n)),peak):1;src.connect(g);g.connect(ctx.destination);player=src;b.textContent='■ '+b.dataset.label;src.onended=()=>{if(player===src){player=null;b.textContent='▶ '+b.dataset.label;b.classList.remove('laboPlaying')}src.disconnect();g.disconnect()};src.start();
 }catch(e){if(token===epoch){stopAudio();alert('Lecture impossible : '+(e.message||e)+' — le fichier original reste disponible.')}}}
 async function preview(item,a){try{const blob=await a.load(item);const u=URL.createObjectURL(blob),d=node('dialog','laboDialog'),im=node('img','laboPhoto');im.src=u;im.alt=item.name;const dl=node('a',null,'Télécharger l’original');dl.href=u;dl.download=item.originalName||item.name;d.append(node('h3',null,item.name),im,row(dl,btn('Fermer',()=>d.close())));document.body.append(d);d.onclose=()=>{URL.revokeObjectURL(u);d.remove()};d.showModal()}catch(e){alert(e.message)}}
 function modal(title,build,commit){const d=node('dialog','laboDialog'),form=node('form','laboForm');d.append(form);form.append(node('h2',null,title));const read=build(form),save=btn('Enregistrer',async()=>{if(save.disabled)return;save.disabled=true;try{if(!form.reportValidity())return;await commit(read());d.close()}catch(e){alert(e.message||e)}finally{save.disabled=false}},'laboPrimary');form.append(row(btn('Annuler',()=>d.close()),save));form.onsubmit=e=>{e.preventDefault();save.click()};document.body.append(d);d.onclose=()=>d.remove();d.oncancel=e=>{if(save.disabled)e.preventDefault()};d.showModal();return d}
 function field(host,name,value='',mult=false,max=4000){const l=node('label','laboField',name),e=node(mult?'textarea':'input');e.value=value||'';e.maxLength=max;if(mult)e.rows=4;l.append(e);host.append(l);return e}
 function disclose(title,body){const d=node('details','laboDisclosure');d.append(node('summary',null,title),body);return d}
 // UI state is local; navigating does not create sync writes.
 const ui={page:'home',research:'',focus:'',last:'',archived:false};try{ui.last=localStorage.getItem('ailleurs-labo-last-v2')||''}catch{}
 let busy=false;
 function stamp(a){let max=Date.now();for(const x of a.items().filter(isRecord))max=Math.max(max,(Date.parse(x.added)||0)+1);return new Date(max).toISOString()}
 async function persist(a,events){if(busy)throw Error('Enregistrement en cours.');busy=true;try{const base=Date.parse(stamp(a));const records=events.map((p,i)=>record(p.event||p,a.id(),new Date(base+i).toISOString(),p.file));await a.keep(records);return records}finally{busy=false}}
 function chooseResearch(key){ui.page='research';ui.research=ui.last=key;ui.focus='';try{localStorage.setItem('ailleurs-labo-last-v2',key)}catch{}}
 function copyText(text,area){try{if(navigator.clipboard?.writeText)return navigator.clipboard.writeText(text).catch(()=>fallback());return Promise.resolve(fallback())}catch{return Promise.resolve(fallback())}
  function fallback(){area.focus();area.select();if(!document.execCommand?.('copy'))throw Error('Sélectionne le texte puis utilise Copier.')}
 }
 function resumeDialog(m,r){const d=node('dialog','laboDialog'),box=node('div','laboForm'),context=node('textarea','laboContext');context.value=contextFor(m,r);context.rows=12;context.readOnly=true;const status=node('small','laboMuted','Le contexte reste privé tant que tu ne le colles pas dans une conversation.');const copy=btn('Copier le contexte',async()=>{try{await copyText(context.value,context);status.textContent='Contexte copié. Colle-le dans ChatGPT.'}catch(e){status.textContent=e.message}},'laboPrimary');const chat=node('a',null,'Ouvrir ChatGPT');chat.href='https://chatgpt.com/';chat.target='_blank';chat.rel='noopener noreferrer';box.append(node('h2',null,'Reprendre dans ChatGPT'),context,status,row(copy,chat,btn('Fermer',()=>d.close())));d.append(box);document.body.append(d);d.onclose=()=>d.remove();d.showModal()}
 function importDialog(a,raw='',onSaved=()=>{},onClosed=()=>{}){
  const d=node('dialog','laboDialog'),form=node('div','laboForm'),input=node('textarea','laboContext');input.rows=9;input.placeholder='Colle ici la synthèse structurée de ChatGPT…';input.value=raw;const previewBox=node('div','laboImportPreview'),error=node('p','laboMuted'),save=btn('Intégrer la session',async()=>{
   if(!packet||save.disabled)return;save.disabled=true;try{
    const live=researchModel(a.items()),key=target.value;let r=live.researches.get(key);const targetId=r?.id||(packet.researchId&&!live.researches.has(packet.researchId)?packet.researchId:a.id());
    if(r&&live.seenSessions.has(r.id+'\u0000'+sessionKey(packet))){error.textContent='Cette session est déjà dans la recherche. Aucun doublon.';chooseResearch(r.id);await onSaved(r.id);d.close();return}
    if(key!=='new'&&!r)throw Error('La recherche a changé. Réanalyse la synthèse.');
    const events=[];if(!r){const title=newTitle.value.trim();if(!title)throw Error('Donne un titre à la recherche.');events.push({op:'research-v2',project:targetId,patch:{title,color:palette[live.researches.size%palette.length],rank:live.researches.size}})}
    events.push({op:'session-v2',project:targetId,session:packet});await persist(a,events);chooseResearch(targetId);await onSaved(targetId);d.close()
   }catch(e){error.textContent=e.message||String(e);save.disabled=false}
  },'laboPrimary');save.disabled=true;
  const target=node('select'),newTitle=node('input');newTitle.maxLength=160;newTitle.placeholder='Titre de la nouvelle recherche';const chooseLabel=node('label','laboField','Recherche de destination');chooseLabel.append(target);const newLabel=node('label','laboField','Titre');newLabel.append(newTitle);const summary=node('div','laboImportSummary');let packet=null;
  function refresh(){packet=null;previewBox.hidden=true;save.disabled=true;error.textContent='';try{
   packet=parseSessionText(input.value);const m=researchModel(a.items());target.replaceChildren();const opt=(k,v)=>{const o=node('option',null,v);o.value=k;target.append(o)};opt('new','+ Nouvelle recherche');for(const r of m.researches.values())opt(r.id,r.title+(r.archived?' (archivée)':''));
   const known=m.researches.get(packet.researchId);const matches=[...m.researches.values()].filter(r=>r.title.toLowerCase()===packet.researchTitle.toLowerCase());const prior=[...m.researches.values()].filter(r=>m.seenSessions.has(r.id+'\u0000'+sessionKey(packet)));target.value=known?known.id:prior.length===1?prior[0].id:matches.length===1?matches[0].id:'new';newTitle.value=packet.researchTitle||'';
   summary.replaceChildren(node('h3',null,packet.subject||'Session de recherche'),node('small',null,packet.date||'Date non renseignée'));
   if(packet.summary)summary.append(node('p','laboProtocol',packet.summary.slice(0,700)+(packet.summary.length>700?'…':'')));
   const labels={knowledge:'Connaissances',experiments:'Expérimentations',observations:'Observations',discoveries:'Découvertes',preferences:'Préférences',nextTrails:'Pistes',references:'Références',questions:'Questions',notes:'Notes',configurations:'Configurations proposées'};
   for(const k of Object.keys(labels))if(packet[k].length)summary.append(node('small',null,labels[k]+' · '+packet[k].length));
   previewBox.hidden=false;target.onchange=check;check();
  }catch(e){error.textContent=input.value.trim()?'Synthèse non reconnue : '+e.message:''}}
  function check(){newLabel.hidden=target.value!=='new';save.disabled=false;const m=researchModel(a.items()),r=m.researches.get(target.value);error.textContent=r&&m.seenSessions.has(r.id+'\u0000'+sessionKey(packet))?'Session déjà présente : aucun doublon ne sera créé.':r&&packet.sessionId&&r.sessions.some(s=>s.sessionId===packet.sessionId)?'Une session de même identifiant a un autre contenu. Cette version sera ajoutée sans écraser la précédente.':''}
  input.oninput=()=>{packet=null;save.disabled=true;previewBox.hidden=true;error.textContent=''};previewBox.append(chooseLabel,newLabel,summary);previewBox.hidden=true;
  const paste=btn('Coller',async()=>{try{input.value=await navigator.clipboard.readText();refresh()}catch{input.focus();error.textContent='Utilise Coller dans la zone de texte.'}});
  form.append(node('h2',null,'Importer une synthèse ChatGPT'),input,row(paste,btn('Analyser',refresh)),error,previewBox,row(btn('Annuler',()=>d.close()),save));d.append(form);document.body.append(d);d.onclose=()=>{d.remove();onClosed()};d.oncancel=e=>{if(packet&&save.disabled)e.preventDefault()};d.showModal();if(raw.trim())refresh();return d
 }
 function mount(host,a){
  if(!host||host.hidden)return;
  const sig=JSON.stringify(a.items().filter(isRecord).map(x=>[x.id,x.note,x.pending]));if(view?.host===host&&view.sig===sig&&host.childElementCount)return;
  stop();view={host,sig};host.replaceChildren();host.classList.add('laboRoot');const m=researchModel(a.items());let r=m.researches.get(ui.research);
  if(ui.page==='research'&&!r)ui.page='home';
  const refresh=()=>{view=null;mount(host,a)},nav=(page,key)=>{if(page==='research')chooseResearch(key);else{ui.page=page;ui.focus=''}refresh()},write=async(...events)=>{await persist(a,events);refresh()},safe=fn=>async()=>{try{await fn()}catch(e){alert(e.message||e)}};
  const action=(label,fn,cls)=>btn(label,safe(fn),cls);
  const title=node('h1',null,'Labo'),tabs=node('div','laboNav');for(const [key,label] of [['home','Accueil'],['researches','Mes recherches'],['discoveries','Mes découvertes'],['trails','Mes prochaines pistes'],['sound','Mon son']])tabs.append(btn(label,()=>nav(key),ui.page===key||key==='researches'&&ui.page==='research'?'laboNavActive':''));
  const head=node('div','laboV2Header');head.append(row(title,btn('Importer une synthèse',()=>importDialog(a,'',()=>refresh()),'laboPrimary')),tabs);host.append(head);
  const text=(s)=>node('p','laboProtocol',s),section=(name,...contents)=>{const box=node('section','laboSection');box.append(node('h2',null,name),...contents);return box};
  const empty=x=>node('p','laboMuted',x);
  function editResearch(existing=null){modal(existing?'Modifier la recherche':'Nouvelle recherche',f=>{const t=field(f,'Titre',existing?.title||'',false,160);t.required=true;const it=field(f,'Intention (facultative)',existing?.intent||'',true,12000);return()=>({title:t.value.trim(),intent:it.value.trim()})},async patch=>{if(!patch.title)throw Error('Un titre suffit.');const key=existing?.id||a.id();await persist(a,[{op:'research-v2',project:key,patch:{...patch,...(!existing?{color:palette[m.researches.size%palette.length],rank:m.researches.size}:{})}}]);chooseResearch(key);refresh()})}
  function researchCard(x){const card=node('div','laboResearchCard');card.style.setProperty('--laboTint',x.color);card.append(btn(x.title,()=>nav('research',x.id),'laboResearchTitle'));if(x.intent)card.append(node('p','laboExcerpt',x.intent));if(x.archived)card.append(node('small',null,'Archivée'));return card}
  function shortcut(line){const {r,entry}=line,b=btn('',()=>{chooseResearch(r.id);ui.focus=entry.id;refresh();requestAnimationFrame(()=>{const el=host.querySelector('[data-labo-entry="'+entry.id+'"]');if(el){el.open=true;for(let p=el.parentElement;p&&p!==host;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;el.scrollIntoView({block:'center'})}})},'laboShortcut');b.style.setProperty('--laboTint',r.color);b.append(node('small',null,kinds[entry.type]+' · '+r.title),node('strong',null,entry.title||entry.text||entry.url));if(entry.title&&entry.text)b.append(node('span','laboExcerpt',entry.text));return b}
  function newEntry(x,type='note',existing=null){modal(existing?'Modifier '+kinds[existing.type].toLowerCase():'Ajouter au carnet',f=>{
   const typeLabel=node('label','laboField','Type'),pick=node('select');for(const [id,label] of Object.entries(kinds)){const opt=node('option',null,label);opt.value=id;pick.append(opt)}pick.value=existing?.type||type;pick.disabled=!!existing;typeLabel.append(pick);f.append(typeLabel);
   const name=field(f,'Titre (facultatif)',existing?.title||'',false,160),body=field(f,'Texte',existing?.text||'',true,12000),link=field(f,'Lien (facultatif)',existing?.url||'',false,4096);const proposed=node('input');proposed.type='checkbox';proposed.checked=existing?.proposed===true;const label=node('label','laboMatch');label.append(proposed,document.createTextNode(' Expérimentation proposée'));f.append(label);const show=()=>label.hidden=pick.value!=='experiment';pick.onchange=show;show();
   return()=>({type:pick.value,title:name.value.trim(),text:body.value.trim(),url:link.value.trim(),proposed:proposed.checked})
  },async vals=>{const entry=normalizeEntry(vals,vals.type);if(existing){const {type,...patch}=entry;delete patch.status;await write({op:'entry-patch-v2',project:x.id,entry:existing.id,patch})}else await write({op:'entry-v2',project:x.id,entry:{...entry,id:a.id()}})})}
  const stateNames={open:'À explorer',explored:'Explorée',parked:'Mise de côté',abandoned:'Abandonnée',research:'Nouvelle recherche'};
  function trailControl(x,e){const select=node('select');select.setAttribute('aria-label','État de la piste');for(const id of ['open','explored','parked','abandoned','research']){const opt=node('option',null,id==='research'?'Transformer en recherche…':stateNames[id]);opt.value=id;select.append(opt)}select.value=e.status||'open';select.onchange=safe(async()=>{if(select.value==='research'){
    const key=a.id();await persist(a,[{op:'research-v2',project:key,patch:{title:(e.title||e.text||'Nouvelle recherche').slice(0,160),intent:e.text||'',parent:x.id,color:palette[m.researches.size%palette.length],rank:m.researches.size}},{op:'entry-patch-v2',project:x.id,entry:e.id,patch:{status:'research',linkedResearchId:key}}]);chooseResearch(key);refresh()
   }else await write({op:'entry-patch-v2',project:x.id,entry:e.id,patch:{status:select.value}})});return select}
  async function downloadMedia(file){const blob=await a.load(file),u=URL.createObjectURL(blob),l=node('a');l.href=u;l.download=file.originalName||file.name;l.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
  function mediaPanel(project,targetType,target,items){const box=node('div','laboMedia'),audio=items.filter(x=>x.media==='audio'),photos=items.filter(x=>x.media==='photo'),input=node('input');input.type='file';input.multiple=true;input.accept='audio/*,image/*,.wav,.aif,.aiff,.flac,.m4a,.mp3,.ogg,.webm,.png,.jpg,.jpeg,.webp';input.hidden=true;
   input.onchange=safe(async()=>{try{const events=[];for(const f of input.files){const mime=CarnetMedia.mime(f),type=mime.startsWith('audio/')?'audio':mime.startsWith('image/')?'photo':null;if(!type||!f.size||f.size>75*1024*1024)throw Error('Fichier non compatible ou supérieur à 75 Mo : '+f.name);events.push({event:{op:'media-v2',project,targetType,target,media:type},file:f.type===mime?f:new File([f],f.name,{type:mime,lastModified:f.lastModified})})}if(events.length)await write(...events)}finally{input.value=''}});
   box.append(input,btn('+ Prise audio / photo',()=>input.click()));
   if(audio.length){const match=node('input');match.type='checkbox';match.checked=true;const l=node('label','laboMatch');l.append(match,document.createTextNode(' Rapprocher les niveaux (RMS)'));box.append(l);const list=node('div','laboTakeGrid');audio.forEach((f,i)=>{const name=String.fromCharCode(65+i%26)+(i>=26?String(Math.floor(i/26)+1):'')+' · '+f.name,b=btn('▶ '+name,()=>b.classList.contains('laboPlaying')?stopAudio():void play(f,a,b,match.checked));b.dataset.label=name;list.append(row(b,action('Original',()=>downloadMedia(f))))});box.append(list)}
   if(photos.length){const grid=node('div','laboPhotoGrid');for(const f of photos){const b=btn('',()=>preview(f,a),'laboPhotoCard');const img=node('img');img.alt=f.name;img.loading='lazy';b.append(img,node('small',null,f.name));grid.append(b);void a.load(f).then(blob=>{if(!b.isConnected)return;const u=URL.createObjectURL(blob);urls.push(u);img.src=u}).catch(()=>{img.alt='Aperçu indisponible · '+f.name})}box.append(grid)}
   return box
  }
  function entryCard(x,e){const box=node('details','laboEntry');box.dataset.laboEntry=e.id;box.open=ui.focus===e.id;const summary=node('summary');summary.append(node('small','laboMuted',kinds[e.type]+(e.proposed?' · proposée':'')+(e.type==='trail'?' · '+stateNames[e.status||'open']:'')),node('strong',null,e.title||e.text.slice(0,100)||e.url));box.append(summary);const contents=node('div','laboEntryBody');if(e.text)contents.append(text(e.text));if(e.url){const a=node('a',null,'Ouvrir la référence');a.href=e.url;a.target='_blank';a.rel='noopener noreferrer';contents.append(a)}
   const actions=row(btn('Modifier',()=>newEntry(x,e.type,e)));if(e.type==='trail')actions.append(trailControl(x,e));if(e.linkedResearchId&&m.researches.has(e.linkedResearchId))actions.append(btn('Ouvrir la recherche',()=>nav('research',e.linkedResearchId)));contents.append(actions);
   if(e.media.length||e.type==='experiment'||e.type==='note')contents.append(mediaPanel(x.id,'entry',e.id,e.media));if(e.history?.length){const h=node('div');for(const old of e.history)h.append(node('small',null,old.added),text(Object.entries(old.patch).map(([k,v])=>k+' : '+(Array.isArray(v)?v.join(', '):v)).join('\n')));contents.append(disclose('Historique des essais précédents',h))}
   box.append(contents);return box
  }
  function sessionCard(x,s){const box=node('details','laboEntry laboSession');box.dataset.laboEntry=s.id;box.open=ui.focus===s.id;const summary=node('summary');summary.append(node('small',null,'Session · '+(s.date||s.added||'').slice(0,10)),node('strong',null,s.subject||'Synthèse'));box.append(summary);const body=node('div','laboEntryBody');if(s.summary)body.append(text(s.summary));body.append(btn('Modifier la synthèse',()=>modal('Modifier la synthèse',f=>{const subject=field(f,'Sujet',s.subject,false,160),date=field(f,'Date',s.date,false,40),summary=field(f,'Synthèse',s.summary,true,30000);return()=>({subject:subject.value.trim(),date:date.value.trim(),summary:summary.value.trim()})},patch=>write({op:'session-patch-v2',project:x.id,session:s.id,patch}))));for(const e of x.entries.values())if(e.sessionId===s.id)body.append(entryCard(x,e));for(const c of m.configs.values())if(c.project===x.id&&c.source===s.id)body.append(btn('Configuration · '+(c.title||'Sans titre'),()=>nav('sound')));box.append(body);return box}
  function researchMenu(x){const menu=node('details','laboDisclosure laboResearchMenu');menu.append(node('summary',null,'Options'));const edit=btn('Modifier le titre et l’intention',()=>editResearch(x)),dup=action('Dupliquer',async()=>{const key=a.id();await persist(a,[{op:'duplicate-v2',project:key,source:x.id,title:(x.title+' (copie)').slice(0,160)}]);chooseResearch(key);refresh()}),archive=action(x.archived?'Désarchiver':'Archiver',async()=>{await persist(a,[{op:'research-v2',project:x.id,patch:{archived:!x.archived}}]);nav('researches')});
   const color=row(...palette.map(c=>{const b=action(' ',()=>write({op:'research-v2',project:x.id,patch:{color:c}}),'laboSwatch');b.style.background=c;b.setAttribute('aria-label','Couleur '+c);return b}));
   const order=[...m.researches.values()].sort((a,b)=>a.rank-b.rank||a.id.localeCompare(b.id));const shift=delta=>async()=>{const i=order.indexOf(x),y=order[i+delta];if(!y)return;await write({op:'research-v2',project:x.id,patch:{rank:y.rank}},{op:'research-v2',project:y.id,patch:{rank:x.rank}})};
   const up=action('↑ Précédente',shift(-1)),down=action('↓ Suivante',shift(1));up.disabled=order[0]===x;down.disabled=order.at(-1)===x;menu.append(row(edit,dup,archive,up,down),color);return menu
  }
  function pathView(x){const d=node('div','laboPath'),initial=node('div','laboPathNode');initial.append(node('small',null,'Question initiale'),node('strong',null,x.title),text(x.intent||''));d.append(initial);
   const nodes=[...x.sessions.map(s=>({id:s.id,added:s.date||s.added,label:'Session',title:s.subject||'Synthèse'})),...Array.from(x.entries.values()).filter(e=>['experiment','discovery','knowledge','observation','preference','question','trail'].includes(e.type)).map(e=>({id:e.id,added:e.added,label:kinds[e.type],title:e.title||e.text,linked:e.linkedResearchId}))].sort((a,b)=>String(a.added).localeCompare(String(b.added)));
   for(const n of nodes){const b=btn('',()=>{ui.focus=n.id;refresh();requestAnimationFrame(()=>{const el=host.querySelector('[data-labo-entry="'+n.id+'"]');if(el){el.open=true;for(let p=el.parentElement;p&&p!==host;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;el.scrollIntoView({block:'center'})}})},'laboPathNode');b.append(node('small',null,n.label),node('strong','laboExcerpt',n.title));d.append(b);if(n.linked&&m.researches.has(n.linked))d.append(btn('↳ '+m.researches.get(n.linked).title,()=>nav('research',n.linked),'laboBranch'))}
   for(const child of m.researches.values())if(child.parent===x.id&&!nodes.some(n=>n.linked===child.id))d.append(btn('↳ '+child.title,()=>nav('research',child.id),'laboBranch'));return d
  }
  function editConfig(c=null,project=r?.id||m.researches.keys().next().value||seedId){modal(c?'Modifier la configuration':'Nouvelle configuration',f=>{const vals={};for(const [k,l] of [['title','Nom de la configuration'],['material','Matériel utilisé'],['placement','Placement des microphones'],['settings','Réglages'],['treatments','Traitements audio'],['notes','Mes annotations']])vals[k]=field(f,l,c?.[k]||'',k!=='title',k==='title'?160:12000);return()=>Object.fromEntries(Object.entries(vals).map(([k,v])=>[k,v.value.trim()]))},async vals=>{const cfg=normalizeConfig(vals);await write({op:'config-v2',project:c?.project||project,config:{...cfg,id:c?.id||a.id()}})})}
  function gearPanel(){const ge=node('div','laboGearGrid');function editGear(g){modal(g.name||'Nouveau matériel',f=>{const name=field(f,'Nom',g.name),details=field(f,'Caractéristiques',g.details,true,12000),notes=field(f,'Mes observations / réglages',g.notes,true,12000),url=field(f,'Lien vers le manuel',g.url);return()=>({id:g.id,name:name.value.trim(),details:details.value.trim(),notes:notes.value.trim(),url:url.value.trim()})},async gear=>{if(!gear.name)throw Error('Nom nécessaire.');await write({op:'gear',project:seedId,gear})})}
   for(const g of m.equipment.values()){const box=node('div','laboGear');box.append(node('h3',null,g.name),text(g.details));if(g.notes)box.append(text(g.notes));box.append(btn('Modifier',()=>editGear(g)));if(/^https?:\/\//i.test(g.url)){const link=node('a',null,'Manuel');link.href=g.url;link.target='_blank';link.rel='noopener noreferrer';box.append(link)}ge.append(box)}ge.append(btn('+ Matériel',()=>editGear({id:a.id(),name:'',details:'',notes:'',url:''})));return ge
  }
  const active=[...m.researches.values()].filter(x=>!x.archived).sort((a,b)=>a.rank-b.rank||a.id.localeCompare(b.id));
  const openTrails=m.trails.filter(x=>!x.r.archived&&(x.entry.status||'open')==='open'),recent=m.discoveries.filter(x=>!x.r.archived);
  if(ui.page==='home'){
   const hero=node('div','laboHomeHero'),last=active.find(x=>x.id===ui.last)||active[0];hero.append(node('h2',null,'Qu’est-ce que j’explore aujourd’hui ?'));
   if(last&&!last.archived){hero.append(node('small','laboMuted','Dernière recherche'),node('h2','laboHeroTitle',last.title));if(last.intent)hero.append(text(last.intent));hero.append(row(btn('Reprendre',()=>nav('research',last.id),'laboPrimary'),btn('Reprendre dans ChatGPT',()=>resumeDialog(m,last))))}else hero.append(btn('+ Nouvelle recherche',()=>editResearch(),'laboPrimary'));host.append(hero);
   const two=node('div','laboHomeGrid'),tr=section('Mes prochaines pistes',...(openTrails.length?openTrails.slice(0,3).map(shortcut):[empty('Pas encore de piste ouverte.')]),btn('Voir toutes les pistes',()=>nav('trails'))),di=section('Mes découvertes',...(recent.length?recent.slice(0,3).map(shortcut):[empty('Tes découvertes apparaîtront ici.')]),btn('Voir toutes les découvertes',()=>nav('discoveries')));two.append(tr,di);host.append(two,row(btn('Toutes mes recherches',()=>nav('researches')),btn('+ Nouvelle recherche',()=>editResearch()),btn('Mon son',()=>nav('sound'))));return
  }
  if(ui.page==='researches'){host.append(row(node('h2',null,'Mes recherches'),btn('+ Nouvelle recherche',()=>editResearch(),'laboPrimary')));const grid=node('div','laboResearchGrid');for(const x of active)grid.append(researchCard(x));if(!active.length)grid.append(empty('Aucune recherche active.'));host.append(grid);const archive=node('div','laboResearchGrid');for(const x of m.researches.values())if(x.archived)archive.append(researchCard(x));if(archive.children.length)host.append(disclose('Recherches archivées',archive));return}
  if(ui.page==='discoveries'){const box=section('Mes découvertes');for(const [k,label] of [['knowledge','Connaissances techniques'],['observation','Observations'],['discovery','Découvertes'],['preference','Préférences sonores']]){const results=m.discoveries.filter(x=>x.entry.type===k);if(results.length)box.append(node('h3',null,label),...results.map(shortcut))}if(!m.discoveries.length)box.append(empty('Les conclusions et observations de tes recherches se retrouveront ici.'));host.append(box);return}
  if(ui.page==='trails'){const box=section('Mes prochaines pistes');if(openTrails.length){box.append(btn('Et si j’essayais…',()=>{const line=openTrails[Math.floor(Math.random()*openTrails.length)];const d=node('dialog','laboDialog');const b=shortcut(line),go=b.onclick;b.onclick=()=>{d.close();go()};d.append(node('h2',null,'Et si j’essayais…'),b,btn('Fermer',()=>d.close()));document.body.append(d);d.onclose=()=>d.remove();d.showModal()}));for(const line of openTrails)box.append(row(shortcut(line),trailControl(line.r,line.entry)))}else box.append(empty('Aucune piste ouverte pour le moment.'));const hist=node('div','laboStack');for(const line of m.trails.filter(x=>!openTrails.includes(x)))hist.append(row(shortcut(line),trailControl(line.r,line.entry)));if(hist.children.length)box.append(disclose('Historique des pistes',hist));host.append(box);return}
  if(ui.page==='sound'){host.append(row(node('h2',null,'Mon son'),btn('+ Configuration',()=>editConfig(),'laboPrimary')));const grid=node('div','laboResearchGrid');for(const c of m.configs.values()){const card=node('section','laboSection');card.append(node('h3',null,c.title||'Configuration'));if(c.id===m.currentConfig)card.append(node('small','laboCurrent','Configuration actuelle'));if(c.source)card.append(node('small',null,'Proposition de session'));for(const [k,l] of [['material','Matériel'],['placement','Placements'],['settings','Réglages'],['treatments','Traitements'],['notes','Annotations']])if(c[k])card.append(node('small',null,l),text(c[k]));card.append(row(btn('Modifier',()=>editConfig(c)),action(c.id===m.currentConfig?'Retirer comme actuelle':'Choisir comme actuelle',()=>write({op:'current-config-v2',project:c.project,config:c.id===m.currentConfig?'':c.id}))));if(m.researches.has(c.project))card.append(btn('Recherche d’origine',()=>nav('research',c.project)));card.append(mediaPanel(c.project,'config',c.id,c.media));grid.append(card)}if(!grid.children.length)grid.append(empty('Conserve ici les configurations qui te plaisent.'));host.append(grid,disclose('Mon matériel',gearPanel()));return}
  if(ui.page==='research'&&r){
   const hero=node('section','laboResearchHero');hero.style.setProperty('--laboTint',r.color);hero.append(btn('‹ Mes recherches',()=>nav('researches'),'laboBack'),node('h2',null,r.title));if(r.intent)hero.append(text(r.intent));if(r.archived)hero.append(node('small',null,'Archivée'));hero.append(row(btn('+ Ajouter',()=>newEntry(r),'laboPrimary'),btn('Reprendre dans ChatGPT',()=>resumeDialog(m,r))));hero.append(researchMenu(r));host.append(hero);
   if(r.parent&&m.researches.has(r.parent))host.append(btn('↳ Depuis '+m.researches.get(r.parent).title,()=>nav('research',r.parent)));
   host.append(disclose('Visualiser mon cheminement',pathView(r)));
   const history=node('div','laboStack');const chronological=[...r.sessions.map(s=>({s,date:s.date||s.added})),...[...r.entries.values()].filter(e=>!e.sessionId).map(e=>({e,date:e.added}))].sort((a,b)=>String(b.date).localeCompare(String(a.date)));for(const item of chronological)history.append(item.s?sessionCard(r,item.s):entryCard(r,item.e));if(!chronological.length)history.append(empty('Une question, une idée, une prise… Commence à ton rythme.'));
   host.append(section('Carnet de recherche',history),section('Prises et photographies',mediaPanel(r.id,'research',r.id,r.media)));
   const linked=[...m.configs.values()].filter(c=>c.project===r.id);host.append(disclose('Configurations et réglages',row(...linked.map(c=>btn(c.title||'Configuration',()=>nav('sound'))),btn('+ Configuration',()=>editConfig(null,r.id)))));
  }
 }
 return {FORMAT,SESSION,marker,seed,normalizePlan,normalizeSession,parseSessionText,looksSession,sessionKey,isRecord,parse,validEvent,record,model,researchModel,contextFor,gainFor,mount,stop,importDialog};
})();
