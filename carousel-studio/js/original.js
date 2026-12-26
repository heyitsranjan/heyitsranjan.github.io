/* original.js: keeps an uploaded file as it is. The picture data is never re-compressed.
   JPEGs only lose hidden details such as GPS location, so shared project files do not give those away. */
const uploads=new Map();
export const offer=(url,file)=>uploads.set(url,file),withdraw=url=>uploads.delete(url);
export async function originalOf(src){
  let b=uploads.get(src)||null;
  if(!b&&typeof src==='string'&&src.startsWith('data:')){const i=src.indexOf(','),head=src.slice(5,i),raw=src.slice(i+1);const bin=/;base64/i.test(head)?atob(raw):decodeURIComponent(raw),u=new Uint8Array(bin.length);for(let k=0;k<bin.length;k++)u[k]=bin.charCodeAt(k);b=new Blob([u],{type:head.split(';')[0]})}
  if(!b&&/^https?:/.test(src))try{const r=await fetch(src);if(r.ok)b=await r.blob()}catch{}
  if(!b)return null;
  const h=new Uint8Array(await b.slice(0,12).arrayBuffer()),is=(...v)=>v.every((x,i)=>x===null||h[i]===x);
  if(is(0xff,0xd8))return withoutPrivate(b);
  if(is(0x89,0x50,0x4e,0x47))return new Blob([b],{type:'image/png'});
  if(is(0x52,0x49,0x46,0x46,null,null,null,null,0x57,0x45,0x42,0x50))return new Blob([b],{type:'image/webp'});
  return null;      // HEIC and others are converted once, so the project opens in every browser
}
async function withoutPrivate(blob){
  const a=new Uint8Array(await blob.arrayBuffer()),v=new DataView(a.buffer),keep=[];let p=2,turn=1;
  try{while(p+4<=a.length){
    if(a[p]!==0xff)throw 0;const m=a[p+1];if(m===0xff){p++;continue}if(m===0xda)break;if(m===0x01||m>=0xd0&&m<=0xd7){keep.push(a.subarray(p,p+2));p+=2;continue}
    const n=v.getUint16(p+2),end=p+2+n,tag=String.fromCharCode(...a.subarray(p+4,p+16));if(n<2||end>a.length)throw 0;
    if(m===0xe1&&tag.startsWith('Exif'))turn=orientation(v,p+10,end)||turn;
    else if(!(m===0xe1||m===0xed||m===0xfe||m===0xe2&&!tag.startsWith('ICC_PROFILE')))keep.push(a.subarray(p,end));
    p=end}
    if(a[p+1]!==0xda)throw 0;
  }catch{return new Blob([blob],{type:'image/jpeg'})}
  const o=turn>1?[new Uint8Array([0xff,0xe1,0,34,0x45,0x78,0x69,0x66,0,0,0x4d,0x4d,0,42,0,0,0,8,0,1,1,18,0,3,0,0,0,1,0,turn,0,0,0,0,0,0])]:[];
  /* a JFIF header, if there is one, has to stay first */
  const jfif=keep[0]?.[1]===0xe0?[keep.shift()]:[];
  return new Blob([a.subarray(0,2),...jfif,...o,...keep,a.subarray(p)],{type:'image/jpeg'});
}
function orientation(v,t,end){
  const le=v.getUint16(t)===0x4949,u16=o=>v.getUint16(o,le),d=t+v.getUint32(t+4,le);if(d+2>end)return 0;
  for(let i=0,n=u16(d);i<n&&d+14+i*12<=end;i++){const e=d+2+i*12;if(u16(e)===0x112){const o=u16(e+8);return o>=1&&o<=8?o:0}}return 0;
}
