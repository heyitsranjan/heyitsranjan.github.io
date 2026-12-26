/* export.js: full-quality slides, zip and saving files. */
import {W,H,get} from './store.js';
import {drawSlide} from './render.js';
import {canvas,toBlob,loadOriginal,setExporting,coverScale} from './images.js';
import {windowSize} from './art.js';

/* Phones cannot draw pictures above about 16 megapixels, so they stop at 3x. */
export const MAX_SCALE=matchMedia('(pointer:coarse)').matches?3:4;
/* How large a slide must be for the most detailed photo to keep every pixel it has. */
export function detail(){
  const s=get(),b=s.background;let need=1;
  const see=(id,w,h,zoom)=>{const c=id&&coverScale(id,w,h,zoom);if(c)need=Math.max(need,1/c.s)};
  s.els.forEach(e=>{if(e.type==='photo'&&!e.hidden&&e.photo&&!s.photos.find(p=>p.id===e.photo)?.sample){const w=windowSize(e.style,e.w,e.h,e.bw);see(e.photo,w.w,w.h,e.adj?.zoom||1)}});
  if(b.mode==='each')b.each.slice(0,s.slides).forEach(id=>see(id,W,H,1));else see(b.photo,s.slides*W,H,1);
  return need;
}
export const SIZES={full:'Full quality',high:'High',instagram:'Instagram size'};
export const scaleFor=(size='full')=>size==='instagram'?1:size==='high'?2:Math.min(MAX_SCALE,Math.ceil(detail()*2-.02)/2);

let queue=Promise.resolve();
/* One slide at a time, each from the original photos, so 20 slides fit in memory. */
export function slideBlob(n,{format='jpeg',scale,size}={}){
  const job=queue.then(async()=>{
    const s=structuredClone(get()),b=s.background,need=new Set(),k=scale??scaleFor(size);
    s.els.forEach(e=>{const m=(Math.hypot(e.w,e.h)-e.w)/2+100;if(e.photo&&!e.hidden&&e.x-m<n*W&&e.x+e.w+m>(n-1)*W)need.add(e.photo)});
    const bg=b.mode==='each'?b.each[n-1]:b.photo;if(bg)need.add(bg);
    const originals=new Map();for(const id of need)originals.set(id,await loadOriginal(id));
    const c=canvas(W*k,H*k);setExporting(originals);
    try{drawSlide(c.getContext('2d'),n,c.width,s)}finally{setExporting(null)}
    const out=await toBlob(c,format==='png'?'image/png':'image/jpeg',1);c.width=c.height=1;return out;   // quality 1: no visible compression
  });
  queue=job.catch(()=>{});return job;
}
export const asDataURL=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(b)});
const script=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('The zip helper could not load. Check your connection, or save slides one at a time.'));document.head.append(s)});
export async function zipSlides(format,size,onStep){
  if(!window.JSZip)await script('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');
  const z=new JSZip(),scale=scaleFor(size),n=get().slides;for(let i=1;i<=n;i++){onStep?.(i,n);z.file(`slide-${String(i).padStart(2,'0')}.${format==='png'?'png':'jpg'}`,await slideBlob(i,{format,scale}))}
  return z.generateAsync({type:'blob'});
}
/* Inside Claude the page asks to save through Claude. Everywhere else it is a normal download. */
export async function saveFile(filename,data){
  if(window.claude?.use){const d=await window.claude.use('downloads');if(!d)throw new Error('Saving files is not available in this view.');
    try{await d.save({filename,data})}catch(e){throw new Error(e.code==='declined'?'Save cancelled.':e.message||'The file could not be saved.')}return}
  const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),20000);
}
