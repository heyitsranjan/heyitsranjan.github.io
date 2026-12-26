/* activity.js: the permanent activity log. Every tool call lands here, with its time, who made it,
   what it touched and whether it worked. Stored in this browser (IndexedDB), apart from the project,
   so starting a new project does not erase it. */
import {find,get,slideOf} from './store.js';

const recent=[],dirty=new Map(),watchers=new Set();
let last=0,timer,dbp;
const db=()=>dbp||(dbp=new Promise((ok,no)=>{const r=indexedDB.open('carousel-studio-log',1);r.onupgradeneeded=()=>r.result.createObjectStore('log',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}));
const run=(mode,fn)=>db().then(d=>new Promise((ok,no)=>{const t=d.transaction('log',mode),r=fn(t.objectStore('log'));t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error)}));
export const onActivity=fn=>{watchers.add(fn);return()=>watchers.delete(fn)};
export const recentCalls=()=>recent;

async function flush(){clearTimeout(timer);timer=null;if(!dirty.size)return;const batch=[...dirty.values()];dirty.clear();
  try{await run('readwrite',s=>{batch.forEach(e=>s.put(e))})}catch{ /* storage blocked: the log still works until the page closes */ }}
const later=()=>{if(!timer)timer=setTimeout(flush,300)};
addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});

/* Photos and project files are summarised, never copied into the log. */
const size=n=>n>1e6?(n/1e6).toFixed(1)+' MB':Math.max(1,Math.round(n/1e3))+' KB';
function trim(v,key){
  if(typeof v==='string')return v.startsWith('data:')||key==='json'||key==='svg'?`[file, ${size(v.length)}]`:v.startsWith('blob:')?'[uploaded file]':v.length>300?v.slice(0,300)+'…':v;
  if(Array.isArray(v))return v.length>40?[...v.slice(0,40).map(x=>trim(x)),`and ${v.length-40} more`]:v.map(x=>trim(x));
  if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,trim(x,k)]));
  return v;
}
/* Called before a tool runs, while the thing it touches still exists. */
export function begin(name,args,source,label){
  const e=args?.id&&find(args.id),p=args?.photo&&get().photos.find(p=>p.id===args.photo);
  return{name,args:trim(args||{}),source,on:e?label(e):p?p.name:args?.name||undefined,slide:e?slideOf(e):args?.slide};
}
/* Called when it ends. A drag or slider pull (same tx) stays one entry with a count. */
export function finish(entry,ok,value,tx){
  const now=Date.now(),top=recent[0];
  if(ok&&tx&&top?.ok&&top.tx===tx&&top.name===entry.name&&now-(top.until||top.at)<10000){top.args={...top.args,...entry.args};top.times=(top.times||1)+1;top.until=now;save(top);return}
  const e={id:last=Math.max(now*1000,last+1),at:now,...entry,ok};if(tx)e.tx=tx;
  if(!ok)e.error=String(value);else{const r=trim(value);if(r&&JSON.stringify(r).length<400)e.result=r}
  recent.unshift(e);if(recent.length>200)recent.pop();save(e);
}
function save(e){dirty.set(e.id,{...e});later();watchers.forEach(f=>f(e))}
export const note=(name,ok=true,detail)=>finish({name,args:{},source:'app'},ok,ok?undefined:detail);

export async function readAll(){await flush();try{const a=await run('readonly',s=>s.getAll());return a.length?a.reverse():[...recent]}catch{return[...recent]}}
export async function clearAll(){await flush();const n=(await readAll()).length;recent.length=0;try{await run('readwrite',s=>s.clear())}catch{}return n}

/* ---------- plain words ---------- */
const FIXED={ai_error:'Something went wrong with the AI',get_pack_format:'Read the pack format',download_pack:'Downloaded a pack',undo:'Undid a change',redo:'Redid a change',new_project:'Started a new project',load_project:'Opened a project file',save_project_file:'Saved a project file',app_open:'Opened the app',app_error:'Something went wrong in the app',set_palette:'Changed the colours',set_fonts:'Changed the fonts',set_background:'Changed the background',clear_activity:'Cleared the activity log',download_activity:'Downloaded the activity log',list_activity:'Read the activity log',get_project:'Read the project',list_elements:'Read the elements',list_photos:'Read the photo list',list_catalog:'Read the catalogue'};
const VERB={duplicate_element:'Duplicated',delete_element:'Deleted',align_element:'Aligned',move_layer:'Changed the layer order of',set_frame_style:'Changed the frame on',reset_photo:'Reset the photo in',select_element:'Selected',remove_photo:'Removed photo'};
export const sentence=e=>e.ok||e.name==='app_error'||e.name==='ai_error'?words(e):'Did not work: '+words(e).replace(/^./,c=>c.toLowerCase());
function words(e){
  const a=e.args||{},on=e.on||'an element';
  if(FIXED[e.name])return FIXED[e.name];
  if(e.name==='select_element'&&!a.id)return'Cleared the selection';
  if(VERB[e.name])return`${VERB[e.name]} ${on}`;
  switch(e.name){
    case'update_element':{const sized=a.width!==undefined||a.height!==undefined||a.size!==undefined,turned=a.rotation!==undefined;
      const v=a.text!==undefined?'Edited the text of':sized&&turned?'Resized and turned':sized?'Resized':turned?'Turned':a.x!==undefined||a.y!==undefined?'Moved':a.hidden!==undefined?(a.hidden?'Hid':'Showed'):a.locked!==undefined?(a.locked?'Locked':'Unlocked'):a.name!==undefined?'Renamed':a.color!==undefined?'Changed the colour of':a.border_width!==undefined?'Changed the border of':a.font?'Changed the font of':a.opacity!==undefined?'Changed the opacity of':'Changed';return`${v} ${on}`}
    case'delete_elements':return`Deleted ${e.result?.deleted??''} items`;case'move_elements':return`Moved ${a.ids?.length} item${a.ids?.length>1?'s':''}`;case'update_elements':return`${a.locked!==undefined?(a.locked?'Locked':'Unlocked'):a.hidden!==undefined?(a.hidden?'Hid':'Showed'):'Changed'} ${a.ids?.length} item${a.ids?.length>1?'s':''}`;case'duplicate_elements':return`Duplicated ${a.ids?.length} items`;case'copy_elements':return`${a.cut?'Cut':'Copied'} ${a.ids?.length} item${a.ids?.length>1?'s':''}`;case'paste_elements':return`Pasted ${e.result?.ids?.length??''} items`;
    case'adjust_photo':{const k=Object.keys(a).filter(k=>k!=='id').map(k=>k.startsWith('crop')?'position':k);return`Adjusted ${[...new Set(k)].join(', ')} on ${on}`}
    case'apply_filter':return a.all?`Applied the ${a.filter} filter to all photos`:`Applied the ${a.filter} filter to ${on}`;
    case'set_frame_photo':return a.photo?`Put a photo in ${on}`:`Took the photo out of ${on}`;
    case'add_photo':return`Uploaded ${a.name||'a photo'}`;
    case'place_photos':return`Placed ${e.result?.placed??a.photos?.length??''} photos on ${e.result?.slides??''} slides`;
    case'import_pack':return`Added a pack: ${['frames','elements','designs'].map(k=>[e.result?.[k],k]).filter(x=>x[0]).map(x=>x.join(' ')).join(', ')||'custom items'}`;case'import_svg':return`Made a custom ${e.result?.frames?'frame':'element'} from ${a.name||'an SVG'}`;case'import_picture':return`Made a custom ${a.as} from ${a.name||'a picture'}`;case'save_design':return`Saved the design ${a.name}`;case'apply_design':return`Applied the design ${(a.design||'').replace(/^my-/,'')}`;case'remove_custom':return`Removed ${(a.id||'').replace(/^my-/,'')} from the library`;case'spread_photos':return`Spread the photos over ${a.slides} slide${a.slides>1?'s':''}`;case'ai_request':return`Asked the AI: ${(a.text||'').slice(0,80)}`;case'create_design':return`Designed ${a.name?`“${a.name}”`:'a carousel'}, ${a.slides} slides`;case'add_frame':return'Added a photo frame';case'add_text':return`Added text “${(a.text||'').slice(0,40)}”`;case'add_decoration':return`Added ${a.kind}`;
    case'set_slide_count':return`Set the carousel to ${a.count} slides`;case'add_slide':return'Added a slide';case'delete_slide':return`Deleted slide ${a.slide}`;case'duplicate_slide':return`Duplicated slide ${a.slide}`;case'move_slide':return`Moved slide ${a.slide} to position ${a.to}`;
    case'shuffle':{const w=['layout','colors','fonts'].filter(k=>a[k]!==false);return`Shuffled ${w.join(', ')}${e.result?.look?` in the ${e.result.look} look`:''}`}case'shuffle_one':return a.part==='tilt'?'Shuffled the tilt':`Shuffled only the ${a.part}`;
    case'export_slide':return`Rendered slide ${a.slide}`;case'download_slides':return a.slide?`Exported slide ${a.slide}`:'Exported all slides';
    default:return e.name.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
  }
}
export const kind=e=>!e.ok?'problems':/^(add_photo|remove_photo|place_photos|set_frame_photo)$/.test(e.name)?'photos':/export|download|save_project|load_project|import_|save_design|remove_custom/.test(e.name)?'files':/^(get_|list_|app_|select_)/.test(e.name)?'other':'edits';
export const WHO={you:'You',agent:'Agent',app:'App'};
export const matches=(e,q)=>!q||(sentence(e)+' '+e.name+' '+(e.error||'')+' '+JSON.stringify(e.args)).toLowerCase().includes(q.toLowerCase());
const cell=v=>{let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return/[",\n\r]/.test(s)?'"'+s.replaceAll('"','""')+'"':s};
const stamp=t=>{const d=new Date(t),p=n=>String(n).padStart(2,'0');return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`};
export const toCSV=list=>'\ufeff'+['Time,Who,Activity,Slide,Worked,Problem,Tool,Input',...list.map(e=>[stamp(e.at),WHO[e.source]||e.source,sentence(e),e.slide,e.ok?'yes':'no',e.error,e.name,JSON.stringify(e.args)].map(cell).join(','))].join('\r\n');
