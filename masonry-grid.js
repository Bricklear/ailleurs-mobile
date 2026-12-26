/* ailleurs. — grille compacte, même ordre de lecture, hauteur propre à chaque vignette. */
'use strict';
window.AilleursMasonry=(()=>{
 let active=null;
 // Les objets restent dans leur ordre d'origine. Le suivant va dans la colonne la plus courte.
 function plan(items,columns,gap=8,row=4){
  const n=Math.max(1,Math.floor(columns)),bottom=Array(n).fill(1),slots=[];
  for(const item of items){
   const span=Math.max(1,Math.ceil((Math.max(0,item.height)+gap)/row));
   if(item.full){const start=Math.max(...bottom);slots.push({column:1,start,span,full:true});bottom.fill(start+span)}
   else {let col=0;for(let i=1;i<n;i++)if(bottom[i]<bottom[col])col=i;
    const start=bottom[col];slots.push({column:col+1,start,span,full:false});bottom[col]=start+span}
  }
  return slots;
 }
 function clear(){
  if(!active)return;
  const a=active;active=null;a.observer?.disconnect();if(a.frame!==null)cancelAnimationFrame(a.frame);
  window.removeEventListener('resize',a.schedule);
  a.grid.classList.remove('ailleurs-masonry');a.grid.style.removeProperty('--masonry-row');
  for(const child of a.children){child.style.removeProperty('grid-row');child.style.removeProperty('grid-column')}
 }
 function mount(grid,selector){
  clear();if(!grid)return;
  const children=Array.from(grid.children);if(!children.some(c=>c.matches(selector)))return;
  const a={grid,children,observer:null,frame:null,schedule:null,width:0};active=a;
  function layout(){
   a.frame=null;if(active!==a||!grid.isConnected||!grid.clientWidth)return;
   // En relayout responsive, retirer les positions explicites pour ne pas
   // compter les anciennes colonnes implicites après rotation/rétrécissement.
   if(a.width!==grid.clientWidth){a.width=grid.clientWidth;for(const child of children){child.style.removeProperty('grid-row');child.style.removeProperty('grid-column')}}
   // Les colonnes restent celles du CSS responsive existant.
   const computed=getComputedStyle(grid),tracks=computed.gridTemplateColumns.trim().split(/\s+/).filter(x=>/^\d+(?:\.\d+)?px$/.test(x)&&parseFloat(x)>0);
   const count=tracks.length;if(!count)return;
   const gap=Math.max(0,parseFloat(computed.columnGap)||8);
   if(!grid.classList.contains('ailleurs-masonry'))grid.classList.add('ailleurs-masonry');
   const items=children.map(c=>({height:c.getBoundingClientRect().height,full:!c.matches(selector)}));
   // Granularité fine, tout en restant sous la limite de pistes des très grandes bibliothèques.
   const total=items.reduce((sum,i)=>sum+i.height+gap,0),row=Math.max(4,Math.ceil(total/Math.max(1,count)/3000));
   grid.style.setProperty('--masonry-row',row+'px');
   const slots=plan(items,count,gap,row);
   for(let i=0;i<children.length;i++){
    const c=children[i],s=slots[i],column=s.full?'1 / -1':String(s.column),r=s.start+' / span '+s.span;
    if(c.style.gridColumn!==column)c.style.gridColumn=column;
    if(c.style.gridRow!==r)c.style.gridRow=r;
   }
  }
  a.schedule=()=>{if(active===a&&a.frame===null)a.frame=requestAnimationFrame(layout)};
  // Donner immédiatement une taille à la grille avant le chargement des miniatures.
  layout();
  if(typeof ResizeObserver==='function'){a.observer=new ResizeObserver(a.schedule);a.observer.observe(grid);children.forEach(child=>a.observer.observe(child))}
  window.addEventListener('resize',a.schedule,{passive:true});
  if(document.fonts?.ready)document.fonts.ready.then(a.schedule).catch(()=>{});
 }
 return Object.freeze({mount,clear,plan});
})();
