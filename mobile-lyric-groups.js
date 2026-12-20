'use strict';
/* Mobile 1.6.1 — the one editable text and its numbered margin. */
window.MobileLyricGroups=(()=>{
 const fields=new Set(['lyrics','lyricsRight']);
 let attached=null;
 const previousPanel=textPanel;
 textPanel=function(song,field){
  const box=previousPanel(song,field);
  if(fields.has(field)){
   box.classList.add('lm-text-panel');const pre=box.querySelector('pre');if(pre){const view=document.createElement('div');LyricMargin.present(view,visibleText(song,field));pre.replaceWith(view)}
  }return box;
 };
 const previousOpen=openTextEditor;
 openTextEditor=function(song,field){
  previousOpen(song,field);
  const dialog=document.getElementById('textDialog'),editor=document.getElementById('textValue');
  if(!dialog?.open||!textEdit||textEdit.song!==song.id||textEdit.field!==field)return;
  attached?.destroy();attached=null;
  dialog.classList.toggle('lm-lyrics-dialog',fields.has(field));
  if(!fields.has(field))return;
  let wrapper=editor.parentElement;
  if(!wrapper.classList.contains('lm-mobile-editor-host')){wrapper=document.createElement('div');wrapper.className='lm-mobile-editor-host';editor.before(wrapper);wrapper.append(editor)}
  const base=textEdit.base;
  let order=LyricMargin.linesOf(base).map((_,i)=>i);
  textEdit.lineOrder=null;
  attached=LyricMargin.attach(editor,{
   beforeChange:(before,after,permutation)=>{
    if(permutation&&order&&LyricMargin.validOrder(base,before,order)){order=permutation.map(i=>order[i])}
   },
   onInput:raw=>{
    if(!order||!LyricMargin.validOrder(base,raw,order)){order=null;textEdit.lineOrder=null}
    else if(order.some((n,i)=>n!==i))textEdit.lineOrder=order.slice();
   }
  });
 };
 return Object.freeze({structure:LyricMargin.structure,swap:(raw,a,b)=>LyricMargin.move(raw,a,b).value,textGroups:raw=>LyricMargin.structure(raw).visible.map((p,i)=>({index:i+1,value:p.value,text:p.plain}))});
})();
