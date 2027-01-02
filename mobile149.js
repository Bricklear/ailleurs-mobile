'use strict';
const $=id=>document.getElementById(id), uid=()=>crypto.randomUUID(), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), now=()=>new Date().toISOString();
let state={version:1,songs:[],folders:[],clips:[]}, selected=null, db, outbox=[], folder=null, head=null, tab='drafts', driveAccess='',driveExpiry=0,driveBusy=false,localQuitRequested=false,driveScript=null;
let mobileManifestReady=false,mobileReady=false,homeCapture=false;
const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.file',DRIVE_API='https://www.googleapis.com/drive/v3',DRIVE_UPLOAD='https://www.googleapis.com/upload/drive/v3';
let context,sceneNodes=[],scenePlaying=null,sceneEpoch=0,sceneBus=null,sceneLimiter=null,sceneGains=new Map(),sceneRun=null,sceneProgress='';const names=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];const TRACKS=[{"name":"TRACK RYTHM1","color":"#F66D02"},{"name":"TRACK RYTHM2","color":"#FFA529"},{"name":"TRACK BASS","color":"#B677C6"},{"name":"TRACK BACK","color":"#017DC0"},{"name":"TRACK VOX","color":"#FF39D4"},{"name":"TRACK GTR","color":"#9BC48D"}];
function normalizeGains(lib){for(const c of lib.clips||[]){if(c.gainMode!=="source"){c.gainDb=(Number(c.gainDb)||0)+(Number(c.normDb)||0);c.normDb=0;c.gainMode="source"}}return lib}
const FIRST_AUDIO_VERSION='version-01',mobileVersionViews=new Map(),mobileChordViews=new Map();
function versionIdOK(id){return typeof id==='string'&&/^[a-zA-Z0-9-]{1,128}$/.test(id)}
function normalizeAudioVersions(s){
 let changed=false;
 if(!Array.isArray(s.scenes)){s.scenes=[];changed=true}
 if(!Array.isArray(s.audioVersions)){s.audioVersions=[{id:FIRST_AUDIO_VERSION,name:'Version 01',notes:''}];changed=true}
 if(!s.audioVersions.length){s.audioVersions.push({id:FIRST_AUDIO_VERSION,name:'Version 01',notes:''});changed=true}
 const ids=new Set();
 for(const v of s.audioVersions){
  if(!versionIdOK(v.id)||ids.has(v.id))throw Error('Identifiant de version audio invalide dans '+s.name);
  ids.add(v.id);if(typeof v.name!=='string'){v.name='Version';changed=true}
  if(typeof v.notes!=='string'){v.notes='';changed=true}
 }
 for(const r of s.scenes){
  if(!versionIdOK(r.versionId)){r.versionId=s.audioVersions[0].id;changed=true}
  if(!ids.has(r.versionId)){s.audioVersions.push({id:r.versionId,name:'Version récupérée',notes:''});ids.add(r.versionId);changed=true}
 }
 return changed;
}
function versionRows(s,id){return (s.scenes||[]).filter(r=>(r.versionId||FIRST_AUDIO_VERSION)===(id||FIRST_AUDIO_VERSION))}
function normalizeGrid(lib){let changed=false;const set=(o,k,v)=>{if(o[k]!==v){o[k]=v;changed=true}};for(const s of lib.songs||[]){if(isIdea(s,lib))continue;if(normalizeAudioVersions(s))changed=true;for(const v of s.audioVersions){const rows=versionRows(s,v.id);let number=0;for(let i=0;i<rows.length;i++){const r=rows[i];let role=r.role;if(role===undefined)role=/^intro$/i.test(r.name)?'intro':/^outro$/i.test(r.name)?'outro':'part';if((role==='intro'&&i!==0)||(role==='outro'&&i!==rows.length-1)||!['intro','outro','part'].includes(role))role='part';set(r,'role',role);set(r,'name',role==='intro'?'Intro':role==='outro'?'Outro':'Partie '+(++number));for(const c of lib.clips.filter(c=>c.song===s.id&&c.scene===r.id&&Number.isInteger(c.slot)&&c.slot>=0&&c.slot<TRACKS.length)){if(!c.originalName)set(c,'originalName',c.blob?.name||c.name);set(c,'name',TRACKS[c.slot].name+'_'+r.name);set(c,'color',TRACKS[c.slot].color);if(c.category!==undefined){delete c.category;changed=true}}}}}return changed}

const sceneSlots=TRACKS.length,clipLevel=c=>Math.pow(10,Math.max(-120,Math.min(120,(Number(c?.normDb)||0)+(Number(c?.gainDb)||0)))/20);
const status=x=>$('status').textContent=x,song=()=>state.songs.find(s=>s.id===selected);function save(){/* changes from playback stay local in memory, never upload a snapshot */}function stop(){stopNavPreview();for(const a of document.querySelectorAll('#drafts audio'))a.pause()}
function button(text,fn){let b=document.createElement('button');b.textContent=text;b.onclick=fn;return b}function elem(tag,text,cls){let e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function open(){return new Promise((ok,no)=>{let r=indexedDB.open('ailleurs-mobile-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('data');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}function read(k){return new Promise((ok,no)=>{let r=db.transaction('data').objectStore('data').get(k);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}function write(k,v){return new Promise((ok,no)=>{let t=db.transaction('data','readwrite');t.objectStore('data').put(v,k);t.oncomplete=ok;t.onerror=t.onabort=()=>no(t.error||Error('Stockage impossible'))})}
const ATELIER='atelier-ideas',CAPTURES='atelier-captures';let expandedFolders=new Set();try{const v=JSON.parse(localStorage.getItem('ailleurs-mobile-folders')||'[]');if(Array.isArray(v))expandedFolders=new Set(v.filter(x=>typeof x==='string'))}catch{}function saveFolders(){try{localStorage.setItem('ailleurs-mobile-folders',JSON.stringify([...expandedFolders]))}catch{}}
function isIdeaFolder(id,lib=state){const seen=new Set();while(id&&!seen.has(id)){if(id===ATELIER)return true;seen.add(id);id=lib.folders.find(f=>f.id===id)?.parent||null}return false}
function isIdea(s,lib=state){return !!s&&isIdeaFolder(s.folder,lib)&&s.atelierSong!==true&&!s.audioVersions?.length&&!s.scenes?.length}
function isAtelierSong(s){return !!s&&isIdeaFolder(s.folder)&&!isIdea(s)}
function allowedTabs(s){return !s?['drafts']:isIdea(s)?['drafts','notes','chords']:['dashboard','lyrics','chords','narrative','scenes','drafts','notes']}
function setTab(t){const allowed=allowedTabs(song()),before=tab;tab=allowed.includes(t)?t:allowed[0];for(let id of ['dashboard','scenes','lyrics','chords','drafts','notes','narrative'])if($(id))$(id).hidden=id!==tab;const nav=$('tabs');for(let b of nav.children){b.hidden=!allowed.includes(b.dataset.tab);b.classList.toggle('active',b.dataset.tab===tab);b.setAttribute('aria-pressed',String(b.dataset.tab===tab));b.style.order=String(allowed.indexOf(b.dataset.tab))}nav.hidden=!song();window.MobileSongSheet?.tabChanged(tab,before,song());if(tab==='narrative')window.MobileNarrative?.onTabShown?.()}
function choose(id){stop();stopScene();if(selected!==id&&id!==null)mobileVersionViews.delete(id);if(selected!==id&&id!==null)mobileChordViews.delete(id);selected=id;document.body.classList.add('songOpen');tab=allowedTabs(song())[0];render()}
function showMobileHome(){if($('recordDialog').open)return;stop();stopScene();selected=null;tab='drafts';document.body.classList.remove('songOpen');render();window.scrollTo(0,0)}
function openHomeCapture(){if(!mobileReady||driveBusy||$('recordDialog').open){status(driveBusy?'Attends la fin de la synchronisation.':'Enregistreur indisponible pour le moment.');return}openRecord(true)}
const IDEA_CATEGORIES=[["inspiration-rhythm","Inspiration Rythme"],["inspiration-cover","Inspiration Cover"],["inspiration-sounds","Inspiration Sons"],["guitar-chords","Accords Guitare"],["guitar-riff","Riff Guitare"],["piano-chords","Accords Piano"],["piano-riff","Riff Piano"],["background","Background"],["guitar-voice","Guitare + Voix"],["piano-voice","Piano + Voix"],["voice-melody","Mélodie Voix"]];
let ideaFilter='',navPreview=null,navPreviewGain=null,navPreviewId=null,navPreviewEpoch=0;
function primaryIdea(s){let all=state.clips.filter(c=>c.song===s.id&&!c.scene);return all.find(c=>c.id===s.ideaClipId)||all[0]||null}
function ideaMatches(s,q,filter){return (!isIdea(s)||!filter||s.ideaCategory===filter)&&(!q||s.name.toLocaleLowerCase().includes(q))}
function refreshNavPreview(){for(let b of document.querySelectorAll('.ideaPreview')){let active=b.dataset.clip===navPreviewId;b.textContent=active?'■':'▶';b.setAttribute('aria-label',active?'Arrêter l’idée':'Écouter l’idée')}}
function stopNavPreview(){navPreviewEpoch++;let src=navPreview;navPreview=null;navPreviewId=null;if(src){try{src.stop()}catch{}try{src.disconnect()}catch{}}if(navPreviewGain){try{navPreviewGain.disconnect()}catch{}navPreviewGain=null}refreshNavPreview()}
async function playNavIdea(c){if(navPreviewId===c.id){stopNavPreview();return}stop();stopScene();let epoch=navPreviewEpoch;try{let ctx=audioCtx();await ctx.resume();let b=await decode(c.blob);if(epoch!==navPreviewEpoch)return;let a=Math.max(0,c.cropStart),z=Math.min(b.duration,c.cropEnd);if(z<=a)return;let src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=b;g.gain.value=c.mute?0:userLevel(c);src.connect(g);g.connect(ctx.destination);navPreview=src;navPreviewGain=g;navPreviewId=c.id;src.onended=()=>{if(navPreview===src)stopNavPreview()};src.start(0,a,z-a);refreshNavPreview()}catch(e){if(epoch===navPreviewEpoch){stopNavPreview();status('Lecture impossible : '+e.message)}}}
function looseCaptureCount(){return state.clips.filter(c=>!c.song&&!c.scene).length+outbox.filter(c=>!c.song&&!state.clips.some(x=>x.id===c.id)&&!(state.mobileReceipts||[]).includes(c.id)).length}
function looseCaptureButton(){const b=button('Enregistrements libres · '+looseCaptureCount(),()=>choose(null));b.className='sheetLink';return b}
function renderNav(){const el=$('songs'),q=$('search').value.trim().toLocaleLowerCase(),folders=state.folders,known=new Set(folders.map(f=>f.id)),visited=new Set(),shown=new Set();el.replaceChildren();
const parent=x=>x&&(x===ATELIER||known.has(x))?x:null;
function matches(s){return ideaMatches(s,q,ideaFilter)}
function sheet(s,host){shown.add(s.id);const b=button(s.name,()=>choose(s.id));b.className='sheetLink';if(/^#[0-9a-f]{6}$/i.test(s.color))b.style.color=s.color;b.classList.toggle('active',s.id===selected);if(isAtelierSong(s)){const mark=elem('span','♪','atelierSongMark');mark.setAttribute('aria-hidden','true');b.prepend(mark,document.createTextNode(' '));b.setAttribute('aria-label',s.name+' — chanson en cours')}if(isIdea(s)){let match=String(s.name||'').match(/^(.*?)(?:\s+)(\d{3,})$/);if(match){let label=elem('span',match[1],'ideaNavLabel'),number=elem('span',match[2],'ideaNavNumber');b.classList.add('numberedIdea');b.replaceChildren(label,document.createTextNode(' '),number);b.title=s.name;b.setAttribute('aria-label',s.name)}let c=primaryIdea(s);if(c){let row=elem('div',undefined,'ideaNavRow'),p=button('▶',()=>playNavIdea(c));p.className='ideaPreview';p.dataset.clip=c.id;p.setAttribute('aria-label','Écouter l’idée');row.append(p,b);host.append(row);return}}host.append(b)}
function heading(name){el.append(elem('h3',name,'libraryHeading'))}
function children(id,idea,host,trail=new Set()){if(trail.has(id))return;let next=new Set(trail);next.add(id);for(const s of state.songs.filter(s=>parent(s.folder)===id&&isIdeaFolder(s.folder)===idea&&matches(s)))sheet(s,host);for(const f of folders.filter(x=>x.id!==ATELIER&&parent(x.parent)===id&&isIdeaFolder(x.id)===idea)){if(visited.has(f.id))continue;visited.add(f.id);let body=elem('div',undefined,'folderBody');children(f.id,idea,body,next);if(f.id===CAPTURES&&!ideaFilter&&(!q||'captures enregistrements libres'.includes(q)))body.append(looseCaptureButton());if((q||idea&&ideaFilter)&&!body.childElementCount&&!q)continue;if(q&&!body.childElementCount&&!f.name.toLocaleLowerCase().includes(q))continue;let wrap=elem('div',undefined,'libraryFolder'),open=!!q||!!(idea&&ideaFilter)||expandedFolders.has(f.id);let b=button('',()=>{if(expandedFolders.has(f.id))expandedFolders.delete(f.id);else expandedFolders.add(f.id);saveFolders();renderNav()});b.className='folderToggle';b.setAttribute('aria-expanded',String(open));let arrow=elem('span',undefined,'folderChevron');arrow.setAttribute('aria-hidden','true');b.append(arrow,elem('span',f.id===CAPTURES?'CAPTURES · '+(state.songs.filter(s=>s.folder===CAPTURES).length+looseCaptureCount()):f.name));body.hidden=!open;wrap.append(b,body);host.append(wrap)}}
heading('Bibliothèque');children(null,false,el);for(const s of state.songs.filter(s=>!isIdeaFolder(s.folder)&&!shown.has(s.id)&&matches(s)))sheet(s,el);heading('Atelier');let filter=elem('select',undefined,'ideaFilter');filter.setAttribute('aria-label','Filtrer par catégorie');filter.append(new Option('Toutes les catégories',''),...IDEA_CATEGORIES.map(([id,n])=>new Option(n,id)));filter.value=ideaFilter;filter.onchange=()=>{ideaFilter=filter.value;renderNav()};el.append(filter);if(!known.has(CAPTURES)&&!ideaFilter&&(!q||('captures idées non classées').includes(q))){let b=button('CAPTURES · '+(state.clips.filter(c=>!c.song&&!c.scene).length+outbox.filter(c=>!c.song&&!state.clips.some(x=>x.id===c.id)&&!(state.mobileReceipts||[]).includes(c.id)).length),()=>choose(null));b.className='sheetLink';b.classList.toggle('active',selected===null);el.append(b)}children(ATELIER,true,el);for(const s of state.songs.filter(s=>isIdeaFolder(s.folder)&&!shown.has(s.id)&&matches(s)))sheet(s,el);refreshNavPreview()}
// Capodastre: positions and manually chosen labels remain relative to fret zero.
function capoValue(s,p=null){const n=p&&Number.isInteger(p.capo)&&p.capo>=0&&p.capo<=12?p.capo:s?.capo;return Number.isInteger(n)&&n>=0&&n<=12?n:0}
function capoContext(s,p){return p?{...s,capo:capoValue(s,p)}:s}
function capoTranspose(label,n,kind='chord'){
 const raw=String(label||'').trim();if(!raw||!n)return raw;
 const roots={C:0,D:2,E:4,F:5,G:7,A:9,B:11,DO:0,RE:2,RÉ:2,MI:4,FA:5,SOL:7,LA:9,SI:11};
 const sharp=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'],flat=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
 const solSharp=['Do','Do#','Ré','Ré#','Mi','Fa','Fa#','Sol','Sol#','La','La#','Si'],solFlat=['Do','Réb','Ré','Mib','Mi','Fa','Solb','Sol','Lab','La','Sib','Si'];
 function parse(t){return t.match(/^(Sol|Do|Ré|Re|Mi|Fa|La|Si|[A-G])([#♯b♭]?)(.*)$/i)}
 function shift(m,preferFlat){const k=m[1].toUpperCase(),a=m[2],i=(roots[k]+(a==='#'||a==='♯'?1:a==='b'||a==='♭'?-1:0)+n+12)%12;const french=k.length>1;const explicitSharp=a==='#'||a==='♯';const useFlat=preferFlat||(!explicitSharp&&[1,3,8,10].includes(i));return (french?(useFlat?solFlat:solSharp):(useFlat?flat:sharp))[i]}
 const m=parse(raw);if(!m)return null;
 const suffix=m[3],valid=kind==='key'?/^(?:\s*(?:majeur|mineur|major|minor|maj|min|m|M))?$/i:/^(?:$|\s*\(\?\)$|(?:m|M|maj|min|dim|aug|sus|add|[0-9+°øΔ-])[^/]*(?:\/[0-9]+)?(?:\/(?:[A-G]|Do|Ré|Re|Mi|Fa|Sol|La|Si)[#♯b♭]?)?$|\/(?:[A-G]|Do|Ré|Re|Mi|Fa|Sol|La|Si)[#♯b♭]?$)/i;
 if(!valid.test(suffix))return null;
 const preferFlat=/[b♭]/.test(m[2])||(!/[#♯]/.test(m[2])&&[1,3,8,10].includes((roots[m[1].toUpperCase()]+n)%12));
 return shift(m,preferFlat)+suffix.replace(/\/(Sol|Do|Ré|Re|Mi|Fa|La|Si|[A-G])([#♯b♭]?)$/i,(_,r,a)=>'/'+shift([null,r,a],preferFlat));
}
function capoKey(s){const k=String(s?.key||'').trim(),n=capoValue(s);return k?(capoTranspose(k,n,'key')??'Tonalité non reconnue'):'Non renseignée'}
function capoChordText(label,s){return capoTranspose(label,capoValue(s))??(label+' (nom non transposé)')}
function songLevel(s){let n=Number(s?.globalGainDb);return 10**((Number.isFinite(n)?Math.max(-120,Math.min(60,n)):0)/20)}
function mobilePhoto(s){const imgs=(s?.images||[]).filter(im=>(typeof im.data==='string'&&/^data:image\/(png|jpeg|webp|gif);base64,/.test(im.data))||(mobileAssetOK(im.asset)&&/^image\/(png|jpeg|webp|gif)$/.test(im.asset.type)));return imgs.find(im=>im.id===s.coverImageId)||imgs[imgs.length-1]||null}
let tintRun=0;async function mobileTint(s,im){const n=++tintRun,article=document.querySelector('article');article.style.removeProperty('--song-surround');if(!s||!im||isIdea(s))return;try{const image=new Image();image.src=im.data;await image.decode();const c=document.createElement('canvas');c.width=c.height=40;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,40,40);const a=ctx.getImageData(0,0,40,40).data,bins=new Map();for(let i=0;i<a.length;i+=4){if(a[i+3]<128)continue;let r=a[i],g=a[i+1],b=a[i+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;if(hi<35||lo>230||d<13)continue;let k=[r,g,b].map(v=>Math.floor(v/48)).join(','),v=bins.get(k)||[0,0,0,0],w=.5+d/255;v[0]+=w;v[1]+=r*w;v[2]+=g*w;v[3]+=b*w;bins.set(k,v)}const v=[...bins.values()].sort((a,b)=>b[0]-a[0])[0],col=v?v.slice(1).map(x=>Math.round(x/v[0])):[126,144,148];const amount=typeof s.photoTint==='number'&&Number.isFinite(s.photoTint)?s.photoTint:75;if(n===tintRun&&song()===s)article.style.setProperty('--song-surround',Artistic.photoSurroundColor(col,amount))}catch{}}
function mobileLinks(host,s){const links=(s?.links||[]).filter(x=>x&&typeof x.url==='string');for(const item of links){try{const u=new URL(item.url);if(!['http:','https:'].includes(u.protocol))continue;const a=elem('a',item.title||u.hostname,'mobileExternalLink');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';host.append(a)}catch{}}}

const TEXT_FIELDS={lyrics:'Paroles',lyricsRight:'Paroles — suite',notes:'Annotations'};
function versionTextTarget(s,field){return typeof field==='string'&&field.startsWith('versionNotes-')?s.audioVersions?.find(v=>v.id===field.slice(13)):null}
function textLabel(s,field){const v=versionTextTarget(s,field);return v?'Annotations · '+v.name:TEXT_FIELDS[field]}
function storedText(s,field){const v=versionTextTarget(s,field);return String(v?v.notes:s[field]??'')}
let textOutbox=[],textEdit=null,textSaving=false;
const textReceipts=()=>new Set(Array.isArray(state.mobileTextReceipts)?state.mobileTextReceipts:[]);
function pendingText(){const done=textReceipts();return textOutbox.filter(p=>!done.has(p.id))}
function lastText(s,field){return pendingText().filter(p=>p.song===s.id&&p.field===field).at(-1)}
function visibleText(s,field){return lastText(s,field)?.text??storedText(s,field)}
function visibleRepeats(s,field){const side=field==='lyrics'?'left':'right';let raw=storedText(s,field),ranges=LyricRepeat.get(s,side,TextStyle.plain(raw));for(const p of pendingText().filter(p=>p.song===s.id&&p.field===field)){ranges=LyricRepeat.valid(p.repeatNext,LyricRepeat.lines(TextStyle.plain(p.text)).length)?p.repeatNext:LyricRepeat.remap(ranges,TextStyle.plain(raw),TextStyle.plain(p.text),p.lineOrder);raw=p.text}return ranges.map(r=>({...r}))}
function textEditorOpen(){return !!$('textDialog')?.open}
function textPanel(s,field){
 const box=elem('div',undefined,'mobileTextPanel'),top=elem('div',undefined,'mobileTextHead'),pending=lastText(s,field);
 const b=button('Modifier',()=>openTextEditor(s,field));b.setAttribute('aria-label','Modifier '+TEXT_FIELDS[field]);
 top.append(elem('strong',TEXT_FIELDS[field]),b);box.append(top);
 if(pending)box.append(elem('small',pending.sent?'Envoyé · en attente du Mac':'Enregistré sur le téléphone · à envoyer','mobileTextPending'));
 const pre=elem('pre');TextStyle.fill(pre,visibleText(s,field));box.append(pre);
 if(field==='lyrics'||field==='lyricsRight'){RhymeUI.mount(top,[pre]);const r=RepeatUI.attach(pre,{getRaw:()=>visibleText(s,field),getRanges:()=>visibleRepeats(s,field)});const side=field==='lyrics'?'left':'right';LyricSequenceUI.attach(pre,{getRaw:()=>visibleText(s,field),getItems:()=>LyricSequences.view(s,side,LyricSequences.align(s.narrative?.lineRefs?.[side]||[],LyricRepeat.rows(TextStyle.plain(visibleText(s,field))).map(r=>r.text))),visible:()=>!mobileVisualHidden(s,'sequences'),editable:false,repeatRail:r.rail})}
 return box;
}
function mobileWritingSize(){
 const d=$('textDialog'),v=window.visualViewport;
 if(!d?.open||!d.classList.contains('mobile-writing'))return;
 if(v&&v.height>0)d.style.setProperty('--writing-height',Math.round(v.height)+'px');else d.style.removeProperty('--writing-height');
}
function setMobileWritingMode(expanded){
 const d=$('textDialog'),b=$('mobileWritingToggle');
 if(!d||!b)return;
 d.classList.toggle('mobile-writing',!!expanded);b.textContent=expanded?'Réduire':'Agrandir';b.setAttribute('aria-expanded',String(!!expanded));
 if(expanded)mobileWritingSize();else d.style.removeProperty('--writing-height');
}
function openTextEditor(s,field){
 if(!mobileReady||driveBusy||driveAuthBusy||$('recordDialog').open||textEditorOpen()){status('Attends la fin de la synchronisation.');return}
 if(!folder||!textLabel(s,field)||song()?.id!==s.id){status('Synchronise d’abord la bibliothèque Google Drive.');return}
 const p=lastText(s,field);textEdit={song:s.id,field,base:visibleText(s,field),after:p?.id||null,folder};
 $('textTitle').textContent=textLabel(s,field)+' · '+s.name;$('textValue').value=textEdit.base;$('textMessage').textContent='';const isLyrics=field==='lyrics'||field==='lyricsRight';$('mobileWritingToggle').hidden=!isLyrics;$('textDialog').classList.toggle('lyric-writing',isLyrics);if(isLyrics){textEdit.repeatBase=visibleRepeats(s,field);textEdit.repeatWorking=textEdit.repeatBase.map(r=>({...r}));textEdit.repeatRaw=textEdit.base}mobileRhyme.reset(isLyrics);mobileRepeatTools.reset(isLyrics);setMobileWritingMode(isLyrics);$('textDialog').showModal();mobileWritingSize();$('textValue').focus();
}
function cancelTextEditor(){
 if(textSaving||!textEdit)return;
 if(($('textValue').value!==textEdit.base||textEdit.repeatDirty)&&!confirm('Fermer sans conserver les modifications ?'))return;
 textEdit=null;$('textDialog').close();
}
async function keepTextEditor(){
 if(textSaving||!textEdit)return;
 let v=$('textValue').value;if(v===textEdit.base&&!textEdit.lineOrder&&!textEdit.repeatDirty){textEdit=null;$('textDialog').close();return}
 if(v.length>200000){$('textMessage').textContent='Texte trop long (200 000 caractères maximum).';return}
 textSaving=true;$('textKeep').disabled=true;$('textCancel').disabled=true;
 try{
  const p={format:'ailleurs-mobile-text-v1',id:uid(),song:textEdit.song,field:textEdit.field,base:textEdit.base,text:v,after:textEdit.after,created:now(),folder:textEdit.folder,sent:false};
  if(textEdit.lineOrder&&LyricMargin.validOrder(textEdit.base,v,textEdit.lineOrder))p.lineOrder=textEdit.lineOrder;
  if(textEdit.repeatDirty){p.format='ailleurs-mobile-text-repeat-v1';p.repeatBase=textEdit.repeatBase;p.repeatNext=LyricRepeat.remap(textEdit.repeatWorking,TextStyle.plain(textEdit.repeatRaw),TextStyle.plain(v));}
  const next=[...textOutbox,p];await write('text-outbox-v1',next);textOutbox=next;textEdit=null;$('textDialog').close();render();status('Texte enregistré sur le téléphone · à synchroniser');if(driveSession||driveAccess)void autoDrive();
 }catch(e){$('textMessage').textContent='Enregistrement impossible : '+(e?.message||String(e))}
 finally{textSaving=false;$('textKeep').disabled=false;$('textCancel').disabled=false}
}
async function sendMobileText(f){
 const pending=pendingText().filter(p=>!p.sent);if(!pending.length)return;
 const files=await driveList(`trashed = false and '${f}' in parents and appProperties has { key='songbook' and value='mobile-text-v1' }`);
 for(const p of pending){
  if(p.folder!==f)throw Error('Modification texte liée à un autre compte.');
  const {folder:ignored,sent,...proposal}=p;const blob=new Blob([JSON.stringify(proposal)],{type:'application/json'}),hash=await assetHash(blob);
  const existing=files.filter(x=>x.appProperties?.editId===p.id);
  if(existing.some(x=>x.appProperties.sha256!==hash))throw Error('Conflit de fichier texte : aucune écriture.');
  if(!existing.length)await driveUploadBlob(f,blob,'TEXT_'+p.id+'.json',{songbook:'mobile-text-v1',editId:p.id,songId:p.song,sha256:hash});
  const next=textOutbox.map(x=>x.id===p.id?{...x,sent:true}:x);await write('text-outbox-v1',next);textOutbox=next;
 }
}
const mobileStyledEditor=TextStyle.editorFrom($('textValue'),'');
const mobileWritingTools=TextStyle.toolbar(mobileStyledEditor),mobileWritingToggle=button('Agrandir',()=>setMobileWritingMode(!$('textDialog').classList.contains('mobile-writing')));
mobileWritingToggle.id='mobileWritingToggle';mobileWritingToggle.type='button';mobileWritingToggle.hidden=true;mobileWritingToggle.setAttribute('aria-expanded','false');
mobileWritingTools.prepend(mobileWritingToggle);mobileStyledEditor.before(mobileWritingTools);
const mobileRhyme=RhymeUI.mount(mobileWritingTools,[mobileStyledEditor]);
const mobileRepeatEntry=RepeatUI.attach(mobileStyledEditor,{getRaw:()=>mobileStyledEditor.value,getRanges:()=>textEdit?.repeatWorking||[],onChange:rs=>{if(textEdit?.repeatWorking){textEdit.repeatWorking=rs;textEdit.repeatDirty=true}}});
const mobileRepeatTools=RepeatUI.toolbar(mobileWritingTools,[mobileRepeatEntry]);mobileRhyme.reset(false);mobileRepeatTools.reset(false);
mobileStyledEditor.addEventListener('input',()=>{if(textEdit?.repeatWorking){const next=mobileStyledEditor.value;textEdit.repeatWorking=LyricRepeat.remap(textEdit.repeatWorking,TextStyle.plain(textEdit.repeatRaw),TextStyle.plain(next));textEdit.repeatRaw=next;RepeatUI.refresh()}});

window.visualViewport?.addEventListener('resize',mobileWritingSize);window.addEventListener('resize',mobileWritingSize);
$('textDialog').addEventListener('close',()=>{if(!$('textDialog').open){setMobileWritingMode(false);$('textDialog').classList.remove('lyric-writing');mobileRhyme.reset(false);mobileRepeatTools.reset(false)}});
$('textKeep').onclick=keepTextEditor;$('textCancel').onclick=cancelTextEditor;$('textDialog').oncancel=e=>{e.preventDefault();cancelTextEditor()};

function mobileVisualHidden(s,type){try{return localStorage.getItem('ailleurs-lyric-'+type+'-'+s.id)==='1'}catch{return false}}
function mobileVisualToggle(s,type){try{localStorage.setItem('ailleurs-lyric-'+type+'-'+s.id,mobileVisualHidden(s,type)?'0':'1')}catch{}}
let mobileWatermarkLoading=false;
function mobileWatermarkSettings(s){return LyricWatermark.normalize(lastText(s,'lyric-watermark')?.next??s.lyricWatermark)}
async function editMobileWatermark(s,im,host){
 if(!mobileReady||!folder||driveAuthBusy||textEditorOpen()||mobileWatermarkLoading||LyricWatermark.editing()){status('Attends la fin de l’ouverture de la bibliothèque.');return}
 mobileWatermarkLoading=true;
 let changed=false;
 try{
  const ownerId=s.id,photoId=im.id,crop=PhotoCrop.normalize(im.photoCrop),account=folder;
  const photo=elem('img',undefined,'lyricWatermarkImage');photo.alt='';
  const data=im.data||await blob64(await mobileMedia({mobileRef:true,asset:im.asset}));
  const current=song(),main=mobilePhoto(current);
  if(current?.id!==ownerId||main?.id!==photoId||!PhotoCrop.same(main.photoCrop,crop)||folder!==account)throw Error('La chanson ou la photo a changé. Rouvre le filigrane.');
  photo.src=data;
  const base=mobileWatermarkSettings(current);
  const columns=[TextStyle.plain(visibleText(current,'lyrics')),TextStyle.plain(visibleText(current,'lyricsRight'))].filter(Boolean);
  const next=await LyricWatermark.dialog({image:photo,crop,settings:base,ratio:host.clientWidth/host.clientHeight,columns:[columns.join('\n\n')],commit:async(next,notify)=>{
   if(LyricWatermark.equal(base,next))return;
   await LyricWatermark.waitForIdle(()=>driveBusy||driveAuthBusy,notify);
   const target=song(),cover=mobilePhoto(target);
   if(target?.id!==ownerId||cover?.id!==photoId||!PhotoCrop.same(cover.photoCrop,crop)||folder!==account||!LyricWatermark.equal(mobileWatermarkSettings(target),base))throw Error('La chanson ou ses réglages ont changé. Rouvre le filigrane.');
   const last=lastText(target,'lyric-watermark');
   const proposal={format:'ailleurs-mobile-watermark-v1',id:uid(),song:ownerId,field:'lyric-watermark',base,next,after:last?.id||null,created:now(),folder:account,sent:false};
   const queued=[...textOutbox,proposal];await write('text-outbox-v1',queued);textOutbox=queued;changed=true;
  }});
  if(next&&song()?.id===ownerId){try{localStorage.setItem('ailleurs-lyric-photo-'+ownerId,'0')}catch{}render();status('Filigrane enregistré sur le téléphone'+(changed?' · à synchroniser avec le Mac':''))}
 }catch(e){status(e?.message||String(e));alert(e?.message||String(e))}
 finally{mobileWatermarkLoading=false;if(changed&&(driveSession||driveAccess))void autoDrive()}
}
function mobileLyricVisuals(s,im){const host=$('lyrics'),tools=elem('div',undefined,'mobileLyricTools'),seq=button(mobileVisualHidden(s,'sequences')?'Afficher les repères':'Masquer les repères',()=>{mobileVisualToggle(s,'sequences');seq.textContent=mobileVisualHidden(s,'sequences')?'Afficher les repères':'Masquer les repères';LyricSequenceUI.refresh()});if(LyricSequences.get(s).length)tools.append(seq);if(tools.children.length||im)host.prepend(tools);if(!im)return;const layer=elem('div',undefined,'lyricWatermark');layer.setAttribute('aria-hidden','true');layer.hidden=mobileVisualHidden(s,'photo');host.prepend(layer);const images=elem('details',undefined,'mobileLyricImages'),summary=elem('summary','Images ▾'),actions=elem('div',undefined,'mobileLyricImageActions');const b=button(layer.hidden?'Afficher la photo':'Masquer la photo',()=>{mobileVisualToggle(s,'photo');layer.hidden=mobileVisualHidden(s,'photo');b.textContent=layer.hidden?'Afficher la photo':'Masquer la photo';images.open=false});const gallery=button('Galerie',()=>{images.open=false;window.MobilePhotoTransfer?.open(s)});actions.append(gallery,button('Filigrane…',()=>{images.open=false;void editMobileWatermark(s,im,host)}),b);images.append(summary,actions);tools.append(images);const photo=elem('img',undefined,'lyricWatermarkImage');photo.alt='';LyricWatermark.mount(layer,photo,im.photoCrop,mobileWatermarkSettings(s));if(im.data)photo.src=im.data;else void(async()=>{try{const blob=await mobileMedia({mobileRef:true,asset:im.asset}),data=await blob64(blob);if(photo.isConnected&&song()===s){photo.src=data;mobileTint(s,{...im,data})}}catch(e){if(photo.isConnected)photo.alt=''}})()}
function render(){normalizeGains(state);normalizeGrid(state);renderNav();let s=song();$('details').replaceChildren(elem('h1',s?.name||'Captures'),elem('p',s?[s.bpm?s.bpm+' BPM':'',s.key?capoKey(s):''].filter(Boolean).join(' · '):'Enregistre une idée, puis retrouve-la sur ton Mac.'));if(window.Artistic&&s)$('details').style.setProperty('--song-emotion-color',Artistic.songColor(state,s));else $('details').style.removeProperty('--song-emotion-color');if(s&&capoValue(s)>0)$('details').append(elem('span','Capo '+capoValue(s),'mobileCapoActive'),elem('small','Doigtés relatifs','mobileCapoHint'));const oldWatermark=$('lyrics').querySelector('.lyricWatermark');if(oldWatermark)LyricWatermark.dispose(oldWatermark);$('lyrics').replaceChildren();$('notes').replaceChildren();if(isAtelierSong(s))$('details').append(elem('small','Chanson en cours · Atelier','atelierSongStatus'));if(s){const suggestion=MusicTools.analyze(window.SequenceVariants?{...s,parts:s.parts.map(window.SequenceVariants.primary)}:s,chordName);if(suggestion){const keyHint=elem('small','Tonalité suggérée : '+suggestion.display+' ('+suggestion.confidence+')','mobileKeyHint');keyHint.title=suggestion.reason+' Essaie de terminer sur '+suggestion.tonicChord+'.';$('details').append(keyHint)}}const im=mobilePhoto(s);mobileTint(s,im?.data?im:null);if(s){if(!isIdea(s)){$('lyrics').append(textPanel(s,'lyrics'),textPanel(s,'lyricsRight'));mobileLyricVisuals(s,im)}$('notes').append(textPanel(s,'notes'));mobileLinks($('notes'),s)}renderChordSequences(s);if(s&&!isIdea(s))renderScenes();else $('scenes').replaceChildren();renderDrafts();window.MobileNarrative?.render(s);window.MobileSongSheet?.render(s,isIdea(s),state);setTab(tab)}
let mobileSequenceDialogOpen=false;
function mobileSequenceView(s){
 const V=window.SequenceVariants;if(!V)return s;const pending=pendingText().filter(p=>p.song===s.id&&p.format==='ailleurs-mobile-sequence-v1');
 if(!pending.length)return s;
 const copy={...s,parts:structuredClone(s.parts||[])};
 for(const p of pending){try{p.field==='sequence-duplicate'?V.applyDuplicate(copy,p.text,p.dest,V.operationIds(p.id)):V.applyImport(copy,p.text,p.dest,V.operationIds(p.id),MusicTools,window.Artistic?.defaultPartColor)}catch(e){console.warn('Import séquence en attente',e.message)}}
 return copy;
}
function mobileImportSequence(s){
 if(mobileSequenceDialogOpen||!window.SequenceVariants)return;
 if(!folder||!mobileReady){status('Connecte d’abord la bibliothèque Google Drive pour enregistrer l’import.');return}
 const V=window.SequenceVariants,dialog=elem('dialog',undefined,'mobileSequenceImport'),head=elem('h2','Importer une séquence'),help=elem('p','Choisis un fichier .ailleurs-sequence ou colle le contenu JSON depuis ChatGPT.');
 const select=elem('select');select.setAttribute('aria-label','Destination');const option=elem('option','Nouvelle séquence');option.value='';select.append(option);
 for(const p of s.parts||[]){const o=elem('option',p.name+' · ajouter des variantes');o.value=p.id;select.append(o)}
 const file=elem('input');file.type='file';file.accept='.ailleurs-sequence,.json,application/json';const input=elem('textarea');input.rows=7;input.placeholder='Coller le contenu de la séquence';input.setAttribute('aria-label','Contenu de la séquence');
 const message=elem('p','Les accords existants seront conservés.','muted');message.setAttribute('role','status');
 const buttons=elem('div',undefined,'controls'),cancel=button('Annuler',()=>dialog.close()),add=button('Importer',async()=>{
  let parsed;try{parsed=V.parse(input.value,uid,MusicTools)}catch(e){message.textContent=e.message;return}
  if(parsed.warnings.length&&!confirm('Doigtés à vérifier :\n'+parsed.warnings.join('\n')+'\nImporter les notes telles quelles ?'))return;
  if(song()!==s||!folder){message.textContent='La chanson a changé. Relance l’import.';return}
  add.disabled=true;cancel.disabled=true;
  try{const p={format:'ailleurs-mobile-sequence-v1',id:uid(),song:s.id,field:'sequence-import',text:input.value,dest:select.value,created:now(),folder,sent:false};
   const next=[...textOutbox,p];await write('text-outbox-v1',next);textOutbox=next;mobileSequenceDialogOpen=false;dialog.close();render();status('Variantes enregistrées sur le téléphone · à synchroniser');if(driveSession||driveAccess)void autoDrive()
  }catch(e){message.textContent='Enregistrement impossible : '+(e.message||String(e));add.disabled=false;cancel.disabled=false}
 });
 const preview=()=>{try{let seq=0;const p=V.parse(input.value,()=> 'preview-'+(++seq),MusicTools);message.textContent=p.variants.length+' variante(s)'+(p.warnings.length?' · '+p.warnings.length+' doigté(s) à vérifier':'')}catch(e){message.textContent=input.value.trim()?e.message:'Les accords existants seront conservés.'}};
 input.oninput=preview;file.onchange=async()=>{try{const f=file.files[0];if(!f)return;if(f.size>500000)throw Error('Fichier trop volumineux');const value=await f.text();if(dialog.open){input.value=value;preview()}}catch(e){message.textContent=e.message}};
 buttons.append(cancel,add);dialog.append(head,help,select,file,input,message,buttons);document.body.append(dialog);mobileSequenceDialogOpen=true;dialog.onclose=()=>{mobileSequenceDialogOpen=false;dialog.remove()};dialog.oncancel=e=>{if(add.disabled)e.preventDefault()};dialog.showModal();
}

async function mobileDuplicateVariant(s,base,p){
 if(!folder||!mobileReady){status('Connecte d’abord la bibliothèque Google Drive.');return}
 if(textSaving)return;
 const name=prompt('Dupliquer '+(p.variantName||'l’original')+' en variante','Variante '+((window.SequenceVariants.list(base).length||1)+1));
 if(!name?.trim())return;
 if(song()!==s)return;
 textSaving=true;
 try{
  const V=window.SequenceVariants,source=p.variantId||'',raw=V.duplicatePacket(base,source,name.trim().slice(0,120)),id=uid();
  if(raw.length>500000)throw Error('Séquence trop volumineuse.');
  const packet={format:'ailleurs-mobile-sequence-v1',id,song:s.id,field:'sequence-duplicate',text:raw,dest:base.id,created:now(),folder,sent:false};
  const next=[...textOutbox,packet];await write('text-outbox-v1',next);textOutbox=next;
  const preview=mobileSequenceView(s).parts.find(x=>x.id===base.id),v=V.list(preview).find(x=>!V.list(base).some(y=>y.id===x.id)&&x.name===name.trim().slice(0,120));
  if(v)mobileVariantSelection.set(s.id+':'+base.id,v.id);
  render();status('Variante copiée · à synchroniser');if(driveSession||driveAccess)void autoDrive()
 }catch(e){status('Duplication impossible : '+(e.message||e))}finally{textSaving=false}
}

const mobileVariantSelection=new Map();
function renderChordSequences(s){
 const host=$('chords');host.replaceChildren();if(!s)return;const originalSong=s;if(window.SequenceVariants){host.append(button('Importer une séquence',()=>mobileImportSequence(originalSong)));s=mobileSequenceView(s);if(pendingText().some(p=>p.song===s.id&&p.format==='ailleurs-mobile-sequence-v1'))host.append(elem('small','Variantes importées · en attente du Mac','mobileTextPending'))}
 const piano=!!window.PianoUI?.isPiano();
 if(window.PianoUI){const toolbar=elem('div',undefined,'pianoGridControls');window.PianoUI.mountToolbar(toolbar,{song:s,onChange:()=>renderChordSequences(originalSong)});host.append(toolbar)}
 if(!piano){const explorer=button('Autres positions',()=>window.ChordExplorer.open({capo:capoValue(s)}));explorer.className='mobileChordExplorerButton';host.append(explorer)}

 let open=mobileChordViews.get(s.id);if(!open){open=new Set();mobileChordViews.set(s.id,open)}
 for(const base of s.parts||[]){
  const V=window.SequenceVariants,variants=V?.list(base)||[],vk=s.id+":"+base.id,p=V?.view(base,mobileVariantSelection.get(vk)||base.mainVariantId)||base;
  const disclosure=elem('details',undefined,'mobile166-chord-part');disclosure.open=open.has(p.id);if(window.Artistic?.hex(p.color)){disclosure.classList.add('mobilePartTint');disclosure.style.setProperty('--part-tint',p.color)}
  const ctx=capoContext(s,p),capo=capoValue(ctx);
  const title=elem('summary',undefined,'mobile166-chord-heading'),label=elem('strong',p.name+(Number.isInteger(p.capo)&&p.capo===0?' · Sans capo':'')),count=(p.chords||[]).length;
  title.append(label);if(capo>0)title.append(elem('span','Capo '+capo+(Number.isInteger(p.capo)?'':' (global)'),'mobileCapoActive'));title.append(elem('span',count+' accord'+(count===1?'':'s')+(variants.length?' · '+variants.length+' var.':''),'mobile166-chord-count'));
  let g=elem('div',undefined,'chordGrid'+(piano?' pianoChordGrid':''));for(const c of p.chords||[]){
 if(piano){const label=c.soundingName||capoChordText(c.name||chordName(c),ctx),card=button('',()=>window.PianoUI.openChord({song:s,part:p,chord:c,capo,label}));card.className='chord';window.PianoUI.previewCard(card,c,capo,label);g.append(card);continue}
let baseLabel=c.name||chordName(c),heard=c.soundingName||capoChordText(baseLabel,ctx);
 const current={...c,capo,label:heard},original=c.fingeringOriginal,reference=original&&Array.isArray(original.frets)&&original.frets.length===6?{...original,label:original.soundingName||capoChordText(original.name||chordName(original),{capo:original.capo})}:null;
 let d=button('',()=>window.ChordExplorer.open({initial:heard,capo,current,original:reference,sameOriginal:!!reference&&['frets','first','barre','name','soundingName','slides','slideNext','capo'].every(k=>JSON.stringify(current[k])===JSON.stringify(reference[k]))}));d.className='chord chordExplorerSource guitarChordCard'+(String(heard).length>8?' longChordName':'');d.title=heard?'Autres positions de '+heard:'Accord à vide · autres positions';d.append(elem('strong',heard));const detail=[baseLabel&&baseLabel!==heard?'Doigté '+baseLabel:'',capo?'Capo '+capo:''].filter(Boolean).join(' · ');if(detail)d.append(elem('small',detail,'capoPosition'));if(c.soundingName&&(!MusicTools.matchesVoicing(c,heard,capo)))d.append(elem('small','Vérifier le doigté · accord cible conservé','mobileCapoTarget'));d.insertAdjacentHTML('beforeend',diagram(c));g.append(d)}
  disclosure.append(title);
  if(variants.length){const tabs=elem('div',undefined,'variantTabs');for(const v of variants){const b=button((v.id===base.mainVariantId?'★ ':'')+v.name,()=>{mobileVariantSelection.set(vk,v.id);open.add(base.id);renderChordSequences(originalSong)});b.className='variantTab'+(v.id===p.variantId?' active':'');b.setAttribute('aria-pressed',String(v.id===p.variantId));tabs.append(b)}disclosure.append(tabs);if(p.variantKey||p.variantNote)disclosure.append(elem('div',[p.variantKey,p.variantNote].filter(Boolean).join(' · '),'variantNote'))}
  if(V){const copy=button('Dupliquer en variante',()=>void mobileDuplicateVariant(originalSong,base,p));copy.className='variantAdd';disclosure.append(copy)}
  if(piano&&count){const midi=button('MIDI séquence',()=>window.PianoUI.exportSequence(s,p,capo));midi.className='pianoMidiButton';disclosure.append(midi)}
  groupChordCards(g,p);disclosure.append(g);host.append(disclosure);
  disclosure.ontoggle=()=>{if(!disclosure.isConnected)return;if(disclosure.open)open.add(p.id);else open.delete(p.id)};
 }
}
function chordPhraseRanges(p){
 const ids=(p.chords||[]).map(c=>c.id),used=new Set(),out=[];
 for(const mark of Array.isArray(p.chordPhrases)?p.chordPhrases:[]){
  if(!Array.isArray(mark.ids)||!mark.ids.length)continue;
  const start=ids.indexOf(mark.ids[0]),end=start+mark.ids.length-1;
  if(start<0||end>=ids.length||mark.ids.some((id,i)=>ids[start+i]!==id||used.has(id)))continue;
  for(const id of mark.ids)used.add(id);
  out.push({mark,start,end,label:mark.kind==='turnaround'?'Turnaround'+(mark.times>1?' ×'+mark.times:''):'×'+Math.max(2,Math.min(99,Number(mark.times)||2))});
 }return out.sort((a,b)=>a.start-b.start)
}
function groupChordCards(grid,p){
 const ranges=chordPhraseRanges(p);if(!ranges.length)return;
 const cards=Array.from(grid.children);for(const r of ranges){const group=document.createElement('div');group.className='chordPhrase '+(r.mark.kind==='turnaround'?'turnaround':'repeat');const label=document.createElement('span');label.className='chordPhraseLabel';label.textContent=r.label;const inner=document.createElement('div');inner.className='chordPhraseCards';grid.insertBefore(group,cards[r.start]);for(let i=r.start;i<=r.end;i++)inner.append(cards[i]);group.append(label,inner)}
}
function setSceneButton(b,stop,label='▶',stopLabel='■'){
 if(!b)return;const text=stop?stopLabel:label,action=stop?'stop':'play';
 if(b.textContent!==text)b.textContent=text;
 if(b.dataset.action!==action){b.dataset.action=action;b.setAttribute('aria-label',stop?'Arrêter la lecture':'Lire');b.setAttribute('aria-pressed',String(stop))}
}
function bindSceneButton(b,action){
 let intent=null,stoppedOnPress=false;b.addEventListener('pointerdown',e=>{if(e.button!==0)return;intent=b.dataset.action;stoppedOnPress=false;if(intent==='stop'&&e.pointerType==='mouse'){stoppedOnPress=true;stopScene()}});b.addEventListener('pointercancel',()=>{intent=null;stoppedOnPress=false});
 b.onclick=e=>{const already=stoppedOnPress&&e.detail!==0,intended=e.detail===0?b.dataset.action:intent||b.dataset.action;intent=null;stoppedOnPress=false;e.stopPropagation();if(already)return;if(intended==='stop'){stopScene();return}action()};
 return b
}
function updateSceneTransport(){for(const r of $('scenes').querySelectorAll('.sceneRow')){let active=r.dataset.scene===scenePlaying;r.classList.toggle('sceneCurrent',active);setSceneButton(r.querySelector('.scenePlay'),active,'▶ Lire','■ Arrêter');const progress=r.querySelector('.progress'),v=active?sceneProgress:'';if(progress&&progress.textContent!==v)progress.textContent=v}}
function renderScenes(){let el=$('scenes'),s=song();el.replaceChildren();if(!s||isIdea(s))return;normalizeAudioVersions(s);let current=mobileVersionViews.get(s.id)??null;
if(current!==null&&!s.audioVersions.some(v=>v.id===current)){mobileVersionViews.delete(s.id);current=null;}
for(const v of s.audioVersions){const panel=elem('div',undefined,'mobileVersion');const head=button((current===v.id?'▾  ':'▸  ')+v.name,()=>{stopScene();mobileVersionViews.set(s.id,current===v.id?null:v.id);renderScenes()});head.className='mobileVersionToggle';head.setAttribute('aria-expanded',String(current===v.id));panel.append(head);el.append(panel);if(current!==v.id)continue;const body=elem('div',undefined,'mobileVersionBody');panel.append(body);
for(let r of versionRows(s,v.id)){let row=elem('div',undefined,'sceneRow');row.dataset.scene=r.id;let h=elem('div',undefined,'sceneHead'),play=button('▶ Lire',()=>{});play.className='scenePlay';setSceneButton(play,scenePlaying===r.id,'▶ Lire','■ Arrêter');bindSceneButton(play,()=>{if(scenePlaying===r.id)stopScene();else void playScene(s,r)});play.disabled=!sceneClips(s,r).some(Boolean);h.append(elem('strong',r.name),elem('span',sceneRepeatText(r)),play,elem('span','','progress'));let slots=elem('div',undefined,'slots');for(let [i,c] of sceneClips(s,r).entries()){let d=elem('div',undefined,'slot');let title=elem('div',TRACKS[i].name,'trackLabel');title.style.backgroundColor=TRACKS[i].color;d.append(title,elem('div',c?.name||'—','slotName'));if(c){let gain=elem('input',undefined,'clipGain');gain.type='number';gain.min=String(Math.min(-120,Math.floor(Number(c.gainDb)||0)));gain.max=String(Math.max(24,Math.ceil(Number(c.gainDb)||0)));gain.step='0.01';gain.value=String(Number((Number(c.gainDb)||0).toFixed(2)));gain.setAttribute('aria-label','Gain en dB '+c.name);gain.onchange=()=>{let n=Number(gain.value);if(gain.value===''||!Number.isFinite(n)||n<Number(gain.min)||n>Number(gain.max)){gain.value=String(c.gainDb||0);return}c.gainDb=n;let g=sceneGains.get(c.id);if(g&&context)g.gain.setTargetAtTime(sceneMixLevel(c),context.currentTime,.01)};let gainWrap=elem('label',undefined,'clipGainWrap');gainWrap.append(gain,elem('span','dB'));d.append(gainWrap);let ctr=elem('div',undefined,'controls');for(let [key,label] of [['mute','M'],['solo','S']]){let b=button(label,()=>{c[key]=!c[key];for(let peer of mixPeers(c)){let g=sceneGains.get(peer.id);if(g&&context)g.gain.setTargetAtTime(sceneMixLevel(peer),context.currentTime,.01)}renderScenes()});b.classList.toggle('active',!!c[key]);b.setAttribute('aria-pressed',String(!!c[key]));ctr.append(b)}d.classList.toggle('silent',mixSilent(c));d.append(ctr)}slots.append(d)}row.append(h,slots);body.append(row)}
const field='versionNotes-'+v.id,notes=visibleText(s,field),empty=!TextStyle.plain(notes),note=button(empty?'+ Annotation':'',()=>openTextEditor(s,field));if(!empty)TextStyle.fill(note,notes);note.className='mobileVersionNote'+(empty?' empty':'');note.setAttribute('aria-label','Modifier les annotations de '+v.name);body.append(note);const pending=lastText(s,field);if(pending)body.append(elem('small',pending.sent?'Envoyé · en attente du Mac':'À synchroniser','mobileTextPending'));
}updateSceneTransport()}
let urls=[];function renderDrafts(){for(let u of urls)URL.revokeObjectURL(u);urls=[];let el=$('drafts');el.replaceChildren(button('● Nouvel enregistrement',openRecord));let ids=new Set(state.clips.map(c=>c.id));let drafts=[...state.clips.filter(c=>(c.song||null)===selected&&!c.scene),...outbox.filter(c=>c.song===selected&&!ids.has(c.id)&&!(state.mobileReceipts||[]).includes(c.id))];for(let c of drafts){let d=elem('div',undefined,'draft'),h=elem('div',undefined,'draftHead');h.append(elem('strong',c.name));const colors=window.Artistic?.clipColors(song(),c)||[];if(colors.length){d.style.borderLeft='5px solid '+colors[0];for(const color of colors){const tag=elem('span',undefined,'mobileSequenceDot');tag.style.background=color;h.append(tag)}}let pending=outbox.find(x=>x.id===c.id);if(pending){h.append(elem('small',pending.sent?'Envoyé':'À synchroniser'));if(!pending.sent)h.append(button('Renommer',async()=>{let n=prompt('Nom',c.name);if(n?.trim()){let next=outbox.map(x=>x.id===c.id?{...x,name:n.trim().slice(0,160)}:x);await write('outbox',next);outbox=next;renderDrafts()}}))}let a=document.createElement('audio');a.controls=true;a.preload='none';if(c.blob instanceof Blob){a.src=URL.createObjectURL(c.blob);urls.push(a.src)}else{a.hidden=true;let load=button('Charger le son',async()=>{load.disabled=true;load.textContent='Chargement…';try{let b=await mobileMedia(c.blob);if(!a.isConnected)return;a.src=URL.createObjectURL(b);urls.push(a.src);a.hidden=false;load.remove();}catch(e){load.disabled=false;load.textContent='Réessayer';status(e?.message||String(e));}});h.append(load)}a.onplay=()=>{stopNavPreview();stopScene();for(let other of el.querySelectorAll('audio'))if(other!==a)other.pause()};d.append(h,a);el.append(d)}}
async function loadGoogle(){if(window.google?.accounts?.oauth2)return;if(!driveScript)driveScript=new Promise((ok,no)=>{let s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=ok;s.onerror=()=>{driveScript=null;s.remove();no(Error('Connexion Google indisponible'))};document.head.append(s)});return driveScript}
async function sync(){if(window.MobileAtelierEditing||mobileWatermarkLoading||LyricWatermark.editing()||mobileSequenceDialogOpen||driveBusy||$('recordDialog').open||textEditorOpen()||!mobileReady)return;driveBusy=true;$('sync').disabled=true;try{await ensureDriveAccess();let fs=await driveList("trashed = false and mimeType = 'application/vnd.google-apps.folder' and appProperties has { key='songbook' and value='v2' }");if(fs.length!==1)throw Error('Synchronise d’abord la bibliothèque sur le Mac (un seul dossier SONGBOOK attendu).');let f=fs[0].id;if(folder&&folder!==f)throw Error('Compte Google différent : aucun transfert effectué.');if(!folder){await write('folder',f);folder=f}let heads=driveHeads(await driveList(`trashed = false and '${f}' in parents and appProperties has { key='songbook' and value='snapshot' }`));if(heads.length!==1)throw Error('Bibliothèque Drive absente ou en conflit : aucune modification.');let h=heads[0].id;let force=false;try{force=localStorage.getItem('ailleurs-mobile-force-refresh')==='1'}catch{}let cacheWarning='';if(h!==head||force||!mobileManifestReady){status('Google Drive · récupération des fiches…');let incoming=await driveUnpack(await (await driveFetch(DRIVE_API+'/files/'+encodeURIComponent(h)+'?alt=media')).json());status('Google Drive · enregistrement des fiches…');try{await write('manifest-cache-v2',{folder:f,head:h,state:incoming});mobileManifestReady=true}catch(e){cacheWarning=' · cache local non enregistré : '+(e?.message||String(e));mobileManifestReady=false;}stop();stopScene();state=incoming;head=h;try{localStorage.removeItem('ailleurs-mobile-force-refresh')}catch{}if(selected&&!song())selected=null;render()}let files=await driveList(`trashed = false and '${f}' in parents and appProperties has { key='songbook' and value='mobile-draft-v1' }`);for(let d of outbox.filter(x=>!x.sent)){if(d.folder&&d.folder!==f)throw Error('Draft lié à un autre compte');let hash=await assetHash(d.blob),prior=files.find(x=>x.appProperties?.draftId===d.id);if(prior&&prior.appProperties.sha256!==hash)throw Error('Conflit de Draft : aucune écriture');if(!prior)await driveUploadBlob(f,d.blob,d.name+'.wav',{songbook:'mobile-draft-v1',draftId:d.id,songId:d.song||'free',sha256:hash});let next=outbox.map(x=>x.id===d.id?{...x,sent:true,folder:f}:x);await write('outbox',next);outbox=next}await sendMobileText(f);status('Google Drive · fiches à jour · '+state.songs.length+' fiches · '+state.clips.length+' audios à la demande'+(heads[0].createdTime?' · sauvegarde du '+new Date(heads[0].createdTime).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}):'')+cacheWarning+(driveTemporary?' · connexion temporaire':'')+(pendingText().length?' · '+pendingText().length+' modification(s) en attente du Mac':''));render()}catch(e){status(e?.message||String(e))}finally{driveBusy=false;$('sync').disabled=false;updateDriveSessionUI()}}
// OAuth authorization-code flow with PKCE, full-page redirect.
const AUTH_SERVICE = 'https://ailleurs-auth.beautesauvage-music.workers.dev';
const AUTH_REDIRECT = location.origin + '/ailleurs-mobile/';
const AUTH_SESSION = 'ailleurs-oauth-pkce-v2:';
const AUTH_MAX_AGE = 10*60*1000;

let driveSession=null,driveRefresh=null,driveAuthBusy=false,lastDriveCheck=0,driveTemporary=false;
const SESSION_KEY='drive-session-v2';
async function authRequest(path,data){
 const response=await fetch(AUTH_SERVICE+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
 let payload;try{payload=await response.json()}catch{throw Error('Service de connexion à mettre à jour.')}
 if(!response.ok){const e=Error('Google : '+(payload.error||'connexion impossible'));e.code=payload.error;throw e}
 return payload;
}
function setDriveToken(token){
 if(typeof token?.access_token!=='string'||!token.access_token)throw Error('Autorisation Google absente.');
 driveAccess=token.access_token;driveExpiry=Date.now()+Math.max(1,(Number(token.expires_in)||3600)-30)*1000;
}
function updateDriveSessionUI(){const b=$('forgetDrive');if(b)b.hidden=!driveSession&&!driveAccess;}
async function rememberDriveSession(session){
 if(!/^[a-f0-9]{64}$/.test(session||''))return false;
 const record={session,client:localStorage.getItem('songbook-google-client')};
 driveSession=record;
 try{await write(SESSION_KEY,record);updateDriveSessionUI();return true}catch{updateDriveSessionUI();return false}
}
async function forgetDriveSession(remote=true){
 const saved=driveSession;
 if(remote&&saved)await authRequest('/forget',{session:saved.session});
 await write(SESSION_KEY,null);driveSession=null;driveAccess='';driveExpiry=0;driveTemporary=false;updateDriveSessionUI();
}
async function ensureDriveAccess(force=false){
 if(!force&&driveAccess&&Date.now()<driveExpiry)return true;
 if(driveRefresh)return driveRefresh;
 const saved=driveSession;
 if(!saved||saved.client!==localStorage.getItem('songbook-google-client'))throw Error('Reconnecte Google Drive.');
 const work=(async()=>{
  try{const token=await authRequest('/refresh',{session:saved.session});if(driveSession!==saved)throw Error('Session Drive modifiée.');setDriveToken(token);driveTemporary=false;updateDriveSessionUI();return true}
  catch(e){if(driveSession===saved&&['invalid_grant','session_invalid','invalid_session'].includes(e?.code)){try{await forgetDriveSession(false)}catch{}throw Error('Autorisation Google expirée ou révoquée : reconnecte Drive.')}if(e?.code==='session_missing')throw Error('Session Drive introuvable : réessaie ou reconnecte Drive.');throw e}
 })();
 driveRefresh=work;
 try{return await work}finally{if(driveRefresh===work)driveRefresh=null}
}
async function autoDrive(){
 if(mobileWatermarkLoading||LyricWatermark.editing()||driveBusy||driveAuthBusy||$('recordDialog').open||textEditorOpen()||document.hidden||!navigator.onLine||(!driveSession&&!driveAccess))return;
 lastDriveCheck=Date.now();
 try{status('Google Drive · connexion…');await ensureDriveAccess();await sync()}catch(e){status('Bibliothèque locale · '+(e?.message||String(e)))}
}

function pruneAuth(){for(let i=localStorage.length-1;i>=0;i--){let key=localStorage.key(i);if(!key?.startsWith(AUTH_SESSION))continue;try{let entry=JSON.parse(localStorage.getItem(key));if(!entry||!Number.isFinite(entry.created)||Date.now()-entry.created>AUTH_MAX_AGE)localStorage.removeItem(key)}catch{localStorage.removeItem(key)}}}
function clearAuth(){for(let i=localStorage.length-1;i>=0;i--){let key=localStorage.key(i);if(key?.startsWith(AUTH_SESSION))localStorage.removeItem(key)}}
function storeAuth(entry){pruneAuth();localStorage.setItem(AUTH_SESSION+entry.state,JSON.stringify(entry))}
function takeAuth(returned){if(!returned||!/^[A-Za-z0-9_-]{43}$/.test(returned))throw Error('Google : identifiant de retour absent ou incorrect. Relance la connexion.');let key=AUTH_SESSION+returned;let raw=localStorage.getItem(key);if(!raw)throw Error('Google : session de départ introuvable dans ce navigateur. Relance Google Drive depuis cette page.');localStorage.removeItem(key);let saved=JSON.parse(raw);if(!saved||saved.state!==returned||!Number.isFinite(saved.created)||Date.now()-saved.created>AUTH_MAX_AGE||saved.created>Date.now()+60000)throw Error('Google : session expirée. Relance Google Drive.');if(saved.client!==localStorage.getItem('songbook-google-client'))throw Error('Google : identifiant client modifié pendant la connexion. Relance Google Drive.');return saved}
function randomB64(n=32){return bytesB64(crypto.getRandomValues(new Uint8Array(n)))}
function bytesB64(bytes){return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
$('refreshDrive').onclick=()=>{if(driveBusy||$('recordDialog').open)return;if(!confirm('Recharger la bibliothèque depuis Google Drive ? Les prises mobiles non envoyées restent conservées.'))return;try{localStorage.setItem('ailleurs-mobile-force-refresh','1')}catch{}$('sync').click()};
$('settings').onclick=async()=>{if(driveBusy||driveAuthBusy||driveRefresh||$('recordDialog').open)return;try{let current=localStorage.getItem('songbook-google-client')||'',c=prompt('Identifiant OAuth Web (le même que sur Mac)',current);if(c===null)return;c=c.trim().replace(/^https?:\/\//i,'').replace(/\/$/,'');if(!/^[\w.-]+\.apps\.googleusercontent\.com$/.test(c)){status('Identifiant invalide : il doit se terminer par .apps.googleusercontent.com');return}if(c!==current){if(driveSession||driveAccess)await forgetDriveSession(true);localStorage.setItem('songbook-google-client',c);clearAuth()}status('Identifiant enregistré. Appuie sur Google Drive.')}catch(e){status('Configuration impossible : '+(e?.message||String(e)))}};
$('sync').onclick=async()=>{if(driveBusy||driveAuthBusy||$('recordDialog').open||!mobileReady)return;if(driveAccess&&Date.now()<driveExpiry){await sync();return}if(driveSession){try{await ensureDriveAccess();await sync();return}catch(e){status(e?.message||String(e));if(!navigator.onLine)return;if(driveSession&&!confirm('Renouvellement indisponible. Reconnecter Google Drive ?'))return}}let client=localStorage.getItem('songbook-google-client');if(!client){$('settings').click();return}if(!AUTH_SERVICE){status('Service sécurisé à configurer.');return}driveAuthBusy=true;$('sync').disabled=true;try{let persistent=false;try{persistent=(await authRequest('/capabilities',{})).persistent===true}catch{}let state=randomB64(),verifier=randomB64(48),challenge=bytesB64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));storeAuth({state,verifier,client,created:Date.now(),persistent});let url=new URL('https://accounts.google.com/o/oauth2/v2/auth');url.search=new URLSearchParams({client_id:client,redirect_uri:AUTH_REDIRECT,response_type:'code',scope:DRIVE_SCOPE,state,code_challenge:challenge,code_challenge_method:'S256',access_type:persistent?'offline':'online',prompt:persistent?'consent select_account':'select_account'}).toString();status('Redirection vers Google…');location.assign(url.href)}catch(e){status('Connexion impossible : '+(e?.message||String(e)))}finally{driveAuthBusy=false;$('sync').disabled=false}};
async function resumeAuth(){let query=new URLSearchParams(location.search);if(!query.has('code')&&!query.has('error'))return false;history.replaceState(null,'',AUTH_REDIRECT);driveAuthBusy=true;$('sync').disabled=true;try{let saved=takeAuth(query.get('state'));if(query.has('error'))throw Error('Google : '+query.get('error'));status('Validation de la connexion Google…');let token=await authRequest('/exchange',{code:query.get('code'),verifier:saved.verifier,persistent:saved.persistent===true});let previous=driveSession;setDriveToken(token);driveTemporary=!(await rememberDriveSession(token.session));if(previous&&previous.session!==driveSession?.session){try{await authRequest('/forget',{session:previous.session})}catch{}}if(driveTemporary&&previous&&driveSession===previous){await write(SESSION_KEY,null);driveSession=null;}updateDriveSessionUI();await sync()}catch(e){status(e?.message||String(e))}finally{driveAuthBusy=false;$('sync').disabled=false}return true}
let clicks=[],stream,rec,recorded,takeBlob,takeURL,recTarget,recBpm,recGen=0,recTime=0,recRAF=0,meterNode,recSource,recPhase='idle';
function recUI(p){recPhase=p;$('startRec').disabled=p!=='idle';$('stopRec').disabled=!['recording','count'].includes(p);$('retryRec').disabled=p!=='review';$('keepRec').disabled=p!=='review';$('closeRec').disabled=p==='saving';$('count').disabled=p!=='idle';$('takeName').disabled=p==='saving'}
function cleanRec(){for(const o of clicks)try{o.stop()}catch{}clicks=[];recGen++;cancelAnimationFrame(recRAF);if(rec&&rec.state!=='inactive'){rec.onstop=null;rec.stop()}stream?.getTracks().forEach(t=>t.stop());try{recSource?.disconnect()}catch{}rec=null;stream=null;meterNode=null;if(takeURL)URL.revokeObjectURL(takeURL);takeURL=null;takeBlob=null;$('takeAudio').removeAttribute('src');$('takeAudio').hidden=true;$('meter').value=0}
function openRecord(fromHome=false){if(!mobileReady||driveBusy||$('recordDialog').open){status(driveBusy?'Attends la fin de la synchronisation.':'Enregistreur indisponible pour le moment.');return}homeCapture=fromHome===true;recTarget=homeCapture?null:selected;recBpm=homeCapture?120:(Number(song()?.bpm)||120);if(homeCapture)$('count').value='0';$('recTempo').textContent=recBpm+' BPM · 4/4';$('takeName').value=homeCapture?'':'Idée '+new Date().toLocaleString('fr-FR');$('takeName').placeholder=homeCapture?'Idée (numéro attribué sur le Mac)':'Nom de la prise';$('recClock').textContent='Prêt';recUI('idle');$('recordDialog').showModal()}
function metronome(ctx,at,accent){let o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=accent?1400:900;g.gain.setValueAtTime(.09,at);g.gain.exponentialRampToValueAtTime(.001,at+.07);o.connect(g);g.connect(ctx.destination);o.start(at);o.stop(at+.08);clicks.push(o)}
async function startRec(){cleanRec();stop();stopScene();let gen=recGen;recUI('count');try{if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('Micro indisponible : ouvrir en HTTPS dans Safari ou Chrome.');let ctx=audioCtx();await ctx.resume();let st=await navigator.mediaDevices.getUserMedia({audio:true});if(gen!==recGen){st.getTracks().forEach(t=>t.stop());return}stream=st;meterNode=ctx.createAnalyser();meterNode.fftSize=512;recSource=ctx.createMediaStreamSource(st);recSource.connect(meterNode);let beats=Number($('count').value)*4,beat=60/recBpm,at=ctx.currentTime+.12;let data=new Uint8Array(512);for(let i=0;i<beats;i++)metronome(ctx,at+i*beat,i%4===0);let end=at+beats*beat;function tick(){if(gen!==recGen)return;meterNode.getByteTimeDomainData(data);$('meter').value=Math.min(1,Math.max(...data.map(x=>Math.abs(x-128)))/128);if(recPhase==='count'){$('recClock').textContent=beats?String(Math.max(1,Math.ceil((end-ctx.currentTime)/beat))):'Prêt';if(ctx.currentTime>=end)begin()}else if(recPhase==='recording'){$('recClock').textContent=((performance.now()-recTime)/1000).toFixed(1)+' s'}if(['count','recording'].includes(recPhase))recRAF=requestAnimationFrame(tick)}function begin(){try{let chunks=[];rec=new MediaRecorder(st);rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};rec.onstop=async()=>{if(gen!==recGen)return;try{let raw=new Blob(chunks,{type:rec.mimeType});let b=await decode(raw);if(gen!==recGen)return;takeBlob=wav(b,0,b.duration,false);if(takeBlob.size>120*1024*1024)throw Error('Prise trop longue (120 Mio maximum).');takeURL=URL.createObjectURL(takeBlob);$('takeAudio').src=takeURL;$('takeAudio').hidden=false;$('recClock').textContent=b.duration.toFixed(1)+' s · prise prête';recUI('review')}catch(e){$('recClock').textContent=e.message;recUI('idle')}finally{st.getTracks().forEach(t=>t.stop())}};rec.onerror=e=>{$('recClock').textContent=e.error?.message||'Erreur micro';cleanRec();recUI('idle')};rec.start();recTime=performance.now();recUI('recording')}catch(e){cleanRec();$('recClock').textContent=e.message;recUI('idle')}}tick()}catch(e){if(gen===recGen){cleanRec();$('recClock').textContent=e.message;recUI('idle')}}}
$('startRec').onclick=startRec;$('retryRec').onclick=startRec;$('stopRec').onclick=()=>{if(recPhase==='count'){cleanRec();recUI('idle');$('recClock').textContent='Annulé'}else if(rec?.state==='recording'){recUI('processing');rec.stop()}};$('closeRec').onclick=()=>{if(recPhase!=='idle'&&!confirm('Abandonner la prise non conservée ?'))return;cleanRec();$('recordDialog').close()};$('recordDialog').oncancel=e=>{e.preventDefault();$('closeRec').click()};$('keepRec').onclick=async()=>{if(!takeBlob||driveBusy)return;recUI('saving');try{let draft={id:uid(),song:recTarget,name:$('takeName').value.trim().slice(0,160)||'Idée mobile',blob:takeBlob,folder,sent:false,created:now()};let next=[...outbox,draft];await write('outbox',next);outbox=next;const fromHome=homeCapture;homeCapture=false;cleanRec();$('recordDialog').close();if(fromHome)choose(null);else{renderDrafts();renderNav()}status('Idée audio conservée sur cet appareil');if(driveSession||driveAccess)void autoDrive()}catch(e){$('recClock').textContent=e.message;recUI('review')}};
window.addEventListener('online',()=>{void autoDrive()});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastDriveCheck>60000&&!scenePlaying&&!navPreviewId)void autoDrive()});
$('forgetDrive').onclick=async()=>{if(driveBusy||driveAuthBusy||driveRefresh||$('recordDialog').open)return;if(!confirm('Déconnecter Google Drive de ce téléphone ? Les fiches et les captures locales restent conservées.'))return;try{await forgetDriveSession(true);status('Google Drive déconnecté · bibliothèque locale conservée')}catch(e){status('Déconnexion impossible : '+(e?.message||String(e)))}};
$('back').onclick=showMobileHome;$('homeBrand').onclick=showMobileHome;$('homeCapture').onclick=openHomeCapture;$('search').oninput=renderNav;for(let b of $('tabs').children)b.onclick=()=>setTab(b.dataset.tab);
(async()=>{try{db=await open();outbox=await read('outbox')||[];textOutbox=await read('text-outbox-v1')||[];let cached=await read('manifest-cache-v2');if(cached){try{state=validateLibrary(cached.state,'refs');mobileManifestReady=true}catch(e){console.warn('Manifeste local non reconnu',e);cached=null}}if(!cached){cached=await read('cache');if(cached)state=validateLibrary(cached.state,true)}folder=await read('folder')||cached?.folder||null;head=cached?.head||null;render();mobileReady=true;$('homeCapture').disabled=false;try{const saved=await read(SESSION_KEY);if(/^[a-f0-9]{64}$/.test(saved?.session||'')&&saved.client===localStorage.getItem('songbook-google-client'))driveSession=saved}catch{}updateDriveSessionUI();status('Bibliothèque locale · '+outbox.filter(x=>!x.sent).length+' idée(s) audio à envoyer'+(pendingText().length?' · '+pendingText().length+' texte(s) en attente du Mac':''));const returned=await resumeAuth();if(!returned&&driveSession)void autoDrive();navigator.storage?.persist?.().catch(()=>{});if('serviceWorker'in navigator)await navigator.serviceWorker.register('./sw.js')}catch(e){status('Ouverture impossible : '+e.message)}})();
