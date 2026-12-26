/* main.js: start-up. Restores the last project, or opens a sample one. */
import * as S from './store.js';
import * as registry from './registry.js';
import './tools.js';
import {FONTS,fontStr} from './art.js';
import {fitText} from './render.js';
import {importPhoto,restorePhoto,sampleScene} from './images.js';
import {arrange} from './layout.js';
import {start,refreshArt} from './ui.js';
import {goTo} from './stage.js';
import './chat.js';
import {note} from './activity.js';
import {loadLibrary} from './packs.js';

/* What an agent uses: carousel.schemas(), carousel.execute(name, input) */
window.carousel={schemas:registry.schemas,list:registry.list,execute:registry.execute,call:(n,a,o)=>registry.call(n,a,{source:'agent',...o}),defineTool:registry.defineTool,history:registry.history};

async function restore(){
  const raw=await S.readProject();if(!raw)return false;
  try{const s=JSON.parse(raw);if(s.version!==2||!Array.isArray(s.els))return false;
    for(const p of s.photos)await restorePhoto(p.id);S.replaceState({...S.blank(),...s});S.prunePhotos();return true}catch{return false}
}
async function sample(){
  const s=S.blank(5);
  for(let i=0;i<7;i++){const id='sample_'+i,size=await importPhoto(id,sampleScene(i));s.photos.push({id,name:'Sample '+(i+1),sample:true,...size});s.els.push({id:S.newId(s,'el'),type:'photo',style:'plain',photo:id,adj:{},x:i*700,y:0,w:100,h:100,r:0,auto:true})}
  arrange(s,11,'mixed');S.replaceState(s);
}
addEventListener('error',e=>e.message&&note('app_error',false,e.message));
addEventListener('unhandledrejection',e=>note('app_error',false,e.reason?.message||String(e.reason)));
await loadLibrary();
if(!await restore())await sample();
note('app_open');
S.autosave();start();goTo(1);document.body.classList.add('ready');
const fonts=Promise.all(FONTS.map(f=>document.fonts.load(fontStr(40,f)))).catch(()=>{});
fonts.then(()=>{S.quiet(s=>s.els.forEach(e=>{if(e.type==='text'){const bottom=e.y+e.h;fitText(e);if(e.role==='title'&&e.auto)e.y=bottom-e.h}}));refreshArt()});
