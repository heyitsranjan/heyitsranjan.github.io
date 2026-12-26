/* render.js: draws the project. Used by the stage, thumbnails and export alike. */
import {W,H,get} from './store.js';
import {drawFrame,drawDeco,fontStr} from './art.js';
import {drawCover} from './images.js';

const meter=document.createElement('canvas').getContext('2d');
export function textLines(e){
  meter.font=fontStr(e.size,e.font);const out=[];
  for(const para of String(e.text||' ').split('\n')){let line='';
    for(const word of para.split(' ')){const t=line?line+' '+word:word;if(line&&meter.measureText(t).width>e.w){out.push(line);line=word}else line=t}
    out.push(line)}
  return out;
}
export const LEAD=1.12;
export const fitText=e=>{if(e.type==='text')e.h=Math.round(textLines(e).length*e.size*LEAD);return e};
export const textWidth=(t,size,font)=>{meter.font=fontStr(size,font);return Math.max(...t.split('\n').map(l=>meter.measureText(l).width))};

export function drawElement(g,e,pal){
  g.save();g.translate(e.x+e.w/2,e.y+e.h/2);g.rotate((e.r||0)*Math.PI/180);g.globalAlpha*=e.opacity??1;
  if(e.type==='photo')drawFrame(g,e,pal);
  else if(e.type==='deco')drawDeco(g,e,pal);
  else{g.fillStyle=e.color||pal[1];g.font=fontStr(e.size,e.font);g.textBaseline='middle';g.textAlign=e.align||'left';
    const x=e.align==='center'?0:e.align==='right'?e.w/2:-e.w/2;
    textLines(e).forEach((l,i)=>g.fillText(l,x,-e.h/2+e.size*LEAD*(i+.52)))}
  g.restore();
}
/* Draw everything between x0 and x1 (carousel pixels). The caller sets the transform. */
export function drawRange(g,x0,x1,s=get()){
  const pal=[s.background.color||s.palette[0],s.palette[1],s.palette[2]],b=s.background;
  g.fillStyle=pal[0];g.fillRect(x0,0,x1-x0,H);
  if(b.mode==='each'){for(let i=Math.floor(x0/W);i<Math.min(s.slides,x1/W);i++)if(b.each[i])drawCover(g,b.each[i],i*W,0,W,H,{},[x0,x1])}
  else if(b.photo)drawCover(g,b.photo,0,0,s.slides*W,H,{},[x0,x1]);
  for(const e of s.els){if(e.hidden)continue;const m=(Math.hypot(e.w,e.h)-e.w)/2+80;if(e.x-m<x1&&e.x+e.w+m>x0)drawElement(g,e,pal)}
}
export function drawSlide(g,i,width,s=get()){const k=width/W;g.save();g.beginPath();g.rect(0,0,width,H*k);g.clip();g.scale(k,k);g.translate(-(i-1)*W,0);drawRange(g,(i-1)*W,i*W,s);g.restore()}
