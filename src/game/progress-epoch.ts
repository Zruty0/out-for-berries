import type { Store } from './storage';
/** Authorized clean start. Old tabs write the old namespace and cannot resurrect progress here. */
export const DATA_PREFIX='out-for-berries:progress:v2:';
export interface BrowserStore extends Store { readonly length:number;key(index:number):string|null }
export function initializeProgress(raw:BrowserStore|null):{store:Store;sessionOnly:boolean;warning:string}{
 try{
  if(!raw)throw Error('Storage unavailable');
  const obsolete:string[]=[];
  for(let i=0;i<raw.length;i++){const k=raw.key(i);if(k?.startsWith('out-for-berries:')&&!k.startsWith(DATA_PREFIX))obsolete.push(k);}
  for(const k of obsolete)raw.removeItem(k);
  // A read-only/blocked store must not expose old progress or prevent this session from playing.
  raw.setItem(DATA_PREFIX+'ready','1');
  return {store:raw,sessionOnly:false,warning:''};
 }catch{
  const data=new Map<string,string>();
  return {store:{getItem:k=>data.get(k)??null,setItem:(k,v)=>{data.set(k,v);},removeItem:k=>{data.delete(k);}},sessionOnly:true,warning:'Saving is unavailable. Progress lasts only while this tab stays open.'};
 }
}
