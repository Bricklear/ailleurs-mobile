'use strict';
// Home and Artist are views of the Mac-owned snapshot. No new write/Drive path.
window.MobileIdentity=(()=>{
 const IMAGE=/^data:image\/(png|jpeg|webp|gif);base64,/;
 let homeId=null,artistId=null,homeGallery=false,homeManual=false,artistManual=false;
 const el=(tag,cls='',text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n};
 const action=(label,fn,cls='')=>{const b=el('button',cls,label);b.type='button';b.onclick=fn;return b};
 const images=owner=>(Array.isArray(owner?.images)?owner.images:[]).filter(im=>im&&typeof im.id==='string'&&(IMAGE.test(im.data||'')||(mobileAssetOK(im.asset)&&/^image\/(png|jpeg|webp|gif)$/.test(im.asset.type))));
 const main=(owner,list=images(owner))=>list.find(x=>x.id===owner?.coverImageId)||list.at(-1)||null;
 function renderImage(im,cls='',full=false){
  const n=el('img',cls);n.alt=im?.name||'Photographie';n.decoding='async';n.loading=full?'eager':'lazy';
  if(!im)return n;
  const thumb=IMAGE.test(im.thumb||'')?im.thumb:null,data=IMAGE.test(im.data||'')?im.data:null;
  if(full&&data)n.src=data;else if(thumb)n.src=thumb;else if(data)n.src=data;
  if((full&&!data||!n.src)&&mobileAssetOK(im.asset)){
   // Show the synced thumbnail immediately, and use the existing verified media
   // cache for the actual photo. Failed/offline full-size loads keep the preview.
   void mobileMedia({mobileRef:true,asset:im.asset}).then(async blob=>{
    if(!n.isConnected)return;
    const url=URL.createObjectURL(blob);
    const release=()=>URL.revokeObjectURL(url);
    n.addEventListener('load',release,{once:true});n.addEventListener('error',release,{once:true});n.src=url;
   }).catch(()=>{if(!n.src)n.alt='Photographie indisponible hors connexion'});
  }
  return n;
 }
 function safeURL(raw){try{let v=String(raw||'').trim();if(!v)return null;if(!/^[a-z][a-z0-9+.-]*:/i.test(v))v='https://'+v;const u=new URL(v);return ['https:','http:'].includes(u.protocol)&&u.hostname?u.href:null}catch{return null}}
 function frame(im){
  const f=im?.framing||{},clamp=(n,lo,hi,d)=>Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):d;
  return {mode:['contain','cover','free'].includes(f.mode)?f.mode:'contain',opacity:clamp(f.opacity,.1,1,.65),zoom:clamp(f.zoom,.5,3,1),x:clamp(f.x,-50,50,0),y:clamp(f.y,-50,50,0)};
 }
 function thumbnails(list,selected,onSelect){
  const strip=el('div','mobile168-thumbnails');strip.setAttribute('aria-label','Photographies');
  for(const im of list){
   const b=action('',()=>onSelect(im.id),'mobile168-thumb'+(im.id===selected?' selected':''));
   b.title=im.name||'Photographie';b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(im.id===selected));b.append(renderImage(im));strip.append(b);
  }return strip;
 }
 function renderHome(host,lib,onCapture){
  const owner=lib?.home,list=images(owner);
  let current=(homeManual||owner?.random)?list.find(x=>x.id===homeId):main(owner,list);
  if(!current)current=owner?.random&&list.length?list[Math.floor(Math.random()*list.length)]:main(owner,list);homeId=current?.id||null;
  const section=el('section','mobile168-home');
  const content=el('div','mobile168-home-content');section.append(content);
  function paint(){
   content.replaceChildren();const im=list.find(x=>x.id===homeId);
   if(im){
    const border=el('div','mobile168-home-frame'),stage=el('div','mobile168-home-stage');const f=frame(im);
    stage.dataset.mode=f.mode;stage.style.setProperty('--home-opacity',String(f.opacity));stage.style.setProperty('--home-zoom',String(f.zoom));stage.style.setProperty('--home-x',f.x+'%');stage.style.setProperty('--home-y',f.y+'%');
    const ratio=Number.isFinite(im.width)&&im.width>0&&Number.isFinite(im.height)&&im.height>0?Math.max(.5,Math.min(4,im.width/im.height)):4/3;
    stage.style.aspectRatio=String(ratio);border.style.maxWidth='min(100%, '+Math.round(ratio*50)+'dvh, 590px)';stage.append(renderImage(im,'mobile168-home-photo',true));border.append(stage);content.append(border);
   }else content.append(el('p','mobile168-empty','Aucune photographie d’accueil synchronisée.'));
   if(list.length){
    const gallery=action('Photographies · '+list.length,()=>{homeGallery=!homeGallery;paint()},'mobile168-quiet');gallery.setAttribute('aria-expanded',String(homeGallery));content.append(gallery);
    if(homeGallery)content.append(thumbnails(list,homeId,id=>{homeManual=true;homeId=id;paint()}));
   }
  }
  paint();const capture=action('Nouvelle capture',onCapture,'mobile168-capture');section.append(capture);host.append(section);return section;
 }
 function renderArtist(host,lib){
  const owner=lib?.artist,list=images(owner);let current=(artistManual?list.find(x=>x.id===artistId):null)||main(owner,list);artistId=current?.id||null;
  const section=el('section','mobile168-artist'),heading=el('h2','','Artiste');section.append(heading);
  const columns=el('div','mobile168-artist-columns'),gallery=el('div','mobile168-artist-gallery'),identity=el('div','mobile168-artist-info');
  function paintGallery(){
   gallery.replaceChildren();const im=list.find(x=>x.id===artistId);
   if(im){
    const figure=el('figure','mobile168-portrait-frame');figure.append(renderImage(im,'mobile168-portrait',true));if(im.name)figure.append(el('figcaption','mobile168-caption',im.name));gallery.append(figure);
    if(list.length>1)gallery.append(thumbnails(list,artistId,id=>{artistManual=true;artistId=id;paintGallery()}));
   }else gallery.append(el('p','mobile168-empty','Aucun portrait synchronisé.'));
  }
  paintGallery();
  const texts=(Array.isArray(owner?.textBlocks)?owner.textBlocks:[]).filter(t=>t&&(String(t.title||'').trim()||String(t.text||'').trim()));
  if(texts.length){
   const group=el('div','mobile168-identity-group');group.append(el('h3','','Textes'));
   for(const t of texts){const block=el('div','mobile168-text-block');if(t.title)block.append(el('h4','',t.title));if(t.text)block.append(el('p','mobile168-text',t.text));group.append(block)}identity.append(group);
  }
  const links=(Array.isArray(owner?.links)?owner.links:[]).filter(l=>l&&safeURL(l.url));
  if(links.length){
   const group=el('div','mobile168-identity-group');group.append(el('h3','','Liens'));
   for(const l of links){const url=safeURL(l.url),a=el('a','mobile168-link');a.href=url;a.target='_blank';a.rel='noopener noreferrer';
    if(IMAGE.test(l.thumbnail||'')){const thumb=el('img');thumb.src=l.thumbnail;thumb.alt='';thumb.loading='lazy';a.append(thumb)}
    const info=el('span','mobile168-link-info');info.append(el('strong','',l.title||new URL(url).hostname),el('small','',l.description||new URL(url).hostname));a.append(info);group.append(a);
   }identity.append(group);
  }
  if(!texts.length&&!links.length)identity.append(el('p','mobile168-empty','Aucun texte ni lien synchronisé.'));
  columns.append(gallery,identity);section.append(columns);host.append(section);return section;
 }
 function renderPortrait(button,lib,active=false){
  if(!button)return;button.replaceChildren();const im=main(lib?.artist);
  if(im)button.append(renderImage(im,'mobile168-header-portrait'));
  button.append(el('span','','Artiste'));button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label','Ouvrir l’espace artiste');
 }
 return Object.freeze({renderHome,renderArtist,renderPortrait,resetHome:()=>{homeId=null;homeGallery=false;homeManual=false},resetArtist:()=>{artistId=null;artistManual=false},safeURL,frame,images,main});
})();
