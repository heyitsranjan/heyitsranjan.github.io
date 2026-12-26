/* images.js: photo pixels. The project only stores photo ids; bitmaps live here.
   Each photo keeps the original file, untouched, for exporting and a light "view" copy for editing. */
import {savePhoto,readPhoto,emit} from './store.js';
import {setPhotoPainter} from './art.js';
import {originalOf} from './original.js';

const photos=new Map(),fullCache=new Map();
let exporting=null;          // while exporting: a Map of every original this slide needs
export const setExporting=m=>{exporting=m};
export const has=id=>photos.has(id);
export const viewOf=id=>photos.get(id)?.view;
export const blobOf=id=>photos.get(id)?.blob;

const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
/* Halving steps keep detail crisp in every browser. */
function shrink(src,scale){
  let w=src.naturalWidth||src.width,h=src.naturalHeight||src.height,c=src;
  const tw=Math.max(1,Math.round(w*scale)),th=Math.max(1,Math.round(h*scale));
  const step=(a,b)=>{const n=canvas(a,b),g=n.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(c,0,0,n.width,n.height);c=n;w=n.width;h=n.height};
  while(w/2>=tw&&h/2>=th&&w>2&&h>2)step(w/2,h/2);
  if(c===src||w!==tw||h!==th)step(tw,th);
  return c;
}
const fit=(im,area,side)=>{const w=im.naturalWidth||im.width,h=im.naturalHeight||im.height;return Math.min(1,Math.sqrt(area/(w*h)),side/Math.max(w,h))};
const loadImage=src=>new Promise((ok,no)=>{const i=new Image();if(/^https?:/.test(src))i.crossOrigin='anonymous';i.onload=()=>i.naturalWidth?ok(i):no(new Error('That image has no size.'));i.onerror=()=>no(new Error('That file could not be read as an image. Try a JPEG, PNG or WebP.'));i.src=src});
const decode=async blob=>{const u=URL.createObjectURL(blob);try{return await loadImage(u)}finally{setTimeout(()=>URL.revokeObjectURL(u),4000)}};
const toBlob=(c,type,q)=>new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('The browser could not process this image.')),type,q));
export {toBlob,canvas};

/* src: data URL, blob URL, https URL that allows cross-origin use, or a canvas. */
export async function importPhoto(id,src,{alpha=false,store=true}={}){
  const drawn=src instanceof HTMLCanvasElement,im=drawn?src:await loadImage(src);let w=im.naturalWidth||im.width,h=im.naturalHeight||im.height;
  let blob=drawn?null:await originalOf(src);
  if(!blob){const c=shrink(im,fit(im,16e6,16000));w=c.width;h=c.height;blob=await toBlob(c,alpha?'image/png':'image/jpeg',drawn?.95:1)}
  const view=shrink(im,fit(im,1.1e6,2600));photos.set(id,{view,blob,w,h,fx:new Map()});
  if(store)savePhoto(id,{blob,w,h,view:await toBlob(view,blob.type==='image/jpeg'?'image/jpeg':'image/png',.92)});
  return{w,h};
}
export async function restorePhoto(id){
  if(photos.has(id))return true;
  const rec=await readPhoto(id);if(!rec?.blob)return false;
  try{const quick=rec.view&&rec.w,im=await decode(quick?rec.view:rec.blob);photos.set(id,{view:shrink(im,fit(im,1.1e6,2600)),blob:rec.blob,w:quick?rec.w:im.naturalWidth,h:quick?rec.h:im.naturalHeight,fx:new Map()});return true}catch{return false}
}
/* The original, decoded fresh for export. Fails loudly: a blurry stand-in must never slip into a download. */
export async function loadOriginal(id){const p=photos.get(id);if(!p)throw new Error('A photo in this carousel is missing. Upload it again, then export.');try{return await decode(p.blob)}catch{throw new Error('A photo could not be opened at full quality. Close other tabs and try again, or upload it again.')}}
export async function loadFull(id){
  if(fullCache.has(id))return fullCache.get(id);
  const p=photos.get(id);if(!p)return null;
  const im=await decode(p.blob);fullCache.set(id,im);
  const area=()=>[...fullCache.values()].reduce((a,i)=>a+i.naturalWidth*i.naturalHeight,0);
  while(fullCache.size>1&&(fullCache.size>4||area()>5e7))fullCache.delete(fullCache.keys().next().value);
  return im;
}
const pending=new Set();
function wantFull(id){if(pending.has(id))return;pending.add(id);loadFull(id).then(()=>{pending.delete(id);emit('pixels')},()=>pending.delete(id))}

/* Tone filter done per pixel, so it looks the same in every browser. */
export const TONES=['brightness','contrast','saturation','warmth'];
export const FILTERS={original:{},warm:{warmth:35,saturation:8,brightness:4},cool:{warmth:-35,contrast:6},fade:{contrast:-28,brightness:10,saturation:-18},punch:{contrast:22,saturation:30},mono:{saturation:-100,contrast:12},vintage:{warmth:42,contrast:-14,saturation:-28,brightness:5},noir:{saturation:-100,contrast:42,brightness:-8}};
const toneKey=a=>TONES.map(t=>Math.round(a[t]||0)).join();
function tone(src,a){
  const c=canvas(src.naturalWidth||src.width,src.naturalHeight||src.height),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(src,0,0);
  const d=g.getImageData(0,0,c.width,c.height),p=d.data,B=1+(a.brightness||0)/100,C=1+(a.contrast||0)/100,S=1+(a.saturation||0)/100,T=(a.warmth||0)*.4;
  for(let i=0;i<p.length;i+=4){const r=(p[i]*B-128)*C+128,v=(p[i+1]*B-128)*C+128,b=(p[i+2]*B-128)*C+128,l=.299*r+.587*v+.114*b;p[i]=l+(r-l)*S+T;p[i+1]=l+(v-l)*S;p[i+2]=l+(b-l)*S-T}
  g.putImageData(d,0,0);return c;
}
function toned(p,a){
  const key=toneKey(a);if(key==='0,0,0,0')return p.view;
  if(!p.fx.has(key)){p.fx.set(key,tone(p.view,a));if(p.fx.size>3)p.fx.delete(p.fx.keys().next().value)}
  return p.fx.get(key);
}
/* adj: {zoom 1-4, x 0-1, y 0-1, flip, brightness, contrast, saturation, warmth} */
/* clip: [from, to] in the same units as x, to draw only that part of a very wide background. */
export function drawCover(g,id,x,y,w,h,adj={},clip){
  const p=photos.get(id);if(!p)return false;
  const s=Math.max(w/p.w,h/p.h)*(adj.zoom||1);let sw=Math.min(p.w,w/s),sh=Math.min(p.h,h/s);
  let sx=Math.max(0,Math.min(p.w-sw,(adj.x??.5)*p.w-sw/2));const sy=Math.max(0,Math.min(p.h-sh,(adj.y??.5)*p.h-sh/2));
  if(clip){const a=Math.max(x,clip[0]),b=Math.min(x+w,clip[1]);if(b<=a)return true;sx+=(a-x)/w*sw;sw*=(b-a)/w;x=a;w=b-a}
  const t=g.getTransform(),k=Math.hypot(t.a,t.b),px=w*k,py=h*k,plain=toneKey(adj)==='0,0,0,0';
  g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';if(adj.flip){g.translate(2*x+w,0);g.scale(-1,1)}
  if(exporting){
    const im=exporting.get(id);if(!im)throw new Error('A photo was not ready at full quality. Try the export again.');
    if(plain&&sw<=px*1.02)g.drawImage(im,sx,sy,sw,sh,x,y,w,h);          // same size or larger: straight from the original
    else{const c=region(im,sx,sy,sw,sh,Math.min(px,sw),Math.min(py,sh));g.drawImage(plain?c:tone(c,adj),x,y,w,h)}
  }else{
    let src=p.view;const full=fullCache.get(id);
    if(plain&&sw*p.view.width/p.w<px*.85&&p.view.width<p.w){if(full)src=full;else wantFull(id)}else src=toned(p,adj);
    const r=(src.naturalWidth||src.width)/p.w;g.drawImage(src,sx*r,sy*r,sw*r,sh*r,x,y,w,h)}
  g.restore();return true;
}
/* Cut a piece of the original and bring it to its final pixel size in halving steps, which keeps fine detail in every browser. */
function region(im,sx,sy,sw,sh,w,h){
  w=Math.max(1,Math.round(w));h=Math.max(1,Math.round(h));let n=1;while(w*n*2<=sw&&h*n*2<=sh&&w*h*n*n*4<=16e6)n*=2;
  let c=canvas(w*n,h*n),g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(im,sx,sy,sw,sh,0,0,c.width,c.height);
  while(n>1){n/=2;const d=canvas(w*n,h*n);g=d.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(c,0,0,d.width,d.height);c=d}
  return c;
}
/* Small preview of a filter, toned at thumbnail size so it is cheap. */
export function filterThumb(g,id,size,adj){const c=canvas(size*2,size*2);drawCover(c.getContext('2d'),id,0,0,c.width,c.height);g.drawImage(toneKey(adj)==='0,0,0,0'?c:tone(c,adj),0,0,size,size)}
/* Keep the crop centre inside the photo for a window of w by h. */
export function clampCrop(id,adj,w,h){
  const p=photos.get(id);if(!p)return adj;
  const s=Math.max(w/p.w,h/p.h)*(adj.zoom||1),hx=Math.min(.5,w/s/p.w/2),hy=Math.min(.5,h/s/p.h/2);
  adj.x=Math.max(hx,Math.min(1-hx,adj.x??.5));adj.y=Math.max(hy,Math.min(1-hy,adj.y??.5));return adj;
}
export const coverScale=(id,w,h,zoom=1)=>{const p=photos.get(id);return p?{s:Math.max(w/p.w,h/p.h)*zoom,w:p.w,h:p.h}:null};

setPhotoPainter((g,e,x,y,w,h)=>{
  if(e.photo&&drawCover(g,e.photo,x,y,w,h,e.adj))return;
  g.save();g.fillStyle='#8a8f9c';g.fillRect(x,y,w,h);g.strokeStyle='#fff';g.lineCap='round';const a=Math.min(w,h)*.09;g.lineWidth=a*.22;g.beginPath();g.moveTo(x+w/2-a,y+h/2);g.lineTo(x+w/2+a,y+h/2);g.moveTo(x+w/2,y+h/2-a);g.lineTo(x+w/2,y+h/2+a);g.stroke();
  g.restore();
});

/* Drawn sample scenes, so the editor never opens empty. */
export function sampleScene(n){
  const wide=n%3===1,w=wide?1500:1200,h=wide?1100:1500,c=canvas(w,h),g=c.getContext('2d');
  const sky=[['#f7b267','#f4845f','#7b2d5b'],['#bfe3f2','#e9f5f2','#fff3d6'],['#23395b','#5b6c9e','#f2a7a0'],['#ffd6a5','#ffadad','#9d6b9e'],['#8ecae6','#cdeaf5','#fefae0'],['#14213d','#3c3a6e','#e07a5f']][n%6];
  const land=[['#5e2750','#3d1a3f','#24102b'],['#7fb7a6','#4b8f83','#22577a'],['#3a4a78','#26345c','#151f3c'],['#7d5180','#5a3763','#371f42'],['#84a98c','#52796f','#2f3e46'],['#2b2d55','#1c1d3d','#0e1026']][n%6];
  let q=g.createLinearGradient(0,0,0,h*.75);sky.forEach((k,i)=>q.addColorStop(i/2,k));g.fillStyle=q;g.fillRect(0,0,w,h);
  const sx=w*[.5,.75,.3,.62,.25,.7][n%6],sy=h*[.42,.2,.24,.36,.22,.3][n%6];
  q=g.createRadialGradient(sx,sy,0,sx,sy,w*.45);q.addColorStop(0,'#fff8e0cc');q.addColorStop(1,'#fff8e000');g.fillStyle=q;g.fillRect(0,0,w,h);
  g.fillStyle='#fff6df';g.beginPath();g.arc(sx,sy,w*.075,0,7);g.fill();
  for(let l=0;l<3;l++){g.fillStyle=land[l];g.beginPath();g.moveTo(0,h);const base=h*(.55+l*.14);for(let i=0;i<=80;i++){const t=i/80;g.lineTo(t*w,base+Math.sin(t*(5+l*2)+n*1.7+l*2)*h*.045+Math.sin(t*(13+l*5)+n)*h*.014)}g.lineTo(w,h);g.fill()}
  if(n%2){g.fillStyle='#ffffff30';for(let i=0;i<26;i++){const y=h*(.72+.26*i/26),ww=w*(.05+.12*((i*.618)%1));g.fillRect(sx-ww/2+Math.sin(i*2.3)*w*.09,y,ww,h*.0045)}}
  else{g.fillStyle=land[2];for(let i=0;i<9;i++){const x=w*(.06+((i*.618+n*.13)%1)*.88),b=h*(.9+.05*(i%3)),t=h*(.1+.07*((i*.37)%1));g.beginPath();g.moveTo(x,b-t);g.lineTo(x+t*.24,b);g.lineTo(x-t*.24,b);g.fill()}}
  return c;
}
