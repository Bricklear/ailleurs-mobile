/* Web Share Target: separate local inbox, preserved until an import succeeds. */
(function(root){
'use strict';
const DB='ailleurs-share-inbox-v1',STORE='shares';
function open(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function tx(mode,fn){const db=await open();try{return await new Promise((resolve,reject)=>{const t=db.transaction(STORE,mode),r=fn(t.objectStore(STORE));t.oncomplete=()=>resolve(r.result);t.onerror=t.onabort=()=>reject(t.error||Error('Stockage du partage indisponible'));})}finally{db.close()}}
const put=record=>tx('readwrite',s=>s.put(record)),all=()=>tx('readonly',s=>s.getAll()),remove=id=>tx('readwrite',s=>s.delete(id));
function fromForm(f){const files=f.getAll('photos').filter(x=>x instanceof Blob&&x.size>0);if(files.length>30||files.some(x=>x.size>75*1024*1024)||files.reduce((n,x)=>n+x.size,0)>250*1024*1024)throw Error('Partage trop volumineux (30 photos, 75 Mo par photo, 250 Mo au total).');return {id:crypto.randomUUID(),created:new Date().toISOString(),title:String(f.get('title')||'').slice(0,160),text:String(f.get('text')||'').slice(0,200000),url:String(f.get('url')||'').slice(0,4096),files:files.map(file=>({id:crypto.randomUUID(),file,name:file.name||'Photo'}))}}
function urlFrom(record){for(const x of [record.url,record.text,record.title]){const m=String(x||'').match(/https?:\/\/[^\s<>"']+/i);if(!m)continue;try{const u=new URL(m[0]);if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password)return u.href.slice(0,4096)}catch{}}return ''}
function cleanText(record,url){return String(record.text||'').replace(url||/$(?!)/,'').trim()}
root.ShareInbox={put,all,remove,fromForm,urlFrom,cleanText};
})(globalThis);
