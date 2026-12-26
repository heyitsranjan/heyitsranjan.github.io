/* store.js: the project as plain JSON, plus undo, selection and autosave.
   Only tools.js should call mutate(). Everything else reads. */
export const W=1080,H=1350,MAX_SLIDES=20;
export const PALETTES=[['#f4efe6','#1d2b53','#e4572e'],['#10261f','#f2e9d0','#d9a441'],['#ffd9e0','#3a1030','#d6336c'],['#e3ecff','#14213d','#3b4cf0'],['#171717','#f5f5f5','#c6f432'],['#cfe8d5','#20342a','#ff7a59'],['#ffffff','#111111','#ff5a36'],['#2b1a3d','#fbe9ff','#ff9f68'],['#fff1b8','#33260a','#e0483e'],['#d8eef2','#0f3440','#f26b5e'],['#0e1030','#f4f1ff','#ffcf5c'],['#ffe3ea','#7a0f33','#e01e5a'],['#fff6e5','#4a2a16','#d9482b'],['#cdeef0','#123c4a','#ff8a5c'],['#ece6ff','#2c1f5c','#8a5cf6']];
export const FONT_PAIRS=[['Bricolage Grotesque','DM Sans'],['DM Serif Display','Caveat'],['Anton','DM Sans'],['Caveat','DM Sans'],['Fraunces','Space Mono'],['Syne','DM Sans'],['Abril Fatface','Caveat'],['Permanent Marker','Space Mono']];

export const blank=(slides=4)=>({version:2,slides,palette:[...PALETTES[0]],fonts:[...FONT_PAIRS[0]],background:{mode:'one',color:null,photo:null,each:[]},photos:[],els:[],next:1});
let state=blank(),past=[],future=[],lastTx=null;
export const ui={sel:null,many:[],slide:1,adjust:false,busy:false};

const subs=new Set();
export const subscribe=fn=>(subs.add(fn),()=>subs.delete(fn));
export const emit=what=>subs.forEach(f=>f(what));
export const get=()=>state;
export const find=id=>state.els.find(e=>e.id===id);
export const selected=()=>find(ui.sel);
/* Everything selected, bottom layer first: one element, several, or none. */
export const chosen=()=>ui.many.length?state.els.filter(e=>ui.many.includes(e.id)):[selected()].filter(Boolean);
export const slideOf=e=>Math.min(state.slides,Math.max(1,Math.floor((e.x+e.w/2)/W)+1));
export const newId=(s,p)=>p+'_'+s.next++;

/* Calls sharing a tx (one drag, one slider pull) become a single undo step. */
let group=null;
/* While set, separate changes join into one undo step. Used for a whole AI turn. */
export const setGroup=g=>group=g;
export function mutate(fn,tx=group){
  const before=JSON.stringify(state);
  let out;
  try{out=fn(state)}catch(err){state=JSON.parse(before);throw err}
  if(JSON.stringify(state)!==before){
    if(!tx||tx!==lastTx){past.push(before);if(past.length>80)past.shift()}
    future=[];lastTx=tx||null;emit('state');
  }
  return out;
}
/* Changes that are not the person's edits, such as measuring text after fonts load. */
export function quiet(fn){fn(state);emit('state')}
function swap(from,to){if(!from.length)return false;to.push(JSON.stringify(state));state=JSON.parse(from.pop());lastTx=null;if(!find(ui.sel))ui.sel=null;ui.many=ui.many.filter(find);if(ui.many.length<2){ui.sel=ui.sel||ui.many[0]||null;ui.many=[]}emit('state');return true}
export const undo=()=>swap(past,future),redo=()=>swap(future,past);
/* The project as it was before the latest change, and as it was before the latest undo. */
export const beforeLast=()=>past.at(-1),beforeUndo=()=>future.at(-1);
export const canUndo=()=>past.length>0,canRedo=()=>future.length>0;
export function replaceState(s){state=s;past=[];future=[];lastTx=null;ui.sel=null;ui.many=[];emit('state')}
export function select(id){if(ui.sel===id&&!ui.many.length)return;ui.sel=id;ui.many=[];ui.adjust=false;emit('select')}
export function selectMany(ids){const l=[...new Set(ids)].filter(find);if(l.length<2)return select(l[0]||null);ui.sel=null;ui.many=l;ui.adjust=false;emit('select')}
export function setUI(p){Object.assign(ui,p);emit('ui')}

/* Autosave in this browser (IndexedDB). Fails silently where storage is blocked. */
let dbp;
const db=()=>dbp||(dbp=new Promise((ok,no)=>{const r=indexedDB.open('carousel-studio',1);r.onupgradeneeded=()=>{r.result.createObjectStore('photos');r.result.createObjectStore('project')};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}));
const op=(name,mode,fn)=>db().then(d=>new Promise((ok,no)=>{const r=fn(d.transaction(name,mode).objectStore(name));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}));
export const savePhoto=(id,rec)=>op('photos','readwrite',s=>s.put(rec,id)).catch(()=>{});
export const readPhoto=id=>op('photos','readonly',s=>s.get(id)).catch(()=>null);
export const readProject=()=>op('project','readonly',s=>s.get('current')).catch(()=>null);
export const clearPhotos=()=>op('photos','readwrite',s=>s.clear()).catch(()=>{});
/* Drop stored photos the project no longer uses. Run at start-up, when there is no undo to serve. */
export async function prunePhotos(){try{const keep=new Set(state.photos.map(p=>p.id));for(const k of await op('photos','readonly',s=>s.getAllKeys()))if(!keep.has(k))await op('photos','readwrite',s=>s.delete(k))}catch{}}
let timer;
const saveNow=()=>op('project','readwrite',s=>s.put(JSON.stringify(state),'current')).catch(()=>{});
export function autosave(){subscribe(w=>{if(w==='state'){clearTimeout(timer);timer=setTimeout(saveNow,500)}});addEventListener('pagehide',saveNow)}
