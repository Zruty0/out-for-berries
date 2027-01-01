import {expect,it,vi} from 'vitest';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash,webcrypto} from 'node:crypto';
import {runInNewContext} from 'node:vm';
const template=readFileSync('tools/offline-worker.js','utf8'),root='https://example.test/out-for-berries/';
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
const inventory=[{path:'index.html',body:'<!doctype html>release A'},{path:'assets/game.js',body:'game()'},{path:'audio/crunch.wav',body:'supplied test fixture'},{path:'help/falcon.webp',body:'picture'}];
function harness(failure?:'http'|'mixed'|'network'){
 const buckets=new Map<string,Map<string,Response>>(),events=new Map<string,(event:unknown)=>void>();
 const caches={open:async(name:string)=>{if(!buckets.has(name))buckets.set(name,new Map());const data=buckets.get(name)!;return {put:async(url:string,response:Response)=>{data.set(url,response.clone());},match:async(url:string)=>data.get(url)?.clone()};},keys:async()=>[...buckets.keys()],delete:async(name:string)=>buckets.delete(name)};
 const network=vi.fn(async(request:Request)=>{
  const path=new URL(request.url).pathname.replace('/out-for-berries/',''),item=inventory.find(f=>f.path===path);
  if(path==='audio/crunch.wav'&&failure){if(failure==='network')throw Error('offline');return new Response('wrong',{status:failure==='http'?503:200});}
  return new Response(item?.body??'network');
 });
 const skipWaiting=vi.fn(),claim=vi.fn(),storage=vi.fn();
 runInNewContext(template.replace('__RELEASE__','"release-a"').replace('__FILES__',JSON.stringify(inventory.map(f=>({path:f.path,sha256:hash(f.body)})))),{self:{registration:{scope:root},addEventListener:(type:string,fn:(event:unknown)=>void)=>events.set(type,fn),skipWaiting,clients:{claim}},caches,crypto:webcrypto,fetch:network,Request,Response,URL,Uint8Array,localStorage:{clear:storage,setItem:storage,removeItem:storage}});
 async function dispatch(type:string,request?:{url:string;method:string;mode:string}){let wait:Promise<unknown>|undefined,response:Promise<Response>|undefined;events.get(type)!({request,waitUntil:(p:Promise<unknown>)=>{wait=p;},respondWith:(p:Promise<Response>)=>{response=p;}});await wait;return response;}
 return {buckets,caches,network,dispatch,skipWaiting,claim,storage};
}
it('installs every verified asset without activating over open clients or touching progress',async()=>{
 const h=harness();await h.caches.open('out-for-berries:offline:/out-for-berries/:old');await h.dispatch('install');
 expect(h.buckets.get('out-for-berries:offline:/out-for-berries/:release-a')?.size).toBe(inventory.length);expect(h.buckets.has('out-for-berries:offline:/out-for-berries/:old')).toBe(true);
 expect(h.skipWaiting).not.toHaveBeenCalled();expect(h.claim).not.toHaveBeenCalled();expect(h.storage).not.toHaveBeenCalled();
});
for(const failure of ['http','mixed','network'] as const)it('failed '+failure+' installation removes partial cache and preserves the active release',async()=>{
 const h=harness(failure);await h.caches.open('out-for-berries:offline:/out-for-berries/:old');await expect(h.dispatch('install')).rejects.toThrow('incomplete');
 expect([...h.buckets.keys()]).toEqual(['out-for-berries:offline:/out-for-berries/:old']);expect(h.storage).not.toHaveBeenCalled();
});
it('activation deletes only obsolete caches owned by this exact scope, never claims pages',async()=>{
 const h=harness();for(const name of ['space-teamster','out-for-berries:offline:/another/:old','out-for-berries:offline:/out-for-berries/:old'])await h.caches.open(name);await h.dispatch('install');await h.dispatch('activate');
 expect([...h.buckets.keys()].sort()).toEqual(['space-teamster','out-for-berries:offline:/another/:old','out-for-berries:offline:/out-for-berries/:release-a'].sort());expect(h.claim).not.toHaveBeenCalled();expect(h.storage).not.toHaveBeenCalled();
});
it('pins root/index navigations and known assets including query variants to one release offline',async()=>{
 const h=harness();await h.dispatch('install');h.network.mockRejectedValue(Error('offline'));
 for(const path of ['', '?from=home', 'index.html?x=1'])expect(await (await h.dispatch('fetch',{url:root+path,method:'GET',mode:'navigate'}))!.text()).toBe(inventory[0].body);
 for(const item of inventory)expect(await (await h.dispatch('fetch',{url:root+item.path+'?x=1',method:'GET',mode:'cors'}))!.text()).toBe(item.body);
 expect(h.network).toHaveBeenCalledTimes(inventory.length);
});
it('does not intercept another site, another app, non-GET requests or nonexistent routes/assets',async()=>{
 const h=harness();await h.dispatch('install');
 for(const request of [{url:'https://other.test/out-for-berries/index.html',method:'GET',mode:'navigate'},{url:'https://example.test/another/',method:'GET',mode:'navigate'},{url:root+'missing',method:'GET',mode:'navigate'},{url:root+'assets/missing.js',method:'GET',mode:'cors'},{url:root,method:'POST',mode:'navigate'}])expect(await h.dispatch('fetch',request)).toBeUndefined();
});
it('an evicted asset falls back to its real network request, not an HTML shell or unverified cache write',async()=>{
 const h=harness();await h.dispatch('install');h.buckets.get('out-for-berries:offline:/out-for-berries/:release-a')!.delete(root+'assets/game.js');
 expect(await (await h.dispatch('fetch',{url:root+'assets/game.js',method:'GET',mode:'cors'}))!.text()).toBe('game()');expect(h.buckets.get('out-for-berries:offline:/out-for-berries/:release-a')!.has(root+'assets/game.js')).toBe(false);
});
it('manifest and Safari metadata install at the existing game URL without tracking or a new save origin',()=>{
 const manifest=JSON.parse(readFileSync('public/manifest.webmanifest','utf8')),html=readFileSync('index.html','utf8');
 expect(manifest).toMatchObject({id:'./',start_url:'./',scope:'./',display:'standalone',name:'Out for Berries'});expect(manifest.icons.map((i:{sizes:string})=>i.sizes)).toEqual(['192x192','512x512','512x512']);
 expect(html).toContain('rel="apple-touch-icon" sizes="180x180"');expect(html).toContain('name="apple-mobile-web-app-capable" content="yes"');expect(html).toContain('name="apple-mobile-web-app-status-bar-style" content="black-translucent"');expect(html).toContain('viewport-fit=cover');
});
it('build inventory is deterministic, includes lazy assets, excludes itself, and fingerprints content changes',()=>{
 const dir=mkdtempSync(join(tmpdir(),'berries-offline-'));
 try{
  for(const file of ['index.html','manifest.webmanifest','berry.svg','icons/apple-touch-icon.png','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','assets/worker.js','help/falcon.webp','audio/footstep.wav']){mkdirSync(resolve(dir,file,'..'),{recursive:true});writeFileSync(join(dir,file),file);}
  const build=()=>execFileSync(process.execPath,['tools/build-offline.mjs',dir],{encoding:'utf8',windowsHide:true});build();const first=readFileSync(join(dir,'sw.js'),'utf8');build();expect(readFileSync(join(dir,'sw.js'),'utf8')).toBe(first);
  const list=JSON.parse(first.match(/const FILES = (.+);/)![1]);expect(list).toHaveLength(10);expect(list.some((f:{path:string})=>f.path==='sw.js')).toBe(false);expect(list.every((f:{sha256:string})=>/^[a-f0-9]{64}$/.test(f.sha256))).toBe(true);
  writeFileSync(join(dir,'assets/worker.js'),'changed');build();expect(readFileSync(join(dir,'sw.js'),'utf8')).not.toBe(first);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
it('build fails rather than publishing an app without its Apple icon',()=>{
 const dir=mkdtempSync(join(tmpdir(),'berries-offline-'));try{writeFileSync(join(dir,'index.html'),'page');expect(()=>execFileSync(process.execPath,['tools/build-offline.mjs',dir],{stdio:'pipe',windowsHide:true})).toThrow();}finally{rmSync(dir,{recursive:true,force:true});}
});
