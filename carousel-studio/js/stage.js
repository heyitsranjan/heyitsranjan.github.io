/* stage.js: the canvas you work on. Turns taps, drags and pinches into tool calls. */
import {W,H,get,ui,selected,chosen,selectMany,select,setUI,slideOf,subscribe} from './store.js';
import {call} from './registry.js';
import {drawRange} from './render.js';
import {FRAME_IDS,WITH_TEXT,BORDERS,borderWidth,windowSize,caption} from './art.js';
import {coverScale} from './images.js';
import {h,icon,attempt,pickPhotoFor} from './dom.js';

const cv=document.getElementById('stage'),box=document.getElementById('stagebox'),bar=document.getElementById('float');
const g=cv.getContext('2d'),view={x:0,y:0,k:.3,zoom:1};
let vw=0,vh=0,frame=0,guides=[],act=null,mode='main',param=null,txn=0;
const ptrs=new Map();
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const rad=d=>d*Math.PI/180,rot=(x,y,a)=>({x:x*Math.cos(a)-y*Math.sin(a),y:x*Math.sin(a)+y*Math.cos(a)});
const toScreen=(x,y)=>({x:(x-view.x)*view.k,y:(y-view.y)*view.k}),toWorld=(x,y)=>({x:x/view.k+view.x,y:y/view.k+view.y});
export const redraw=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint()})};
const run=(name,args,tx)=>attempt(()=>call(name,args,{tx}));

function layout(keep){
  const c=keep?(view.x+vw/2/view.k):0;vw=box.clientWidth;vh=box.clientHeight;if(!vw||!vh)return;
  view.k=Math.min((vh-36)/H,(vw*.9)/W)*view.zoom;if(keep)view.x=c-vw/2/view.k;clamp();redraw();
}
function clamp(){
  const w=vw/view.k,hh=vh/view.k,full=get().slides*W,m=40/view.k;
  view.x=full+2*m<=w?(full-w)/2:Math.max(-m,Math.min(full-w+m,view.x));
  view.y=H+36/view.k<=hh+1?(H-hh)/2:Math.max(-m,Math.min(H-hh+m,view.y));
  const n=Math.max(1,Math.min(get().slides,Math.floor((view.x+w/2)/W)+1));if(n!==ui.slide&&!act)setUI({slide:n});
}
export function goTo(n){view.x=(n-.5)*W-vw/2/view.k;clamp();setUI({slide:n});redraw()}
export function zoom(f,cx=vw/2,cy=vh/2){const p=toWorld(cx,cy);view.zoom=f===0?1:Math.max(.5,Math.min(5,view.zoom*f));layout();view.x=p.x-cx/view.k;view.y=p.y-cy/view.k;clamp();redraw()}
export function reveal(e){const a=toScreen(e.x+e.w/2,0).x;if(a<0||a>vw)goTo(slideOf(e))}

/* ---------- drawing ---------- */
function paint(){
  const d=Math.min(devicePixelRatio||1,3),s=get();if(cv.width!==Math.round(vw*d)||cv.height!==Math.round(vh*d)){cv.width=Math.round(vw*d);cv.height=Math.round(vh*d)}
  g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,vw,vh);
  const a=toScreen(0,0),b=toScreen(s.slides*W,H);
  g.save();g.beginPath();g.rect(a.x,a.y,b.x-a.x,b.y-a.y);g.clip();g.translate(a.x,a.y);g.scale(view.k,view.k);
  drawRange(g,Math.max(0,view.x),Math.min(s.slides*W,view.x+vw/view.k));g.restore();
  g.lineWidth=1;for(let i=1;i<s.slides;i++){const x=Math.round(toScreen(i*W,0).x)+.5;for(const [c,o] of [['#0007',0],['#fffc',5]]){g.strokeStyle=c;g.setLineDash([5,5]);g.lineDashOffset=o;g.beginPath();g.moveTo(x,a.y);g.lineTo(x,b.y);g.stroke()}}g.setLineDash([]);
  g.strokeStyle='#ff2d7e';for(const q of guides){const p=toScreen(q.v,q.v);g.beginPath();if(q.axis==='x'){g.moveTo(p.x,a.y);g.lineTo(p.x,b.y)}else{g.moveTo(0,p.y);g.lineTo(vw,p.y)}g.stroke()}
  const e=selected();if(e&&!e.hidden)outline(e);
  if(ui.many.length){const c=css('--accent');for(const q of chosen()){if(q.hidden)continue;const m=spot(q,0,0),w=q.w*view.k,hh=q.h*view.k;g.save();g.translate(m.x,m.y);g.rotate(rad(q.r||0));g.lineWidth=3.5;g.strokeStyle='#fff';g.strokeRect(-w/2,-hh/2,w,hh);g.lineWidth=2;g.strokeStyle=c;g.strokeRect(-w/2,-hh/2,w,hh);g.restore()}}
  if(act?.type==='box'&&act.to){const x=Math.min(act.p.x,act.to.x),y=Math.min(act.p.y,act.to.y);g.fillStyle='#ff4a1c22';g.strokeStyle=css('--accent');g.lineWidth=1.5;g.fillRect(x,y,Math.abs(act.to.x-act.p.x),Math.abs(act.to.y-act.p.y));g.strokeRect(x,y,Math.abs(act.to.x-act.p.x),Math.abs(act.to.y-act.p.y))}
  ui.many.length?placeMany():placeBar(e);
}
const HANDLES=[[-1,-1],[1,-1],[-1,1],[1,1],[-1,0],[1,0],[0,-1],[0,1]];
const handlesFor=e=>e.locked||(ui.adjust&&e.type==='photo')?[]:HANDLES.filter(([x,y])=>(x&&y)||(e.type==='text'?x:x?e.h*view.k>54:e.w*view.k>54));
const spot=(e,lx,ly)=>{const p=rot(lx,ly,rad(e.r||0));return toScreen(e.x+e.w/2+p.x,e.y+e.h/2+p.y)};
function knob(e){for(const [sy,off] of [[1,30],[-1,30],[1,-34]]){const p=spot(e,0,sy*(e.h/2+off/view.k));if(p.y>14&&p.y<vh-14)return p}return spot(e,0,0)}
function outline(e){
  const c=css('--accent'),on=ui.adjust&&e.type==='photo',m=spot(e,0,0);
  g.save();g.translate(m.x,m.y);g.rotate(rad(e.r||0));const w=e.w*view.k,hh=e.h*view.k;
  g.lineWidth=3.5;g.strokeStyle='#fff';g.strokeRect(-w/2,-hh/2,w,hh);g.lineWidth=2;g.strokeStyle=c;if(e.locked)g.setLineDash([6,5]);g.strokeRect(-w/2,-hh/2,w,hh);g.setLineDash([]);
  if(on){g.lineWidth=1;g.strokeStyle='#ffffffb0';g.beginPath();for(const t of [-1/6,1/6]){g.moveTo(w*t,-hh/2);g.lineTo(w*t,hh/2);g.moveTo(-w/2,hh*t);g.lineTo(w/2,hh*t)}g.stroke()}
  g.restore();
  const dot=(p,r)=>{g.beginPath();g.arc(p.x,p.y,r,0,7);g.fillStyle='#fff';g.fill();g.lineWidth=2;g.strokeStyle=c;g.stroke()};
  handlesFor(e).forEach(([x,y])=>dot(spot(e,x*e.w/2,y*e.h/2),x&&y?6.5:4.5));
  if(!e.locked&&!on){const p=knob(e);dot(p,11);g.strokeStyle='#14181f';g.lineWidth=1.6;g.beginPath();g.arc(p.x,p.y,4.6,-2.2,2.6);g.stroke();g.beginPath();g.moveTo(p.x-6,p.y-5);g.lineTo(p.x-2.4,p.y-3.8);g.lineTo(p.x-3.2,p.y-.2);g.stroke()}
}

/* ---------- floating bar ---------- */
let barKey='';
function placeBar(e){
  if(!e||e.hidden||(act&&act.moved)||ptrs.size>1){bar.hidden=true;return}
  const key=[e.id,e.style,mode,ui.adjust,param,e.photo?1:0,e.locked,e.type].join();
  bar.hidden=false;if(key!==barKey){barKey=key;buildBar(e)}
  const pts=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,y])=>spot(e,x*e.w/2,y*e.h/2)),top=Math.min(...pts.map(p=>p.y)),bot=Math.max(...pts.map(p=>p.y)),mid=spot(e,0,0).x;
  const bw=bar.offsetWidth,bh=bar.offsetHeight;let y=top-bh-14;if(y<6)y=bot+48+bh<vh?bot+48:Math.max(6,Math.min(vh-bh-6,top+14));
  bar.style.transform=`translate(${Math.round(Math.max(6,Math.min(vw-bw-6,mid-bw/2)))}px,${Math.round(y)}px)`;
}
function placeMany(){
  if(act&&act.moved){bar.hidden=true;return}const l=chosen(),key='many'+l.map(e=>e.id+(e.locked?1:0)).join();
  bar.hidden=false;if(key!==barKey){barKey=key;bar.className='main';const ids=l.map(e=>e.id),b=(name,label,fn)=>h('button',{type:'button','aria-label':label,title:label,onclick:fn},icon(name)),lock=!l.every(e=>e.locked);
    bar.replaceChildren(h('output',{},`${l.length} selected`),b('copy','Duplicate all selected',()=>{const r=run('duplicate_elements',{ids});if(r)selectMany(r.ids)}),b(lock?'lock':'unlock',lock?'Lock all selected':'Unlock all selected',()=>run('update_elements',{ids,locked:lock})),b('trash','Delete all selected',()=>run('delete_elements',{ids})),b('x','Select nothing',()=>select(null)))}
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const e of l)for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const p=spot(e,x*e.w/2,y*e.h/2);x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y)}
  x0=Math.max(0,x0);x1=Math.min(vw,x1);const bw=bar.offsetWidth,bh=bar.offsetHeight;bar.style.transform=`translate(${Math.round(Math.max(6,Math.min(vw-bw-6,(x0+x1)/2-bw/2)))}px,${Math.round(y0-bh-14>6?y0-bh-14:y1+bh+14<vh?y1+14:10)}px)`;
}
const PARAMS=e=>e.type==='photo'?[...(e.photo?[['zoom','Zoom',1,4,.01],['brightness','Brightness',-100,100,1],['contrast','Contrast',-100,100,1],['saturation','Colour',-100,100,1],['warmth','Warmth',-100,100,1]]:[]),...(BORDERS[e.style]?[['border_width','Border',.4,20,.2]]:[]),['rotation','Tilt',-180,180,1],['opacity','Opacity',0,1,.01]]:[...(e.type==='text'?[['size','Size',16,500,1]]:[['width','Size',60,1600,1]]),['rotation','Tilt',-180,180,1],['opacity','Opacity',0,1,.01]];
const valueOf=(e,p)=>p==='rotation'?e.r||0:p==='opacity'?e.opacity??1:p==='size'?e.size:p==='width'?e.w:p==='border_width'?borderWidth(e):e.adj?.[p]??(p==='zoom'?1:0);
const show=(p,v)=>p==='rotation'?Math.round(v)+'°':p==='opacity'?Math.round(v*100)+'%':p==='border_width'?(+v).toFixed(1):p==='zoom'?(+v).toFixed(1)+'×':Math.round(v)+'';
function setParam(e,p,v,tx){
  if(p==='rotation'||p==='opacity'||p==='size'||p==='border_width')return run('update_element',{id:e.id,[p]:v},tx);
  if(p==='width'){const c=selected(),z=v/c.w;return run('update_element',{id:e.id,width:v,height:c.h*z,x:c.x-(v-c.w)/2,y:c.y-c.h*(z-1)/2},tx)}
  run('adjust_photo',{id:e.id,[p]:v},tx);
}
export function setMode(m){mode=m;if(m!=='adjust'&&ui.adjust)setUI({adjust:false});if(m==='adjust')setUI({adjust:true});barKey='';redraw()}
function buildBar(e){
  bar.replaceChildren();bar.className=mode;
  const b=(name,label,fn,x={})=>h('button',{type:'button','aria-label':label,title:label,onclick:fn,...x},icon(name));
  if(mode==='adjust'){
    const list=PARAMS(e);if(!list.some(p=>p[0]===param))param=list[0][0];const [k,,lo,hi,st]=list.find(p=>p[0]===param),tx='bar'+(++txn);
    const out=h('output',{},show(k,valueOf(e,k)));
    bar.append(h('select',{id:'barParam','aria-label':'What to adjust',onchange:ev=>{param=ev.target.value;barKey='';redraw()}},...list.map(p=>h('option',{value:p[0],selected:p[0]===param},p[1]))),
      h('input',{id:'barRange',type:'range',min:lo,max:hi,step:st,value:valueOf(e,k),'aria-label':list.find(p=>p[0]===param)[1],oninput:ev=>{setParam(e,k,+ev.target.value,tx);out.textContent=show(k,+ev.target.value)}}),out,
      h('button',{type:'button',class:'done',onclick:()=>setMode('main')},'Done'));return;
  }
  if(mode==='text'){
    const tx='type'+(++txn),t=h('textarea',{id:'barText',rows:2,'aria-label':'Text',oninput:ev=>run('update_element',{id:e.id,text:ev.target.value},tx),onkeydown:ev=>{ev.stopPropagation();if(ev.key==='Escape')setMode('main')}});
    t.value=e.type==='text'?e.text:caption(e);bar.append(t,h('button',{type:'button',class:'done',onclick:()=>setMode('main')},'Done'));setTimeout(()=>{t.focus({preventScroll:true});t.select()});return;
  }
  if(e.locked){bar.append(b('unlock','Unlock',()=>run('update_element',{id:e.id,locked:false})));return}
  if(e.type==='photo')bar.append(b('image',e.photo?'Replace photo':'Add photo',()=>pickPhotoFor(e.id)),b('frame','Next frame style',()=>run('set_frame_style',{id:e.id,style:FRAME_IDS[(FRAME_IDS.indexOf(selected().style)+1)%FRAME_IDS.length]})));
  bar.append(b('sliders','Adjust',()=>setMode('adjust')));
  if(e.type==='text'||e.type==='photo'||WITH_TEXT.includes(e.kind))bar.append(b('type','Edit text',()=>setMode('text')));
  bar.append(b('up','Bring forward',()=>run('move_layer',{id:e.id,to:'forward'})),b('down','Send backward',()=>run('move_layer',{id:e.id,to:'backward'})),
    b('copy','Duplicate',()=>{const r=run('duplicate_element',{id:e.id});if(r)select(r.id)}),b('trash','Delete',()=>run('delete_element',{id:e.id})));
}

/* ---------- pointers ---------- */
const at=ev=>{const r=cv.getBoundingClientRect();return{x:ev.clientX-r.left,y:ev.clientY-r.top}};
const inside=(e,p)=>{const q=rot(p.x-e.x-e.w/2,p.y-e.y-e.h/2,-rad(e.r||0)),m=8/view.k;return Math.abs(q.x)<=e.w/2+m&&Math.abs(q.y)<=e.h/2+m};
const hit=p=>get().els.findLast(e=>!e.hidden&&!e.locked&&inside(e,p));
const near=(a,b,r)=>Math.hypot(a.x-b.x,a.y-b.y)<=r;
cv.addEventListener('pointerdown',ev=>{
  if(ev.button>0)return;if(document.activeElement!==cv){document.activeElement?.blur?.();cv.focus({preventScroll:true})}
  const p=at(ev);ptrs.set(ev.pointerId,p);cv.setPointerCapture(ev.pointerId);const e=selected(),tx='g'+(++txn);
  if(ptrs.size===2){const [a,b]=[...ptrs.values()];act={type:e&&!e.locked?'pinch':'zoom',tx,d:Math.hypot(a.x-b.x,a.y-b.y),a:Math.atan2(b.y-a.y,b.x-a.x),c:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},e0:e&&structuredClone(e),z0:view.zoom,moved:true};return}
  if(ptrs.size>2)return;
  const w=toWorld(p.x,p.y),R=ev.pointerType==='touch'?22:12;
  if(e&&!e.locked&&!e.hidden){
    if(!(ui.adjust&&e.type==='photo')&&near(p,knob(e),R+2)){act={type:'rotate',tx,p,e0:structuredClone(e)};return}
    const q=handlesFor(e).find(([x,y])=>near(p,spot(e,x*e.w/2,y*e.h/2),R));if(q){act={type:'resize',tx,p,q,e0:structuredClone(e)};return}
  }
  if(ev.shiftKey||ev.ctrlKey||ev.metaKey){       // add to or take from the selection, or draw a box
    const t=hit(w),now=chosen().map(x=>x.id);if(t)selectMany(now.includes(t.id)?now.filter(i=>i!==t.id):[...now,t.id]);act=t?{type:'none',p}:{type:'box',p,keep:now};redraw();return}
  if(ui.many.length&&chosen().some(x=>!x.locked&&inside(x,w))){act={type:'moveMany',tx,p,last:p,ids:ui.many.slice(),tap:hit(w)};return}
  const top=hit(w),own=e&&!e.locked&&!e.hidden&&inside(e,w);
  if(own)act={type:ui.adjust&&e.photo?'crop':'move',tx,p,e0:structuredClone(e),tap:top};
  else if(top&&ev.pointerType!=='touch'){select(top.id);mode='main';act={type:'move',tx,p,e0:structuredClone(top),tap:top,fresh:true}}
  else act={type:'pan',p,v:{...view},tap:top||null};   // on touch, dragging something unselected scrolls
  redraw();
});
cv.addEventListener('pointermove',ev=>{
  if(!ptrs.has(ev.pointerId)){hover(ev);return}
  const p=at(ev);ptrs.set(ev.pointerId,p);if(!act)return;
  if(act.type==='pinch'||act.type==='zoom'){if(ptrs.size<2)return;pinch();return}
  const dx=p.x-act.p.x,dy=p.y-act.p.y;if(!act.moved&&Math.hypot(dx,dy)<5)return;act.moved=true;
  const e=act.e0,k=view.k;
  if(act.type==='none')return;
  if(act.type==='box'){act.to=p;const a=toWorld(Math.min(act.p.x,p.x),Math.min(act.p.y,p.y)),b=toWorld(Math.max(act.p.x,p.x),Math.max(act.p.y,p.y));act.found=get().els.filter(q=>!q.hidden&&!q.locked&&q.x+q.w/2>a.x&&q.x+q.w/2<b.x&&q.y+q.h/2>a.y&&q.y+q.h/2<b.y).map(q=>q.id);redraw();return}
  if(act.type==='moveMany'){run('move_elements',{ids:act.ids,dx:(p.x-act.last.x)/k,dy:(p.y-act.last.y)/k},act.tx);act.last=p;return}
  if(act.type==='pan'){view.x=act.v.x-dx/k;view.y=act.v.y-dy/k;clamp();redraw()}
  else if(act.type==='move'){const s=snap(e,e.x+dx/k,e.y+dy/k,ev.altKey);run('update_element',{id:e.id,x:s.x,y:s.y},act.tx)}
  else if(act.type==='rotate'){const m=spot(e,0,0),a=Math.atan2(p.y-m.y,p.x-m.x)-Math.atan2(act.p.y-m.y,act.p.x-m.x);let r=(e.r||0)+a*180/Math.PI;const n=Math.round(r/45)*45;if(Math.abs(r-n)<4)r=n;if(ev.shiftKey)r=Math.round(r/15)*15;run('update_element',{id:e.id,rotation:r},act.tx)}
  else if(act.type==='resize')resize(e,act.q,rot(dx/k,dy/k,-rad(e.r||0)),ev.shiftKey);
  else if(act.type==='crop')crop(e,dx/k,dy/k);
});
function resize(e,[hx,hy],d,free){
  let w=e.w+hx*d.x,hh=e.h+hy*d.y;
  if(hx&&hy&&(!free||e.type==='text')){const z=Math.max(30/Math.max(e.w,e.h),(w*e.w+hh*e.h)/(e.w*e.w+e.h*e.h));w=e.w*z;hh=e.h*z}
  w=Math.max(24,w);hh=Math.max(8,hh);const c=rot(hx*(w-e.w)/2,hy*(hh-e.h)/2,rad(e.r||0)),cx=e.x+e.w/2+c.x,cy=e.y+e.h/2+c.y;
  const a={id:e.id,width:w,x:cx-w/2,y:cy-hh/2};
  if(e.type==='text'){if(hy)a.size=Math.max(8,Math.min(1200,e.size*w/e.w));else a.y=e.y}else a.height=hh;
  run('update_element',a,act.tx);
}
function crop(e,dx,dy){const win=windowSize(e.style,e.w,e.h,e.bw),c=coverScale(e.photo,win.w,win.h,e.adj?.zoom||1);if(!c)return;const d=rot(dx,dy,-rad(e.r||0)),f=e.adj?.flip?-1:1,cl=v=>Math.max(0,Math.min(1,v));
  run('adjust_photo',{id:e.id,crop_x:cl((e.adj?.x??.5)-f*d.x/(c.s*c.w)),crop_y:cl((e.adj?.y??.5)-d.y/(c.s*c.h))},act.tx)}
function pinch(){
  const [a,b]=[...ptrs.values()],z=Math.hypot(a.x-b.x,a.y-b.y)/Math.max(1,act.d),c={x:(a.x+b.x)/2,y:(a.y+b.y)/2},e=act.e0;
  if(act.type==='zoom'){const w=toWorld(act.c.x,act.c.y);view.zoom=Math.max(.5,Math.min(5,act.z0*z));vw=0;layout();view.x=w.x-c.x/view.k;view.y=w.y-c.y/view.k;act.c=c;clamp();redraw();return}
  if(ui.adjust&&e.photo){run('adjust_photo',{id:e.id,zoom:Math.max(1,Math.min(4,(e.adj?.zoom||1)*z))},act.tx);return}
  let r=(e.r||0)+(Math.atan2(b.y-a.y,b.x-a.x)-act.a)*180/Math.PI;const n=Math.round(r/90)*90;if(Math.abs(r-n)<4)r=n;
  const zz=Math.max(24/e.w,Math.min(20,z)),w=e.w*zz,hh=e.h*zz,cx=e.x+e.w/2+(c.x-act.c.x)/view.k,cy=e.y+e.h/2+(c.y-act.c.y)/view.k;
  run('update_element',{id:e.id,x:cx-w/2,y:cy-hh/2,width:w,rotation:r,...(e.type==='text'?{size:Math.max(8,Math.min(1200,e.size*zz))}:{height:Math.max(6,hh)})},act.tx);
}
function snap(e,x,y,off){
  guides=[];if(off)return{x,y};const t=7/view.k,n=Math.floor((x+e.w/2)/W)*W;
  const best=(v,size,lines)=>{let b=null;for(const l of lines)for(const o of [0,size/2,size]){const d=l-(v+o);if(Math.abs(d)<t&&(!b||Math.abs(d)<Math.abs(b.d)))b={d,l}}return b};
  const bx=best(x,e.w,[n,n+64,n+W/2,n+W-64,n+W]),by=best(y,e.h,[0,64,H/2,H-64,H]);
  if(bx){x+=bx.d;guides.push({axis:'x',v:bx.l})}if(by){y+=by.d;guides.push({axis:'y',v:by.l})}return{x,y};
}
function up(ev){
  if(!ptrs.delete(ev.pointerId))return;const a=act;if(ptrs.size){act=null;return}
  act=null;guides=[];clamp();
  if(a?.type==='box'&&a.moved)selectMany([...a.keep,...(a.found||[])]);
  if(a?.type==='moveMany'&&!a.moved&&a.tap)select(a.tap.id);
  if(a&&!a.moved&&ev.type==='pointerup'){
    if(a.type==='pan'||a.type==='move'){
      if(!a.tap){if(a.type==='pan')select(null);mode='main'}
      else{if(a.tap.id!==ui.sel){mode='main';select(a.tap.id)}
        const now=performance.now(),dbl=up.id===a.tap.id&&now-up.t<380;up.id=a.tap.id;up.t=now;
        if(a.tap.type==='photo'&&!a.tap.photo)pickPhotoFor(a.tap.id);
        else if(dbl)setMode(a.tap.type==='photo'?'adjust':a.tap.type==='text'||WITH_TEXT.includes(a.tap.kind)?'text':'adjust')}
    }
  }
  redraw();
}
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
function hover(ev){if(ev.pointerType==='touch')return;const p=at(ev),e=selected(),w=toWorld(p.x,p.y);let c='default';
  if(e&&!e.locked&&!e.hidden&&!ui.adjust&&near(p,knob(e),13))c='grab';
  else{const q=e&&handlesFor(e).find(([x,y])=>near(p,spot(e,x*e.w/2,y*e.h/2),11));if(q){const a=((Math.atan2(q[1]*(q[0]?1:9),q[0]*(q[1]?1:9))*180/Math.PI+(e.r||0))%180+180)%180;c=['ew-resize','nwse-resize','ns-resize','nesw-resize'][Math.round(a/45)%4]}else if(!ev.shiftKey&&(hit(w)||(e&&!e.locked&&inside(e,w))))c='move'}
  cv.style.cursor=c}
box.addEventListener('wheel',ev=>{if(ev.target.closest('#float'))return;ev.preventDefault();const p=at(ev),e=selected();
  if(ui.adjust&&e?.photo){run('adjust_photo',{id:e.id,zoom:Math.max(1,Math.min(4,(e.adj?.zoom||1)*Math.exp(-ev.deltaY*.002)))},'wheel'+e.id);return}
  if(ev.ctrlKey||ev.metaKey){zoom(Math.exp(-ev.deltaY*.006),p.x,p.y);return}
  const d=Math.abs(ev.deltaX)>Math.abs(ev.deltaY);if(view.zoom>1&&!d&&!ev.shiftKey)view.y+=ev.deltaY/view.k;else view.x+=(d?ev.deltaX:ev.deltaY)/view.k;clamp();redraw()},{passive:false});

subscribe(w=>{if(w==='select'){mode='main';barKey=''}if(w==='state'){if(!selected())barKey='';clamp()}redraw()});
new ResizeObserver(()=>layout(vw>0)).observe(box);
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',redraw);
