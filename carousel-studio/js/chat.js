/* chat.js: the AI panel on the right. */
import {get,subscribe,beforeLast,beforeUndo} from './store.js';
import {PROVIDERS,ask,bestModel,inClaude,isKept,keyFor,models,pref,setKey,setPref} from './ai.js';
import {note as logNote,sentence,finish} from './activity.js';
import {btn,ibtn,run} from './ui.js';
import {goTo} from './stage.js';
import {$,h,icon,attempt} from './dom.js';

const hosted=inClaude();let provider=hosted?'hosted':pref('provider','claude'),list=[],model=null,working=null,setup=false,turn=0;
const history=[],log=h('div',{id:'chatlog',role:'log','aria-label':'Conversation'}),box=h('textarea',{id:'chatbox',rows:2,placeholder:'Tell me about a film, a trip, an idea…','aria-label':'Message to the AI'});
const send=btn('up','Send',()=>working?working.abort():go(),{id:'chatsend',class:'primary'}),body=h('div',{id:'chatbody'}),who=h('small',{});
const IDEAS=['I just watched Doomsday and my head is spinning','A weekend in Goa with friends','5 things I learned this year','Turn my photos into a story'];
const linked=()=>provider==='hosted'||!!keyFor(provider)&&!!model;

function bubble(role,text){const p=h('div',{class:'msg '+role},text);log.append(p);down();return p}
const down=()=>{body.scrollTop=body.scrollHeight};
function welcome(){log.replaceChildren(h('div',{class:'hello'},h('p',{},'Tell me what happened, what you watched, or what you want to say. I’ll design the slides.'),h('div',{class:'ideas'},IDEAS.map(t=>btn(null,t,()=>{box.value=t;go()})))))}
function paint(){
  who.textContent=provider==='hosted'?'Uses your Claude account':model?model.name:'Not connected';
  if(setup||!linked()){body.replaceChildren(settings());$('chatfoot').hidden=true}else{body.replaceChildren(log);$('chatfoot').hidden=false;if(!log.children.length)welcome();down()}
}

/* ---------- connect ---------- */
function settings(){
  const out=[],problem=h('p',{class:'problem',role:'alert',hidden:true});
  if(hosted)out.push(h('h3',{},'Connection'),h('p',{},'Inside Claude, the chat uses your own Claude account. You don’t need a key, and Claude asks you first.'),h('p',{class:'note'},'Claude and OpenAI keys work when the app runs on your own site, such as GitHub Pages. Claude blocks outside connections from this page.'));
  else{
    const P=PROVIDERS[provider],key=h('input',{type:'password',id:'aikey',autocomplete:'off',spellcheck:'false',placeholder:keyFor(provider)?'Saved. Paste a new key to replace it':P.hint,'aria-label':P.maker+' API key'}),keep=h('input',{type:'checkbox',id:'aikeep',checked:isKept(provider)}),go=btn(null,'Connect',()=>connect(),{class:'primary'});
    async function connect(){const v=key.value.trim(),old=keyFor(provider);if(!v&&!old){problem.textContent='Paste a key first.';problem.hidden=false;return}
      go.disabled=true;go.textContent='Checking the key';problem.hidden=true;setKey(provider,v||old,keep.checked);
      try{await loadModels();setup=false;paint();box.focus()}catch(e){if(v)setKey(provider,old,keep.checked);problem.textContent=e.message;problem.hidden=false}finally{go.disabled=false;go.textContent='Connect'}}
    key.addEventListener('keydown',e=>{if(e.key==='Enter')connect()});
    out.push(h('h3',{},'Connect an AI'),h('div',{class:'chips',role:'group','aria-label':'Service'},Object.entries(PROVIDERS).map(([id,p])=>btn(null,p.name,()=>{provider=id;setPref('provider',id);list=[];model=null;if(keyFor(id))loadModels().then(paint,paint);paint()},{'aria-pressed':String(id===provider)}))),
      h('label',{class:'field',for:'aikey'},P.maker+' API key'),key,h('label',{class:'tick'},keep,h('span',{},'Remember on this device',h('small',{},'Leave off on a shared computer. Otherwise the key is forgotten when you close the tab.'))),h('div',{class:'row'},go,keyFor(provider)&&btn('trash','Forget key',()=>{setKey(provider,'',false);model=null;list=[];paint()})),problem,
      h('p',{class:'note'},h('a',{href:P.where,target:'_blank',rel:'noopener'},`Get a key from ${P.maker}`),`. ${P.maker} charges your account for use. ${provider==='openai'?'A ChatGPT or Codex subscription is not a key; you need one from the API site.':'A Claude subscription is not a key; you need one from the API site.'}`),h('p',{class:'note'},`Your key goes straight from this browser to ${P.maker}. It is never put in project files or the activity log.`));
    if(list.length)out.push(h('label',{class:'field',for:'aimodel'},'Model'),(()=>{const s=h('select',{id:'aimodel',onchange:()=>{model=list.find(m=>m.id===s.value);setPref('model-'+provider,model.id);who.textContent=model.name}},list.map(m=>h('option',{value:m.id},m.name)));s.value=model?.id;return s})());
  }
  const tick=(id,name,about,d)=>h('label',{class:'tick'},h('input',{type:'checkbox',id:'ai-'+id,checked:pref(id,d)==='1',onchange:e=>setPref(id,e.target.checked?'1':'0')}),h('span',{},name,h('small',{},about)));
  out.push(h('h3',{},'What it may do'),tick('eyes','See my photos and slides','Helps it match your pictures. Sends them to the AI company.','0'),tick('search','Search the web','For new films, places and events. Slower, and may cost a little more.',hosted?'0':'1'));
  if(linked())out.push(h('div',{class:'row'},btn(null,'Back to the chat',()=>{setup=false;paint()},{class:'primary'})));
  return h('div',{class:'aiset'},out);
}
async function loadModels(){list=await models(provider);if(!list.length)throw new Error('This key has no models that can do this.');model=list.find(m=>m.id===pref('model-'+provider,''))||bestModel(provider,list)}

/* ---------- a turn ---------- */
async function go(){
  const text=box.value.trim();if(!text||working)return;box.value='';log.querySelector('.hello')?.remove();bubble('you',text);
  const steps=h('ul',{class:'steps'}),status=h('p',{class:'status',role:'status'},'Thinking'),holder=h('div',{class:'msg ai'},steps,status);log.append(holder);down();
  const ctl=working=new AbortController(),group='ai'+Date.now()+(++turn),before=JSON.stringify(get());send.replaceChildren(icon('x'),'Stop');box.disabled=true;let words='',changed=false;
  finish({name:'ai_request',args:{text},source:'you'},true);
  const on={group,text:t=>{words=t;status.textContent=plain(t);status.classList.add('said');down()},note:t=>{steps.append(h('li',{},t));down()},
    step:(name,ok,args,r)=>{const t=name==='search'?`Searched the web${args.q?` for “${args.q}”`:''}`:name.startsWith('Checked')?name:sentence({name,ok,args:args||{},result:r?.result,on:args?.id});steps.append(h('li',{class:ok?'':'bad'},t));if(ok&&!/^(get_|list_|search|Checked)/.test(name)){changed=true;if(name==='create_design')goTo(1)}if(!words)status.textContent='Working';down()}};
  try{
    const r=await ask({provider,model,history:history.slice(-12),text,eyes:pref('eyes','0')==='1',search:pref('search',hosted?'0':'1')==='1',signal:ctl.signal,on});words=r.text||words||'Done.';status.textContent=plain(words);
    history.push({role:'user',text},{role:'assistant',text:words});
    const seen=new Set(),links=r.sources.filter(s=>/^https:\/\//.test(s.url)&&!seen.has(s.url)&&seen.add(s.url)).slice(0,4);if(links.length)holder.append(h('p',{class:'sources'},'Sources: ',links.map((s,i)=>[i?', ':'',h('a',{href:s.url,target:'_blank',rel:'noopener'},s.title.slice(0,60))]).flat()));
  }catch(e){const stop=e.name==='AbortError';status.className='status'+(stop?'':' problem');status.textContent=stop?'Stopped.':e.message;if(!stop)logNote('ai_error',false,e.message);history.push({role:'user',text},{role:'assistant',text:stop?'(stopped by the person)':'(this did not finish)'});if(!stop){box.value=text;holder.append(btn('sliders','AI settings',()=>{setup=true;paint()}))}}
  finally{
    working=null;send.replaceChildren(icon('up'),'Send');box.disabled=false;status.classList.add('said');
    if(changed&&JSON.stringify(get())!==before)holder.append(undoButton(before));
    down();if(document.body.classList.contains('chat')&&matchMedia('(pointer:fine)').matches)box.focus();
  }
}
/* Undo steps back one change at a time, so this only works while the answer's own change is the latest one. */
function undoButton(before){
  const after=JSON.stringify(get()),u=btn('undo','',()=>run('undo'));let undone=false;
  const show=()=>{
    const latest=beforeLast()===before&&JSON.stringify(get())===after;undone=!latest&&(undone||beforeUndo()===after);
    u.disabled=!latest;u.lastChild.textContent=latest?'Undo these changes':undone?'Undone':'Changed since then';u.title=latest||undone?'':'To go back further, use Undo in the top bar';
  };
  const stop=subscribe(what=>{if(!log.contains(u))stop();else if(what==='state')show()});
  show();return u;
}
const plain=t=>t.replace(/\*\*(.+?)\*\*/g,'$1').replace(/^#+\s*/gm,'').replace(/^[-*]\s+/gm,'• ');
box.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();go()}});

/* ---------- open and close ---------- */
export function toggleChat(open=!document.body.classList.contains('chat')){document.body.classList.toggle('chat',open);$('aibtn').setAttribute('aria-pressed',String(open));setPref('open',open?'1':'0');if(open){paint();if(linked()&&matchMedia('(pointer:fine)').matches)box.focus()}}
$('chat').append(h('header',{},h('h2',{},'AI designer'),who,ibtn('plus','New chat',()=>{if(working)return;history.length=0;log.replaceChildren();setup=false;paint()}),ibtn('sliders','AI settings',()=>{setup=!setup;paint()}),ibtn('x','Close',()=>toggleChat(false))),body,h('div',{id:'chatfoot'},box,send));
if(!hosted&&keyFor(provider))loadModels().catch(()=>{}).then(()=>{if(document.body.classList.contains('chat'))paint()});
$('actions').querySelector('.primary').before(btn('spark',h('span',{},'AI'),()=>toggleChat(),{id:'aibtn','aria-pressed':'false','aria-label':'AI designer'}));
if(pref('open','0')==='1'&&!matchMedia('(max-width:899px)').matches)toggleChat(true);
