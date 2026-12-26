/* packs.js: the universal file format. One JSON file can hold frames, elements and designs, or any one
   of them. Files may come from strangers, so everything is checked and rebuilt field by field:
   nothing in a pack can run code or load anything from the internet. See FORMAT.md. */
import {W,H,MAX_SLIDES,PALETTES,FONT_PAIRS,get,newId,slideOf} from './store.js';
import {CUSTOM,registerCustom,unregisterCustom,FONTS,FRAME_IDS,DECO_IDS,FRAMES,DECOS,BORDERS} from './art.js';
import {fitText,textWidth} from './render.js';
import {canvas} from './images.js';
import {fromSVG} from './svg.js';

export const DESIGNS=new Map();
const HEXES=/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i,TYPES=['rect','ellipse','line','path','text','image','photo'];

/* ---------- checking ---------- */
class Check{
  constructor(){this.errors=[]}
  fail(at,msg){if(this.errors.length<8)this.errors.push(`${at}: ${msg}`);return undefined}
  num(o,k,at,lo,hi,d){const v=o[k];if(v===undefined)return d;return typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi?v:this.fail(at,`"${k}" should be a number from ${lo} to ${hi}`)??d}
  str(o,k,at,max,d){const v=o[k];if(v===undefined)return d;return typeof v==='string'&&v.length<=max?v:this.fail(at,`"${k}" should be text, up to ${max} characters`)??d}
  one(o,k,at,list,d){const v=o[k];if(v===undefined)return d;return list.includes(v)?v:this.fail(at,`"${k}" should be one of ${list.join(', ')}`)??d}
  colour(o,k,at,d){const v=o[k];if(v===undefined)return d;return typeof v==='string'&&(HEXES.test(v)||['accent','ink','background','none'].includes(v))?v:this.fail(at,`"${k}" should be a hex colour like #ff5500, or accent, ink, background or none`)??d}
  list(o,k,at,max){const v=o[k];if(v===undefined)return[];if(!Array.isArray(v)){this.fail(at,`"${k}" should be a list in [ ]`);return[]}if(v.length>max){this.fail(at,`"${k}" can hold up to ${max}`);return[]}return v}
}
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,50);
const ownId=(s,fallback)=>{const t=slug(s||fallback)||'item';return t.startsWith('my-')?t:'my-'+t};

function block(c,b,at,images,used){
  if(!obj(b))return c.fail(at,'should be a block in { }');
  const type=c.one(b,'type',at,TYPES);if(!type)return b.type===undefined?c.fail(at,`needs a "type": ${TYPES.join(', ')}`):undefined;
  const o={type},n=(k,lo,hi)=>{const v=c.num(b,k,at,lo,hi);if(v!==undefined)o[k]=v};
  if(b.inset!==undefined){const i=typeof b.inset==='number'?[b.inset,b.inset,b.inset,b.inset]:b.inset;if(Array.isArray(i)&&i.length===4&&i.every(v=>typeof v==='number'&&v>=-4000&&v<=4000))o.inset=i;else c.fail(at,'"inset" should be a number, or [top, right, bottom, left]')}
  n('x',-8000,8000);n('y',-8000,8000);n('w',-8000,8000);n('h',-8000,8000);n('radius',0,4000);n('rotate',-360,360);n('opacity',0,1);n('strokeWidth',0,1000);
  for(const k of ['fill','stroke']){const v=c.colour(b,k,at);if(v)o[k]=v}
  if(b.shadow===true)o.shadow=true;
  if(b.dash!==undefined){if(Array.isArray(b.dash)&&b.dash.length<=8&&b.dash.every(v=>typeof v==='number'&&v>=0&&v<=2000)&&b.dash.some(v=>v>0))o.dash=b.dash;else c.fail(at,'"dash" should be a list of numbers like [20, 10]')}
  if(b.d!==undefined){if(typeof b.d==='string'&&b.d.length<=20000&&/^\s*[Mm][\sMmLlHhVvCcSsQqTtAaZz0-9eE+\-.,]*$/.test(b.d))o.d=b.d;else c.fail(at,'"d" should be an SVG path that starts with M')}
  if(b.matrix!==undefined){if(Array.isArray(b.matrix)&&b.matrix.length===6&&b.matrix.every(v=>typeof v==='number'&&Math.abs(v)<1e5))o.matrix=b.matrix;else c.fail(at,'"matrix" should be six numbers')}
  if(b.evenodd===true)o.evenodd=true;if(b.cap==='round')o.cap='round';
  if(type==='path'&&b.d===undefined)c.fail(at,'a path needs "d", its SVG path');
  if(type==='photo'){const v=c.one(b,'shape',at,['rect','ellipse']);if(v)o.shape=v}
  if(type==='text'){o.text=c.str(b,'text',at,300,'');o.font=c.one(b,'font',at,FONTS,'DM Sans');n('size',1,2000);o.align=c.one(b,'align',at,['left','center','right'],'center');if(b.editable===true)o.editable=true}
  if(type==='image'){const k=b.image;if(typeof k!=='string'||!Object.hasOwn(images,k))c.fail(at,`"image" should name a picture listed under "images"`);else{o.image=k;used.add(k)}}
  return o;
}
function drawing(c,d,at,shared,kind){
  if(!obj(d))return c.fail(at,'should be in { }');
  const name=c.str(d,'name',at,60)||c.str(d,'id',at,60)||(kind==='frame'?'My frame':'My element'),images={...shared,...pictures(c,d.images,at)},used=new Set();
  const o={id:ownId(d.id,name),name,width:c.num(d,'width',at,10,4000,600),height:c.num(d,'height',at,10,4000,kind==='frame'?720:600)};
  if(d.fixed===true)o.fixed=true;
  o.blocks=c.list(d,'blocks',at,200).map((b,i)=>block(c,b,`${at}, block ${i+1}`,images,used)).filter(Boolean);
  if(!o.blocks.length)c.fail(at,'needs at least one block in "blocks"');
  const photo=o.blocks.some(b=>b.type==='photo');
  if(kind==='frame'&&o.blocks.length&&!photo)c.fail(at,'a frame needs a block with "type": "photo", where the picture goes');
  if(kind==='element'&&photo)c.fail(at,'an element cannot hold a photo. Put it under "frames" instead');
  if(used.size)o.images=Object.fromEntries([...used].map(k=>[k,images[k]]));
  return o;
}
function pictures(c,v,at){
  if(v===undefined)return{};if(!obj(v)){c.fail(at,'"images" should be in { }');return{}}
  const out={};for(const [k,u] of Object.entries(v).slice(0,200)){if(typeof u==='string'&&/^data:image\/(png|jpeg|webp|svg\+xml)[;,]/.test(u)&&u.length<8e6)out[k]=u;else c.fail(at,`image "${k}" should be a PNG, JPEG, WebP or SVG data URL under 6 MB. Web addresses are not allowed`)}
  return out;
}
const ADJ={zoom:[1,4],x:[0,1],y:[0,1],brightness:[-100,100],contrast:[-100,100],saturation:[-100,100],warmth:[-100,100]};
function design(c,d,at,known){
  if(!obj(d))return c.fail(at,'should be in { }');
  const name=c.str(d,'name',at,60)||c.str(d,'id',at,60)||'My design',o={id:ownId(d.id,name),name,slides:Math.round(c.num(d,'slides',at,1,MAX_SLIDES,1))};
  const p=d.palette||{};o.palette={};if(!obj(p))c.fail(at,'"palette" should have background, ink and accent');else['background','ink','accent'].forEach((k,i)=>{const v=p[k];if(v!==undefined&&!/^#[0-9a-f]{6}$/i.test(v))c.fail(at,`palette "${k}" should be a hex colour like #ff5500`);o.palette[k]=v||PALETTES[0][i]});
  const f=d.fonts||{};o.fonts={heading:c.one(f,'heading',at,FONTS,FONT_PAIRS[0][0]),body:c.one(f,'body',at,FONTS,FONT_PAIRS[0][1])};
  const ref=(v,list,i,what)=>{if(typeof v!=='string')return c.fail(i,`"${what}" should be the id of a ${what}`);const own=ownId(v);return known.has(own)||CUSTOM.has(own)?own:list.includes(v)?v:c.fail(i,`there is no ${what} called "${v}"`)};
  o.items=c.list(d,'items',at,400).map((t,n)=>{
    const i=`${at}, item ${n+1}`;if(!obj(t))return c.fail(i,'should be in { }');
    const q={slide:Math.round(c.num(t,'slide',i,1,o.slides,1))};
    if(t.frame!==undefined){q.frame=ref(t.frame,FRAME_IDS,i,'frame');const v=c.num(t,'photo',i,1,500);if(v)q.photo=Math.round(v)}
    else if(t.element!==undefined)q.element=ref(t.element,DECO_IDS,i,'element');
    else if(typeof t.text!=='string')return c.fail(i,'needs "frame", "element" or "text"');
    for(const [k,lo,hi] of [['x',-21600,21600],['y',-8000,8000],['width',10,21600],['height',6,8000],['rotation',-360,360],['opacity',0,1],['size',8,1200],['border_width',.2,25]]){const v=c.num(t,k,i,lo,hi);if(v!==undefined)q[k]=v}
    if(t.text!==undefined)q.text=c.str(t,'text',i,1000,'');if(t.font!==undefined)q.font=c.one(t,'font',i,[...FONTS,'heading','body']);q.align=c.one(t,'align',i,['left','center','right']);
    if(t.color!==undefined){if(/^#[0-9a-f]{6}$/i.test(t.color))q.color=t.color;else c.fail(i,'"color" should be a hex colour like #ff5500')}
    if(obj(t.adjust)){q.adjust={};for(const k in ADJ){const v=c.num(t.adjust,k,i,...ADJ[k]);if(v!==undefined)q.adjust[k]=v}if(t.adjust.flip===true)q.adjust.flip=true}
    return q}).filter(Boolean);
  if(!o.items.length)c.fail(at,'needs at least one item in "items"');
  return o;
}
/* Accepts a whole pack, or a single frame, element or design on its own. */
export function parsePack(json){
  let d=json;if(typeof json==='string'){if(json.length>4e7)throw new Error('That file is too big. Packs can be up to 40 MB.');try{d=JSON.parse(json)}catch(e){throw new Error('This is not valid JSON. '+e.message)}}
  if(!obj(d))throw new Error('A pack should start with { and end with }.');
  if(!d.frames&&!d.elements&&!d.designs){if(Array.isArray(d.items))d={designs:[d]};else if(Array.isArray(d.blocks))d=d.blocks.some(b=>b?.type==='photo')?{frames:[d]}:{elements:[d]};else throw new Error('Nothing to add. A pack needs "frames", "elements" or "designs".')}
  const c=new Check(),shared=pictures(c,d.images,'images'),out={name:c.str(d,'name','pack',80,'My pack')};
  out.frames=c.list(d,'frames','pack',200).map((f,i)=>drawing(c,f,`Frame ${i+1}${f?.name?` (${String(f.name).slice(0,40)})`:''}`,shared,'frame')).filter(Boolean);
  out.elements=c.list(d,'elements','pack',200).map((f,i)=>drawing(c,f,`Element ${i+1}${f?.name?` (${String(f.name).slice(0,40)})`:''}`,shared,'element')).filter(Boolean);
  const known=new Set([...out.frames,...out.elements].map(x=>x.id));
  out.designs=c.list(d,'designs','pack',50).map((f,i)=>design(c,f,`Design ${i+1}${f?.name?` (${String(f.name).slice(0,40)})`:''}`,known)).filter(Boolean);
  const seen=new Set();for(const x of[...out.frames,...out.elements]){if(seen.has(x.id))c.fail(x.name,`two items share the id "${x.id}"`);seen.add(x.id)}
  if(c.errors.length)throw new Error(c.errors.join('\n'));
  return out;
}

/* The front door: a pack, a single item, or plain SVG code. Frames and elements may give "svg" in place of "blocks". */
export async function readPack(text){
  if(typeof text==='string'&&/^\s*(<\?xml|<!--|<!doctype svg|<svg)/i.test(text))return svgPack(text);
  if(typeof text==='string'&&text.includes('"svg"')&&text.length<4e7){let d;try{d=JSON.parse(text)}catch{return parsePack(text)}
    const swap=async(x,as)=>{if(!obj(x)||typeof x.svg!=='string')return x;const {svg,...rest}=x,made=await svgDef(svg,x.name,as);return{...made,...rest}};
    if(typeof d?.svg==='string'){const x=await swap(d);return parsePack(x)}
    if(Array.isArray(d?.frames))d.frames=await Promise.all(d.frames.slice(0,200).map(x=>swap(x,'frame')));if(Array.isArray(d?.elements))d.elements=await Promise.all(d.elements.slice(0,200).map(x=>swap(x,'element')));return parsePack(d)}
  return parsePack(text);
}
async function svgDef(svg,name,as){
  const def=await fromSVG(svg,{name,as});if(!def.flat)return def;
  const c=def.flat,w=findWindow(c);delete def.flat;if(!w)throw new Error('This SVG has no place for the photo. In your design app, name one shape "photo", or leave a see-through hole.');
  const k=def.width/c.width;return{...def,images:{art:c.toDataURL('image/png')},blocks:[{type:'photo',x:w.x*k,y:w.y*k,w:w.w*k,h:w.h*k},{type:'image',image:'art',inset:0}]};
}
export const svgPack=async(svg,name,as)=>parsePack(await svgDef(svg,name,as));

/* ---------- library, kept in this browser across projects ---------- */
let dbp;const db=()=>dbp||(dbp=new Promise((ok,no)=>{const r=indexedDB.open('carousel-studio-library',1);r.onupgradeneeded=()=>r.result.createObjectStore('items',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}));
const tx=(mode,fn)=>db().then(d=>new Promise((ok,no)=>{const t=d.transaction('items',mode),r=fn(t.objectStore('items'));t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error)})).catch(()=>null);
const picture=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('A picture in this pack could not be read.'));i.src=src});
/* Decode a drawing's pictures so it can be drawn straight away. */
export async function ready(def){def={...def,pics:{}};for(const [k,u] of Object.entries(def.images||{}))def.pics[k]=await picture(u);return def}
const watchers=new Set();export const onLibrary=fn=>watchers.add(fn);
export async function addPack(p,{store=true}={}){
  const res={added:[],updated:[]},saves=[],prepared=[];
  for(const kind of['frame','element'])for(const def of p[kind+'s'])prepared.push([kind,def,await ready(def)]);
  for(const [kind,def,live] of prepared){const old=CUSTOM.get(def.id);if(old&&old.kind!==kind)throw new Error(`"${def.id}" is already the id of one of your ${old.kind}s. Give this ${kind} another id.`)}
  for(const [kind,def,live] of prepared){(CUSTOM.has(def.id)?res.updated:res.added).push(def.id);registerCustom(kind,live);saves.push({id:def.id,kind,def})}
  for(const def of p.designs){(DESIGNS.has(def.id)?res.updated:res.added).push(def.id);DESIGNS.set(def.id,def);saves.push({id:'design:'+def.id,kind:'design',def})}
  if(store)await tx('readwrite',s=>{saves.forEach(x=>s.put(x))});
  watchers.forEach(f=>f());return res;
}
export async function loadLibrary(){const all=await tx('readonly',s=>s.getAll())||[];for(const x of all)try{await addPack({frames:[],elements:[],designs:[],[x.kind+'s']:[x.def]},{store:false})}catch{ /* skip one that no longer loads */ }}
export function usedBy(id){return get().els.filter(e=>e.style===id||e.kind===id).length}
export async function removeItem(id){
  if(DESIGNS.delete(id))await tx('readwrite',s=>s.delete('design:'+id));
  else if(CUSTOM.has(id)){const n=usedBy(id);if(n)throw new Error(`This is used ${n} time${n>1?'s':''} in your carousel. Remove it there first.`);
    const inDesign=[...DESIGNS.values()].find(d=>d.items.some(i=>i.frame===id||i.element===id));if(inDesign)throw new Error(`The design "${inDesign.name}" uses this. Remove that design first.`);
    unregisterCustom(id);await tx('readwrite',s=>s.delete(id))}
  else throw new Error(`Nothing in your library is called "${id}"`);
  watchers.forEach(f=>f());
}
const clean=d=>{const {pics,kind,...rest}=d;return rest};
/* ids: which to include. Anything a design uses comes along with it. */
export function buildPack(name,ids){
  const want=new Set(ids||[...CUSTOM.keys(),...DESIGNS.keys()]),designs=[...DESIGNS.values()].filter(d=>want.has(d.id));
  designs.forEach(d=>d.items.forEach(i=>{const r=i.frame||i.element;if(CUSTOM.has(r))want.add(r)}));
  const of=k=>[...CUSTOM.values()].filter(d=>d.kind===k&&want.has(d.id)).map(clean);
  return{format:'carousel-studio',version:1,name,frames:of('frame'),elements:of('element'),designs};
}

/* ---------- designs ---------- */
/* Lay a design out as project data. photos: ids to pour into its frames, in order. */
export function layDesign(d,s,photos){
  const pal=['background','ink','accent'].map((k,i)=>d.palette[k]||PALETTES[0][i]),fonts=[d.fonts.heading,d.fonts.body];let n=0;
  s.slides=d.slides;s.palette=pal;s.fonts=fonts;s.background={mode:'one',color:null,photo:null,each:[]};
  s.els=d.items.map(i=>{
    const off=(i.slide-1)*W,e={id:newId(s,'el'),r:i.rotation||0};if(i.opacity!==undefined)e.opacity=i.opacity;if(i.color)e.color=i.color;
    const cat=i.frame?FRAMES.find(f=>f[0]===i.frame):i.element&&DECOS.find(f=>f[0]===i.element);
    if(cat){const z=i.width?i.width/cat[2]:i.height?i.height/cat[3]:1;e.w=i.width||cat[2]*z;e.h=i.height||cat[3]*z;if(i.text!==undefined)e.text=i.text;if(i.font)e.font=pick(i.font)}
    if(i.frame){const at=(i.photo??n+1)-1;n=Math.max(n,at+1);Object.assign(e,{type:'photo',style:i.frame,photo:photos.length?photos[at%photos.length]:null,adj:{...i.adjust}});if(i.border_width&&BORDERS[i.frame])e.bw=i.border_width}
    else if(i.element)Object.assign(e,{type:'deco',kind:i.element});
    else{Object.assign(e,{type:'text',text:i.text,font:pick(i.font||'heading'),size:i.size||110,align:i.align||'left'});e.w=i.width||Math.min(920,Math.ceil(textWidth(e.text||' ',e.size,e.font))+12);fitText(e)}
    e.x=off+(i.x??(W-e.w)/2);e.y=i.y??(H-e.h)/2;return e});
  function pick(f){return f==='heading'?fonts[0]:f==='body'?fonts[1]:f}
  return s;
}
/* Turn the current carousel into a reusable design. Photos are left out; their places are kept. */
export function fromProject(name){
  const s=get(),r=v=>Math.round(v*10)/10,order=[];
  return parsePack({designs:[{name,slides:s.slides,palette:{background:s.background.color||s.palette[0],ink:s.palette[1],accent:s.palette[2]},fonts:{heading:s.fonts[0],body:s.fonts[1]},
    items:s.els.filter(e=>!e.hidden).map(e=>{const n=slideOf(e),o={slide:n,x:r(e.x-(n-1)*W),y:r(e.y),width:r(e.w)};
      if(e.type!=='text')o.height=r(e.h);if(e.r)o.rotation=e.r;if(e.opacity!==undefined)o.opacity=e.opacity;if(e.color)o.color=e.color;
      if(e.type==='photo'){o.frame=e.style;if(!order.includes(e.photo||e.id))order.push(e.photo||e.id);o.photo=order.indexOf(e.photo||e.id)+1;if(e.bw)o.border_width=e.bw;if(e.text!==undefined)o.text=e.text}
      else if(e.type==='deco'){o.element=e.kind;if(e.text!==undefined)o.text=e.text}
      else{o.text=e.text;o.size=r(e.size);o.align=e.align||'left'}
      if(e.font)o.font=e.type==='text'&&e.font===s.fonts[0]?'heading':e.type==='text'&&e.font===s.fonts[1]?'body':e.font;return o})}]});
}

/* ---------- pictures as frames and elements ---------- */
export async function packFromImage(src,name,as){
  const im=await picture(src).catch(()=>{throw new Error('That file could not be read as an image. Try a PNG or SVG.')});
  const iw=im.naturalWidth||600,ih=im.naturalHeight||600,z=Math.min(2000/Math.max(iw,ih),Math.max(1,600/Math.max(iw,ih))),c=canvas(iw*z,ih*z),g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(im,0,0,c.width,c.height);
  const def={name:(name||'My '+as).replace(/\.[a-z0-9]+$/i,'').slice(0,60),width:c.width,height:c.height,fixed:true,images:{art:c.toDataURL('image/png')},blocks:[{type:'image',image:'art',inset:0}]};
  if(def.width>4000||def.height>4000||def.width<10||def.height<10)throw new Error('That picture is too long and thin to use.');
  if(as==='frame'){const w=findWindow(c);if(!w)throw new Error('This picture has no see-through window for the photo. Save it as a PNG with a transparent hole in the middle.');def.blocks.unshift({type:'photo',...w})}
  return parsePack(def);
}
/* The biggest transparent area that does not touch the outside edge. */
function findWindow(c){
  const z=Math.min(1,260/Math.max(c.width,c.height)),s=canvas(c.width*z,c.height*z),g=s.getContext('2d',{willReadFrequently:true});g.drawImage(c,0,0,s.width,s.height);
  const w=s.width,h=s.height,a=g.getImageData(0,0,w,h).data,seen=new Uint8Array(w*h);let best=null;
  for(let i=0;i<w*h;i++){if(seen[i]||a[i*4+3]>100)continue;const q=[i];seen[i]=1;let n=0,x0=w,y0=h,x1=0,y1=0,edge=false;
    while(q.length){const p=q.pop(),x=p%w,y=p/w|0;n++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);if(!x||!y||x===w-1||y===h-1)edge=true;
      for(const [nx,ny] of[[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){const m=ny*w+nx;if(nx>=0&&ny>=0&&nx<w&&ny<h&&!seen[m]&&a[m*4+3]<=100){seen[m]=1;q.push(m)}}}
    if(!edge&&n>w*h*.04&&(!best||n>best.n))best={n,x0,y0,x1,y1}}
  if(!best)return null;const k=c.width/w,j=c.height/h;return{x:Math.round((best.x0-1)*k),y:Math.round((best.y0-1)*j),w:Math.round((best.x1-best.x0+3)*k),h:Math.round((best.y1-best.y0+3)*j)};
}
export const GUIDE=`A pack is JSON: {"format":"carousel-studio","version":1,"name":"...","images":{},"frames":[],"elements":[],"designs":[]}. Every part is optional.
FRAME or ELEMENT: {"id","name","width","height","fixed","blocks":[...]}. Blocks draw in order, first at the back. A frame needs at least one "photo" block; an element has none. "fixed": true keeps its shape instead of adapting to the photo.
BLOCK: {"type": ${TYPES.join('|')}}. Place it with x, y, w, h in the drawing's own units, or with "inset": n or [top,right,bottom,left] to follow the edges. Without either it fills the drawing.
Instead of "blocks", a frame or element can have "svg": "<svg ...>". In the SVG, a shape with id="photo" is the photo window, <text> becomes editable, and class="accent", "ink" or "background" follows the project's colours.
Any block: fill, stroke, strokeWidth, dash, radius, rotate, opacity, shadow. path and photo: "d", an SVG path in the drawing's units. photo: "shape":"ellipse". text: text, font, size, align, "editable":true lets people retype it. image: "image", a key in "images" holding a data URL.
COLOURS: #rrggbb, or accent, ink, background (follow the project), or none.
FONTS: ${FONTS.join(', ')}.
DESIGN: {"id","name","slides":1-20,"palette":{"background","ink","accent"},"fonts":{"heading","body"},"items":[...]}. Each slide is 1080 x 1350.
ITEM: "frame": id, or "element": id, or "text": words. Plus slide, x, y (from that slide's top left), width, height, rotation, opacity, color. Frames take "photo": 1 for the first photo, 2 for the second. Text takes size, font (a name, heading or body) and align. An x past the slide's edge continues onto the next slide.
Frame and element ids can be built-in ones (see list_catalog) or ones in the same pack.`;
