/* registry.js: the tool system. A tool is a name, a description, a JSON schema and a function.
   Buttons, drags and agents all go through call(), so anything a person can do an agent can do. */
import {begin,finish,recentCalls} from './activity.js';
import {setGroup} from './store.js';
const tools=new Map();
let labeller=e=>e.id;
export const setLabeller=fn=>labeller=fn;

export function defineTool(name,description,properties,run,{required=[],readOnly=false}={}){
  if(tools.has(name))throw new Error(`Tool "${name}" already exists`);
  tools.set(name,{name,description,readOnly,input_schema:{type:'object',properties,required,additionalProperties:false},run});
}
function check(t,args){
  const S=t.input_schema;
  for(const r of S.required)if(args[r]===undefined)throw new Error(`${t.name}: "${r}" is required`);
  for(const [k,v] of Object.entries(args)){
    if(v===undefined)continue;
    const p=S.properties[k];if(!p)throw new Error(`${t.name}: unknown input "${k}". Allowed: ${Object.keys(S.properties).join(', ')||'none'}`);
    const types=[].concat(p.type||[]),is=v===null?'null':Array.isArray(v)?'array':typeof v;
    if(types.length&&!types.includes(is)&&!(is==='number'&&types.includes('integer')&&Number.isInteger(v)))throw new Error(`${t.name}: "${k}" should be ${types.join(' or ')}, got ${is}`);
    if(is==='number'&&!Number.isFinite(v))throw new Error(`${t.name}: "${k}" must be a finite number`);
    if(p.enum&&v!==null&&!p.enum.includes(v))throw new Error(`${t.name}: "${k}" must be one of ${p.enum.join(', ')}`);
    if(is==='number'&&(v<p.minimum||v>p.maximum))throw new Error(`${t.name}: "${k}" must be from ${p.minimum??'any'} to ${p.maximum??'any'}`);
    if(p.pattern&&is==='string'&&!new RegExp(p.pattern).test(v))throw new Error(`${t.name}: "${k}" has the wrong format`);
  }
}
/* Run a tool, and log it. Throws on bad input.
   opts.tx groups many calls into one undo step; opts.source says who asked: 'you' or 'agent'. */
export function call(name,args={},opts={}){
  const entry=begin(name,args,opts.source||'you',labeller);
  let out;
  try{const t=tools.get(name);if(!t)throw new Error(`No tool called "${name}"`);check(t,args);if(opts.group)setGroup(opts.group);try{out=t.run(args,opts)}finally{setGroup(null)}}
  catch(e){finish(entry,false,e.message);throw e}
  if(out?.then)return out.then(r=>{finish(entry,true,r);return r},e=>{finish(entry,false,e.message);throw e});
  if(out?.done!==false)finish(entry,true,out,opts.tx);   // an undo with nothing to undo is not activity
  return out;
}
/* Agent-friendly version: always resolves, never throws. */
export async function execute(name,args={},source='agent',group){try{return{ok:true,result:(await call(name,args,{source,group}))??null}}catch(e){return{ok:false,error:e.message}}}
export const list=()=>[...tools.values()].map(({name,description,input_schema,readOnly})=>({name,description,input_schema,readOnly}));
/* Ready to pass as the "tools" array of a model API request. */
export const schemas=()=>list().map(({name,description,input_schema})=>({name,description,input_schema}));
export const history=recentCalls;
