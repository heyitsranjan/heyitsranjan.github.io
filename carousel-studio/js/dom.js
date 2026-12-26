/* dom.js: small helpers shared by the interface files. */
import {call} from './registry.js';
import {find} from './store.js';
import {offer,withdraw} from './original.js';
export const $=id=>document.getElementById(id);
export function h(tag,props={},...kids){const e=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(v==null||v===false)continue;if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k==='class')e.className=v;else if(k==='selected'||k==='value'&&tag!=='option')e[k]=v;else e.setAttribute(k,v===true?'':v)}if(props.value!==undefined&&tag==='input')e.value=props.value;e.append(...kids.flat().filter(k=>k!=null&&k!==false));return e}
const P={spark:'M9 2.500l1.700 5.300L16 9.500l-5.300 1.700L9 16.500l-1.700-5.300L2 9.500l5.300-1.700zM16 13.500l.7 1.800 1.800.7-1.800.7-.7 1.800-.7-1.800-1.800-.7 1.800-.7z',clock:'M10 2.500a7.500 7.500 0 1 0 0 15 7.500 7.500 0 0 0 0-15zM10 6v4.500l3 1.800',image:'M3 4h14v12H3zM3 13l4-4 4 4 2-2 4 4M13 7.5h.01',frame:'M3 3h14v14H3zM6 6h8v6H6z',star:'M10 2.5l2.2 5 5.3.5-4 3.6 1.2 5.3L10 14.100l-4.700 2.800 1.200-5.300-4-3.600 5.300-.5z',type:'M4 5V3.500h12V5M10 3.500v13M7.500 16.500h5',palette:'M10 2.500a7.500 7.500 0 1 0 0 15c1.500 0 1.800-1 1.300-2-.6-1.300.2-2.500 1.700-2.500h2c1.500 0 2.500-1 2.500-2.600 0-4.400-3.400-7.900-7.500-7.900zM6.500 9h.01M9 6h.01M13 6.500h.01',layers:'M10 3l7.500 4L10 11 2.500 7zM2.500 10.500L10 14.500l7.500-4M2.500 13.800L10 17.800l7.500-4',sliders:'M3 6h7M14 6h3M3 14h3M10 14h7M12 4v4M8 12v4',undo:'M7 4L3.500 7.500 7 11M3.500 7.500h8a4.500 4.500 0 0 1 0 9H8',redo:'M13 4l3.500 3.500L13 11M16.500 7.500h-8a4.500 4.500 0 0 0 0 9H12',shuffle:'M3 6h3l8 8h3M3 14h3l2.500-2.500M11.500 8.500L14 6h3M15 3.500L17.500 6 15 8.500M15 11.500l2.500 2.500-2.500 2.500',down:'M10 4v12M5 11l5 5 5-5',up:'M10 16V4M5 9l5-5 5 5',copy:'M7 7h10v10H7zM13 7V3H3v10h4',trash:'M3.500 5.500h13M8 5.500V3.500h4v2M5 5.500l.8 11h8.400l.8-11M8.500 8.500v5M11.500 8.500v5',lock:'M5 9h10v8H5zM7 9V6.500a3 3 0 0 1 6 0V9',unlock:'M5 9h10v8H5zM7 9V6.500a3 3 0 0 1 5.800-1',eye:'M2 10s3-5.500 8-5.500S18 10 18 10s-3 5.500-8 5.500S2 10 2 10zM10 12.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400z',off:'M3 3l14 14M7.500 5c.8-.3 1.600-.5 2.500-.5 5 0 8 5.500 8 5.500a14 14 0 0 1-2.300 2.900M12.500 15c-.8.3-1.600.5-2.500.5-5 0-8-5.500-8-5.500a14 14 0 0 1 2.300-2.900',grip:'M7.500 5h.01M12.500 5h.01M7.500 10h.01M12.500 10h.01M7.500 15h.01M12.500 15h.01',plus:'M10 4v12M4 10h12',minus:'M4 10h12',left:'M12 4l-6 6 6 6',right:'M8 4l6 6-6 6',x:'M5 5l10 10M15 5L5 15',menu:'M3 5.500h14M3 10h14M3 14.500h14',tools:'M4 5l4 5-4 5M10 15h6',save:'M10 3v9M6 8.500l4 4 4-4M3.500 16.500h13',flip:'M10 3v14M7 6L3 14h4zM13 6l4 8h-4z',reset:'M4 10a6 6 0 1 0 2-4.500M6 2.500v3.200h3.200',al:'M3 3v14M6 6h10v3H6zM6 12h6v3H6z',ac:'M10 3v14M4 6h12v3H4zM6.500 12h7v3h-7z',ar:'M17 3v14M4 6h10v3H4zM8 12h6v3H8z',at:'M3 3h14M5 6h3v10H5zM11 6h3v6h-3z',am:'M3 10h14M5 4h3v12H5zM11 6.500h3v7h-3z',ab:'M3 17h14M5 4h3v10H5zM11 8h3v6h-3z'};
export function icon(name){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 20 20');s.setAttribute('aria-hidden','true');const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',P[name]||P.plus);s.append(p);return s}
let timer;
export function toast(msg,bad){const t=$('toast');t.textContent=msg;t.className=bad?'bad':'';t.hidden=false;clearTimeout(timer);timer=setTimeout(()=>t.hidden=true,bad?5500:2600)}
/* Run something from a button; show any problem in plain words. */
export function attempt(fn){try{const r=fn();if(r?.then)return r.catch(e=>{toast(e.message,true)});return r}catch(e){toast(e.message,true)}}
let onPick=null;
$('file').addEventListener('change',e=>{const f=[...e.target.files],cb=onPick;e.target.value='';onPick=null;if(f.length&&cb)cb(f)});
export function pickFiles(multiple,cb,accept='image/*'){const i=$('file');i.multiple=multiple;i.accept=accept;onPick=cb;i.click()}
let n=0;
export async function importFiles(files,tx='import'+(++n)){
  const ids=[];let i=0;for(const f of files){toast(files.length>1?`Adding photo ${++i} of ${files.length}`:'Adding photo');const u=URL.createObjectURL(f);offer(u,f);
    try{ids.push((await call('add_photo',{src:u,name:f.name,keep_transparency:/png|webp/.test(f.type)},{tx})).photo)}catch(e){toast(`${f.name}: ${e.message}`,true)}finally{withdraw(u);URL.revokeObjectURL(u)}}
  return{ids,tx};
}
/* planner.js sets this: it asks how many slides to use. */
let planner=null;export const setPlanner=fn=>planner=fn;
export const uploadAndPlace=files=>attempt(async()=>{const {ids,tx}=await importFiles(files);if(ids.length)await planner(ids,tx)});
export const pickPhotoFor=id=>pickFiles(false,f=>attempt(async()=>{const {ids}=await importFiles(f);if(ids[0]&&find(id)){call('set_frame_photo',{id,photo:ids[0]});toast('Photo added')}}));
