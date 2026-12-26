/* keys.js: keyboard shortcuts, copy and paste. They work anywhere in the editor except while typing in a box. */
import {W,get,ui,selected,chosen,select,selectMany,slideOf} from './store.js';
import {call} from './registry.js';
import {FRAME_IDS,WITH_TEXT} from './art.js';
import {goTo,zoom,setMode} from './stage.js';
import {run,added,shuffle,exporter,dialog,heading,btn} from './ui.js';
import {$,h,toast,attempt,pickFiles,uploadAndPlace} from './dom.js';

const mac=/Mac|iP(hone|ad)/.test(navigator.platform),MOD=mac?'⌘':'Ctrl';
const typing=t=>t.isContentEditable||t.tagName==='TEXTAREA'||t.tagName==='INPUT'&&!/^(range|checkbox|color|radio|button|file)$/.test(t.type);
const MARK='carousel-studio:copied';
let copied=false,fresh=false,pasteWait;   // fresh: we just copied, and the clipboard still needs our mark

export function selectAll(){
  const free=get().els.filter(e=>!e.hidden&&!e.locked),here=free.filter(e=>slideOf(e)===ui.slide),now=new Set(chosen().map(e=>e.id)),allHere=here.length&&here.every(e=>now.has(e.id));
  const pick=allHere||!here.length?free:here;if(!pick.length)return toast('Nothing to select. Locked and hidden items are left out.');
  selectMany(pick.map(e=>e.id));toast(pick===free&&get().slides>1?`${pick.length} selected on all slides`:`${pick.length} selected on slide ${ui.slide}${free.length>here.length?`. Press ${MOD}+A again for all slides`:''}`);
}
const ids=()=>chosen().map(e=>e.id);
export function remove(){const l=ids();if(!l.length)return;const r=l.length>1?run('delete_elements',{ids:l}):(run('delete_element',{id:l[0]}),null);if(r)toast(`${r.deleted} deleted. ${MOD}+Z brings them back.`)}
export function duplicate(){const l=ids();if(!l.length)return;if(l.length===1)return added(run('duplicate_element',{id:l[0]}));const r=run('duplicate_elements',{ids:l});if(r)selectMany(r.ids)}
function copy(cut){const l=ids();if(!l.length)return false;const r=run('copy_elements',{ids:l,cut});if(!r)return false;copied=true;toast(`${r.copied} ${cut?'cut':'copied'}`);return true}
function paste(){const r=run('paste_elements',{slide:ui.slide});if(r)selectMany(r.ids)}
const nudge=(x,y)=>{const l=chosen().filter(e=>!e.locked);if(l.length)run('move_elements',{ids:l.map(e=>e.id),dx:x,dy:y},'nudge'+l.map(e=>e.id).join())};
const layer=to=>{const l=chosen();(to==='front'||to==='forward'?l:[...l].reverse()).forEach(e=>run('move_layer',{id:e.id,to},'layer'+l.map(x=>x.id).join()))};
const flip=k=>{const l=chosen();if(l.length)run('update_elements',{ids:l.map(e=>e.id),[k]:!l.every(e=>e[k])})};

/* key: [what to press, what it does, action]. mod means Ctrl or Command. */
const KEYS={
  'mod+a':selectAll,'mod+d':duplicate,'mod+z':()=>run('undo'),'mod+shift+z':()=>run('redo'),'mod+y':()=>run('redo'),
  'mod+s':()=>run('save_project_file',{}),'mod+]':()=>layer('front'),'mod+[':()=>layer('back'),'mod+shift+a':()=>select(null),
  'delete':remove,'backspace':remove,
  'escape':()=>ui.adjust?setMode('main'):select(null),
  ']':()=>layer('forward'),'[':()=>layer('backward'),
  'l':()=>flip('locked'),'h':()=>flip('hidden'),
  't':()=>added(run('add_text',{text:'your text',slide:ui.slide})),
  'f':()=>{const l=chosen().filter(e=>e.type==='photo');if(!l.length)return toast('Select a photo first, then press F to change its frame.');const tx='f'+Date.now(),next=FRAME_IDS[(FRAME_IDS.indexOf(l[0].style)+1)%FRAME_IDS.length];l.forEach(e=>run('set_frame_style',{id:e.id,style:next},tx))},
  's':()=>shuffle(),'u':()=>pickFiles(true,uploadAndPlace),'e':()=>exporter(),
  '=':()=>zoom(1.25),'+':()=>zoom(1.25),'-':()=>zoom(1/1.25),'0':()=>zoom(0),
  'pageup':()=>goTo(Math.max(1,ui.slide-1)),'pagedown':()=>goTo(Math.min(get().slides,ui.slide+1)),'home':()=>goTo(1),'end':()=>goTo(get().slides),
  '?':()=>help()
};
addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing||$('dialog').open||typing(e.target))return;
  const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase(),onControl=/^(BUTTON|SELECT|INPUT|SUMMARY|A)$/.test(e.target.tagName);
  if(e.altKey&&!k.startsWith('arrow'))return;
  if(mod&&(k==='c'||k==='x')){fresh=!String(getSelection())&&copy(k==='x');return}     // no preventDefault: it would stop the copy or cut event that marks the clipboard
  if(mod&&k==='v'){clearTimeout(pasteWait);pasteWait=setTimeout(()=>{if(copied)paste()},120);return}     // for browsers that send no paste event here
  if(e.target.tagName==='SELECT'&&!mod)return;
  if(k.startsWith('arrow')){
    if(e.target.type==='range'||mod)return;const d=e.shiftKey?40:8,l=k==='arrowleft'?-1:k==='arrowright'?1:0,u=k==='arrowup'?-1:k==='arrowdown'?1:0;
    if(chosen().length){e.preventDefault();nudge(l*d,u*d)}else if(l&&!onControl){e.preventDefault();goTo(Math.max(1,Math.min(get().slides,ui.slide+l)))}return}
  if(k==='enter'){const s=selected();if(!s||s.locked||onControl)return;e.preventDefault();setMode(s.type==='text'||WITH_TEXT.includes(s.kind)?'text':'adjust');return}
  const name=(mod?'mod+':'')+(mod&&e.shiftKey?'shift+':'')+k,act=KEYS[name];
  if(!act||e.repeat&&!mod&&/^[a-z]$/.test(k))return;
  e.preventDefault();act();
});
/* Marking the clipboard lets paste tell our own copy from a newer picture or text. */
for(const t of['copy','cut'])addEventListener(t,e=>{if(!fresh||typing(e.target)||String(getSelection()))return;fresh=false;e.clipboardData?.setData('text/plain',MARK);e.preventDefault()});
addEventListener('paste',e=>{
  if(typing(e.target)||$('dialog').open)return;clearTimeout(pasteWait);
  const f=[...e.clipboardData?.files||[]].filter(f=>f.type.startsWith('image/')),t=(e.clipboardData?.getData('text/plain')||'').trim();
  if(f.length){e.preventDefault();return uploadAndPlace(f)}
  if(t&&t!==MARK){e.preventDefault();return added(run('add_text',{text:t.slice(0,300),slide:ui.slide,size:t.length>60?48:90,...(t.length>20&&{width:920})}))}
  if(copied){e.preventDefault();paste()}
});

export function help(){
  const row=(k,t)=>[h('dt',{},...k.split(' ').map(x=>x==='or'?' or ':h('kbd',{},x))),h('dd',{},t)],m=x=>`${MOD} ${x}`;
  dialog('Keyboard shortcuts',heading('Select'),h('dl',{class:'keys'},...[[m('A'),'Select all on this slide. Press again for all slides'],['Shift Click','Add or remove an item'],['Shift Drag','Draw a box around items'],['Esc','Select nothing']].flatMap(x=>row(...x))),
    heading('Edit'),h('dl',{class:'keys'},...[['Delete or Backspace','Delete'],[m('C'),'Copy'],[m('X'),'Cut'],[m('V'),'Paste items, a picture or text'],[m('D'),'Duplicate'],[m('Z'),'Undo'],[m('Shift Z'),'Redo'],['← ↑ ↓ →','Move. Hold Shift for bigger steps'],['Enter','Adjust a photo or edit text'],['F','Next frame'],['L','Lock or unlock'],['H','Hide or show']].flatMap(x=>row(...x))),
    heading('Layers'),h('dl',{class:'keys'},...[[']','Forward'],['[','Backward'],[m(']'),'To the front'],[m('['),'To the back']].flatMap(x=>row(...x))),
    heading('App'),h('dl',{class:'keys'},...[['T','Add text'],['U','Upload photos'],['S','Shuffle'],['E','Export'],[m('S'),'Save project file'],['← →','Previous or next slide, with nothing selected'],['+ or -','Zoom'],['0','Fit to screen'],['?','Show this list']].flatMap(x=>row(...x))));
}
