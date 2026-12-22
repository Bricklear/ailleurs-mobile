/* One compact song overview on a phone/tablet; existing thematic sections are the workspaces. */
'use strict';
window.MobileSongSheet=(()=>{
 const $=id=>document.getElementById(id);
 const el=(tag,cls='',text)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text!==undefined)a.textContent=text;return a};
 const titles={lyrics:'Paroles',chords:'Grilles d’accords',narrative:'Scénario',scenes:'Scènes audio',drafts:'Idées audio',notes:'Annotations'};
 let owner=null,scroll=0,current='dashboard';
 const excerpt=t=>String(t||'').trim().replace(/\s+/g,' ');
 function text(s,field){return typeof visibleText==='function'?TextStyle.plain(visibleText(s,field)):TextStyle.plain(s[field]||'')}
 function card(name,summary,detail,colors=[]){
  const node=el('section','mobileSheetCard'),head=el('div','mobileSheetCardHead'),title=el('strong','',titles[name]),b=el('button','mobileSheetOpen','Agrandir');b.type='button';b.setAttribute('aria-label','Agrandir '+titles[name]);b.onclick=()=>setTab(name);head.append(title,b);node.append(head);
  if(colors.length){const bar=el('div','mobileSheetColorStrip');for(const color of colors){const c=el('span');c.style.background=/^#[0-9a-f]{6}$/i.test(color||'')?color:'#b4c6bf';bar.append(c)}node.append(bar)}
  if(summary)node.append(el('small','mobileSheetMeta',summary));
  if(detail)node.append(el('p','mobileSheetPreview',detail));
  return node;
 }
 function render(s,idea,lib){
  const host=$('dashboard');if(!host)return;host.replaceChildren();
  if(!s||idea){owner=null;current='dashboard';scroll=0;host.hidden=true;return}
  if(owner!==s.id){owner=s.id;current='dashboard';scroll=0}
  const left=el('div','mobileSheetColumn'),right=el('div','mobileSheetColumn'),grid=el('div','mobileSheetGrid');
  const lyric=[text(s,'lyrics'),text(s,'lyricsRight')].filter(v=>v.trim()).join('\n\n');
  left.append(card('lyrics',null,excerpt(lyric)||'Aucune parole'));
  const versions=s.audioVersions||[],rows=s.scenes||[];
  left.append(card('scenes',versions.length+' version(s) · '+rows.length+' ligne(s)',versions.map(v=>v.name).join(' · ')||'Aucune version'));
  const saved=lib?.clips||[],ids=new Set(saved.map(c=>c.id)),drafts=[...saved.filter(c=>c.song===s.id&&!c.scene),...(typeof outbox!=='undefined'?outbox:[]).filter(c=>c.song===s.id&&!ids.has(c.id)&&!(lib?.mobileReceipts||[]).includes(c.id))];
  left.append(card('drafts',drafts.length+' idée(s)',drafts.slice(0,5).map(c=>c.name||c.originalName).filter(Boolean).join(' · ')||'Aucune idée audio'));
  const parts=s.parts||[],chordCount=parts.reduce((n,p)=>n+(p.chords?.length||0),0);
  right.append(card('chords',parts.length+' séquence(s) · '+chordCount+' accord(s)',parts.map(p=>p.name).join(' · ')||'Aucune séquence'));
  const data=window.MobileNarrativeEditor?.visible(s)||s.narrative||{scenes:[]},story=window.StoryLayout?StoryLayout.ordered(data):data.scenes||[];
  right.append(card('narrative',story.length+' scène(s)',story.slice(0,5).map(sc=>sc.narrative||StoryLayout.title(data,sc)).join(' → ')||'Aucune scène',story.slice(0,35).map(sc=>sc.color)));
  right.append(card('notes',null,excerpt(text(s,'notes'))||'Aucune annotation'));
  grid.append(left,right);host.append(grid);
 }
 function tabChanged(next,previous,s){
  const bar=$('mobilePanelHeader'),reduce=$('mobileReducePanel');
  if(!bar||!reduce)return;
  const full=!!s&&owner===s.id;bar.hidden=!full||next==='dashboard';reduce.onclick=()=>setTab('dashboard');
  const genuine=current!==next;
  if(full&&genuine){
   if(current==='dashboard')scroll=window.scrollY;
   if(next==='narrative')window.MobileNarrative?.enter?.(s);
   if(next==='dashboard'){render(s,false,state);requestAnimationFrame(()=>window.scrollTo(0,scroll))}
   else requestAnimationFrame(()=>{if($('tabs')&&!$('tabs').hidden)$('tabs').scrollIntoView({block:'start'})});
  }
  current=next;
 }
 return {render,tabChanged};
})();
