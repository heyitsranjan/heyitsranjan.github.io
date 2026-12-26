/* art.js: every frame and decoration, drawn in code. Pure drawing, no app state.
   To add one: add its drawing below, then list it in FRAME_GROUPS or DECO_GROUPS. */
const ALL_GROUPS={
 'Paper frames':[['polaroid','Polaroid',520,620],['instant','Night instant',520,620],['taped','Taped print',540,640],['ripped','Ripped page',560,700],['stamp','Stamp',540,660],['postcard','Postcard',760,540]],
 'Film frames':[['film','Film',720,520],['strip','Booth strip',340,940],['slide','Slide mount',600,620],['viewfinder','Viewfinder',720,720]],
 'Shape frames':[['arch','Arch',560,780],['oval','Oval',540,720],['heart','Heart',640,600],['scallop','Scallop',640,640],['blob','Blob',640,640]],
 'Modern frames':[['browser','Browser',760,620],['phone','Phone',440,900],['player','Music player',540,820],['magazine','Magazine',640,860],['block','Colour block',640,760]],
 'Stickers':[['torn','Torn note',520,260],['daisy','Daisy',260,260],['sparkle','Sparkles',260,260],['squiggle','Squiggle',460,140],['arrow','Arrow',340,240],['ticket','Ticket',460,220]],
 'Doodles':[['heartdoodle','Heart doodle',280,260],['scribble','Scribble ring',420,300],['underline','Underline',460,140],['zigzag','Zigzag',440,140],['swirl','Swirl',260,260],['xmarks','X marks',260,260],['rays','Shine lines',300,240],['looparrow','Loop arrow',380,260]],
 'Nature':[['sun','Sun',260,260],['moon','Moon',240,240],['cloud','Cloud',380,200],['leaf','Leaf',160,300],['tulip','Tulip',180,340],['butterfly','Butterfly',280,240],['rainbow','Rainbow',400,220]],
 'Shapes':[['half','Half circle',320,160],['rings','Rings',280,280],['checker','Checker',260,260],['dotgrid','Dot grid',260,260],['waveband','Wave band',460,160],['burst','Burst',260,260],['confetti','Confetti',340,300],['pebble','Pebble',300,260]],
 'Labels':[['bubble','Speech bubble',380,230],['sticky','Sticky note',300,300],['pricetag','Price tag',380,170],['ribbon','Ribbon',480,170],['badge','Badge',240,240],['washi','Washi tape',420,110],['datestamp','Date stamp',240,240]]};
import {EXTRA_FRAMES,EXTRA_ELEMENTS} from './extras.js';
const rows=g=>Object.fromEntries(Object.entries(g).map(([k,l])=>[k,l.map(d=>[d.id,d.name,d.width,d.height])]));
const entries=Object.entries(ALL_GROUPS);
/* Plain borders: id -> [name, width, height, thickness as % of the short side, colour]. 'accent' and 'ink' follow the palette. */
export const BORDERS={
  'b-white':['White border',600,720,4,'#ffffff'],'b-black':['Black border',600,720,4,'#141414'],'b-wide':['Wide white',640,740,10,'#ffffff'],'b-colour':['Colour border',600,720,5,'accent'],
  'b-thin':['Thin line',600,720,1.2,'ink'],'b-round':['Rounded',600,720,4,'#ffffff'],'b-circle':['Circle',640,640,4,'#ffffff'],'b-double':['Double line',620,740,5,'ink'],
  'b-inner':['Inner line',600,720,1.4,'#ffffff'],'b-dashed':['Dashed',620,740,1.6,'accent'],'b-mat':['Gallery mat',660,780,12,'#1a1a1a'],'b-offset':['Offset line',640,740,1.6,'accent']};
export const FRAME_GROUPS=Object.fromEntries([['Simple',[['plain','No frame',640,760]]],['Borders',Object.entries(BORDERS).map(([id,b])=>[id,b[0],b[1],b[2]])],...entries.slice(0,4),...Object.entries(rows(EXTRA_FRAMES))]);
export const DECO_GROUPS=Object.fromEntries([...entries.slice(4),...Object.entries(rows(EXTRA_ELEMENTS)),['Basics',[['circle','Circle',260,260],['tile','Block',320,320],['star','Star',260,260],['tape','Tape',360,90],['line','Line',420,24]]]]);
export const FRAMES=Object.values(FRAME_GROUPS).flat(),DECOS=Object.values(DECO_GROUPS).flat();
export const FRAME_IDS=FRAMES.map(f=>f[0]),DECO_IDS=DECOS.map(d=>d[0]);
export const nameOf=id=>[...FRAMES,...DECOS].find(f=>f[0]===id)?.[1]||id;
/* Frames and elements added from packs. They join the same lists as the built-in ones. */
export const CUSTOM=new Map(),BUILT=new Map([...Object.values(EXTRA_FRAMES),...Object.values(EXTRA_ELEMENTS)].flat().map(d=>[d.id,d])),drawingOf=id=>CUSTOM.get(id)||BUILT.get(id),MINE={frame:'My frames',element:'My elements'};
export function registerCustom(kind,def){
  unregisterCustom(def.id);CUSTOM.set(def.id,{...def,kind});const row=[def.id,def.name,def.width,def.height],f=kind==='frame',g=f?FRAME_GROUPS:DECO_GROUPS;
  (f?FRAMES:DECOS).push(row);(f?FRAME_IDS:DECO_IDS).push(def.id);(g[MINE[kind]]||=[]).push(row);
  if(!f&&def.blocks.some(b=>b.editable))WITH_TEXT.push(def.id);
}
export function unregisterCustom(id){
  const d=CUSTOM.get(id);if(!d)return;CUSTOM.delete(id);const f=d.kind==='frame',g=f?FRAME_GROUPS:DECO_GROUPS,k=MINE[d.kind],drop=(a,t)=>{const i=a.findIndex(t);if(i>=0)a.splice(i,1)};
  drop(f?FRAMES:DECOS,r=>r[0]===id);drop(f?FRAME_IDS:DECO_IDS,r=>r===id);drop(WITH_TEXT,r=>r===id);if(g[k]){drop(g[k],r=>r[0]===id);if(!g[k].length)delete g[k]}
}
export const FONTS=['Bricolage Grotesque','DM Serif Display','Caveat','Anton','DM Sans','Fraunces','Syne','Space Mono','Abril Fatface','Permanent Marker'];
const LIGHT=new Set(['DM Serif Display','Anton','Abril Fatface','Permanent Marker']);
export const fontStr=(size,f)=>`${LIGHT.has(f)?400:700} ${size}px "${f}", sans-serif`;
const CAP={bubble:'hello!',sticky:'to do: smile',pricetag:'SALE',ribbon:'best day ever',badge:'NEW',washi:'memories',datestamp:'26 DEC',polaroid:'that day ♡',instant:'us, always',taped:'keep this one',ripped:'field notes',stamp:'INDIA · 2026',postcard:'greetings from here',film:'',strip:'photo booth',slide:'Dec 2026',viewfinder:'REC',arch:'',oval:'',heart:'',scallop:'',blob:'',browser:'mymemories.com',phone:'9:41',player:'our song',magazine:'MOMENTS',block:'chapter one',torn:'note to self',ticket:'ADMIT ONE'};
export const WITH_TEXT=['torn','ticket','bubble','sticky','pricetag','ribbon','badge','washi','datestamp',...Object.values(EXTRA_ELEMENTS).flat().filter(d=>d.blocks.some(b=>b.editable)).map(d=>d.id)];
export const caption=e=>e.text??drawingOf(e.style||e.kind)?.blocks.find(b=>b.editable)?.text??CAP[e.style||e.kind||e.type]??'';

let PAL=['#fff','#111','#f50'];           // background, ink, accent for the element being drawn
let photoPainter=()=>{},CAPTURE=null;
export const setPhotoPainter=fn=>photoPainter=fn;
const pic=(g,e,x,y,w,h)=>CAPTURE?CAPTURE.push({w,h}):photoPainter(g,e,x,y,w,h);
const scaleOf=g=>{const t=g.getTransform?.();return t?Math.hypot(t.a,t.b):1};
const shadow=g=>{const s=scaleOf(g);g.shadowColor='#0004';g.shadowBlur=30*s;g.shadowOffsetY=12*s},flat=g=>{g.shadowColor='transparent'};
function say(g,e,t,X,Y,size,color,maxW,font){if(!t)return;const f=e.font||font||'Caveat';g.fillStyle=e.type==='photo'&&e.color?e.color:color;g.textAlign='center';g.textBaseline='middle';g.font=fontStr(size,f);const tw=g.measureText(t).width;if(tw>maxW)g.font=fontStr(size*maxW/tw,f);g.fillText(t,X,Y)}

/* Draw one frame or decoration centred on the origin. pal = [background, ink, accent]. */
export function drawFrame(g,e,pal){PAL=e.color&&(e.def||drawingOf(e.style))?[pal[0],pal[1],e.color]:pal;frame(g,e,-e.w/2,-e.h/2,e.w,e.h)}
export function drawDeco(g,e,pal){PAL=e.color?[pal[0],pal[1],e.color]:pal;deco(g,{...e,type:e.kind},-e.w/2,-e.h/2,e.w,e.h)}

/* Aspect ratio of the photo window inside a frame, found by a dry run. */
const MOCK=new Proxy({},{get:(o,p)=>p in o?o[p]:p==='measureText'?()=>({width:0}):()=>{},set:(o,p,v)=>(o[p]=v,true)});
export function windowSize(style,w,h,bw){CAPTURE=[];try{frame(MOCK,{style,bw},-w/2,-h/2,w,h)}catch{}const a=CAPTURE[0]||{w,h};CAPTURE=null;return a}
export const windowAspect=(style,w,h)=>{const s=windowSize(style,w,h);return s.w/s.h};

export const borderColour=(e,pal)=>e.color||({accent:pal[2],ink:pal[1]})[BORDERS[e.style][4]]||BORDERS[e.style][4];
export const borderWidth=e=>e.bw??BORDERS[e.style]?.[3]??0;
function border(g,e,x,y,w,h){
 const m=Math.min(w,h),b=m*borderWidth(e)/100,c=borderColour(e,PAL),st=e.style;g.fillStyle=g.strokeStyle=c;
 const photo=i=>pic(g,e,x+i,y+i,Math.max(1,w-2*i),Math.max(1,h-2*i));
 const line=(i,t)=>{g.strokeStyle=c;g.lineWidth=t;g.strokeRect(x+i+t/2,y+i+t/2,w-2*i-t,h-2*i-t)};
 const shape=path=>{g.beginPath();path(0);g.fill();g.save();g.beginPath();path(b);g.clip();photo(b);g.restore()};
 if(st==='b-round')shape(i=>g.roundRect(x+i,y+i,w-2*i,h-2*i,Math.max(0,m*.1-i)));
 else if(st==='b-circle')shape(i=>g.ellipse(0,0,Math.max(1,w/2-i),Math.max(1,h/2-i),0,0,7));
 else if(st==='b-double'){photo(b*1.500);line(0,b*.3);line(b*.9,b*.6)}
 else if(st==='b-inner'){photo(0);line(m*.05,b)}
 else if(st==='b-dashed'){const p=b*2.500;photo(p);g.lineWidth=b;g.setLineDash([b*3.500,b*2.200]);g.strokeRect(x+b/2,y+b/2,w-b,h-b);g.setLineDash([])}
 else if(st==='b-mat'){g.fillRect(x,y,w,h);const f=m*.025;g.fillStyle='#fdfcf8';g.fillRect(x+f,y+f,w-2*f,h-2*f);photo(f+b)}
 else if(st==='b-offset'){const o=m*.06;pic(g,e,x,y,w-o,h-o);g.lineWidth=b;g.strokeRect(x+o,y+o,w-o-b/2,h-o-b/2)}
 else{g.fillRect(x,y,w,h);photo(b)}
 say(g,{...e,color:null},e.text||'',0,y+h*.84,m*.11,'#fff',w*.7);
}
/* Draw a pack item. Positions stretch with the box; lines, corners and text keep their proportions. */
function drawBlocks(g,e,def,x,y,w,h){
 const sx=w/def.width,sy=h/def.height,u=Math.min(sx,sy),col=c=>({accent:PAL[2],ink:PAL[1],background:PAL[0],none:null})[c]===undefined?c:({accent:PAL[2],ink:PAL[1],background:PAL[0],none:null})[c];
 for(const b of def.blocks){
  let X=x,Y=y,BW=w,BH=h;
  if(b.inset){const [t,r,o,l]=b.inset.map(v=>v*u);X+=l;Y+=t;BW-=l+r;BH-=t+o}
  else{X+=(b.x||0)*sx;Y+=(b.y||0)*sy;BW=(b.w??def.width-(b.x||0))*sx;BH=(b.h??def.height-(b.y||0))*sy}
  if(b.type!=='line'&&(BW<=0||BH<=0))continue;
  g.save();g.globalAlpha*=b.opacity??1;
  if(b.rotate){g.translate(X+BW/2,Y+BH/2);g.rotate(b.rotate*Math.PI/180);g.translate(-X-BW/2,-Y-BH/2)}
  const p=new Path2D(),fill=col(b.fill??(b.stroke||b.type==='photo'||b.type==='line'?'none':b.type==='text'?'ink':'accent')),stroke=col(b.stroke??(b.type==='line'?'accent':'none'));
  if(b.d){const q=new DOMMatrix([sx,0,0,sy,x,y]);p.addPath(new Path2D(b.d),b.matrix?q.multiply(new DOMMatrix(b.matrix)):q)}
  else if(b.type==='line'){p.moveTo(X,Y);p.lineTo(X+BW,Y+BH)}
  else if(b.type==='ellipse'||b.shape==='ellipse')p.ellipse(X+BW/2,Y+BH/2,BW/2,BH/2,0,0,7);
  else if(b.radius)p.roundRect(X,Y,BW,BH,Math.min(b.radius*u,BW/2,BH/2));else p.rect(X,Y,BW,BH);
  if(b.shadow)shadow(g);
  if(b.type==='text'){const t=b.editable?e.text??b.text:b.text;if(t){const f=b.editable&&e.font||b.font;let s=(b.size||60)*u;g.font=fontStr(s,f);const tw=g.measureText(t).width;if(tw>BW){s*=BW/tw;g.font=fontStr(s,f)}g.textAlign=b.align;g.textBaseline='middle';if(fill){g.fillStyle=fill;g.fillText(t,b.align==='left'?X:b.align==='right'?X+BW:X+BW/2,Y+BH/2)}}}
  else if(b.type==='image'){const im=def.pics?.[b.image];if(im)g.drawImage(im,X,Y,BW,BH)}
  else{if(fill){g.fillStyle=fill;b.evenodd?g.fill(p,'evenodd'):g.fill(p)}flat(g);if(b.type==='photo'){g.save();g.clip(p);pic(g,e,X,Y,BW,BH);g.restore()}
   if(stroke){g.strokeStyle=stroke;g.lineWidth=(b.strokeWidth??4)*u;g.lineJoin='round';if(b.cap)g.lineCap='round';if(b.dash)g.setLineDash(b.dash.map(v=>v*u));g.stroke(p)}}
  g.restore();
 }
}
function frame(g,e,x,y,w,h){
 const own=e.def||drawingOf(e.style);if(own)return drawBlocks(g,e,own,x,y,w,h);
 if(BORDERS[e.style])return border(g,e,x,y,w,h);
 const m=Math.min(w,h),st=e.style,t=caption(e),[bg,ink,acc]=PAL;
 const box=(c,X,Y,W2,H2,r=0)=>{g.fillStyle=c;g.beginPath();g.roundRect(X,Y,W2,H2,r);g.fill()};
 const card=(c,r)=>{shadow(g);box(c,x,y,w,h,r);flat(g)};
 const clip=(path,r)=>{g.save();g.beginPath();path();g.clip();pic(g,e,x,y,w,h);g.restore();say(g,e,t,0,y+h*.8,m*.11,'#fff',w*.7)};
 const inset=(l,top,r,b)=>pic(g,e,x+l,y+top,w-l-r,h-top-b);
 if(st==='polaroid'||st==='instant'){const dark=st==='instant';card(dark?'#1c1c20':'#fdfcf8');inset(m*.06,m*.06,m*.06,m*.2);say(g,e,t,0,y+h-m*.1,m*.1,dark?'#fff':'#33333a',w*.85)}
 else if(st==='taped'){card('#fff');inset(m*.04,m*.04,m*.04,m*.16);say(g,e,t,0,y+h-m*.08,m*.09,'#333',w*.85);g.save();g.globalAlpha*=.7;for(const X of [x,x+w]){g.save();g.translate(X,y);g.rotate(X<0?-.78:.78);box(acc,-m*.16,-m*.04,m*.32,m*.08);g.restore()}g.restore()}
 else if(st==='ripped'){shadow(g);g.fillStyle='#f7f1e1';g.beginPath();g.moveTo(x,y);g.lineTo(x+w,y);for(let i=14;i>=0;i--)g.lineTo(x+w*i/14,y+h-(i%2?h*.05:0));g.fill();flat(g);inset(m*.05,m*.05,m*.05,m*.24);say(g,e,t,0,y+h-m*.14,m*.1,'#2b2b30',w*.85)}
 else if(st==='stamp'){shadow(g);g.fillStyle='#fbf8ef';g.beginPath();g.moveTo(x,y);
  const nx=Math.max(4,Math.round(w/(m*.09))),ny=Math.max(4,Math.round(h/(m*.09))),r=m*.026;
  for(let i=0;i<nx;i++)g.arc(x+w*(i+.5)/nx,y,r,Math.PI,0,true);g.lineTo(x+w,y);
  for(let i=0;i<ny;i++)g.arc(x+w,y+h*(i+.5)/ny,r,-Math.PI/2,Math.PI/2,true);g.lineTo(x+w,y+h);
  for(let i=nx-1;i>=0;i--)g.arc(x+w*(i+.5)/nx,y+h,r,0,Math.PI,true);g.lineTo(x,y+h);
  for(let i=ny-1;i>=0;i--)g.arc(x,y+h*(i+.5)/ny,r,Math.PI/2,-Math.PI/2,true);g.closePath();g.fill();flat(g);
  inset(m*.09,m*.09,m*.09,m*.17);say(g,e,t,0,y+h-m*.11,m*.065,'#444',w*.75,'DM Sans')}
 else if(st==='postcard'){card('#fff');inset(m*.04,m*.04,m*.04,m*.04);say(g,e,t,0,y+h*.82,m*.12,'#fff',w*.8,'DM Serif Display');g.strokeStyle=acc;g.lineWidth=m*.012;g.strokeRect(x+m*.07,y+m*.07,w-m*.14,h-m*.14)}
 else if(st==='film'){box('#141414',x,y,w,h);pic(g,e,x+w*.05,y+h*.13,w*.9,h*.74);for(let i=0;i<12;i++){const X=x+w*(i+.25)/12;box('#f2efe6',X,y+h*.035,w/24,h*.055);box('#f2efe6',X,y+h*.91,w/24,h*.055)}say(g,e,t,0,y+h*.78,m*.09,'#fff',w*.8)}
 else if(st==='strip'){card('#fdfcf8');const ph=(h-w*.3)/3;for(let i=0;i<3;i++)pic(g,e,x+w*.08,y+w*.08+i*(ph+w*.03),w*.84,ph);say(g,e,t,0,y+h-w*.08,w*.1,'#333',w*.84)}
 else if(st==='slide'){card('#e9e4d8',m*.06);box('#222',x+m*.1,y+m*.1,w-m*.2,h-m*.3,m*.04);inset(m*.13,m*.13,m*.13,m*.23);say(g,e,t,0,y+h-m*.1,m*.08,'#444',w*.8,'DM Sans')}
 else if(st==='viewfinder'){inset(0,0,0,0);g.strokeStyle='#fff';g.lineWidth=m*.012;const a=m*.12,i=m*.06;for(const [X,Y,dx,dy] of [[x+i,y+i,1,1],[x+w-i,y+i,-1,1],[x+i,y+h-i,1,-1],[x+w-i,y+h-i,-1,-1]]){g.beginPath();g.moveTo(X+a*dx,Y);g.lineTo(X,Y);g.lineTo(X,Y+a*dy);g.stroke()}g.fillStyle='#ff3b30';g.beginPath();g.arc(x+m*.13,y+m*.14,m*.022,0,7);g.fill();say(g,e,t,x+m*.27,y+m*.14,m*.07,'#fff',w*.5,'DM Sans')}
 else if(st==='arch'){const path=()=>{g.moveTo(x,y+h);g.lineTo(x,y+w/2);g.arc(0,y+w/2,w/2,Math.PI,0);g.lineTo(x+w,y+h);g.closePath()};clip(path);g.beginPath();path();g.strokeStyle='#fff';g.lineWidth=m*.025;g.stroke()}
 else if(st==='oval'){clip(()=>g.ellipse(0,0,w/2,h/2,0,0,7));g.beginPath();g.ellipse(0,0,w/2-m*.03,h/2-m*.03,0,0,7);g.strokeStyle='#fff';g.lineWidth=m*.012;g.stroke()}
 else if(st==='heart')clip(()=>{g.moveTo(0,y+h);g.bezierCurveTo(x-w*.25,y+h*.5,x,y-h*.15,0,y+h*.25);g.bezierCurveTo(x+w,y-h*.15,x+w*1.25,y+h*.5,0,y+h)});
 else if(st==='scallop')clip(()=>{for(let i=0;i<=200;i++){const a=i*Math.PI/100,r=.46+.04*Math.abs(Math.sin(a*8));g.lineTo(Math.cos(a)*w*r,Math.sin(a)*h*r)}});
 else if(st==='blob')clip(()=>{for(let i=0;i<=100;i++){const a=i*Math.PI/50,r=.43+.05*Math.sin(a*3)+.02*Math.cos(a*5);g.lineTo(Math.cos(a)*w*r,Math.sin(a)*h*r)}});
 else if(st==='browser'){card('#fff',m*.05);['#ff5f57','#febc2e','#28c840'].forEach((c,i)=>box(c,x+m*(.04+i*.06),y+m*.04,m*.035,m*.035,m));box('#eee',x+m*.24,y+m*.025,w-m*.28,m*.065,m);say(g,e,t,x+m*.24+(w-m*.28)/2,y+m*.06,m*.04,'#555',w-m*.34,'DM Sans');inset(m*.02,m*.12,m*.02,m*.02)}
 else if(st==='phone'){card('#111',m*.14);g.save();g.beginPath();g.roundRect(x+m*.04,y+m*.04,w-m*.08,h-m*.08,m*.1);g.clip();pic(g,e,x,y,w,h);g.restore();box('#111',-w*.16,y+m*.07,w*.32,m*.07,m);say(g,e,t,0,y+h*.2,m*.2,'#fff',w*.8,'DM Sans')}
 else if(st==='player'){card('#fff',m*.07);inset(m*.06,m*.06,m*.06,h*.27);say(g,e,t,0,y+h*.8,m*.085,'#222',w*.85,'DM Sans');box('#ddd',x+w*.1,y+h*.87,w*.8,h*.012,m);box(acc,x+w*.1,y+h*.87,w*.45,h*.012,m);say(g,e,'⏮   ❚❚   ⏭',0,y+h*.94,m*.07,'#222',w*.6,'DM Sans')}
 else if(st==='magazine'){inset(0,0,0,0);say(g,e,t,0,y+h*.11,h*.13,'#fff',w*.9,'Anton');box('#fff',x+w*.07,y+h*.9,w*.3,h*.008)}
 else if(st==='block'){box(acc,x+m*.08,y+m*.08,w-m*.08,h-m*.08);pic(g,e,x,y,w-m*.08,h-m*.08);box(bg,x,y+h*.76,w*.62,h*.1);say(g,e,t,x+w*.31,y+h*.81,m*.08,ink,w*.56,'DM Serif Display')}
 else pic(g,e,x,y,w,h);
}
function deco(g,e,x,y,w,h){
 const own=e.def||drawingOf(e.type);if(own)return drawBlocks(g,e,own,x,y,w,h);
 const [bg,ink,acc]=PAL;g.fillStyle=g.strokeStyle=acc;g.lineCap=g.lineJoin='round';g.lineWidth=Math.max(6,Math.min(w,h)*.06);g.beginPath();
 if(e.type==='torn'){shadow(g);g.fillStyle='#fbf7ec';g.moveTo(x,y);for(let i=1;i<=12;i++)g.lineTo(x+w*i/12,y+(i%2?h*.07:0));for(let i=12;i>=0;i--)g.lineTo(x+w*i/12,y+h-(i%3?h*.08:0));g.fill();flat(g);g.fillStyle='#2b2b30';g.textAlign='center';g.textBaseline='middle';say(g,e,caption(e),0,0,h*.4,'#2b2b30',w*.85)}
 else if(e.type==='daisy'){g.fillStyle='#fff';shadow(g);for(let i=0;i<10;i++){g.save();g.rotate(i*Math.PI/5);g.beginPath();g.ellipse(w*.3,0,w*.2,h*.085,0,0,7);g.fill();g.restore()}flat(g);g.beginPath();g.fillStyle='#f5b820';g.arc(0,0,w*.15,0,7);g.fill()}
 else if(e.type==='sparkle'){for(const [cx,cy,z] of [[-.1,.08,.4],[.3,-.3,.18],[.28,.32,.12]]){const X=cx*w,Y=cy*h,a=z*w,b=z*h;g.moveTo(X,Y-b);g.quadraticCurveTo(X,Y,X+a,Y);g.quadraticCurveTo(X,Y,X,Y+b);g.quadraticCurveTo(X,Y,X-a,Y);g.quadraticCurveTo(X,Y,X,Y-b)}g.fill()}
 else if(e.type==='squiggle'){for(let i=0;i<=60;i++)g.lineTo(x+w*i/60,Math.sin(i/60*Math.PI*6)*h*.18);g.stroke()}
 else if(e.type==='arrow'){g.moveTo(x,y+h*.75);g.bezierCurveTo(x+w*.25,y,x+w*.6,y,x+w*.9,y+h*.6);g.moveTo(x+w*.7,y+h*.52);g.lineTo(x+w*.9,y+h*.6);g.lineTo(x+w*.94,y+h*.35);g.stroke()}
 else if(e.type==='ticket'){const r=h*.14;g.moveTo(x,y);g.lineTo(x+w,y);g.arc(x+w,0,r,-Math.PI/2,Math.PI/2,true);g.lineTo(x+w,y+h);g.lineTo(x,y+h);g.arc(x,0,r,Math.PI/2,-Math.PI/2,true);g.closePath();g.fill();g.fillStyle=bg;g.textAlign='center';g.textBaseline='middle';say(g,e,caption(e),0,0,h*.36,bg,w*.7,'Anton');g.strokeStyle=bg;g.lineWidth=4;g.setLineDash([10,10]);g.strokeRect(x+w*.1,y+h*.14,w*.8,h*.72);g.setLineDash([])}
 else if(D[e.type])D[e.type](g,x,y,w,h,e,ink,acc,bg);
}
const E=(g,cx,cy,rx,ry,r=0)=>{g.moveTo(cx+rx*Math.cos(r),cy+rx*Math.sin(r));g.ellipse(cx,cy,rx,ry,r,0,7)};
const GREEN='#3f8f5a';
const D={
 circle:(g,x,y,w,h)=>{g.ellipse(0,0,w/2,h/2,0,0,7);g.fill()},
 tile:(g,x,y,w,h)=>{g.roundRect(x,y,w,h,Math.min(w,h)*.08);g.fill()},
 star:(g,x,y,w,h)=>{for(let i=0;i<16;i++){const q=i%2?.22:.5,a=i*Math.PI/8;g.lineTo(Math.cos(a)*w*q,Math.sin(a)*h*q)}g.fill()},
 tape:(g,x,y,w,h)=>{g.globalAlpha*=.75;g.rect(x,y,w,h);g.fill()},
 line:(g,x,y,w,h)=>{g.lineWidth=h*.5;g.moveTo(x+h/2,0);g.lineTo(x+w-h/2,0);g.stroke()},
 heartdoodle:(g,x,y,w,h)=>{g.moveTo(0,h*.35);g.bezierCurveTo(-w*.6,-h*.05,-w*.25,-h*.5,0,-h*.15);g.bezierCurveTo(w*.25,-h*.5,w*.6,-h*.05,0,h*.35);g.stroke()},
 scribble:(g,x,y,w,h)=>{for(let i=0;i<=80;i++){const a=i/80*Math.PI*4.3;g.lineTo(Math.cos(a)*w*(.42+i*.0008),Math.sin(a)*h*(.36-i*.0005))}g.stroke()},
 underline:(g,x,y,w,h)=>{g.moveTo(x,0);g.quadraticCurveTo(0,h*.25,x+w,-h*.1);g.moveTo(x+w*.1,h*.25);g.quadraticCurveTo(w*.1,h*.4,x+w*.85,h*.15);g.stroke()},
 zigzag:(g,x,y,w,h)=>{for(let i=0;i<=8;i++)g.lineTo(x+w*i/8,i%2?-h*.3:h*.3);g.stroke()},
 swirl:(g,x,y,w,h)=>{for(let i=0;i<=120;i++){const a=i/120*Math.PI*6,r=i/120*.47;g.lineTo(Math.cos(a)*w*r,Math.sin(a)*h*r)}g.stroke()},
 xmarks:(g,x,y,w,h)=>{for(const [cx,cy,z] of [[-.22,-.2,.16],[.22,.02,.13],[-.05,.3,.1]]){const X=cx*w,Y=cy*h,a=z*w;g.moveTo(X-a,Y-a);g.lineTo(X+a,Y+a);g.moveTo(X+a,Y-a);g.lineTo(X-a,Y+a)}g.stroke()},
 rays:(g,x,y,w,h)=>{for(let i=0;i<9;i++){const a=-Math.PI*.9+i*Math.PI*.8/8;g.moveTo(Math.cos(a)*w*.2,h*.4+Math.sin(a)*h*.3);g.lineTo(Math.cos(a)*w*.46,h*.4+Math.sin(a)*h*.85)}g.stroke()},
 looparrow:(g,x,y,w,h)=>{g.moveTo(x,y+h*.8);g.bezierCurveTo(x+w*.4,y+h*.9,x+w*.55,y,x+w*.35,y+h*.15);g.bezierCurveTo(x+w*.15,y+h*.3,x+w*.5,y+h*.7,x+w*.92,y+h*.3);g.moveTo(x+w*.72,y+h*.26);g.lineTo(x+w*.92,y+h*.3);g.lineTo(x+w*.86,y+h*.5);g.stroke()},
 sun:(g,x,y,w,h)=>{g.fillStyle=g.strokeStyle='#f5b820';E(g,0,0,w*.22,h*.22);g.fill();g.beginPath();for(let i=0;i<12;i++){const a=i*Math.PI/6;g.moveTo(Math.cos(a)*w*.31,Math.sin(a)*h*.31);g.lineTo(Math.cos(a)*w*.46,Math.sin(a)*h*.46)}g.stroke()},
 moon:(g,x,y,w,h)=>{const R=Math.min(w,h)*.42,d=R*.9,t=Math.atan2(Math.sqrt(R*R-d*d/4),d/2);g.arc(0,0,R,t,2*Math.PI-t);g.arc(d,0,R,-(Math.PI-t),Math.PI-t,true);g.fill()},
 cloud:(g,x,y,w,h)=>{g.fillStyle='#fff';shadow(g);for(const [cx,cy,r] of [[-.24,.12,.2],[0,-.02,.24],[.26,.12,.19]])E(g,cx*w,cy*h,r*w,r*h*1.8);g.moveTo(-w*.42,h*.12);g.roundRect(-w*.42,h*.05,w*.84,h*.4,h*.2);g.fill();flat(g)},
 leaf:(g,x,y,w,h)=>{g.fillStyle=GREEN;g.moveTo(0,y);g.quadraticCurveTo(x+w*1.1,0,0,y+h);g.quadraticCurveTo(x-w*.1,0,0,y);g.fill();g.beginPath();g.strokeStyle='#ffffff99';g.lineWidth=w*.03;g.moveTo(0,y+h*.12);g.lineTo(0,y+h);g.stroke()},
 tulip:(g,x,y,w,h,e,ink,acc)=>{g.strokeStyle=GREEN;g.lineWidth=w*.05;g.moveTo(0,y+h*.45);g.lineTo(0,y+h);g.stroke();g.beginPath();g.fillStyle=GREEN;E(g,w*.15,h*.25,w*.16,h*.06,-.6);g.fill();g.beginPath();g.fillStyle=acc;g.moveTo(x+w*.2,y+h*.08);g.lineTo(x+w*.36,y+h*.2);g.lineTo(0,y);g.lineTo(x+w*.64,y+h*.2);g.lineTo(x+w*.8,y+h*.08);g.quadraticCurveTo(x+w*.85,y+h*.5,0,y+h*.5);g.quadraticCurveTo(x+w*.15,y+h*.5,x+w*.2,y+h*.08);g.fill()},
 butterfly:(g,x,y,w,h,e,ink)=>{for(const k of [-1,1]){E(g,k*w*.24,-h*.14,w*.22,h*.25,k*.5);E(g,k*w*.18,h*.2,w*.15,h*.18,-k*.4)}g.fill();g.beginPath();g.fillStyle=ink;E(g,0,0,w*.04,h*.33);g.fill()},
 rainbow:(g,x,y,w,h)=>{g.lineCap='butt';['#e4572e','#f5b820','#4caf7d','#3b82f6'].forEach((c,i)=>{g.beginPath();g.strokeStyle=c;g.lineWidth=h*.12;g.arc(0,y+h,w*.44-i*h*.12,Math.PI,0);g.stroke()})},
 half:(g,x,y,w,h)=>{g.arc(0,y+h,Math.min(w/2,h),Math.PI,0);g.fill()},
 rings:(g,x,y,w,h)=>{g.lineWidth=Math.min(w,h)*.035;for(let i=1;i<=4;i++)E(g,0,0,w*i*.11,h*i*.11);g.stroke()},
 checker:(g,x,y,w,h)=>{for(let i=0;i<5;i++)for(let j=0;j<5;j++)if((i+j)%2==0)g.rect(x+w*i/5,y+h*j/5,w/5,h/5);g.fill()},
 dotgrid:(g,x,y,w,h)=>{for(let i=0;i<6;i++)for(let j=0;j<6;j++)E(g,x+w*(i+.5)/6,y+h*(j+.5)/6,w*.03,w*.03);g.fill()},
 waveband:(g,x,y,w,h)=>{for(let i=0;i<=40;i++)g.lineTo(x+w*i/40,Math.sin(i/40*Math.PI*4)*h*.18-h*.15);for(let i=40;i>=0;i--)g.lineTo(x+w*i/40,Math.sin(i/40*Math.PI*4)*h*.18+h*.15);g.fill()},
 burst:(g,x,y,w,h)=>{for(let i=0;i<=40;i++){const a=i*Math.PI/20,r=i%2?.38:.5;g.lineTo(Math.cos(a)*w*r,Math.sin(a)*h*r)}g.fill()},
 confetti:(g,x,y,w,h,e,ink,acc)=>{const cs=[acc,ink,'#f5b820','#4caf7d'];for(let i=0;i<16;i++){g.save();g.translate(x+w*(.08+.84*((i*.618)%1)),y+h*(.08+.84*((i+.5)/16)));g.rotate(i);g.fillStyle=cs[i%4];g.fillRect(-w*.04,-h*.014,w*.08,h*.028);g.restore()}},
 pebble:(g,x,y,w,h)=>{for(let i=0;i<=100;i++){const a=i*Math.PI/50,r=.42+.06*Math.sin(a*2+1)+.03*Math.cos(a*3);g.lineTo(Math.cos(a)*w*r,Math.sin(a)*h*r)}g.fill()},
 bubble:(g,x,y,w,h,e,ink)=>{shadow(g);g.fillStyle='#fff';g.roundRect(x,y,w,h*.78,h*.25);g.fill();flat(g);g.beginPath();g.moveTo(x+w*.2,y+h*.7);g.lineTo(x+w*.15,y+h);g.lineTo(x+w*.4,y+h*.7);g.fill();say(g,e,caption(e),0,y+h*.39,h*.32,'#222',w*.85,'DM Sans')},
 sticky:(g,x,y,w,h,e)=>{shadow(g);g.fillStyle='#ffe066';g.rect(x,y,w,h);g.fill();flat(g);g.beginPath();g.fillStyle='#0000001f';g.moveTo(x+w,y+h*.8);g.lineTo(x+w*.8,y+h);g.lineTo(x+w,y+h);g.fill();say(g,e,caption(e),0,0,h*.2,'#333',w*.85)},
 pricetag:(g,x,y,w,h,e,ink,acc,bg)=>{g.moveTo(x,0);g.lineTo(x+w*.25,y);g.lineTo(x+w,y);g.lineTo(x+w,y+h);g.lineTo(x+w*.25,y+h);g.closePath();g.fill();g.beginPath();g.fillStyle=bg;E(g,x+w*.2,0,h*.1,h*.1);g.fill();say(g,e,caption(e),w*.12,0,h*.45,bg,w*.6,'Anton')},
 ribbon:(g,x,y,w,h,e,ink,acc,bg)=>{g.fillStyle=ink;g.globalAlpha*=.75;for(const k of [-1,1]){g.moveTo(k*w*.36,y+h*.3);g.lineTo(k*w*.5,y+h*.3);g.lineTo(k*w*.43,y+h*.65);g.lineTo(k*w*.5,y+h);g.lineTo(k*w*.36,y+h);g.closePath()}g.fill();g.globalAlpha/=.75;g.beginPath();g.fillStyle=acc;g.rect(-w*.42,y,w*.84,h*.75);g.fill();say(g,e,caption(e),0,y+h*.375,h*.38,bg,w*.75,'DM Serif Display')},
 badge:(g,x,y,w,h,e,ink,acc,bg)=>{for(let i=0;i<=48;i++){const a=i*Math.PI/24,r=i%2?.45:.5;g.lineTo(Math.cos(a)*w*r,Math.sin(a)*h*r)}g.fill();g.beginPath();g.strokeStyle=bg;g.lineWidth=w*.015;E(g,0,0,w*.36,h*.36);g.stroke();say(g,e,caption(e),0,0,h*.26,bg,w*.55,'Anton')},
 washi:(g,x,y,w,h,e,ink)=>{g.save();g.globalAlpha*=.85;for(let i=0;i<=6;i++)g.lineTo(x+(i%2?w*.03:0),y+h*i/6);for(let i=6;i>=0;i--)g.lineTo(x+w-(i%2?w*.03:0),y+h*i/6);g.fill();g.clip();g.fillStyle='#ffffff55';for(let X=x-h;X<x+w;X+=h*.5){g.beginPath();g.moveTo(X,y+h);g.lineTo(X+h*.25,y+h);g.lineTo(X+h*1.25,y);g.lineTo(X+h,y);g.fill()}g.restore();say(g,e,caption(e),0,0,h*.42,ink,w*.8)},
 datestamp:(g,x,y,w,h,e,ink,acc)=>{const R=Math.min(w,h)*.46;g.lineWidth=R*.06;E(g,0,0,R,R);E(g,0,0,R*.8,R*.8);g.stroke();say(g,e,caption(e),0,0,R*.38,acc,R*1.3,'Anton')}
};
