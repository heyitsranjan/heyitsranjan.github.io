/* planner.js: asks how many slides to use, with a live preview. Used after an upload, and any time later. */
import {W,H,MAX_SLIDES,get,slideOf} from './store.js';
import {call} from './registry.js';
import {LOOKS,lookName,placeOn,respread,ownFrames,suggestSlides} from './layout.js';
import {CUSTOM} from './art.js';
import {drawSlide} from './render.js';
import {dialog,btn,ibtn,small} from './ui.js';
import {goTo} from './stage.js';
import {$,h,toast,attempt,setPlanner} from './dom.js';

let lastLook='mixed';
const plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;

/* The shared window. draft(n, look, seed, choice) returns a trial copy of the project to preview. */
function planner({title,lead,total,start,least=1,most=MAX_SLIDES,options,draft,button,done,note}){
  let n=Math.max(least,Math.min(most,start)),seed=Math.random()*2**31|0,wait,choice=options?.[0].id;
  const big=h('strong',{}),range=h('input',{type:'range',id:'slidecount',min:least,max:most,step:1,'aria-label':'Number of slides',oninput:()=>set(+range.value)}),quick=h('div',{class:'chips',role:'group','aria-label':'Quick choices'}),view=h('div',{class:'plan','aria-hidden':'true'}),info=h('p',{class:'note',role:'status'}),
    look=h('select',{id:'planlook','aria-label':'Style',onchange:()=>{lastLook=look.value;show()}},Object.keys(LOOKS).filter(l=>l!=='mine'||CUSTOM.size).map(l=>h('option',{value:l},lookName(l)))),go=btn(null,'',()=>attempt(()=>{const r=done(n,look.value,seed,choice);$('dialog').close();return r}),{class:'primary',id:'placeit'}),style=h('div',{class:'row'},h('label',{class:'swatch',for:'planlook'},'Style'),look,btn('shuffle','Another layout',()=>{seed=Math.random()*2**31|0;show()}));
  look.value=lastLook;
  const minus=ibtn('minus','One slide fewer',()=>set(n-1)),plus=ibtn('plus','One slide more',()=>set(n+1));
  function set(v){n=Math.max(least,Math.min(most,v));show()}
  function limits(){const o=options?.find(o=>o.id===choice);if(o?.most)most=o.most;if(o?.least)least=o.least;range.min=least;range.max=most;n=Math.max(least,Math.min(most,o?.start??n))}
  function show(){
    big.textContent=n;range.value=n;minus.disabled=n<=least;plus.disabled=n>=most;const free=choice==='same';style.hidden=free;
    const count=options?.find(o=>o.id===choice)?.total??total;
    quick.hidden=free||!count;quick.replaceChildren(...[1,2,3,4].map(k=>[k,Math.max(least,Math.ceil(count/k))]).filter(([k,v],i,a)=>v<=most&&a.findIndex(x=>x[1]===v)===i).map(([k,v])=>btn(null,`${k} per slide`,()=>set(v),{'aria-pressed':String(v===n)})));
    info.textContent=note(n,choice);go.textContent=button(n,choice);
    clearTimeout(wait);wait=setTimeout(()=>{try{const s=draft(n,look.value,seed,choice),from=choice==='keep'?get().slides:0;view.replaceChildren(...Array.from({length:s.slides-from},(_,i)=>small(92,115,g=>drawSlide(g,from+i+1,92,s))))}catch(e){info.textContent=e.message}},60);
  }
  dialog(title,h('p',{},lead),options&&h('div',{class:'pickone',role:'radiogroup'},options.map(o=>h('label',{},h('input',{type:'radio',name:'planmode',value:o.id,checked:o.id===choice,onchange:()=>{choice=o.id;limits();show()}}),h('span',{},o.name,h('small',{},o.about))))),
    h('div',{class:'stepper'},minus,big,plus,range),quick,style,view,info,h('div',{class:'row foot'},go));
  limits();show();setTimeout(()=>go.focus({preventScroll:true}));
}
const copy=()=>structuredClone(get());
const spreadNote=(count,n)=>n>count?`${plural(n-count,'slide')} will have no photo, ready for text or stickers.`:count%n?`${Math.floor(count/n)} or ${Math.ceil(count/n)} photos on each slide.`:`${plural(count/n,'photo')} on each slide.`;

/* After an upload. */
export async function planPhotos(ids,tx){
  const s=get(),own=ownFrames(s).length,room=MAX_SLIDES-s.slides;
  const place=(a)=>{const r=call('place_photos',{photos:ids,...a},{tx});toast(`${plural(ids.length,'photo')} placed. ${plural(r.slides,'slide')} now.`);if(a.keep)goTo(r.slides-a.slides+1);else goTo(1)};
  if(ids.length===1&&own){const {added}=await import('./ui.js');const {ui}=await import('./store.js');added(call('add_frame',{photo:ids[0],slide:ui.slide},{tx}));return toast(`Photo added to slide ${ui.slide}`)}
  if(ids.length===1&&!own)return place({});
  let finished=false;
  planner({title:'How many slides?',lead:own?`You added ${plural(ids.length,'photo')}. You already have ${own} on ${plural(s.slides,'slide')}.`:`You added ${plural(ids.length,'photo')}. Choose how many slides to spread them over. You can change this any time.`,total:ids.length,start:suggestSlides(ids.length),
    options:own?[...(room>0?[{id:'keep',name:'Keep my slides',about:'New photos go on new slides at the end',most:room,least:1,start:Math.min(room,suggestSlides(ids.length)),total:ids.length}]:[]),{id:'all',name:'Rearrange everything',about:'Old and new photos are spread out together',most:MAX_SLIDES,least:1,start:suggestSlides(own+ids.length),total:own+ids.length}]:undefined,
    draft:(n,look,seed,c)=>{const t=copy();placeOn(t,ids,{slides:n,look,seed,keep:c==='keep'});return t},
    note:(n,c)=>c==='keep'?`${spreadNote(ids.length,n)} ${s.slides+n} slides in total.`:spreadNote(ids.length+(own||0),n),button:(n,c)=>c==='keep'?`Add ${plural(n,'slide')}`:`Make ${plural(n,'slide')}`,
    done:(n,look,seed,c)=>{finished=true;place({slides:n,look,seed,...(c==='keep'&&{keep:true})})}});
  $('dialog').addEventListener('close',()=>{if(!finished)toast('Your photos are in the Photos panel. Place them when you are ready.')},{once:true});
}
setPlanner(planPhotos);

/* Any time later. */
export function changeSlides(){
  const s=get(),photos=s.els.filter(e=>e.type==='photo'&&!e.hidden).length,lost=n=>s.els.filter(e=>slideOf(e)>n).length;
  planner({title:'Change slides',lead:`You have ${plural(s.slides,'slide')} and ${plural(photos,'photo')}.`,total:photos,start:s.slides,
    options:[...(photos?[{id:'spread',name:'Spread my photos again',about:'Shares every photo over the new number of slides. Nothing is deleted'}]:[]),{id:'same',name:'Keep my layout',about:'Only adds empty slides at the end, or removes the last ones'}],
    draft:(n,look,seed,c)=>{const t=copy();if(c==='same'){t.slides=n;t.els=t.els.filter(e=>slideOf(e)<=n)}else respread(t,{slides:n,look,seed});return t},
    note:(n,c)=>c==='same'?n<s.slides&&lost(n)?`${plural(lost(n),'item')} on the removed slides will be deleted. Undo brings them back.`:n>s.slides?`${plural(n-s.slides,'empty slide')} will be added at the end.`:n===s.slides?'This is what you have now.':'The removed slides are empty.':spreadNote(photos,n),
    button:n=>`Use ${plural(n,'slide')}`,
    done:(n,look,seed,c)=>{if(c==='same')call('set_slide_count',{count:n});else call('spread_photos',{slides:n,look,seed});goTo(1);toast(`${plural(n,'slide')} now. Undo brings the old ones back.`)}});
}
