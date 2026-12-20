'use strict';
/* Mobile 1.6.2: edit independent annotations directly in the reading view. */
window.MobileLyricGroups=(()=>{
 const fields=new Set(['lyrics','lyricsRight']);let groupingBusy=false;
 const previousPanel=textPanel;
 textPanel=function(song,field){
  const box=previousPanel(song,field);
  if(!fields.has(field))return box;
  box.classList.add('lm-text-panel');const pre=box.querySelector('pre');if(!pre)return box;
  const raw=visibleText(song,field),side=field==='lyrics'?'left':'right';
  const wrap=document.createElement('div');wrap.className='lm-static-wrap';
  const body=document.createElement('div');body.className='lm-static-text';TextStyle.fill(body,raw);wrap.append(body);pre.replaceWith(wrap);
  const api=window.MobileNarrativeEditor;
  if(!api){return box}
  const attach=LyricMargin.attach(body,{
   getRaw:()=>raw,
   getRanges:()=>{const n=api.ensure(song);return LyricMargin.ranges(raw,n.lineRefs[side],n.lyricGroups?.[side])},
   onChange:async(rs)=>{
    if(groupingBusy||!api.ready()||driveBusy||visibleText(song,field)!==raw){status('Attends la synchronisation, puis réessaie.');return}
    groupingBusy=true;try{const n=api.ensure(song);
    const groupBase=LyricMargin.storeRanges(n.lineRefs[side],LyricMargin.ranges(raw,n.lineRefs[side],n.lyricGroups?.[side]));
    n.lyricGroups={...(n.lyricGroups||{}),[side]:LyricMargin.storeRanges(n.lineRefs[side],rs)};
    if(await api.save(song,n,{groupSide:side,groupBase})){attach.refresh();window.MobileNarrative?.render(song);}}finally{groupingBusy=false}
   }
  });
  return box;
 };
 // The text dialog is solely for editing the actual lyrics, with ordinary text tools.
 // Group annotations are edited directly in Paroles, without opening the keyboard.
 return Object.freeze({structure:LyricMargin.structure});
})();
