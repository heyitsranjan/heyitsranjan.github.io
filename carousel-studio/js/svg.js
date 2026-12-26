/* svg.js: turns an SVG into pack blocks. The file is only ever parsed as inert XML and read, never put in the page.
   Plain shapes become sharp, recolourable blocks. Anything fancier (gradients, masks, filters) is kept exactly
   as drawn, as a picture. Names that matter: "photo" is the photo window, "accent", "ink" and "background" follow the project. */
import {FONTS} from './art.js';
import {textWidth} from './render.js';
import {canvas} from './images.js';

const SHAPES=['path','rect','circle','ellipse','line','polyline','polygon'],SKIP=['defs','title','desc','metadata','style','script','symbol','clippath','mask','lineargradient','radialgradient','filter','pattern','marker','namedview'];
const I=[1,0,0,1,0,0],mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
const nums=s=>(String(s||'').match(/[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi)||[]).map(Number);
const r=v=>Math.round(v*1000)/1000;
function matrix(s){
  let m=I;for(const [,f,a] of String(s||'').matchAll(/(\w+)\s*\(([^)]*)\)/g)){const n=nums(a),q=v=>v*Math.PI/180;
    const t={matrix:()=>n.length===6?n:I,translate:()=>[1,0,0,1,n[0]||0,n[1]||0],scale:()=>[n[0]??1,0,0,n[1]??n[0]??1,0,0],rotate:()=>{const c=Math.cos(q(n[0]||0)),k=Math.sin(q(n[0]||0)),x=n[1]||0,y=n[2]||0;return mul(mul([1,0,0,1,x,y],[c,k,-k,c,0,0]),[1,0,0,1,-x,-y])},skewX:()=>[1,0,Math.tan(q(n[0]||0)),1,0,0],skewY:()=>[1,Math.tan(q(n[0]||0)),0,1,0,0]}[f];if(t)m=mul(m,t())}
  return m;
}
const probe=canvas(1,1).getContext('2d');
function colour(v){
  v=String(v).trim();if(v==='none'||v==='transparent')return'none';if(/^currentcolor$/i.test(v))return'accent';if(/^(accent|ink|background)$/i.test(v))return v.toLowerCase();if(/url\(/i.test(v))return null;
  probe.fillStyle='#010203';probe.fillStyle=v;const c=probe.fillStyle;if(c==='#010203'&&!/^#010203$/i.test(v))return'#000000';
  if(c[0]==='#')return c;const n=nums(c);return'#'+[n[0],n[1],n[2],Math.round((n[3]??1)*255)].map(x=>Math.round(x).toString(16).padStart(2,'0')).join('');
}
const num=(e,k,d=0)=>{const v=parseFloat(e.getAttribute(k));return Number.isFinite(v)?v:d};
function outline(e){
  const t=e.localName;
  if(t==='path')return e.getAttribute('d')||'';
  if(t==='rect'){const x=num(e,'x'),y=num(e,'y'),w=num(e,'width'),h=num(e,'height');let a=num(e,'rx',num(e,'ry')),b=num(e,'ry',a);a=Math.min(a,w/2);b=Math.min(b,h/2);if(w<=0||h<=0)return'';return a&&b?`M${x+a} ${y}H${x+w-a}A${a} ${b} 0 0 1 ${x+w} ${y+b}V${y+h-b}A${a} ${b} 0 0 1 ${x+w-a} ${y+h}H${x+a}A${a} ${b} 0 0 1 ${x} ${y+h-b}V${y+b}A${a} ${b} 0 0 1 ${x+a} ${y}Z`:`M${x} ${y}H${x+w}V${y+h}H${x}Z`}
  if(t==='circle'||t==='ellipse'){const x=num(e,'cx'),y=num(e,'cy'),a=t==='circle'?num(e,'r'):num(e,'rx'),b=t==='circle'?a:num(e,'ry');return a>0&&b>0?`M${x-a} ${y}A${a} ${b} 0 1 0 ${x+a} ${y}A${a} ${b} 0 1 0 ${x-a} ${y}Z`:''}
  if(t==='line')return`M${num(e,'x1')} ${num(e,'y1')}L${num(e,'x2')} ${num(e,'y2')}`;
  const n=nums(e.getAttribute('points'));let d='';for(let i=0;i+1<n.length;i+=2)d+=(i?'L':'M')+n[i]+' '+n[i+1];return d&&t==='polygon'?d+'Z':d;
}
const names=e=>[e.id,e.getAttribute('class'),e.getAttribute('data-name'),e.getAttribute('inkscape:label'),e.getAttribute('serif:id')].filter(Boolean).join(' ').toLowerCase();
const isPhoto=e=>[e.id,e.getAttribute('data-name'),e.getAttribute('inkscape:label'),e.getAttribute('serif:id')].some(n=>n&&/^photo([\s_-]?\d+)?$/i.test(n.trim()));
const role=e=>names(e).split(/[\s_-]+/).find(w=>['accent','ink','background'].includes(w));

/* as: 'frame', 'element' or undefined to decide from the file. Returns one pack drawing. */
export async function fromSVG(text,{name,as}={}){
  if(typeof text!=='string'||text.length>3e6)throw new Error('That SVG is too big. The limit is 3 MB.');
  text=text.slice(Math.max(0,text.search(/<svg[\s>]/i))).replace(/&nbsp;/g,' ');if(!/^<svg/i.test(text))throw new Error('This is not an SVG file.');
  if(!/^<svg[^>]*\sxmlns=/i.test(text))text=text.replace(/^<svg/i,'<svg xmlns="http://www.w3.org/2000/svg"');
  for(const [,p] of text.matchAll(/[\s<](inkscape|sodipodi|serif|xlink|sketch|figma|i|a|x|graph):/g))if(!text.includes('xmlns:'+p))text=text.replace(/^<svg/i,`<svg xmlns:${p}="urn:${p}"`);
  const doc=new DOMParser().parseFromString(text,'image/svg+xml'),root=doc.documentElement;
  if(doc.querySelector('parsererror')||root.localName!=='svg')throw new Error('This SVG is damaged and could not be read.');
  const vb=nums(root.getAttribute('viewBox')),W=vb.length===4&&vb[2]>0?vb[2]:num(root,'width',300),H=vb.length===4&&vb[3]>0?vb[3]:num(root,'height',W),ox=vb.length===4?vb[0]:0,oy=vb.length===4?vb[1]:0;
  if(!(W>0&&H>0))throw new Error('This SVG has no size.');
  const z=600/Math.max(W,H),width=Math.max(10,Math.round(W*z)),height=Math.max(10,Math.round(H*z)),base=[z,0,0,z,-ox*z,-oy*z];   // one common scale, so sizes behave the same
  const rules={};for(const st of doc.querySelectorAll('style'))for(const [,sel,body] of st.textContent.replace(/\/\*[^]*?\*\//g,'').matchAll(/([^{}]+)\{([^{}]*)\}/g))for(const q of sel.split(','))if(/^\s*[.#]?[\w-]+\s*$/.test(q))(rules[q.trim()]||=[]).push(body);
  const decl=(o,css)=>{for(const p of String(css||'').split(';')){const i=p.indexOf(':');if(i>0)o[p.slice(0,i).trim().toLowerCase()]=p.slice(i+1).replace('!important','').trim()}};
  const KEYS=['fill','stroke','stroke-width','stroke-dasharray','stroke-linecap','fill-rule','font-size','font-family','font-weight','text-anchor','opacity','fill-opacity','stroke-opacity','display','visibility','filter','mask','clip-path','mix-blend-mode'];
  const own=e=>{const o={};for(const k of KEYS){const v=e.getAttribute(k);if(v!==null)o[k]=v}for(const s of[e.localName,...(e.getAttribute('class')||'').split(/\s+/).filter(Boolean).map(c=>'.'+c),'#'+e.id])if(Object.hasOwn(rules,s))rules[s].forEach(b=>decl(o,b));decl(o,e.getAttribute('style'));return o};
  const out=[],texts=[],marks=[];let simple=true,photos=0,firstText=true;
  const hex8=(c,a)=>c&&c[0]==='#'&&a<1?c.slice(0,7)+Math.round((c.length===9?parseInt(c.slice(7),16)/255:1)*a*255).toString(16).padStart(2,'0'):c;
  (function walk(e,m,st,op,rl){
    for(const c of e.children){
      const t=c.localName,o=own(c);if(SKIP.includes(t.toLowerCase())||o.display==='none')continue;
      const s={...st,...o},M=mul(m,matrix(c.getAttribute('transform'))),a=op*(o.opacity===undefined?1:Math.max(0,Math.min(1,parseFloat(o.opacity)*(/%/.test(o.opacity)?.01:1)||0))),R=role(c)||rl;
      if(o.filter&&o.filter!=='none'||o.mask&&o.mask!=='none'||o['clip-path']&&o['clip-path']!=='none'||o['mix-blend-mode']&&o['mix-blend-mode']!=='normal')if(!isPhoto(c))simple=false;
      const scale=Math.sqrt(Math.abs(M[0]*M[3]-M[1]*M[2]))||1,mt=M.map(r);
      if(isPhoto(c)){
        const shape=SHAPES.includes(t)?c:c.querySelector(SHAPES.join(','));let MM=M;if(shape&&shape!==c){const up=[];for(let q=shape;q!==c;q=q.parentNode)up.unshift(matrix(q.getAttribute('transform')));MM=up.reduce(mul,M)}
        const d=shape?outline(shape):t==='image'||t==='use'?`M${num(c,'x')} ${num(c,'y')}h${num(c,'width')}v${num(c,'height')}h${-num(c,'width')}z`:'';
        if(d){const b={type:'photo',d,matrix:MM.map(r)},k=o.stroke&&colour(o.stroke);if(k&&k!=='none'){b.stroke=k;b.strokeWidth=r((parseFloat(s['stroke-width'])||1)*scale)}out.push(b);marks.push(c);photos++}continue}
      if(t==='g'||t==='a'||t==='svg'||t==='switch'){if(t==='svg')simple=false;walk(c,M,s,a,R);continue}
      if(s.visibility==='hidden')continue;
      if(t==='text'){
        const spans=[...c.children].filter(q=>q.localName==='tspan'&&(q.hasAttribute('x')||q.hasAttribute('y')||q.hasAttribute('dy'))),lines=spans.length?spans:[c];let ly=num(c,'y');
        for(const q of lines){const words=q.textContent.replace(/\s+/g,' ').trim();if(!words)continue;const qs={...s,...(q!==c?own(q):{})},size=(parseFloat(qs['font-size'])||16)*scale;
          const x=q.hasAttribute('x')?num(q,'x'):num(c,'x');ly=q.hasAttribute('y')?num(q,'y'):ly+(q!==c?num(q,'dy')*(/em/.test(q.getAttribute('dy')||'')?parseFloat(qs['font-size'])||16:1):0);
          const px=M[0]*x+M[2]*ly+M[4],py=M[1]*x+M[3]*ly+M[5],fam=(qs['font-family']||'').toLowerCase(),font=FONTS.find(f=>fam.includes(f.toLowerCase()))||'DM Sans',w=textWidth(words,size,font)*1.25+size*.4,an=qs['text-anchor'],align=an==='middle'?'center':an==='end'?'right':'left',ang=Math.atan2(M[1],M[0]);
          /* the block turns about its centre, so find where that centre lands */
          const cx=align==='left'?w/2:align==='right'?-w/2:0,cy=-size*.35,X=px+cx*Math.cos(ang)-cy*Math.sin(ang),Y=py+cx*Math.sin(ang)+cy*Math.cos(ang),f=colour(s.fill??'#000000')||'ink';
          texts.push({at:out.length,b:{type:'text',text:words.slice(0,300),font,size:r(size),align,x:r(X-w/2),y:r(Y-size*.65),w:r(w),h:r(size*1.3),fill:R||(f==='none'?'ink':f),...(Math.abs(ang)>.001&&{rotate:r(ang*180/Math.PI)}),...(a<1&&{opacity:r(a)}),...(firstText&&{editable:true})}});firstText=false}
        marks.push(c);continue}
      if(!SHAPES.includes(t)){simple=false;continue}
      const d=outline(c);if(!d)continue;
      let f=t==='line'?'none':colour(qf(s.fill,'#000000')),k=colour(qf(s.stroke,'none'));if(f===null||k===null){simple=false;continue}
      f=hex8(f,Math.min(1,parseFloat(s['fill-opacity']??1)));k=hex8(k,Math.min(1,parseFloat(s['stroke-opacity']??1)));if(R){if(f!=='none')f=R;else if(k!=='none')k=R}
      if(f==='none'&&k==='none')continue;
      const b={type:'path',d,matrix:mt,fill:f};if(k!=='none'){b.stroke=k;b.strokeWidth=r((parseFloat(s['stroke-width'])||1)*scale);const ds=nums(s['stroke-dasharray']);if(ds.some(v=>v>0)&&ds.length<=8)b.dash=ds.map(v=>r(v*scale));if(s['stroke-linecap']==='round')b.cap='round'}
      if(s['fill-rule']==='evenodd')b.evenodd=true;if(a<1)b.opacity=r(a);out.push(b);
    }
    function qf(v,d){return v===undefined||v==='inherit'?d:v}
  })(root,base,own(root),1,undefined);
  if(as==='element'&&photos){out.filter(b=>b.type==='photo').forEach(b=>out.splice(out.indexOf(b),1));photos=0}
  const def={name:(name||root.querySelector('title')?.textContent||(photos?'My frame':'My element')).replace(/\.svg$/i,'').trim().slice(0,60)||'My drawing',width,height,fixed:true};
  if(as==='frame'&&!photos)def.needsWindow=true;
  const bad=out.some(b=>b.d.length>20000||!/^\s*[Mm][\sMmLlHhVvCcSsQqTtAaZz0-9eE+\-.,]*$/.test(b.d)&&b.type==='path');
  if(simple&&!bad&&out.length+texts.length<=190&&!def.needsWindow){
    /* a one-colour drawing follows the project's accent, so the colour picker works on it */
    if(!photos){const used=new Set(out.flatMap(b=>[b.fill,b.stroke]).filter(c=>c&&c!=='none'));if(used.size===1&&[...used][0][0]==='#'&&!texts.length)out.forEach(b=>{if(b.fill!=='none')b.fill='accent';if(b.stroke)b.stroke='accent'})}
    let n=0;for(const t of texts)out.splice(t.at+n++,0,t.b);
    def.blocks=out;if(!out.length)throw new Error('There is nothing to draw in this SVG.');return def;
  }
  /* Keep the artwork exactly: draw what sits under the photo and what sits over it as two pictures. */
  const side=2000/Math.max(W,H),paint=async pick=>{
    const copy=root.cloneNode(true),all=[...root.querySelectorAll('*')],twins=[...copy.querySelectorAll('*')],cut=def.needsWindow?[]:marks,win=marks.find(isPhoto),drop=[];
    all.forEach((e,i)=>{const inDefs=e.closest('defs,symbol,clipPath,mask,style');if(cut.some(m=>m===e))drop.push(twins[i]);else if(!inDefs&&win&&pick&&![...e.children].length){const after=!!(win.compareDocumentPosition(e)&4);if(after!==(pick==='over'))drop.push(twins[i])}});
    twins.forEach(e=>{const t=e.localName.toLowerCase(),link=e.getAttribute('href')||e.getAttributeNS('http://www.w3.org/1999/xlink','href')||'';if(t==='script'||t==='foreignobject'||(t==='image'||t==='feimage')&&!/^data:image\//i.test(link))drop.push(e)});
    drop.forEach(e=>e.remove());copy.setAttribute('viewBox',`${ox} ${oy} ${W} ${H}`);copy.setAttribute('width',Math.round(W*side));copy.setAttribute('height',Math.round(H*side));
    const im=new Image();await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(new Error('This SVG could not be drawn. Try exporting it again, or save it as a PNG.'));im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(copy))});
    const c=canvas(W*side,H*side),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,c.width,c.height);return c};
  const blank=c=>!c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v);
  if(def.needsWindow){delete def.needsWindow;def.flat=await paint();return def}
  def.images={};def.blocks=[];const put=(k,c)=>{if(!blank(c)){def.images[k]=c.toDataURL('image/png');def.blocks.push({type:'image',image:k,inset:0})}};
  if(photos){put('under',await paint('under'));def.blocks.push(...out.filter(b=>b.type==='photo'));put('over',await paint('over'))}else put('art',await paint());
  def.blocks.push(...texts.map(t=>t.b));if(!def.blocks.length)throw new Error('There is nothing to draw in this SVG.');return def;
}
