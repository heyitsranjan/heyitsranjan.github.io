/* layout.js: controlled randomness. Same seed in, same layout out. */
import {W,H,MAX_SLIDES,newId} from './store.js';
import {FRAMES,DECOS,WITH_TEXT,FRAME_GROUPS,windowAspect,CUSTOM,drawingOf} from './art.js';
import {fitText,textWidth} from './render.js';

export function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const ids=n=>FRAME_GROUPS[n].map(f=>f[0]);
const noText=DECOS.map(d=>d[0]).filter(d=>!WITH_TEXT.includes(d)&&!['tile','line','e-corners','e-marker'].includes(d));
export const LOOKS={
  mixed:{frames:FRAMES.map(f=>f[0]),decos:noText},
  scrapbook:{frames:[...ids('Paper frames'),'arch','f-notebook','f-envelope','f-clipboard','f-luggage'],decos:['e-clip','e-tack','e-stitch','e-cherry','e-mushroom','tape','daisy','leaf','heartdoodle','scribble','butterfly','tulip','looparrow','underline','squiggle']},
  film:{frames:[...ids('Film frames'),'instant','polaroid','f-tv','f-camera','f-record'],decos:['e-disco','e-eyes','e-planet','star','rays','xmarks','sparkle','moon','sun']},
  clean:{frames:['plain','b-white','b-round','b-thin','b-inner','arch'],decos:['circle','half','rings','pebble']},
  modern:{frames:[...ids('Modern frames'),'plain','scallop','f-laptop','f-chat','f-nine','f-blinds'],decos:['e-click','e-smile','burst','dotgrid','checker','waveband','sparkle','zigzag']}
};
/* More looks. Besides frames and stickers, each can set:
   pals and fonts (positions in PALETTES and FONT_PAIRS), titles, tilt (most degrees), fit ('exact' fills its slot),
   slots (which slot set), busy (chance of an extra sticker per slide), cross (chance a photo runs over the seam). */
Object.assign(LOOKS,{
  travel:{frames:['f-boarding','f-luggage','f-pin','postcard','stamp','b-white','polaroid','f-camera','f-hexagon'],decos:['e-plane','e-palm','e-peaks','e-compass','e-balloon','e-suitcase','sun','cloud'],pals:[13,3,8,5,9],fonts:[1,7,6,0],titles:['wish you were here','on the road','out of office','window seat'],tilt:6,busy:.4},
  foodie:{frames:['f-latte','f-receipt','b-circle','b-round','f-clipboard','polaroid','b-dashed'],decos:['e-coffee','e-icecream','e-pizza','e-cherry','e-lemon','e-donut'],pals:[12,8,2,6],fonts:[6,3,2,0],titles:['eat slowly','table for two','second helping','so good'],tilt:5,busy:.5},
  retro:{frames:['f-tv','f-record','f-handheld','f-camera','instant','film','f-billboard','strip'],decos:['e-disco','burst','star','waveband','rainbow','sun','e-smile'],pals:[8,0,12,1],fonts:[7,6,2],titles:['side A','throwback','stay tuned','good old days'],tilt:7,cross:.3},
  bold:{label:'Bold type',frames:['plain','b-black','b-offset','b-colour'],decos:['burst','checker','block','zigzag','e-click','star'].filter(d=>d!=='block'),pals:[4,6,3,8,10],fonts:[2,5],titles:['LOUD','NO FILTER','BIG WEEK','WATCH THIS'],titleSize:300,tilt:0,busy:.2},
  gallery:{frames:['b-mat','b-thin','b-double','b-inner','b-wide'],decos:[],pals:[6,0,5,14],fonts:[4,1],titles:['a small exhibition','works on paper','selected views'],tilt:0,cross:0},
  party:{frames:['f-star','heart','scallop','b-colour','f-chat','b-circle','strip'],decos:['e-disco','confetti','e-smile','e-crown','sparkle','e-eyes','e-ghost','burst'],pals:[2,7,14,4],fonts:[7,2,3],titles:['who invited you','one more song','best night','cake first'],tilt:10,busy:.9},
  paper:{label:'Paper trail',frames:['f-news','f-calendar','f-wanted','f-notebook','f-envelope','ripped','f-receipt','taped'],decos:['e-clip','e-tack','e-stitch','scribble','underline','looparrow','tape'],pals:[0,12,5,8],fonts:[6,3,4],titles:['read all about it','dear diary','for the record'],tilt:5,busy:.4},
  cutouts:{label:'Cut-outs',frames:['f-keyhole','f-puzzle','f-star','f-cloud','f-hexagon','f-brush','f-blinds','f-drip','blob','arch'],decos:['pebble','half','rings','squiggle','dotgrid'],pals:[3,13,14,9,2],fonts:[5,0],titles:['pieces','look closer','in between'],tilt:3},
  dreamy:{frames:['f-cloud','arch','oval','f-mirror','b-round','f-globe'],decos:['cloud','moon','sparkle','butterfly','daisy','rainbow'],pals:[14,2,9,11],fonts:[1,3,4],titles:['half asleep','soft days','somewhere else'],tilt:4,busy:.5},
  night:{label:'Late night',frames:['instant','b-thin','viewfinder','film','f-tv','phone','b-inner'],decos:['moon','star','sparkle','e-planet','e-cat','e-disco'],pals:[10,7,4,1],fonts:[5,2,1],titles:['after dark','still up','last train home','2 am'],tilt:4},
  love:{frames:['heart','f-envelope','polaroid','oval','f-chat','b-white','scallop'],decos:['heartdoodle','tulip','daisy','butterfly','e-cherry','sparkle'],pals:[11,2,12],fonts:[3,1,6],titles:['you & me','always','my favourite person'],tilt:6,busy:.5},
  grid:{label:'Neat grid',frames:['plain','b-round'],decos:[],pals:[6,0,3,5,14],fonts:[0,5,4],titles:['photo dump','this month','all of it'],tilt:0,cross:0,fit:'exact',slots:'grid'},
  full:{label:'Big photos',frames:['plain'],decos:[],pals:[6,4,0,10,1],fonts:[2,1,5,6],titles:['the good part','just look','here'],tilt:0,cross:0,fit:'exact',slots:'full'},
  pile:{label:'Messy pile',frames:['polaroid','instant','b-white','taped','ripped','stamp','b-wide'],decos:['tape','e-tack','e-clip','scribble','xmarks'],pals:[0,5,12,8,13],fonts:[3,7],titles:['from the shoebox','spread out','camera roll'],tilt:14,cross:.6,slots:'pile',busy:.4}
});
export const lookName=l=>LOOKS[l]?.label||l[0].toUpperCase()+l.slice(1);
export const pickLook=(l,R=Math.random)=>{if(l!=='surprise')return l||'mixed';const k=Object.keys(LOOKS).filter(x=>x!=='mine');return k[R()*k.length|0]};
/* Your own frames and elements. Falls back to the mixed set for whichever you have none of. */
const mine=k=>[...CUSTOM.values()].filter(d=>d.kind===k).map(d=>d.id);
Object.defineProperty(LOOKS,'mine',{enumerable:true,get:()=>({frames:mine('frame').length?mine('frame'):LOOKS.mixed.frames,decos:mine('element').length?mine('element'):LOOKS.mixed.decos})});
const TITLES=['weekend diaries','golden hour','little moments','new season','on the road','good days'];
/* Slots for 1 to 4 photos on a slide: x, y, w, h as fractions. */
const SLOTS={
  1:[[[.08,.07,.84,.84]],[[.13,.13,.74,.74]]],
  2:[[[.05,.05,.56,.52],[.4,.45,.56,.5]],[[.42,.05,.53,.5],[.05,.44,.56,.5]],[[.08,.04,.84,.45],[.08,.51,.84,.45]]],
  3:[[[.05,.04,.62,.52],[.52,.36,.44,.32],[.08,.6,.56,.36]],[[.05,.05,.44,.4],[.51,.1,.44,.4],[.16,.49,.68,.47]]],
  4:[[[.04,.05,.46,.44],[.5,.09,.46,.44],[.04,.51,.46,.44],[.5,.53,.46,.42]]]
};
const SETS={
  grid:{1:[[[.06,.05,.88,.9]]],2:[[[.06,.05,.88,.44],[.06,.51,.88,.44]],[[.06,.05,.43,.9],[.51,.05,.43,.9]]],3:[[[.06,.05,.88,.52],[.06,.59,.43,.36],[.51,.59,.43,.36]],[[.06,.05,.43,.36],[.51,.05,.43,.36],[.06,.43,.88,.52]]],4:[[[.06,.05,.43,.44],[.51,.05,.43,.44],[.06,.51,.43,.44],[.51,.51,.43,.44]]]},
  full:{1:[[[0,0,1,1]]],2:[[[0,0,1,.5],[0,.5,1,.5]],[[0,0,1,.64],[0,.64,1,.36]]],3:[[[0,0,1,.56],[0,.56,.5,.44],[.5,.56,.5,.44]]],4:[[[0,0,.5,.5],[.5,0,.5,.5],[0,.5,.5,.5],[.5,.5,.5,.5]]]},
  pile:{1:[[[.1,.1,.8,.8]]],2:[[[.03,.05,.72,.62],[.27,.36,.7,.6]],[[.25,.04,.72,.62],[.03,.38,.7,.58]]],3:[[[.02,.03,.64,.52],[.36,.24,.62,.52],[.08,.5,.62,.48]]],4:[[[.02,.02,.58,.48],[.42,.1,.56,.48],[.04,.46,.56,.48],[.4,.5,.58,.48]]]}
};
function slots(n,R,set){if(!n)return[];const G=SETS[set]||SLOTS;if(n<=4)return G[n][R()*G[n].length|0];const c=Math.ceil(Math.sqrt(n)),r=Math.ceil(n/c);return Array.from({length:n},(_,i)=>[.04+(i%c)*.92/c,.04+(i/c|0)*.92/r,.92/c,.92/r])}

/* Pick a frame whose window suits the photo's shape, and size it so little is cropped. */
export function fitFrame(aspect,R=Math.random,look='mixed'){
  const a=Math.max(.5,Math.min(2.2,aspect||.8));
  const pool=LOOKS[look].frames.map(id=>FRAMES.find(f=>f[0]===id)),d=f=>Math.abs(Math.log(windowAspect(f[0],f[2],f[3])/a));
  let c=pool.filter(f=>d(f)<.35);if(c.length<2)c=[...pool].sort((p,q)=>d(p)-d(q)).slice(0,2);
  const f=c[R()*c.length|0];return{style:f[0],...sizeFor(f[0],a)};
}
export function sizeFor(style,aspect){if(style==='b-circle')aspect=1;if(drawingOf(style)?.fixed)aspect=0;const f=FRAMES.find(f=>f[0]===style);let w=f[2],h=f[3];if(aspect)for(let i=0;i<6;i++)h*=windowAspect(style,w,h)/Math.max(.5,Math.min(2.2,aspect));return{w,h}}

/* Rearrange a project in place. Locked elements and the person's own text and stickers stay put. */
export function arrange(s,seed,look='mixed',{noTitle,titleText}={}){
  const R=rng(seed),r=(a,b)=>a+R()*(b-a),pick=a=>a[R()*a.length|0];
  const moving=s.els.filter(e=>e.type==='photo'&&!e.locked).sort((a,b)=>a.x+a.w/2-b.x-b.w/2);
  const kept=s.els.filter(e=>!moving.includes(e)&&(e.locked||!e.auto));
  const per=Array.from({length:s.slides},(_,i)=>Math.floor((i+1)*moving.length/s.slides)-Math.floor(i*moving.length/s.slides));
  const titled=!noTitle&&!kept.some(e=>e.role==='title'),K=LOOKS[look],tilt=K.tilt??5;let j=0;
  const title=titled&&fitText({id:newId(s,'el'),type:'text',role:'title',text:titleText||pick(K.titles||TITLES),font:s.fonts[0],size:K.titleSize||150,align:'left',x:80,y:0,w:940,h:0,r:0,auto:true});
  if(title){const widest=textWidth(title.text.replace(/ /g,'\n'),title.size,title.font);if(widest>title.w){title.size=Math.floor(title.size*title.w/widest);fitText(title)}title.y=H-90-title.h}
  const room=title?Math.max(.5,(title.y-50)/H):1;     // photos on slide 1 stay clear of the title
  per.forEach((n,i)=>slots(n,R,K.slots).forEach(([x,y,w,h],q)=>{
    const e=moving[j++],ph=s.photos.find(p=>p.id===e.photo),f=fitFrame(ph?ph.w/ph.h:r(.7,1.2),R,look),top=i===0?room:1;
    const z=Math.min(w*W/f.w,h*H*top/f.h)*r(.92,1),cross=i>0&&q===0&&R()<(K.cross??.4)?r(70,150):0;
    Object.assign(e,{style:f.style,w:f.w*z,h:f.h*z,r:tilt&&R()<(tilt>8?.9:.5)?Math.round(r(-tilt,tilt)*10)/10:0,auto:true});
    if(K.fit==='exact'){const m=K.slots==='grid'?14:0;e.w=w*W-m;e.h=h*H*top-m;e.r=0}
    e.x=(i+x+w/2)*W-e.w/2-cross;e.y=(y+h/2)*H*top-e.h/2;
  }));
  const extra=[],D=LOOKS[look].decos;
  const deco=(cx,cy)=>{if(!D.length)return;const kind=pick(D),d=DECOS.find(k=>k[0]===kind),z=r(.75,1.1);extra.push({id:newId(s,'el'),type:'deco',kind:d[0],x:cx-d[2]*z/2,y:cy-d[3]*z/2,w:d[2]*z,h:d[3]*z,r:Math.round(r(-20,20)),auto:true})};
  for(let i=1;i<s.slides;i++)deco(i*W+r(-60,60),i%2?r(110,190):r(H-210,H-130));
  for(let i=0;i<s.slides;i++)if(R()<(K.busy||0))deco((i+pick([.14,.86]))*W,i===0?r(120,200):pick([r(120,200),r(H-240,H-140)]));
  if(title)extra.push(title);
  s.els=[...moving,...extra.filter(e=>e.type==='deco'),...kept,...extra.filter(e=>e.type==='text')];
}

/* Change one thing and leave the rest of the design alone. */
export function shufflePart(s,part,seed,look='mixed'){
  const R=rng(seed),pick=a=>a[R()*a.length|0],K=LOOKS[look],free=s.els.filter(e=>!e.locked),photos=free.filter(e=>e.type==='photo');
  if(part==='frames')photos.forEach(e=>{const p=s.photos.find(p=>p.id===e.photo),f=fitFrame(p?p.w/p.h:e.w/e.h,R,look),z=Math.sqrt(e.w*e.h/(f.w*f.h)),cx=e.x+e.w/2,cy=e.y+e.h/2;delete e.color;delete e.bw;delete e.text;Object.assign(e,{style:f.style,w:f.w*z,h:f.h*z});e.x=cx-e.w/2;e.y=cy-e.h/2});
  if(part==='photos'){const l=photos.filter(e=>e.photo).map(e=>[e.photo,e.adj]);for(let i=l.length-1;i>0;i--){const j=R()*(i+1)|0;[l[i],l[j]]=[l[j],l[i]]}photos.filter(e=>e.photo).forEach((e,i)=>{[e.photo,e.adj]=l[i]})}
  if(part==='tilt')photos.forEach(e=>{e.r=Math.round((R()*20-10)*10)/10});
  if(part==='stickers'){const D=K.decos.length?K.decos:LOOKS.mixed.decos;free.filter(e=>e.type==='deco'&&!WITH_TEXT.includes(e.kind)).forEach(e=>{const k=pick(D),d=DECOS.find(x=>x[0]===k),z=Math.sqrt(e.w*e.h/(d[2]*d[3])),cx=e.x+e.w/2,cy=e.y+e.h/2;Object.assign(e,{kind:k,w:d[2]*z,h:d[3]*z});e.x=cx-e.w/2;e.y=cy-e.h/2})}
  return photos.length;
}

const slideNo=e=>Math.max(1,Math.floor((e.x+e.w/2)/W)+1);
/* Own photos already on slides, not counting the samples. */
export const ownFrames=s=>{const x=new Set(s.photos.filter(p=>p.sample).map(p=>p.id));return s.els.filter(e=>e.type==='photo'&&e.photo&&!x.has(e.photo))};
export const suggestSlides=n=>Math.max(1,Math.min(MAX_SLIDES,n<=10?n:Math.ceil(n/2)));

/* Put photos on slides. keep: leave the current slides alone and add new ones after them. */
export function placeOn(s,list,{slides,look='mixed',seed,keep}={}){
  const frame=p=>({id:newId(s,'el'),type:'photo',style:'plain',photo:p,adj:{},x:MAX_SLIDES*2*W,y:0,w:100,h:100,r:0,auto:true});
  if(keep&&ownFrames(s).length){
    const old=s.slides,n=Math.min(MAX_SLIDES-old,slides||Math.ceil(list.length/2));if(n<1)throw new Error(`There is no room for more slides. A carousel can have up to ${MAX_SLIDES}.`);
    const part={...s,slides:n,els:[]};part.els=list.map((p,i)=>({...frame(p),x:i*10}));part.next=s.next;arrange(part,seed,look,{noTitle:true});
    s.next=part.next;part.els.forEach(e=>e.x+=old*W);s.els.push(...part.els);s.slides=old+n;return{placed:list.length,slides:s.slides}}
  const samples=new Set(s.photos.filter(p=>p.sample).map(p=>p.id)),open=s.els.filter(e=>e.type==='photo'&&!e.locked&&(!e.photo||samples.has(e.photo))).sort((p,q)=>p.x-q.x);
  list.forEach((p,i)=>{const e=open.shift();if(e){e.photo=p;e.adj={}}else s.els.push({...frame(p),x:MAX_SLIDES*2*W+i*10})});
  if(list.some(p=>!samples.has(p))){const gone=new Set(open.filter(e=>e.photo||slides).map(e=>e.id));s.els=s.els.filter(e=>!gone.has(e.id));s.photos=s.photos.filter(p=>!p.sample||s.els.some(e=>e.photo===p.id)||p.id===s.background.photo||s.background.each.includes(p.id))}
  const n=s.els.filter(e=>e.type==='photo').length;resize(s,slides||suggestSlides(n));arrange(s,seed,look);return{placed:list.length,slides:s.slides};
}
/* Things on slides that go away move to the last one, so nothing the person made is lost. */
function resize(s,n){s.slides=Math.max(1,Math.min(MAX_SLIDES,Math.round(n)));s.els.forEach(e=>{const k=slideNo(e);if(k>s.slides&&e.type!=='photo'||k>s.slides&&e.locked)e.x-=(k-s.slides)*W});s.background.each.length=Math.min(s.background.each.length,s.slides)}
/* Change the number of slides and share the photos out again. */
export function respread(s,{slides,look='mixed',seed}){const t=s.els.find(e=>e.role==='title')?.text;resize(s,slides);arrange(s,seed,look,{titleText:t});return{slides:s.slides}}
