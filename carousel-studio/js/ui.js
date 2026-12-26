/* ui.js: panels, layers, slide strip, dialogs and shortcuts. Every action is a tool call. */
import * as S from './store.js';
import {W,H,MAX_SLIDES,PALETTES,FONT_PAIRS,get,ui,selected,chosen,selectMany,select,setUI,slideOf,subscribe} from './store.js';
import {call,execute,list,schemas,history} from './registry.js';
import * as activity from './activity.js';
import {library,designThumb} from './library.js';
import {DESIGNS,onLibrary} from './packs.js';
import {planPhotos,changeSlides} from './planner.js';
import {help,selectAll,remove,duplicate} from './keys.js';
import {label} from './tools.js';
import {FRAME_GROUPS,FRAMES,CUSTOM,MINE,drawingOf,DECO_GROUPS,FONTS,WITH_TEXT,BORDERS,borderColour,borderWidth,caption,nameOf} from './art.js';
import {drawElement,drawSlide} from './render.js';
import {FILTERS,TONES,drawCover,filterThumb,viewOf} from './images.js';
import {LOOKS,lookName} from './layout.js';
import {slideBlob,scaleFor,detail} from './export.js';
import {goTo,zoom,reveal,setMode} from './stage.js';
import {$,h,icon,toast,attempt,pickFiles,importFiles,uploadAndPlace,pickPhotoFor} from './dom.js';

const run=(n,a,tx)=>attempt(()=>call(n,a,{tx}));
let txn=0;const newTx=()=>'ui'+(++txn);
const btn=(ic,text,fn,x={})=>h('button',{type:'button',onclick:fn,...x},ic&&icon(ic),text);
const ibtn=(ic,text,fn,x={})=>h('button',{type:'button',class:'icon','aria-label':text,title:text,onclick:fn,...x},icon(ic));
const pal=()=>{const s=get();return[s.background.color||s.palette[0],s.palette[1],s.palette[2]]};
const cap=t=>t[0].toUpperCase()+t.slice(1);
const phone=matchMedia('(max-width:899px)');
const small=(w,hh,draw)=>{const d=Math.min(devicePixelRatio||1,2),c=h('canvas',{width:w*d,height:hh*d,style:`aspect-ratio:${w}/${hh}`}),g=c.getContext('2d');g.scale(d,d);draw(g);return c};
const elThumb=(e,w,hh=w)=>small(w,hh,g=>{const z=Math.min(w*.88/e.w,hh*.88/e.h);g.translate(w/2,hh/2);g.scale(z,z);drawElement(g,{...e,x:-e.w/2,y:-e.h/2,r:0,opacity:1},pal())});
const photoThumb=(id,w,hh=w,adj)=>small(w,hh,g=>drawCover(g,id,0,0,w,hh,adj));
const heading=t=>h('h3',{},t);

/* ---------- tabs ---------- */
const TABS=[['photos','Photos','image'],['frames','Frames','frame'],['elements','Elements','star'],['text','Text','type'],['style','Style','palette'],['edit','Edit','sliders'],['layers','Layers','layers']];
let tab='photos',back='photos',group=Object.keys(DECO_GROUPS)[0],open=true;
export function setTab(t,toggle){
  if(toggle&&phone.matches&&t===tab)open=!open;else open=true;
  if(t!=='edit')back=t;tab=t;document.body.dataset.tab=t;document.body.classList.toggle('shut',!open);
  document.querySelectorAll('#tabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===t));
  if(!['edit','layers'].includes(t))panel();
}
$('tabs').append(...TABS.map(([id,name,ic])=>btn(ic,h('span',{},name),()=>setTab(id,true),{'data-tab':id})));

/* ---------- left panel ---------- */
const panels={
  photos(){
    const s=get(),used=new Set(s.els.map(e=>e.photo)),spare=s.photos.filter(p=>!used.has(p.id)&&!p.sample);
    return[h('h2',{},'Photos'),btn('plus','Upload photos',()=>pickFiles(true,uploadAndPlace),{class:'primary wide'}),
      s.photos.some(p=>p.sample)&&h('p',{class:'note'},'These are sample pictures. Your own photos replace them.'),
      spare.length>0&&btn('shuffle',`Place ${spare.length} unused photo${spare.length>1?'s':''}`,()=>planPhotos(spare.map(p=>p.id)),{class:'wide'}),
      h('div',{class:'row count'},h('span',{},`${s.slides} slide${s.slides>1?'s':''}`),btn('sliders','Change',changeSlides)),
      h('div',{class:'grid photos'},s.photos.map(p=>h('div',{class:'cell'},h('button',{type:'button','aria-label':`Add ${p.name} to slide ${ui.slide}`,onclick:()=>{const e=selected();if(e?.type==='photo'&&!e.photo)run('set_frame_photo',{id:e.id,photo:p.id});else added(run('add_frame',{photo:p.id,slide:ui.slide}))}},viewOf(p.id)?photoThumb(p.id,96):h('span',{},'Missing')),
        p.sample?h('small',{},'Sample'):used.has(p.id)&&h('small',{},'In use'),h('button',{type:'button',class:'rm','aria-label':`Remove ${p.name}`,title:'Remove photo',onclick:()=>{run('remove_photo',{photo:p.id});toast('Photo removed. Undo brings it back.')}},icon('x'))))),
      h('p',{class:'note'},`Tap a photo to add it to slide ${ui.slide}. You can also drop image files anywhere.`)];
  },
  frames(){
    const p=get().photos[0]?.id;
    return[h('h2',{},'Frames'),btn('plus','Add your own',()=>library('frame'),{class:'wide'}),h('p',{class:'note'},'Tap to add an empty frame. To change the frame around a photo, select the photo and use Edit.'),
      ...Object.entries(FRAME_GROUPS).sort((a,b)=>(b[0]===MINE.frame)-(a[0]===MINE.frame)).flatMap(([n,fs])=>[heading(n===MINE.frame?n:n.replace(' frames','')),h('div',{class:'grid'},fs.map(([id,name,w,hh])=>h('button',{type:'button',class:'tile',onclick:()=>added(run('add_frame',{style:id,slide:ui.slide}))},elThumb({type:'photo',style:id,photo:p,w,h:hh},84),name)))])];
  },
  elements(){
    if(!DECO_GROUPS[group])group=Object.keys(DECO_GROUPS)[0];
    return[h('h2',{},'Elements'),btn('plus','Add your own',()=>library('element'),{class:'wide'}),h('div',{class:'chips',role:'group','aria-label':'Element groups'},Object.keys(DECO_GROUPS).map(n=>btn(null,n,()=>{group=n;panel()},{'aria-pressed':String(n===group)}))),
      h('div',{class:'grid'},DECO_GROUPS[group].map(([id,name,w,hh])=>h('button',{type:'button',class:'tile',onclick:()=>added(run('add_decoration',{kind:id,slide:ui.slide}))},elThumb({type:'deco',kind:id,w,h:hh},84),name)))];
  },
  text(){
    const f=get().fonts,add=(text,font,size,x={})=>added(run('add_text',{text,font,size,slide:ui.slide,...x}));
    return[h('h2',{},'Text'),h('div',{class:'stack'},[['Add a heading',f[0],150,28],['Add a subheading',f[1],80,20],['Add a small caption',f[1],46,15]].map(([t,ff,sz,px])=>h('button',{type:'button',class:'sample',style:`font:700 ${px}px "${ff}",sans-serif`,onclick:()=>add(t.replace('Add a ',''),ff,sz)},t))),
      heading('Styles'),h('div',{class:'stack'},[['swipe →','Space Mono',70],['Chapter one','DM Serif Display',150],['BIG NEWS','Anton',240],['with love','Caveat',170],['EST. 2026','Syne',90],['hey you','Permanent Marker',160]].map(([t,ff,sz])=>h('button',{type:'button',class:'sample',style:`font:400 24px "${ff}",sans-serif`,onclick:()=>add(t,ff,sz,{align:'center'})},t)))];
  },
  style(){
    const s=get(),b=s.background,each=b.mode==='each',cur=each?b.each[ui.slide-1]:b.photo;
    const colour=(k,i)=>{const tx=newTx();return h('label',{class:'swatch'},h('input',{type:'color',id:'pal-'+k,value:s.palette[i],oninput:e=>run('set_palette',{[k]:e.target.value},tx)}),cap(k))},btx=newTx();
    return[h('h2',{},'Style'),heading('Designs'),DESIGNS.size?h('div',{class:'designs'},[...DESIGNS.values()].map(d=>h('button',{type:'button',onclick:()=>{const r=run('apply_design',{design:d.id});if(r){goTo(1);toast(`${d.name} applied. Undo brings your old layout back.`)}}},designThumb(d,240),d.name))):h('p',{class:'note'},'Save this carousel as a design to reuse it, or add designs from a file.'),h('div',{class:'row'},btn('save','Save this one',()=>library('save')),btn('plus','Add designs',()=>library('design'))),heading('Shuffle'),h('div',{class:'chips',role:'group','aria-label':'Shuffle look'},[...Object.keys(LOOKS).filter(l=>l!=='mine'||CUSTOM.size),'surprise'].map(l=>btn(null,l==='surprise'?'Surprise me':lookName(l),()=>{look=l;panel();shuffle()},{'aria-pressed':String(l===look)}))),
      h('div',{class:'checks'},Object.keys(mix).map(k=>h('label',{},h('input',{type:'checkbox',id:'mix-'+k,checked:mix[k],onchange:e=>mix[k]=e.target.checked}),cap(k)))),btn('shuffle','Shuffle',shuffle,{class:'primary wide'}),
      heading('Shuffle just one thing'),h('div',{class:'chips'},[['frames','Frames'],['photos','Photo order'],['stickers','Stickers'],['tilt','Tilt'],['filters','Filter'],['colors','Colours'],['fonts','Fonts']].map(([p,t])=>btn(null,t,()=>run('shuffle_one',{part:p,...(look!=='surprise'&&{look})})))),
      heading('Colours'),h('div',{class:'pals'},PALETTES.map(p=>h('button',{type:'button','aria-label':'Palette '+p.join(' '),'aria-pressed':String(p.join()===s.palette.join()),onclick:()=>run('set_palette',{background:p[0],ink:p[1],accent:p[2]})},p.map(c=>h('i',{style:'background:'+c}))))),h('div',{class:'row'},['background','ink','accent'].map(colour)),
      heading('Fonts'),h('div',{class:'stack'},FONT_PAIRS.map(p=>h('button',{type:'button',class:'sample','aria-pressed':String(p.join()===s.fonts.join()),style:`font:400 19px "${p[0]}",sans-serif`,onclick:()=>run('set_fonts',{heading:p[0],body:p[1]})},p[0],h('small',{style:`font:400 13px "${p[1]}",sans-serif`},'with '+p[1])))),
      heading('Background'),h('div',{class:'chips'},[['one','Across all slides'],['each','Slide by slide']].map(([m,t])=>btn(null,t,()=>run('set_background',{mode:m}),{'aria-pressed':String(b.mode===m)}))),
      h('div',{class:'row'},h('label',{class:'swatch'},h('input',{type:'color',id:'bg-color',value:b.color||s.palette[0],oninput:e=>run('set_background',{color:e.target.value},btx)}),'Colour'),
        btn('image',each?`Photo for slide ${ui.slide}`:'Background photo',()=>pickFiles(false,f=>attempt(async()=>{const {ids,tx}=await importFiles(f);if(ids[0]){call('set_background',{photo:ids[0],...(each&&{slide:ui.slide})},{tx});toast('Background set')}})))),
      (cur||b.color)&&btn('x','Clear background',()=>{const tx=newTx();run('set_background',{color:null},tx);run('set_background',{photo:null,...(each&&{slide:ui.slide})},tx)},{class:'wide'})];
  }
};
let look='mixed';const mix={layout:true,colors:true,fonts:true};
const shuffle=()=>{if(!mix.layout&&!mix.colors&&!mix.fonts)return toast('Tick at least one thing to shuffle.',true);const r=run('shuffle',{look,...mix});if(r&&look==='surprise')toast(lookName(r.look)+' look')};
function added(e){if(e?.id){select(e.id);reveal(selected())}}
let lastPanel='';
function panel(){const p=$('panel'),keep=lastPanel===tab?p.scrollTop:0;if(!panels[tab])return;p.replaceChildren(...panels[tab]().flat().filter(Boolean));p.scrollTop=keep;lastPanel=tab}

/* ---------- edit panel ---------- */
let editKey='',live=[];
function edit(){
  if(ui.many.length)return editMany();
  const e=selected(),box=$('edit'),key=e?[e.id,e.type,e.style,e.photo,e.kind,e.locked,e.hidden,get().photos.length,e.color?1:0,e.align].join():'none';
  if(key===editKey){live.forEach(f=>f(e));return}
  const same=editKey.split(',')[0]===e?.id,top=same?box.scrollTop:0;editKey=key;live=[];
  if(!e){box.replaceChildren(h('h2',{},'Edit'),h('p',{class:'note'},'Select anything on the canvas to adjust it. Drag to move, use the round handle to rotate and the corners to resize. Double-tap a photo to crop it.'));return}
  const id=e.id;
  const slider=(name,lo,hi,step,read,write,fmt=v=>Math.round(v))=>{let tx=newTx();const out=h('output',{},fmt(read(e))),i=h('input',{type:'range',id:'ed-'+name.toLowerCase(),min:lo,max:hi,step,value:read(e),onpointerdown:()=>tx=newTx(),oninput:v=>write(+v.target.value,tx)});live.push(n=>{const v=read(n);if(+i.value!==v)i.value=v;out.textContent=fmt(v)});return h('label',{class:'slider'},h('span',{},name),i,out)};
  const upd=(a,tx)=>run('update_element',{id,...a},tx),nameIn=h('input',{id:'ed-name',value:label(e),'aria-label':'Layer name',onchange:v=>upd({name:v.target.value})});
  live.push(n=>{if(document.activeElement!==nameIn)nameIn.value=label(n)});
  const out=[h('div',{class:'edhead'},nameIn,ibtn(e.locked?'lock':'unlock',e.locked?'Unlock':'Lock',()=>upd({locked:!e.locked}),{'aria-pressed':String(!!e.locked)}),ibtn(e.hidden?'off':'eye',e.hidden?'Show':'Hide',()=>upd({hidden:!e.hidden})),ibtn('copy','Duplicate',()=>added(run('duplicate_element',{id}))),ibtn('trash','Delete',()=>run('delete_element',{id})))];
  if(e.type==='photo'){
    out.push(h('div',{class:'row'},btn('image',e.photo?'Replace':'Upload photo',()=>pickPhotoFor(id),{class:e.photo?'':'primary'}),e.photo&&btn('frame','Crop',()=>setMode('adjust')),e.photo&&ibtn('x','Take photo out of frame',()=>run('set_frame_photo',{id,photo:null}))));
    const ph=get().photos;if(ph.length)out.push(h('div',{class:'strip',role:'group','aria-label':'Use a photo from the library'},ph.map(p=>h('button',{type:'button','aria-label':'Use '+p.name,'aria-pressed':String(p.id===e.photo),onclick:()=>run('set_frame_photo',{id,photo:p.id})},photoThumb(p.id,46)))));
    out.push(heading('Frame'),h('div',{class:'strip tall',role:'group','aria-label':'Frame style'},FRAMES.map(([st,name,w,hh])=>h('button',{type:'button',title:name,'aria-label':name,'aria-pressed':String(st===e.style),onclick:()=>run('set_frame_style',{id,style:st})},elThumb({type:'photo',style:st,photo:e.photo,w,h:hh,text:''},58)))));
    if(BORDERS[e.style]){let bt=newTx();out.push(heading('Border'),h('div',{class:'row'},h('label',{class:'swatch'},h('input',{type:'color',id:'ed-border',value:borderColour(e,pal()),onpointerdown:()=>bt=newTx(),oninput:v=>upd({color:v.target.value},bt)}),'Colour'),['#ffffff','#141414',get().palette[2]].map(c=>h('button',{type:'button',class:'dab',style:'background:'+c,'aria-label':'Border colour '+c,title:c,onclick:()=>upd({color:c})}))),
      slider('Thickness',.4,20,.2,n=>borderWidth(n),(v,t)=>upd({border_width:v},t),v=>(+v).toFixed(1)))}
    if(e.photo){
      const adj=(a,tx)=>run('adjust_photo',{id,...a},tx),on=f=>TONES.every(t=>(selected()?.adj?.[t]||0)===(FILTERS[f][t]||0));
      const fs=h('div',{class:'strip tall named',role:'group','aria-label':'Filter'},Object.keys(FILTERS).map(f=>h('button',{type:'button','data-f':f,'aria-pressed':String(on(f)),onclick:()=>run('apply_filter',{id,filter:f})},small(58,58,g=>filterThumb(g,e.photo,58,FILTERS[f])),cap(f))));
      live.push(()=>fs.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(on(b.dataset.f)))));
      out.push(heading('Filter'),fs,heading('Adjust photo'),slider('Zoom',1,4,.01,n=>n.adj?.zoom||1,(v,t)=>adj({zoom:v},t),v=>v.toFixed(1)+'×'),
        ...TONES.map(k=>slider(cap(k),-100,100,1,n=>n.adj?.[k]||0,(v,t)=>adj({[k]:v},t))),
        h('div',{class:'row'},btn('flip','Flip',()=>adj({flip:!selected().adj?.flip})),btn('reset','Reset',()=>run('reset_photo',{id})),btn(null,'Filter on all photos',()=>{const f=Object.keys(FILTERS).find(on);f?run('apply_filter',{filter:f,all:true}):toast('Pick a filter first, then apply it to all.',true)})));
    }
  }
  const words=e.type==='text'||WITH_TEXT.includes(e.kind)||e.type==='photo';
  if(words){let tx=newTx();const t=h('textarea',{id:'ed-text',rows:e.type==='text'?3:1,placeholder:e.type==='photo'?'Add a caption':'Text','aria-label':e.type==='photo'?'Caption':'Text',onfocus:()=>tx=newTx(),oninput:v=>upd({text:v.target.value},tx)});t.value=e.type==='text'?e.text:caption(e);live.push(n=>{if(document.activeElement!==t)t.value=n.type==='text'?n.text:caption(n)});
    const f=h('select',{id:'ed-font','aria-label':'Font',onchange:v=>v.target.value&&upd({font:v.target.value})},!e.font&&h('option',{value:''},'Frame font'),...FONTS.map(n=>h('option',{value:n},n)));f.value=e.font||'';live.push(n=>f.value=n.font||'');
    out.push(heading(e.type==='photo'?'Caption':'Text'),t,h('div',{class:'row'},f,e.type==='text'&&h('div',{class:'seg'},['left','center','right'].map(a=>btn(null,cap(a),()=>upd({align:a}),{'aria-pressed':String((e.align||'left')===a)})))));
    if(e.type==='text')out.push(slider('Size',16,500,1,n=>n.size,(v,t)=>upd({size:v},t)))}
  let ctx=newTx();const col=h('input',{type:'color',id:'ed-color',value:e.color||(e.type==='deco'?pal()[2]:e.type==='text'?pal()[1]:'#333333'),onpointerdown:()=>ctx=newTx(),oninput:v=>upd({color:v.target.value},ctx)});
  out.push(heading('Arrange'),(e.type!=='photo'||!!drawingOf(e.style)||caption(e)&&!BORDERS[e.style])&&h('div',{class:'row'},h('label',{class:'swatch'},col,e.type==='photo'&&!!!drawingOf(e.style)?'Caption colour':'Colour'),e.color&&btn('reset','Use palette',()=>upd({color:null}))),
    slider('Tilt',-180,180,1,n=>n.r||0,(v,t)=>upd({rotation:v},t),v=>Math.round(v)+'°'),slider('Opacity',0,1,.01,n=>n.opacity??1,(v,t)=>upd({opacity:v},t),v=>Math.round(v*100)+'%'),
    h('div',{class:'row icons',role:'group','aria-label':'Align to slide'},[['left','al','Align left'],['center','ac','Centre across'],['right','ar','Align right'],['top','at','Align top'],['middle','am','Centre down'],['bottom','ab','Align bottom']].map(([to,ic,t])=>ibtn(ic,t,()=>run('align_element',{id,to})))),
    h('div',{class:'row'},btn('up','To front',()=>run('move_layer',{id,to:'front'})),btn('down','To back',()=>run('move_layer',{id,to:'back'})),e.type!=='text'&&btn(null,'Fill slide',()=>run('align_element',{id,to:'fill'}))));
  box.replaceChildren(...out.filter(Boolean));box.scrollTop=top;
}

function editMany(){
  const l=chosen(),ids=l.map(e=>e.id),photos=l.filter(e=>e.type==='photo'),key='many'+l.map(e=>e.id+(e.locked?1:0)+(e.hidden?1:0)).join();if(key===editKey)return;editKey=key;live=[];
  const all=(name,args)=>{const tx=newTx();photos.forEach(e=>run(name,{id:e.id,...args},tx))},locked=l.every(e=>e.locked),hidden=l.every(e=>e.hidden);let ox=newTx();const out=h('output',{},'');
  $('edit').replaceChildren(h('h2',{},`${l.length} selected`),h('div',{class:'row'},btn('copy','Duplicate',duplicate),btn(locked?'unlock':'lock',locked?'Unlock':'Lock',()=>run('update_elements',{ids,locked:!locked})),btn(hidden?'eye':'off',hidden?'Show':'Hide',()=>run('update_elements',{ids,hidden:!hidden})),btn('trash','Delete',remove)),
    ...(photos.length?[heading(`Frame for ${photos.length} photo${photos.length>1?'s':''}`),h('div',{class:'strip tall',role:'group','aria-label':'Frame style'},FRAMES.map(([st,name,w,hh])=>h('button',{type:'button',title:name,'aria-label':name,onclick:()=>all('set_frame_style',{style:st})},elThumb({type:'photo',style:st,photo:photos[0].photo,w,h:hh,text:''},58)))),
      heading('Filter'),h('div',{class:'chips'},Object.keys(FILTERS).map(f=>btn(null,cap(f),()=>photos.forEach((e,i)=>e.photo&&run('apply_filter',{id:e.id,filter:f},'fl'+ox)))))]:[]),
    heading('Arrange'),h('label',{class:'slider'},h('span',{},'Opacity'),h('input',{type:'range',id:'many-opacity',min:0,max:1,step:.01,value:1,onpointerdown:()=>ox=newTx(),oninput:v=>{run('update_elements',{ids,opacity:+v.target.value},ox);out.textContent=Math.round(v.target.value*100)+'%'}}),out),h('p',{class:'note'},'Drag any of them on the canvas to move them together.'));
}

/* ---------- layers: top of the list is the front ---------- */
let scope='slide',dragging=null,layerTimer;
const later=()=>{clearTimeout(layerTimer);layerTimer=setTimeout(layers,90)};
function layers(){
  if(dragging)return;const s=get(),els=s.els.filter(e=>scope==='all'||slideOf(e)===ui.slide).reverse(),box=$('layerlist'),top=box.scrollTop,focus=document.activeElement?.dataset?.grip;
  $('scope').replaceChildren(...[['slide','Slide '+ui.slide],['all',`All ${s.els.length}`]].map(([k,t])=>btn(null,t,()=>{scope=k;layers()},{'aria-pressed':String(scope===k)})));
  box.replaceChildren(...els.map(e=>h('li',{'data-id':e.id,class:(e.id===ui.sel||ui.many.includes(e.id)?'on ':'')+(e.hidden?'dim':'')},
    h('button',{type:'button',class:'grip','data-grip':e.id,'aria-label':`Move ${label(e)}. Drag, or use the up and down arrow keys.`,onpointerdown:ev=>startDrag(ev,e.id),onkeydown:ev=>{const d=ev.key==='ArrowUp'?-1:ev.key==='ArrowDown'?1:0;if(!d)return;ev.preventDefault();ev.stopPropagation();const o=els[els.indexOf(e)+d];if(o)run('move_layer',{id:e.id,[d<0?'above':'below']:o.id})}},icon('grip')),
    h('button',{type:'button',class:'name',onclick:ev=>{if(ev.shiftKey||ev.ctrlKey||ev.metaKey){const now=chosen().map(x=>x.id);selectMany(now.includes(e.id)?now.filter(i=>i!==e.id):[...now,e.id])}else{select(e.id);reveal(e)}}},elThumb(e,36),h('span',{},label(e),scope==='all'&&h('small',{},'Slide '+slideOf(e)))),
    ibtn(e.hidden?'off':'eye',e.hidden?'Show':'Hide',()=>run('update_element',{id:e.id,hidden:!e.hidden})),ibtn(e.locked?'lock':'unlock',e.locked?'Unlock':'Lock',()=>run('update_element',{id:e.id,locked:!e.locked}),{class:'icon'+(e.locked?' lit':'')}))));
  $('pickall').hidden=!els.length;
  if(!els.length)box.append(h('li',{class:'none'},'Nothing on this slide yet.'));box.scrollTop=top;if(focus)box.querySelector(`[data-grip="${focus}"]`)?.focus();
}
function startDrag(ev,id){
  if(ev.button>0)return;ev.preventDefault();const box=$('layerlist'),row=ev.target.closest('li'),grip=ev.target.closest('.grip');grip.setPointerCapture(ev.pointerId);
  const y0=ev.clientY,s0=box.scrollTop;let spot=null,y=y0,raf;dragging=id;row.classList.add('drag');
  const step=()=>{const r=box.getBoundingClientRect();if(y<r.top+30)box.scrollTop-=7;else if(y>r.bottom-30)box.scrollTop+=7;
    row.style.transform=`translateY(${y-y0+box.scrollTop-s0}px)`;const rows=[...box.children].filter(l=>l!==row&&l.dataset.id);rows.forEach(l=>l.classList.remove('before','after'));
    spot=null;const next=rows.find(l=>{const q=l.getBoundingClientRect();return y<q.top+q.height/2});
    if(next){next.classList.add('before');spot={above:next.dataset.id}}else if(rows.length){rows.at(-1).classList.add('after');spot={below:rows.at(-1).dataset.id}}raf=requestAnimationFrame(step)};
  const move=e=>y=e.clientY,end=e=>{cancelAnimationFrame(raf);grip.removeEventListener('pointermove',move);grip.removeEventListener('pointerup',end);grip.removeEventListener('pointercancel',end);dragging=null;
    if(e.type==='pointerup'&&spot&&Math.abs(y-y0)>4)run('move_layer',{id,...spot});layers()};
  grip.addEventListener('pointermove',move);grip.addEventListener('pointerup',end);grip.addEventListener('pointercancel',end);raf=requestAnimationFrame(step);
}

/* ---------- slide strip ---------- */
let stripTimer;
function strip(redrawAll){
  const s=get(),box=$('slides');
  if(box.children.length!==s.slides){box.replaceChildren(...Array.from({length:s.slides},(_,i)=>h('button',{type:'button','aria-label':'Slide '+(i+1),onclick:()=>goTo(i+1)},h('canvas',{width:108,height:135}),h('span',{},String(i+1)))));redrawAll=true}
  [...box.children].forEach((b,i)=>b.setAttribute('aria-current',String(i+1===ui.slide)));
  const on=box.children[ui.slide-1];if(on&&(on.offsetLeft<box.scrollLeft||on.offsetLeft+on.offsetWidth>box.scrollLeft+box.clientWidth))box.scrollTo({left:on.offsetLeft-box.clientWidth/2+on.offsetWidth/2,behavior:'smooth'});
  $('slideno').textContent=`${ui.slide} / ${s.slides}`;$('prev').disabled=ui.slide<=1;$('next').disabled=ui.slide>=s.slides;$('addslide').disabled=$('dupslide').disabled=s.slides>=MAX_SLIDES;$('delslide').disabled=s.slides<=1;
  if(redrawAll!==false){clearTimeout(stripTimer);stripTimer=setTimeout(()=>[...box.children].forEach((b,i)=>{const c=b.firstChild,g=c.getContext('2d');g.setTransform(1,0,0,1,0,0);drawSlide(g,i+1,108)}),redrawAll===true?0:160)}
}
$('stripbar').append(ibtn('left','Move slide left',()=>{const n=ui.slide;run('move_slide',{slide:n,to:n-1});goTo(n-1)},{id:'prev'}),h('button',{type:'button',id:'slideno',title:'Change the number of slides','aria-label':'Change the number of slides',onclick:()=>changeSlides()}),ibtn('right','Move slide right',()=>{const n=ui.slide;run('move_slide',{slide:n,to:n+1});goTo(n+1)},{id:'next'}),
  ibtn('plus','Add slide',()=>{const r=run('add_slide',{after:ui.slide});if(r)goTo(r.slide)},{id:'addslide'}),ibtn('copy','Duplicate slide',()=>{const r=run('duplicate_slide',{slide:ui.slide});if(r)goTo(r.slide)},{id:'dupslide'}),ibtn('trash','Delete slide',()=>{run('delete_slide',{slide:ui.slide});toast('Slide deleted. Undo brings it back.')},{id:'delslide'}));
$('zoombar').append(ibtn('minus','Zoom out',()=>zoom(1/1.25)),ibtn('plus','Zoom in',()=>zoom(1.25)),btn(null,'Fit',()=>zoom(0)));

/* ---------- top bar ---------- */
const reset=()=>dialog('Start a new project?',h('p',{},'This clears the slides and photos saved in this browser. Save a project file first if you want to keep them.'),h('div',{class:'row'},btn('save','Save project file',()=>run('save_project_file',{})),btn('trash','Start new',()=>{run('new_project',{slides:4});$('dialog').close();goTo(1)},{class:'primary'})));
$('actions').append(ibtn('undo','Undo',()=>run('undo'),{id:'undo'}),ibtn('redo','Redo',()=>run('redo'),{id:'redo'}),btn('shuffle',h('span',{class:'wideonly'},'Shuffle'),shuffle,{'aria-label':'Shuffle'}),ibtn('menu','Project menu',()=>{const m=$('menu');m.hidden=!m.hidden;$('menubtn').setAttribute('aria-expanded',String(!m.hidden))},{id:'menubtn','aria-expanded':'false'}),btn('save',h('span',{},'Export'),()=>exporter(),{class:'primary','aria-label':'Export'}));
const item=(ic,t,fn)=>btn(ic,t,()=>{closeMenu();fn()});const closeMenu=()=>{$('menu').hidden=true;$('menubtn').setAttribute('aria-expanded','false')};
$('menu').append(item('save','Save project file',()=>run('save_project_file',{})),item('image','Open project file',()=>pickFiles(false,f=>attempt(async()=>{const r=await call('load_project',{json:await f[0].text()});goTo(1);toast(`Opened ${r.slides} slides`)}),'.json,application/json')),item('star','Your library',()=>library()),item('clock','Activity log',activityLog),item('type','Keyboard shortcuts',help),item('tools','Tools for agents',toolbox),item('plus','New project',reset));
addEventListener('pointerdown',e=>{if(!e.target.closest('#menu,#menubtn'))closeMenu()});

/* ---------- dialogs ---------- */
export function dialog(title,...kids){const d=$('dialog');d.replaceChildren(h('header',{},h('h2',{},title),ibtn('x','Close',()=>d.close())),h('div',{class:'body'},...kids.filter(Boolean)));if(!d.open)d.showModal();return d}
$('dialog').addEventListener('click',e=>{if(e.target===$('dialog'))$('dialog').close()});
function exporter(){
  const s=get(),empty=s.els.filter(e=>e.type==='photo'&&!e.photo&&!e.hidden).length,px=k=>`${W*k} × ${H*k}`,best=scaleFor('full'),want=detail();
  const f=h('select',{id:'format','aria-label':'File type'},h('option',{value:'jpeg'},'JPEG, highest quality'),h('option',{value:'png'},'PNG, no compression, big files'));
  const z=h('select',{id:'size','aria-label':'Size',onchange:()=>{ready=null;tell()}},h('option',{value:'full'},`Full quality, ${px(best)}`),best!==2&&h('option',{value:'high'},`High, ${px(2)}`),best!==1&&h('option',{value:'instagram'},`Instagram size, ${px(1)}`)),info=h('p',{class:'note',role:'status'});
  const tell=()=>info.textContent=z.value==='instagram'?'The size Instagram shows. Large photos are made smaller to fit it.':z.value==='high'?want>2.02?'Twice the Instagram size. Your sharpest photos have more detail than this.':'Twice the Instagram size. All the detail in your photos is kept.':want>best+.02?'The largest size this device can make. Your sharpest photos have even more detail, which would need bigger slides than this.':'Made from your original files. All the detail in your photos is kept.';tell();
  const all=btn('save',`Save all ${s.slides} slides`,async()=>{all.disabled=true;await attempt(()=>call('download_slides',{format:f.value,size:z.value},{onStep:(i,n)=>{all.lastChild.textContent=`Making slide ${i} of ${n}`}}));all.lastChild.textContent=`Save all ${s.slides} slides`;all.disabled=false},{class:'primary'});let ready=null;f.onchange=()=>ready=null;
  const probe=!window.claude&&navigator.canShare?.({files:[new File(['x'],'x.jpg',{type:'image/jpeg'})]});
  const share=probe&&btn('up','Share to an app',async()=>{if(ready)return navigator.share({files:ready}).catch(()=>{});share.disabled=true;const png=f.value==='png',scale=scaleFor(z.value);await attempt(async()=>{const fs=[];for(let i=1;i<=s.slides;i++){share.lastChild.textContent=`Making slide ${i} of ${s.slides}`;fs.push(new File([await slideBlob(i,{format:f.value,scale})],`slide-${String(i).padStart(2,'0')}.${png?'png':'jpg'}`,{type:png?'image/png':'image/jpeg'}))}ready=fs});share.disabled=false;share.lastChild.textContent=ready?'Ready. Tap to share':'Share to an app'});
  dialog('Export',h('p',{},`${s.slides} slides, cut so photos continue from one slide to the next.`),empty>0&&h('p',{class:'warn'},empty===1?'One frame has no photo yet and will show as a grey box.':`${empty} frames have no photo yet and will show as grey boxes.`),h('div',{class:'row'},z,f),info,h('div',{class:'row'},all,share),
    h('div',{class:'export'},Array.from({length:s.slides},(_,i)=>h('figure',{},small(144,180,g=>drawSlide(g,i+1,144)),h('figcaption',{},String(i+1),ibtn('save','Save slide '+(i+1),()=>run('download_slides',{slide:i+1,format:f.value,size:z.value})))))));
}
function toolbox(){
  const all=list(),pick=h('select',{id:'toolpick','aria-label':'Tool'},all.map(t=>h('option',{value:t.name},t.name))),desc=h('p',{}),table=h('dl',{}),args=h('textarea',{id:'toolargs',rows:5,spellcheck:'false','aria-label':'Input as JSON'}),out=h('pre',{id:'toolout'},'Run a tool to see what it returns.'),log=h('ol',{id:'toollog'});
  const sample=(k,p)=>k==='id'?ui.sel||get().els[0]?.id||'':k==='slide'?ui.slide:p.enum?p.enum[0]:[].concat(p.type).includes('number')?p.minimum??0:[].concat(p.type).includes('boolean')?true:k==='photo'?get().photos[0]?.id||'':k==='text'?'hello':'';
  const show=()=>{const t=all.find(t=>t.name===pick.value),p=t.input_schema.properties,req=t.input_schema.required;desc.textContent=t.description;table.replaceChildren(...Object.entries(p).flatMap(([k,v])=>[h('dt',{},k,req.includes(k)&&h('small',{},'needed')),h('dd',{},v.description+(v.enum?.length<=10?': '+v.enum.join(', '):''))]));args.value=JSON.stringify(Object.fromEntries(req.map(k=>[k,sample(k,p[k])])),null,2)};
  const drawLog=()=>log.replaceChildren(...history().slice(0,12).map(l=>h('li',{},h('b',{},l.name),' ',JSON.stringify(l.args).slice(0,140))));
  pick.onchange=show;show();drawLog();
  dialog('Tools for agents',h('p',{},`Every button here runs one of ${all.length} tools. An agent can run the same ones with `,h('code',{},'carousel.execute(name, input)'),'.'),h('div',{class:'row'},pick,btn('copy','Copy all definitions',()=>navigator.clipboard.writeText(JSON.stringify(schemas(),null,2)).then(()=>toast('Tool definitions copied'),()=>toast('Copying was blocked. Run carousel.schemas() in the console instead.',true)))),desc,table,args,
    btn('tools','Run tool',async()=>{let a;try{a=JSON.parse(args.value||'{}')}catch{out.textContent='The input is not valid JSON.';return}const r=JSON.stringify(await execute(pick.value,a,'you'),null,2);out.textContent=r.length>4000?r.slice(0,4000)+'\n… cut to 4,000 characters':r;drawLog()},{class:'primary'}),out,heading('Recent calls'),log);
}

/* ---------- activity log ---------- */
async function activityLog(){
  let all=await activity.readAll(),filter='all',limit=100,wait;
  const KINDS={all:'All',edits:'Edits',photos:'Photos',files:'Files',agent:'Agent',problems:'Problems'};
  const q=h('input',{id:'logsearch',type:'search',placeholder:'Search the log','aria-label':'Search the log',oninput:()=>{limit=100;draw()}}),chips=h('div',{class:'chips',role:'group','aria-label':'Show'}),box=h('div',{id:'activity'}),count=h('p',{class:'note',role:'status'});
  const time=new Intl.DateTimeFormat([],{hour:'2-digit',minute:'2-digit',second:'2-digit'}),day=new Intl.DateTimeFormat([],{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  function draw(){
    chips.replaceChildren(...Object.entries(KINDS).map(([k,t])=>btn(null,t,()=>{filter=k;limit=100;draw()},{'aria-pressed':String(k===filter)})));
    const hits=all.filter(e=>(filter==='all'||(filter==='agent'?e.source==='agent':activity.kind(e)===filter))&&activity.matches(e,q.value.trim())),opened=new Set([...box.querySelectorAll('details[open]')].map(d=>d.dataset.id)),out=[];let d='';
    count.textContent=hits.length===all.length?`${all.length} entries, newest first`:`${hits.length} of ${all.length} entries`;
    for(const e of hits.slice(0,limit)){const n=day.format(e.at);if(n!==d){d=n;out.push(heading(n))}
      out.push(h('details',{'data-id':e.id,class:e.ok?'':'bad',open:opened.has(String(e.id))},h('summary',{},h('time',{datetime:new Date(e.at).toISOString()},time.format(e.at)),h('span',{},activity.sentence(e),e.slide&&!/slide/i.test(activity.sentence(e))&&h('small',{},` slide ${e.slide}`),!e.ok&&h('b',{},e.error)),h('i',{class:e.source},activity.WHO[e.source]||e.source)),
        h('pre',{},JSON.stringify({tool:e.name,input:e.args,...(e.result&&{result:e.result}),...(e.times&&{steps:e.times})},null,2))))}
    if(!hits.length)out.push(h('p',{class:'note'},all.length?'Nothing matches. Try another word or filter.':'Nothing logged yet.'));
    if(hits.length>limit)out.push(btn(null,`Show ${Math.min(200,hits.length-limit)} more`,()=>{limit+=200;draw()}));
    box.replaceChildren(...out);
  }
  let sure=false;const wipe=btn('trash','Clear log',async()=>{if(!sure){sure=true;wipe.lastChild.textContent='Tap again to erase everything';setTimeout(()=>{sure=false;wipe.lastChild.textContent='Clear log'},4000);return}sure=false;wipe.lastChild.textContent='Clear log';await run('clear_activity',{})});
  draw();const dlg=dialog('Activity log',h('p',{},'Everything done in this app, saved in this browser. Tap a line for the details.'),q,chips,h('div',{class:'row'},btn('save','Download for Excel',()=>run('download_activity',{format:'csv'})),btn('save','JSON',()=>run('download_activity',{format:'json'})),wipe),count,box);
  const stop=activity.onActivity(()=>{clearTimeout(wait);wait=setTimeout(async()=>{if(!box.isConnected||!dlg.open)return stop();all=await activity.readAll();draw()},250)});
}

/* ---------- drop files and shortcuts ---------- */
addEventListener('dragover',e=>{e.preventDefault()});
addEventListener('drop',e=>{e.preventDefault();const js=[...e.dataTransfer?.files||[]].filter(f=>/\.(json|svg)$/i.test(f.name));if(js.length){library('drop',js);return}const f=[...e.dataTransfer?.files||[]].filter(f=>f.type.startsWith('image/'));if(f.length)uploadAndPlace(f)});

onLibrary(()=>{panel();editKey='';edit();later();strip()});

/* ---------- keep the screen in step with the project ---------- */
let sig='',artTimer;
const signature=()=>{const s=get();return JSON.stringify([s.palette,s.fonts,s.background,s.photos.map(p=>p.id),s.els.map(e=>e.photo)])};
subscribe(w=>{
  if(w==='state'){$('undo').disabled=!S.canUndo();$('redo').disabled=!S.canRedo();edit();later();strip();
    clearTimeout(artTimer);artTimer=setTimeout(()=>{const n=signature();if(n!==sig){sig=n;if(!$('panel').contains(document.activeElement)||document.activeElement.type!=='color')panel()}},120)}
  if(w==='select'){edit();later();if(phone.matches){if(ui.sel||ui.many.length){if(tab!=='edit'&&tab!=='layers')setTab('edit')}else if(tab==='edit')setTab(back)}}
  if(w==='ui'){strip(false);later();if(tab==='photos'||tab==='style')panel()}
});
$('pickall').append(icon('plus'),'Select all');$('pickall').onclick=()=>{if(scope==='all')selectMany(get().els.filter(e=>!e.locked&&!e.hidden).map(e=>e.id));else selectAll()};
export function start(){setTab('photos');sig=signature();edit();layers();strip(true);$('undo').disabled=$('redo').disabled=true}
export {added,shuffle,exporter,btn,ibtn,run,elThumb,heading,small};
export function refreshArt(){panel();editKey='';edit();layers();strip(true)}
phone.addEventListener('change',()=>{if(!phone.matches&&['edit','layers'].includes(tab))setTab(back==='layers'?'photos':back)});
