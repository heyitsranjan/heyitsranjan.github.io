/* library.js: the window where people add, make, share and remove their own frames, elements and designs. */
import {W,H,get,blank,select,selected,ui} from './store.js';
import {CUSTOM} from './art.js';
import {drawElement,drawRange} from './render.js';
import {DESIGNS,readPack,ready,layDesign,GUIDE} from './packs.js';
import {call} from './registry.js';
import {dialog,btn,ibtn,run,elThumb,heading,small} from './ui.js';
import {reveal} from './stage.js';
import {$,h,icon,toast,attempt,pickFiles} from './dom.js';

const palette=()=>{const s=get();return[s.background.color||s.palette[0],s.palette[1],s.palette[2]]};
export function designThumb(d,w){
  const n=Math.min(5,d.slides),hh=Math.round(w/n*H/W),s={...blank(),photos:get().photos},list=s.photos.map(p=>p.id);
  return small(w,hh,g=>{layDesign(d,s,list);const k=w/(n*W);g.scale(k,k);g.beginPath();g.rect(0,0,n*W,H);g.clip();drawRange(g,0,n*W,s)});
}
const SAMPLES={
  frame:{name:'Sunny frame',width:600,height:720,blocks:[{type:'rect',inset:0,fill:'#ffe14d',radius:40,shadow:true},{type:'photo',inset:[36,36,120,36],radius:20},{type:'text',x:40,y:610,w:520,h:90,text:'hello sunshine',font:'Caveat',size:64,fill:'ink',editable:true}]},
  element:{name:'Sale sticker',width:300,height:300,blocks:[{type:'ellipse',inset:0,fill:'accent'},{type:'ellipse',inset:18,stroke:'#ffffff',strokeWidth:5,dash:[14,10]},{type:'text',x:30,y:90,w:240,h:120,text:'SALE',font:'Anton',size:100,fill:'#ffffff',editable:true}]},
  design:{name:'Two slides',slides:2,palette:{background:'#fff1b8',ink:'#33260a',accent:'#e0483e'},fonts:{heading:'Anton',body:'DM Sans'},items:[{frame:'polaroid',slide:1,photo:1,x:140,y:120,width:640,rotation:-4},{frame:'b-white',slide:2,photo:2,x:-120,y:380,width:820},{element:'daisy',slide:2,x:700,y:180},{text:'good days',slide:1,x:80,y:1080,size:180}]}
};
const SVG=`<svg viewBox="0 0 400 480" xmlns="http://www.w3.org/2000/svg">
  <title>Ticket stub</title>
  <rect class="ink" width="400" height="480" rx="28"/>
  <!-- the shape with id="photo" is where the picture goes -->
  <rect id="photo" x="24" y="24" width="352" height="330" rx="14"/>
  <circle class="accent" cx="340" cy="354" r="42"/>
  <text x="28" y="428" font-family="Anton" font-size="46" fill="#ffffff">ROW A, SEAT 7</text>
</svg>`;
const said=r=>{const p=[[r.frames,'frame'],[r.elements,'element'],[r.designs,'design']].filter(x=>x[0]).map(([n,t])=>`${n} ${t}${n>1?'s':''}`).join(', ');return(r.updated.length&&!r.added.length?'Updated ':'Added ')+p};

export function library(open,files){
  const problem=h('p',{class:'problem',role:'alert',hidden:true}),bad=e=>{problem.textContent=e.message;problem.hidden=false;problem.scrollIntoView({block:'nearest'})},good=t=>{problem.hidden=true;toast(t);draw()};
  const add=async(name,args)=>{try{const r=await call(name,args);good(said(r));return r}catch(e){bad(e)}};
  const jsons=async fs=>{for(const f of fs)/\.svg$/i.test(f.name)?await add('import_svg',{svg:await f.text(),name:f.name}):await add('import_pack',{json:await f.text()})};
  const svgs=()=>pickFiles(true,jsons,'.svg,image/svg+xml');
  const image=as=>pickFiles(true,async fs=>{for(const f of fs){if(/\.svg$/i.test(f.name)||f.type==='image/svg+xml'){await add('import_svg',{svg:await f.text(),name:f.name,as});continue}const u=URL.createObjectURL(f);await add('import_picture',{src:u,name:f.name,as});URL.revokeObjectURL(u)}},'image/png,image/svg+xml,image/webp,.svg');
  const way=(t,d,fn)=>h('button',{type:'button',onclick:fn},t,h('small',{},d));
  const mine=h('div',{}),name=h('input',{id:'designname',placeholder:'Name, like “Travel post”','aria-label':'Design name'});
  function draw(){
    const defs=[...CUSTOM.values()],card=(id,title,art,use)=>h('figure',{},art,h('figcaption',{},title,h('span',{},ibtn('plus','Use '+title,use),ibtn('trash','Remove '+title,async()=>{try{await call('remove_custom',{id});good('Removed')}catch(e){bad(e)}}))));
    const use=fn=>()=>{const r=attempt(fn);if(r){$('dialog').close();if(r.id){select(r.id);reveal(selected())}}};
    const of=(kind,t)=>{const l=defs.filter(d=>d.kind===kind);return l.length?[heading(`${t} (${l.length})`),h('div',{class:'mine'},l.map(d=>card(d.id,d.name,elThumb(kind==='frame'?{type:'photo',style:d.id,photo:get().photos[0]?.id,w:d.width,h:d.height}:{type:'deco',kind:d.id,w:d.width,h:d.height},120),use(()=>kind==='frame'?call('add_frame',{style:d.id,slide:ui.slide}):call('add_decoration',{kind:d.id,slide:ui.slide})))))]:[]};
    const ds=[...DESIGNS.values()];
    mine.replaceChildren(...of('frame','My frames'),...of('element','My elements'),...(ds.length?[heading(`My designs (${ds.length})`),h('div',{class:'mine'},ds.map(d=>card(d.id,d.name,designThumb(d,200),use(()=>call('apply_design',{design:d.id})))))]:[]),
      ...(defs.length||ds.length?[]:[h('p',{class:'note'},'Nothing here yet. Try the example pack to see how it works.')]));
  }
  /* write JSON, watch it draw */
  const code=h('textarea',{id:'packcode',spellcheck:'false','aria-label':'JSON or SVG code for a frame, element or design'}),view=h('div',{class:'preview'});let wait,turn=0;
  const show=async()=>{const t=++turn;try{const p=await readPack(code.value),art=[];
      for(const [k,l] of[['frame',p.frames],['element',p.elements]])for(const d of l.slice(0,4)){const def=await ready(d),e={type:k==='frame'?'photo':'deco',def,photo:get().photos[0]?.id,w:d.width,h:d.height,x:0,y:0};art.push(small(200,200,g=>{const z=Math.min(180/e.w,180/e.h);g.translate(100-e.w*z/2,100-e.h*z/2);g.scale(z,z);drawElement(g,e,palette())}))}
      p.designs.slice(0,2).forEach(d=>{if(d.items.every(i=>!(i.frame||i.element)?.startsWith('my-')||CUSTOM.has(i.frame||i.element)))art.push(designThumb(d,240))});
      if(t===turn)view.replaceChildren(...art.length?art:[h('p',{class:'note'},'Add it to see it.')])}catch(e){if(t===turn)view.replaceChildren(h('p',{class:'problem'},e.message))}};
  code.addEventListener('input',()=>{clearTimeout(wait);wait=setTimeout(show,250)});
  const start=k=>{code.value=JSON.stringify(SAMPLES[k],null,2);show()};
  const maker=h('div',{hidden:true},heading('Write your own'),h('div',{class:'chips'},btn(null,'Frame',()=>start('frame')),btn(null,'Element',()=>start('element')),btn(null,'Design',()=>start('design')),btn(null,'SVG',()=>{code.value=SVG;show()}),btn('copy','Copy format guide',()=>navigator.clipboard.writeText(GUIDE).then(()=>toast('Guide copied. Paste it to an AI and ask for a frame.'),()=>toast('Copying was blocked here. The guide is in FORMAT.md.',true)))),h('div',{class:'maker'},code,view),btn('plus','Add to my library',()=>add('import_pack',{json:code.value}),{class:'primary'}));
  dialog('Your library',h('p',{},'Add your own frames, elements and whole designs. They stay in this browser and work next to the built-in ones.'),
    h('div',{class:'ways'},way('Upload SVG','From Figma, Canva, Illustrator or Inkscape. Name a shape “photo” to make a frame',svgs),way('Upload a pack','JSON file with frames, elements, designs, or all three',()=>pickFiles(true,jsons,'.json,application/json')),way('Picture as element','PNG, best with a see-through background',()=>image('element')),way('Picture as frame','PNG with a see-through window for the photo',()=>image('frame')),way('Write one','Type JSON or paste SVG code, and watch it draw',()=>{maker.hidden=!maker.hidden;if(!maker.hidden){if(!code.value)start(open==='element'||open==='design'?open:'frame');maker.scrollIntoView({block:'start'})}}),way('Try the example pack','Frames, elements and a design to start from',async()=>{try{const r=await fetch('examples/starter-pack.json');if(!r.ok)throw 0;await add('import_pack',{json:await r.text()})}catch{bad(new Error('The example could not be loaded.'))}}),way('Download my pack','Everything below in one file, to share or back up',async()=>{try{await call('download_pack',{})}catch(e){bad(e)}})),
    problem,maker,heading('Save this carousel as a design'),h('div',{class:'row'},name,btn('save','Save design',()=>{if(!name.value.trim()){name.focus();return bad(new Error('Give the design a name first.'))}add('save_design',{name:name.value}).then(r=>{if(r)name.value=''})})),mine);
  draw();if(open==='save')name.focus();if(open==='drop')jsons(files);
}
