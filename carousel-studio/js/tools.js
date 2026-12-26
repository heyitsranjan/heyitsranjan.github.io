/* tools.js: everything the app can do. Add a feature by adding a defineTool() here,
   then call it from the interface. Positions are carousel pixels: a slide is 1080 x 1350,
   and slide 2 starts at x = 1080. Slides are numbered from 1. */
import {defineTool,call,setLabeller} from './registry.js';
import * as activity from './activity.js';
import * as S from './store.js';
import {W,H,MAX_SLIDES,PALETTES,FONT_PAIRS,mutate,get,newId,slideOf} from './store.js';
import {FRAMES,FRAME_IDS,FRAME_GROUPS,DECOS,DECO_IDS,DECO_GROUPS,FONTS,WITH_TEXT,BORDERS,borderWidth,caption,nameOf,windowSize} from './art.js';
import {fitText,textWidth,textLines} from './render.js';
import * as img from './images.js';
import * as packs from './packs.js';
import {arrange,fitFrame,sizeFor,LOOKS,pickLook,shufflePart,rng,placeOn,respread} from './layout.js';
import {slideBlob,saveFile,zipSlides,asDataURL,scaleFor,SIZES} from './export.js';

const str=(description,x)=>({type:'string',description,...x}),num=(description,x)=>({type:'number',description,...x}),bool=description=>({type:'boolean',description});
const HEX='^#[0-9a-fA-F]{6}$',id=str('Element id, from list_elements'),slide=num('Slide number, from 1',{minimum:1,maximum:MAX_SLIDES});
const need=(s,i)=>{const e=s.els.find(e=>e.id===i);if(!e)throw new Error(`No element "${i}". Use list_elements to see ids.`);return e};
const needPhoto=(s,i)=>{const e=need(s,i);if(e.type!=='photo')throw new Error(`"${i}" is not a photo frame`);return e};
const photoRec=(s,i)=>{const p=s.photos.find(p=>p.id===i);if(!p)throw new Error(`No photo "${i}". Use list_photos to see ids.`);return p};
const okSlide=(s,n)=>{if(!Number.isInteger(n)||n<1||n>s.slides)throw new Error(`Slide ${n} does not exist. There are ${s.slides}.`);return n};
const seed=()=>Math.random()*2**31|0;
export const label=e=>e.name||(e.type==='text'?(e.text||'Text').split('\n')[0]:e.type==='photo'?nameOf(e.style):DECOS.find(d=>d[0]===e.kind)?.[1]||e.kind);
setLabeller(label);
const describe=e=>({id:e.id,type:e.type,name:label(e),slide:slideOf(e),x:Math.round(e.x),y:Math.round(e.y),width:Math.round(e.w),height:Math.round(e.h),rotation:e.r||0,opacity:e.opacity??1,
  ...(e.type==='photo'?{style:e.style,...(BORDERS[e.style]&&{border_width:borderWidth(e)}),photo:e.photo||null,adjustments:e.adj||{},caption:caption(e)}:e.type==='deco'?{kind:e.kind,...(WITH_TEXT.includes(e.kind)?{text:caption(e)}:{})}:{text:e.text,font:e.font,size:e.size,align:e.align}),
  color:e.color||null,hidden:!!e.hidden,locked:!!e.locked});
/* Put a new element on a slide, stepping aside if something is already in that exact spot. */
function place(s,e,a){
  const n=okSlide(s,a.slide??Math.min(S.ui.slide,s.slides));
  e.x=a.x!==undefined?(n-1)*W+a.x:(n-.5)*W-e.w/2;e.y=a.y!==undefined?a.y:H/2-e.h/2;
  if(a.x===undefined)while(s.els.some(o=>Math.abs(o.x+o.w/2-e.x-e.w/2)<20&&Math.abs(o.y+o.h/2-e.y-e.h/2)<20)){e.x+=50;e.y+=50;if(e.y>H-150){e.y=100;break}}
  if(a.rotation)e.r=a.rotation;s.els.push(e);return e;
}
const pos={slide,x:num('Left edge, measured from the left of that slide. Omit to centre.'),y:num('Top edge. Omit to centre.'),rotation:num('Degrees',{minimum:-180,maximum:180})};

/* ---------- read ---------- */
defineTool('get_project','Get the whole project: slides, colours, fonts, background, photos and elements.',{},()=>{const s=get();return{problems:problems(s),slides:s.slides,slide_size:{width:W,height:H},palette:s.palette,fonts:s.fonts,background:s.background,photos:s.photos,elements:s.els.map(describe)}},{readOnly:true});
defineTool('list_elements','List elements from bottom layer to top layer. Optionally only one slide.',{slide},a=>get().els.map(describe).filter(e=>!a.slide||e.slide===a.slide),{readOnly:true});
defineTool('list_photos','List photos in the library, with where each is used.',{},()=>get().photos.map(p=>({...p,used_by:get().els.filter(e=>e.photo===p.id).map(e=>e.id)})),{readOnly:true});
defineTool('list_catalog','List every frame style, decoration, font, palette, filter and shuffle look you can use.',{},()=>({frames:FRAME_GROUPS,decorations:DECO_GROUPS,fonts:FONTS,font_pairs:FONT_PAIRS,palettes:PALETTES,filters:Object.keys(img.FILTERS),designs:[...packs.DESIGNS.values()].map(d=>({id:d.id,name:d.name,slides:d.slides,photos:Math.max(0,...d.items.map(i=>i.photo||0),d.items.filter(i=>i.frame).length)})),looks:[...Object.keys(LOOKS),'surprise']}),{readOnly:true});

/* ---------- slides ---------- */
const mid=e=>e.x+e.w/2,idx=e=>Math.floor(mid(e)/W)+1;
defineTool('set_slide_count',`Set how many slides there are, 1 to ${MAX_SLIDES}. Elements on removed slides are deleted.`,{count:num('Slides',{minimum:1,maximum:MAX_SLIDES})},a=>mutate(s=>{s.slides=Math.round(a.count);s.els=s.els.filter(e=>idx(e)<=s.slides);s.background.each.length=Math.min(s.background.each.length,s.slides);return{slides:s.slides}}),{required:['count']});
defineTool('add_slide','Insert an empty slide after the given one. Later slides move right.',{after:num('Slide to insert after. 0 puts it first.',{minimum:0,maximum:MAX_SLIDES})},a=>mutate(s=>{
  if(s.slides>=MAX_SLIDES)throw new Error(`A carousel can have up to ${MAX_SLIDES} slides.`);const n=Math.min(a.after??s.slides,s.slides);
  s.els.forEach(e=>{if(idx(e)>n)e.x+=W});for(let i=s.background.each.length;i<n;i++)s.background.each[i]=null;s.background.each.splice(n,0,null);s.slides++;return{slide:n+1}}));
defineTool('delete_slide','Delete a slide and the elements centred on it.',{slide},a=>mutate(s=>{okSlide(s,a.slide);if(s.slides===1)throw new Error('A carousel needs at least one slide.');
  s.els=s.els.filter(e=>idx(e)!==a.slide);s.els.forEach(e=>{if(idx(e)>a.slide)e.x-=W});s.background.each.splice(a.slide-1,1);s.slides--;return{slides:s.slides}}),{required:['slide']});
defineTool('move_slide','Move a slide, with its elements, to another position.',{slide,to:num('New position',{minimum:1,maximum:MAX_SLIDES})},a=>mutate(s=>{okSlide(s,a.slide);okSlide(s,a.to);
  const order=Array.from({length:s.slides},(_,i)=>i+1);order.splice(a.to-1,0,...order.splice(a.slide-1,1));
  s.els.forEach(e=>{const i=idx(e),n=order.indexOf(i)+1;if(n)e.x+=(n-i)*W});const old=s.background.each;s.background.each=order.map(i=>old[i-1]||null);return{slide:a.to}}),{required:['slide','to']});
defineTool('duplicate_slide','Copy a slide and place the copy after it.',{slide},a=>mutate(s=>{okSlide(s,a.slide);if(s.slides>=MAX_SLIDES)throw new Error(`A carousel can have up to ${MAX_SLIDES} slides.`);
  const src=s.els.filter(e=>idx(e)===a.slide);s.els.forEach(e=>{if(idx(e)>a.slide)e.x+=W});
  src.forEach(e=>s.els.push({...structuredClone(e),id:newId(s,'el'),x:e.x+W}));for(let i=s.background.each.length;i<a.slide;i++)s.background.each[i]=null;s.background.each.splice(a.slide,0,s.background.each[a.slide-1]||null);s.slides++;return{slide:a.slide+1}}),{required:['slide']});

/* ---------- photos ---------- */
defineTool('add_photo','Add a photo to the library from a data URL, or an https URL that allows cross-origin use. Returns its id.',{src:str('Image URL'),name:str('File name'),keep_transparency:bool('Keep a see-through background (PNG)')},async (a,o)=>{
  const pid='ph_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),size=await img.importPhoto(pid,a.src,{alpha:a.keep_transparency});
  mutate(s=>s.photos.push({id:pid,name:a.name||'Photo',...size}),o.tx);return{photo:pid,...size}},{required:['src']});
defineTool('remove_photo','Remove a photo from the library. Frames that used it become empty.',{photo:str('Photo id')},a=>mutate(s=>{photoRec(s,a.photo);s.photos=s.photos.filter(p=>p.id!==a.photo);s.els.forEach(e=>{if(e.photo===a.photo){e.photo=null;e.adj={}}});if(s.background.photo===a.photo)s.background.photo=null;s.background.each=s.background.each.map(p=>p===a.photo?null:p)}),{required:['photo']});
defineTool('place_photos','Place library photos into the design. Sample pictures are replaced. Say how many slides to use, or leave it out for a sensible number.',{photos:{type:'array',description:'Photo ids. Omit for every photo not used yet.'},slides:num('How many slides. With keep, how many to add.',{minimum:1,maximum:MAX_SLIDES}),keep:bool('Leave the current slides as they are and add new slides after them'),look:str('Frame look',{enum:Object.keys(LOOKS)}),seed:num('Seed')},(a,o)=>mutate(s=>{
  const used=new Set(s.els.map(e=>e.photo)),list=a.photos||s.photos.filter(p=>!p.sample&&!used.has(p.id)).map(p=>p.id);list.forEach(p=>photoRec(s,p));if(!list.length)return{placed:0,slides:s.slides};
  return placeOn(s,list,{...a,seed:a.seed??seed()})},o.tx));
defineTool('spread_photos','Change the number of slides and share all the photos out again over them. Nothing is deleted.',{slides:num('Slides',{minimum:1,maximum:MAX_SLIDES}),look:str('Look',{enum:Object.keys(LOOKS)}),seed:num('Seed')},a=>mutate(s=>respread(s,{...a,seed:a.seed??seed()})),{required:['slides']});

/* ---------- add elements ---------- */
defineTool('add_frame','Add a photo frame. Leave style out to get one that suits the photo.',{style:str('Frame style',{enum:FRAME_IDS}),photo:str('Photo id'),...pos},a=>mutate(s=>{
  const p=a.photo?photoRec(s,a.photo):null,f=a.style?{style:a.style,...sizeFor(a.style,p&&p.w/p.h)}:fitFrame(p?p.w/p.h:.8);
  return describe(place(s,{id:newId(s,'el'),type:'photo',photo:a.photo||null,adj:{},r:0,...f},a))}));
defineTool('add_decoration','Add a sticker, doodle, shape or label.',{kind:str('Decoration',{enum:DECO_IDS}),text:str('Words, for labels'),color:str('Hex colour',{pattern:HEX}),...pos},a=>mutate(s=>{const d=DECOS.find(d=>d[0]===a.kind);
  return describe(place(s,{id:newId(s,'el'),type:'deco',kind:a.kind,w:d[2],h:d[3],r:0,...(a.text!==undefined&&{text:a.text}),...(a.color&&{color:a.color})},a))}),{required:['kind']});
defineTool('add_text','Add text.',{text:str('The words. Use \\n for a new line.'),font:str('Font',{enum:FONTS}),size:num('Size in pixels',{minimum:16,maximum:600}),align:str('Alignment',{enum:['left','center','right']}),color:str('Hex colour',{pattern:HEX}),width:num('Wrap width',{minimum:40,maximum:21600}),...pos},a=>mutate(s=>{
  const e={id:newId(s,'el'),type:'text',text:a.text,font:a.font||s.fonts[0],size:a.size||110,align:a.align||'left',r:0,...(a.color&&{color:a.color})};
  e.w=a.width||Math.min(920,Math.ceil(textWidth(e.text||' ',e.size,e.font))+12);return describe(place(s,fitText(e),a))}),{required:['text']});

/* ---------- change elements ---------- */
defineTool('update_element','Move, resize, rotate, restyle or rename any element. Only the inputs you give change.',{id,x:num('Left edge in carousel pixels'),y:num('Top edge'),width:num('Width',{minimum:16,maximum:21600}),height:num('Height. Ignored for text, which sizes itself.',{minimum:6,maximum:8000}),rotation:num('Degrees'),opacity:num('0 to 1',{minimum:0,maximum:1}),text:str('Words or caption'),font:str('Font',{enum:FONTS}),size:num('Text size',{minimum:8,maximum:1200}),align:str('Text alignment',{enum:['left','center','right']}),color:{type:['string','null'],description:'Hex colour, or null for the default. On a border frame it colours the border.',pattern:HEX},border_width:num('Border thickness as a percentage of the short side, for border frames',{minimum:0.2,maximum:25}),name:str('Name in the layers list'),hidden:bool('Hide it'),locked:bool('Lock it: cannot be dragged, and shuffle leaves it alone')},(a,o)=>mutate(s=>{
  const e=need(s,a.id);if(a.border_width!==undefined){if(!BORDERS[e.style])throw new Error('Only frames from the Borders group have a thickness');e.bw=a.border_width}
  const map={x:'x',y:'y',width:'w',height:'h',opacity:'opacity',text:'text',font:'font',size:'size',align:'align',name:'name',hidden:'hidden',locked:'locked'};
  for(const k in map)if(a[k]!==undefined)e[map[k]]=a[k];
  if(a.rotation!==undefined)e.r=Math.round((((a.rotation+180)%360+360)%360-180)*10)/10;
  if(a.color!==undefined){if(a.color)e.color=a.color;else delete e.color}
  if(['x','y','width','height','rotation','text','font','size'].some(k=>a[k]!==undefined))e.auto=false;
  if(e.type==='text'&&(a.width||a.text!==undefined||a.font||a.size)){const cx=e.x+e.w/2,old=e.h;if(a.text!==undefined&&!a.width&&!e.text.includes('\n'))e.w=Math.max(e.w,Math.min(920,Math.ceil(textWidth(e.text||' ',e.size,e.font))+12));fitText(e);if(a.x===undefined&&a.text===undefined)e.x=cx-e.w/2;if(a.y===undefined&&!e.r&&a.size)e.y+=(old-e.h)/2}
  return describe(e)},o.tx),{required:['id']});
defineTool('duplicate_element','Copy an element.',{id},a=>mutate(s=>{const e=structuredClone(need(s,a.id));e.id=newId(s,'el');e.x+=60;e.y+=60;e.auto=false;delete e.role;s.els.splice(s.els.findIndex(o=>o.id===a.id)+1,0,e);return describe(e)}),{required:['id']});
defineTool('delete_element','Delete an element.',{id},a=>{mutate(s=>{need(s,a.id);s.els=s.els.filter(e=>e.id!==a.id)});if(S.ui.sel===a.id)S.select(null)},{required:['id']});
defineTool('align_element','Line an element up with its slide.',{id,to:str('Edge or centre',{enum:['left','center','right','top','middle','bottom','fill']}),margin:num('Gap from the edge',{minimum:0,maximum:500})},a=>mutate(s=>{const e=need(s,a.id),L=(slideOf(e)-1)*W,m=a.margin??64;
  if(a.to==='left')e.x=L+m;if(a.to==='right')e.x=L+W-m-e.w;if(a.to==='center')e.x=L+(W-e.w)/2;if(a.to==='top')e.y=m;if(a.to==='bottom')e.y=H-m-e.h;if(a.to==='middle')e.y=(H-e.h)/2;
  if(a.to==='fill'){if(e.type==='text')throw new Error('Text cannot fill a slide');Object.assign(e,{x:L,y:0,w:W,h:H,r:0})}e.auto=false;return describe(e)}),{required:['id','to']});

/* ---------- several at once ---------- */
const idList={type:'array',description:'Element ids'},listed=(s,l)=>{if(!l.length||l.some(i=>typeof i!=='string'))throw new Error('"ids" should be a list of element ids');return[...new Set(l)].map(i=>need(s,i))};
defineTool('delete_elements','Delete several elements: give ids, or a slide to empty it, or all: true for everything. Locked elements are kept.',{ids:idList,slide,all:bool('Every element')},a=>{const r=mutate(s=>{const l=a.ids?listed(s,a.ids):a.slide?s.els.filter(e=>slideOf(e)===okSlide(s,a.slide)):a.all?s.els:null;if(!l)throw new Error('delete_elements: give ids, slide or all');
  const go=new Set(l.filter(e=>!e.locked));s.els=s.els.filter(e=>!go.has(e));return{deleted:go.size,kept_locked:l.length-go.size}});S.selectMany([S.ui.sel,...S.ui.many].filter(Boolean));return r});
defineTool('move_elements','Move several elements by the same amount.',{ids:idList,dx:num('Pixels right'),dy:num('Pixels down')},(a,o)=>mutate(s=>{const l=listed(s,a.ids).filter(e=>!e.locked);l.forEach(e=>{e.x+=a.dx||0;e.y+=a.dy||0;e.auto=false});return{moved:l.length}},o.tx),{required:['ids']});
defineTool('update_elements','Change the same thing on several elements.',{ids:idList,opacity:num('0 to 1',{minimum:0,maximum:1}),color:{type:['string','null'],description:'Hex colour, or null for the default',pattern:HEX},rotation:num('Degrees',{minimum:-180,maximum:180}),hidden:bool('Hide'),locked:bool('Lock')},(a,o)=>mutate(s=>{const l=listed(s,a.ids);l.forEach(e=>{if(a.opacity!==undefined)e.opacity=a.opacity;if(a.rotation!==undefined)e.r=a.rotation;if(a.hidden!==undefined)e.hidden=a.hidden;if(a.locked!==undefined)e.locked=a.locked;if(a.color!==undefined){if(a.color)e.color=a.color;else delete e.color}});return{changed:l.length}},o.tx),{required:['ids']});
const cloneAll=(s,l,dx,dy)=>l.map(e=>{const c={...structuredClone(e),id:newId(s,'el'),x:e.x+dx,y:e.y+dy,auto:false,locked:false};delete c.role;if(c.photo&&!s.photos.some(p=>p.id===c.photo))c.photo=null;s.els.push(c);return c.id});
defineTool('duplicate_elements','Copy several elements, keeping their arrangement.',{ids:idList},a=>mutate(s=>{const set=new Set(listed(s,a.ids));return{ids:cloneAll(s,s.els.filter(e=>set.has(e)),60,60)}}),{required:['ids']});
let clip=null;
defineTool('copy_elements','Copy elements to the app clipboard, or cut them.',{ids:idList,cut:bool('Remove them after copying')},a=>{const s=get(),set=new Set(listed(s,a.ids)),l=s.els.filter(e=>set.has(e));clip={els:structuredClone(l),slide:Math.min(...l.map(slideOf)),times:a.cut?0:1};
  if(a.cut){mutate(s=>{s.els=s.els.filter(e=>!a.ids.includes(e.id)||e.locked)});S.select(null)}return{copied:l.length}},{required:['ids']});
defineTool('paste_elements','Paste what was copied onto a slide.',{slide},a=>mutate(s=>{if(!clip)throw new Error('Nothing has been copied yet.');const n=okSlide(s,a.slide??Math.min(S.ui.slide,s.slides)),off=n===clip.slide?60*clip.times:0;clip.times++;return{ids:cloneAll(s,clip.els,(n-clip.slide)*W+off,off)}}));

/* ---------- layers ---------- */
defineTool('move_layer','Change the stacking order. Give "to", or the id of the element it should sit directly above or below.',{id,to:str('Where',{enum:['front','back','forward','backward']}),above:str('Element id to sit above'),below:str('Element id to sit below')},(a,o)=>mutate(s=>{
  const e=need(s,a.id),i=s.els.indexOf(e),rest=s.els.filter(o=>o!==e);let j;
  if(a.above||a.below){const t=need(s,a.above||a.below);if(t===e)return{index:i};j=rest.indexOf(t)+(a.above?1:0)}
  else if(a.to==='front')j=rest.length;else if(a.to==='back')j=0;
  else if(a.to){ // step past the next element that actually overlaps, so one press always shows a change
    const hit=o=>o.x<e.x+e.w&&o.x+o.w>e.x&&o.y<e.y+e.h&&o.y+o.h>e.y;j=i;
    if(a.to==='forward'){const k=rest.findIndex((o,q)=>q>=i&&hit(o));j=k<0?rest.length:k+1}
    else{let k=-1;rest.forEach((o,q)=>{if(q<i&&hit(o))k=q});j=k<0?0:k}}
  else throw new Error('move_layer: give "to", "above" or "below"');
  rest.splice(j,0,e);s.els=rest;return{index:j,of:rest.length}},o.tx),{required:['id']});

/* ---------- photo frames ---------- */
defineTool('set_frame_photo','Put a library photo in a frame, or empty it with null.',{id,photo:{type:['string','null'],description:'Photo id or null'}},a=>mutate(s=>{const e=needPhoto(s,a.id);if(a.photo)photoRec(s,a.photo);e.photo=a.photo;e.adj={};return describe(e)}),{required:['id','photo']});
defineTool('set_frame_style','Change the frame around a photo. The photo and its adjustments stay.',{id,style:str('Frame style',{enum:FRAME_IDS})},(a,o)=>mutate(s=>{const e=needPhoto(s,a.id),area=e.w*e.h,cx=e.x+e.w/2,cy=e.y+e.h/2,p=s.photos.find(p=>p.id===e.photo),f=sizeFor(a.style,p?p.w/p.h:0),z=Math.sqrt(area/(f.w*f.h));
  if(!BORDERS[a.style]||!BORDERS[e.style])delete e.color;delete e.bw;
  e.style=a.style;e.w=f.w*z;e.h=f.h*z;e.x=cx-e.w/2;e.y=cy-e.h/2;return describe(e)},o.tx),{required:['id','style']});
const pct=d=>num(d+', 0 is unchanged',{minimum:-100,maximum:100});
defineTool('adjust_photo','Adjust the photo inside a frame: crop position, zoom, flip and tone.',{id,zoom:num('1 fills the frame',{minimum:1,maximum:4}),crop_x:num('Horizontal centre of the crop, 0 left to 1 right',{minimum:0,maximum:1}),crop_y:num('Vertical centre of the crop, 0 top to 1 bottom',{minimum:0,maximum:1}),flip:bool('Mirror it'),brightness:pct('Brightness'),contrast:pct('Contrast'),saturation:pct('Saturation'),warmth:pct('Warmth')},(a,o)=>mutate(s=>{const e=needPhoto(s,a.id);if(!e.photo)throw new Error('This frame has no photo yet');
  const j=e.adj=e.adj||{};for(const k of ['zoom','flip',...img.TONES])if(a[k]!==undefined)j[k]=a[k];if(a.crop_x!==undefined)j.x=a.crop_x;if(a.crop_y!==undefined)j.y=a.crop_y;
  if(a.zoom!==undefined||a.crop_x!==undefined||a.crop_y!==undefined){const r=windowSize(e.style,e.w,e.h,e.bw);img.clampCrop(e.photo,j,r.w,r.h)}
  return j},o.tx),{required:['id']});
defineTool('apply_filter','Apply a ready-made tone filter to a photo, or to every photo.',{id,filter:str('Filter',{enum:Object.keys(img.FILTERS)}),all:bool('Apply to every photo')},(a,o)=>mutate(s=>{if(!a.id&&!a.all)throw new Error('apply_filter: give an id, or all: true');const list=a.all?s.els.filter(e=>e.type==='photo'&&e.photo):[needPhoto(s,a.id)];
  list.forEach(e=>{const j={...e.adj};img.TONES.forEach(t=>delete j[t]);e.adj={...j,...img.FILTERS[a.filter]}});return{changed:list.length}},o.tx),{required:['filter']});
defineTool('reset_photo','Undo every crop and tone adjustment on a photo.',{id},a=>mutate(s=>{needPhoto(s,a.id).adj={}}),{required:['id']});

/* ---------- style ---------- */
defineTool('set_palette','Set the three project colours.',{background:str('Hex',{pattern:HEX}),ink:str('Hex, for text',{pattern:HEX}),accent:str('Hex, for decorations',{pattern:HEX})},(a,o)=>mutate(s=>{['background','ink','accent'].forEach((k,i)=>{if(a[k])s.palette[i]=a[k]});if(a.background)s.background.color=null;return s.palette},o.tx));
const setFonts=(s,h,b)=>{const old=[...s.fonts];s.fonts=[h||old[0],b||old[1]];s.els.forEach(e=>{if(e.type==='text'&&!e.locked){const i=old.indexOf(e.font);if(i>=0){e.font=s.fonts[i];fitText(e);if(e.role==='title'&&e.auto)e.y=H-90-e.h}}})};
defineTool('set_fonts','Set the project fonts. Text using the old pair changes too.',{heading:str('Heading font',{enum:FONTS}),body:str('Body font',{enum:FONTS})},a=>mutate(s=>{setFonts(s,a.heading,a.body);return s.fonts}));
defineTool('set_background','Set the background colour or photo. Mode "one" spreads a photo over all slides, "each" gives slides their own.',{mode:str('Mode',{enum:['one','each']}),color:{type:['string','null'],description:'Hex, or null to follow the palette',pattern:HEX},photo:{type:['string','null'],description:'Photo id, or null to remove it'},slide},(a,o)=>mutate(s=>{const b=s.background;if(a.mode)b.mode=a.mode;if(a.color!==undefined)b.color=a.color;
  if(a.photo!==undefined){if(a.photo)photoRec(s,a.photo);if(b.mode==='each'){const n=okSlide(s,a.slide??Math.min(S.ui.slide,s.slides));for(let i=b.each.length;i<n;i++)b.each[i]=null;b.each[n-1]=a.photo}else b.photo=a.photo}return b},o.tx));
defineTool('shuffle','Generate a new design from the same photos. Locked elements stay put, and so do text and stickers the person added. The same seed gives the same result.',{layout:bool('Shuffle layout and frames. Default true.'),colors:bool('Shuffle colours. Default true.'),fonts:bool('Shuffle fonts. Default true.'),look:str('Look, or surprise for a random one',{enum:[...Object.keys(LOOKS),'surprise']}),seed:num('Seed')},a=>mutate(s=>{
  const n=a.seed??seed(),look=pickLook(a.look,rng(n)),K=LOOKS[look],own=(all,some)=>some?some.map(i=>all[i]):all,o=(list,cur)=>{const c=list.filter(x=>JSON.stringify(x)!==JSON.stringify(cur));return[...c[n%c.length]]};
  if(a.colors!==false){s.palette=o(own(PALETTES,K.pals),s.palette);s.background.color=null}if(a.fonts!==false){const f=o(own(FONT_PAIRS,K.fonts),s.fonts);setFonts(s,f[0],f[1])}
  if(a.layout!==false)arrange(s,n,look);return{seed:n,look}}));
defineTool('shuffle_one','Shuffle a single thing and keep the rest: frames, photos (which picture is in which frame), stickers, tilt, filters, colors or fonts. Locked elements do not change.',{part:str('What to shuffle',{enum:['frames','photos','stickers','tilt','filters','colors','fonts']}),look:str('Take frames and stickers from this look',{enum:Object.keys(LOOKS)}),seed:num('Seed')},a=>mutate(s=>{
  const n=a.seed??seed(),R=rng(n),pick=(l,cur)=>{const c=l.filter(x=>JSON.stringify(x)!==JSON.stringify(cur));return[...c[R()*c.length|0]]};
  if(a.part==='colors'){s.palette=pick(PALETTES,s.palette);s.background.color=null}
  else if(a.part==='fonts'){const f=pick(FONT_PAIRS,s.fonts);setFonts(s,f[0],f[1])}
  else if(a.part==='filters'){const f=Object.keys(img.FILTERS).filter(k=>k!=='original'),name=f[R()*f.length|0];s.els.filter(e=>e.type==='photo'&&e.photo&&!e.locked).forEach(e=>{const j={...e.adj};img.TONES.forEach(t=>delete j[t]);e.adj={...j,...img.FILTERS[name]}});return{seed:n,filter:name}}
  else shufflePart(s,a.part,n,a.look||'mixed');return{seed:n}}),{required:['part']});

/* ---------- editor ---------- */
defineTool('select_element','Select an element in the editor, or null for nothing.',{id:{type:['string','null'],description:'Element id or null'}},a=>{if(a.id)need(get(),a.id);S.select(a.id)},{required:['id'],readOnly:true});
defineTool('undo','Undo the last change.',{},()=>({done:S.undo()}));
defineTool('redo','Redo the last undone change.',{},()=>({done:S.redo()}));

/* ---------- project and export ---------- */
defineTool('new_project','Start again with empty slides. This clears the photos too.',{slides:num('Slides',{minimum:1,maximum:MAX_SLIDES})},a=>{S.clearPhotos();S.replaceState(S.blank(a.slides||4))});
defineTool('export_slide','Render one slide and return it as a data URL.',{slide,format:str('Format',{enum:['jpeg','png']}),scale:num('1 is 1080 x 1350. Default 1.',{minimum:.1,maximum:4})},async a=>{okSlide(get(),a.slide);const b=await slideBlob(a.slide,{format:a.format,scale:a.scale??1});return{slide:a.slide,type:b.type,data_url:await asDataURL(b)}},{required:['slide'],readOnly:true});
defineTool('download_slides','Save every slide as images in one zip, or one slide as an image.',{slide,format:str('jpeg, or png for no compression at all',{enum:['jpeg','png']}),size:str('full keeps all the detail in the photos and is the default, high is 2160 x 2700, instagram is 1080 x 1350',{enum:Object.keys(SIZES)})},async (a,o)=>{const k=scaleFor(a.size);const ext=a.format==='png'?'png':'jpg';
  if(a.slide){okSlide(get(),a.slide);await saveFile(`slide-${String(a.slide).padStart(2,'0')}.${ext}`,await slideBlob(a.slide,{format:a.format,scale:k}))}else await saveFile('carousel.zip',await zipSlides(a.format,a.size,o.onStep));return{saved:true,width:W*k,height:H*k}},{readOnly:true});
defineTool('save_project_file','Download the project, photos included, as one file that load_project can open.',{},async()=>{const s=get(),photos={};for(const p of s.photos){const b=img.blobOf(p.id);if(b)photos[p.id]=await asDataURL(b)}await saveFile('carousel-project.json',new Blob([JSON.stringify({carousel:2,state:s,photos,pack:packs.buildPack('Used in this project',s.els.map(e=>e.style||e.kind).filter(Boolean))})],{type:'application/json'}));return{saved:true}},{readOnly:true});
defineTool('load_project','Open a saved project file. Replaces the current project.',{json:str('Contents of the project file')},async a=>{let d;try{d=JSON.parse(a.json)}catch{throw new Error('That file is not a Carousel studio project.')}
  const s=d.state;if(d.carousel!==2||!s||!Array.isArray(s.els)||!Array.isArray(s.photos)||!(s.slides>=1&&s.slides<=MAX_SLIDES))throw new Error('That file is not a Carousel studio project.');
  if(d.pack&&(d.pack.frames?.length||d.pack.elements?.length))await packs.addPack(packs.parsePack(d.pack));
  for(const p of s.photos)if(d.photos?.[p.id])await img.importPhoto(p.id,d.photos[p.id],{alpha:d.photos[p.id].startsWith('data:image/png')});
  S.replaceState({...S.blank(),...s});return{slides:s.slides,elements:s.els.length}},{required:['json']});

/* ---------- packs: your own frames, elements and designs ---------- */
const addPack=async p=>{const r=await packs.addPack(p);return{...r,frames:p.frames.length,elements:p.elements.length,designs:p.designs.length}};
defineTool('get_pack_format','Read how to write a pack: the JSON format for custom frames, elements and designs. Read this before import_pack.',{},()=>({guide:packs.GUIDE}),{readOnly:true});
defineTool('import_pack','Add custom frames, elements and designs from JSON. Takes a whole pack, or one frame, element or design. The same id again replaces the old one.',{json:str('The JSON, as text')},async a=>addPack(await packs.readPack(a.json)),{required:['json']});
defineTool('import_svg','Make a custom frame or element from SVG code. A shape with id "photo" becomes the photo window; text becomes editable; class "accent", "ink" or "background" follows the project colours.',{svg:str('SVG code'),name:str('Name'),as:str('Omit to decide from the file',{enum:['element','frame']})},async a=>addPack(await packs.svgPack(a.svg,a.name,a.as)),{required:['svg']});
defineTool('import_picture','Make a custom element from a picture, or a frame from a PNG with a see-through window.',{src:str('Data URL or uploaded file'),name:str('Name'),as:str('What to make',{enum:['element','frame']})},async a=>addPack(await packs.packFromImage(a.src,a.name,a.as)),{required:['src','as']});
const obj=(description,properties)=>({type:'object',description,...(properties&&{properties})}),objs=(description,properties)=>({type:'array',description,items:{type:'object',...(properties&&{properties})}}),t=type=>({type});
/* Things a designer would spot. Lets an agent that cannot see check its own work. */
function problems(s){
  const out=[],lum=c=>{const v=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(x=>x<=.03928?x/12.92:((x+.055)/1.055)**2.4);return.2126*v[0]+.7152*v[1]+.0722*v[2]},ratio=(a,b)=>{const[x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return(x+.05)/(y+.05)},bg=s.background.color||s.palette[0];
  const texts=s.els.filter(e=>e.type==='text'&&!e.hidden).map(e=>{const w=Math.min(e.w,textWidth(textLines(e).join('\n'),e.size,e.font)),x=e.align==='center'?e.x+(e.w-w)/2:e.align==='right'?e.x+e.w-w:e.x;return{e,x,w,y:e.y,h:e.h,n:slideOf(e),name:`Text "${String(e.text).slice(0,24)}" (${e.id})`}});
  const over=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
  if(ratio(s.palette[1],bg)<4)out.push(`Ink ${s.palette[1]} is hard to read on ${bg}. Use more contrast.`);
  texts.forEach((t,i)=>{const L=(t.n-1)*W;if(t.y<30||t.y+t.h>H-30)out.push(`${t.name} runs off slide ${t.n} vertically: it spans ${Math.round(t.y)} to ${Math.round(t.y+t.h)} of ${H}. Make it smaller or move it.`);else if(t.x<L+30||t.x+t.w>L+W-30)out.push(`${t.name} is cut by the edge of slide ${t.n}: x ${Math.round(t.x-L)} to ${Math.round(t.x+t.w-L)} of ${W}.`);
    texts.slice(i+1).forEach(u=>{if(over(t,u)>Math.min(t.w*t.h,u.w*u.h)*.06)out.push(`${t.name} overlaps ${u.name}.`)});
    const at=s.els.indexOf(t.e);s.els.slice(at+1).forEach(o=>{if(o.type!=='text'&&!o.hidden&&(o.opacity??1)>.4&&over(t,o)>t.w*t.h*.2)out.push(`${t.name} is partly behind ${label(o)} (${o.id}). Move one, or list the text later.`)})});
  for(let n=1;n<=s.slides;n++)if(!s.els.some(e=>!e.hidden&&e.x<n*W&&e.x+e.w>(n-1)*W))out.push(`Slide ${n} is empty.`);
  return out.slice(0,8);
}
defineTool('create_design','Design a whole carousel in one go and put it on the slides, replacing what is there. The person\'s photos fill the frames in order. Items draw in order, first at the back. Returns problems to fix.',{name:str('Short name'),slides:num('How many slides',{minimum:1,maximum:MAX_SLIDES}),palette:obj('Hex colours',{background:t('string'),ink:t('string'),accent:t('string')}),fonts:obj('Font names',{heading:t('string'),body:t('string')}),
  items:objs('Everything on the slides. Each has one of frame, element or text, plus slide, x, y from that slide\'s top left, and more',{frame:t('string'),element:t('string'),text:t('string'),slide:t('integer'),x:t('number'),y:t('number'),width:t('number'),height:t('number'),rotation:t('number'),opacity:t('number'),color:t('string'),size:t('number'),font:t('string'),align:t('string'),photo:t('integer')}),
  elements:objs('Custom elements to draw first, then use by id in items',{id:t('string'),name:t('string'),width:t('number'),height:t('number'),blocks:{type:'array',items:{type:'object'}},svg:t('string')}),frames:objs('Custom frames, each with a photo block',{id:t('string'),name:t('string'),width:t('number'),height:t('number'),blocks:{type:'array',items:{type:'object'}},svg:t('string')})},async(a,o)=>{
  const {elements=[],frames=[],...d}=a,p=await packs.readPack(JSON.stringify({frames,elements,designs:[{...d,name:d.name||'AI design'}]}));
  if(p.frames.length||p.elements.length)await packs.addPack({...p,designs:[]});
  return mutate(s=>{packs.layDesign(p.designs[0],s,s.photos.filter(x=>!x.sample).map(x=>x.id));if(!s.photos.some(x=>!x.sample))s.photos=[];return{slides:s.slides,elements:s.els.map(e=>({id:e.id,slide:slideOf(e),what:label(e)})),problems:problems(s)}},o.tx||o.group)},{required:['slides','palette','items']});
defineTool('save_design','Save the current carousel as a reusable design. Photos are left out and their places kept.',{name:str('Name')},a=>addPack(packs.fromProject(a.name.trim()||'My design')),{required:['name']});
defineTool('apply_design','Lay out the carousel with a design from the library. Replaces what is on the slides and pours your photos into its frames.',{design:str('Design id, from list_catalog')},a=>mutate(s=>{const d=packs.DESIGNS.get(a.design);if(!d)throw new Error(`No design "${a.design}"`);
  const own=s.photos.filter(p=>!p.sample),list=(own.length?own:s.photos).map(p=>p.id);packs.layDesign(d,s,list);return{slides:s.slides,elements:s.els.length}}),{required:['design']});
defineTool('remove_custom','Remove one of your own frames, elements or designs from the library.',{id:str('Its id, starting with my-')},async a=>{await packs.removeItem(a.id);return{removed:a.id}},{required:['id']});
defineTool('download_pack','Download your own frames, elements and designs as one JSON file to share or back up.',{ids:{type:'array',description:'Which ones. Omit for all.'},name:str('Pack name')},async a=>{const p=packs.buildPack(a.name||'My pack',a.ids);if(!p.frames.length&&!p.elements.length&&!p.designs.length)throw new Error('You have nothing of your own to download yet.');await saveFile('carousel-pack.json',new Blob([JSON.stringify(p,null,2)],{type:'application/json'}));return{frames:p.frames.length,elements:p.elements.length,designs:p.designs.length}},{readOnly:true});

/* ---------- activity log ---------- */
defineTool('list_activity','Read the activity log, newest first: what was done, when, by whom and whether it worked.',{limit:num('How many entries. Default 50.',{minimum:1,maximum:1000}),search:str('Only entries containing this text'),since:str('Only entries after this ISO date and time'),problems:bool('Only entries that failed')},async a=>{
  const from=a.since?Date.parse(a.since):0;if(Number.isNaN(from))throw new Error('list_activity: "since" is not a date');
  return(await activity.readAll()).filter(e=>e.at>=from&&(!a.problems||!e.ok)&&activity.matches(e,a.search)).slice(0,a.limit||50).map(e=>({time:new Date(e.at).toISOString(),who:e.source,activity:activity.sentence(e),tool:e.name,input:e.args,ok:e.ok,...(e.error&&{error:e.error}),...(e.times&&{steps:e.times})}))},{readOnly:true});
defineTool('download_activity','Download the whole activity log.',{format:str('csv opens in Excel and Google Sheets, json keeps every detail',{enum:['csv','json']})},async a=>{const all=await activity.readAll(),j=a.format==='json';
  await saveFile('carousel-activity.'+(j?'json':'csv'),new Blob([j?JSON.stringify(all,null,2):activity.toCSV(all)],{type:j?'application/json':'text/csv'}));return{entries:all.length}},{readOnly:true});
defineTool('clear_activity','Erase the activity log for good. Only do this when the person asks.',{},async()=>({erased:await activity.clearAll()}),{readOnly:true});

export {call};
