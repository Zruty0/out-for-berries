import {expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {test} from './fixtures';
import {energyScene} from '../falcon-energy-scenes';
import {act} from '../../src/game/engine';
import {SAVE_KEY,decodeSave} from '../../src/game/storage';
import {SESSION_KEY} from '../../src/game/game-session';
import {installServer} from '../install-server';
import type {GameState} from '../../src/game/types';
test.use({serviceWorkers:'allow'});
async function ready(page:Page){await page.evaluate(async()=>{const r=await navigator.serviceWorker.ready;if(r.active?.state==='activated')return;await new Promise<void>(resolve=>r.active!.addEventListener('statechange',()=>{if(r.active?.state==='activated')resolve();}));});}
async function controlled(page:Page){await ready(page);await page.reload();await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);}
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!) as GameState,SAVE_KEY);
async function seed(page:Page,state:GameState){await page.addInitScript(({key,value})=>{if(!localStorage.getItem(key))localStorage.setItem(key,value);},{key:SAVE_KEY,value:JSON.stringify(state)});}

test('iPhone launch metadata and opaque Apple/standard/maskable icons use existing branding',async({page})=>{
 await page.goto('./');await ready(page);
 await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute('content','yes');await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveAttribute('content','black-translucent');
 const manifest=await page.evaluate(async()=>{const link=document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!;return {url:link.href,data:await (await fetch(link.href)).json()};});
 expect(manifest.data).toMatchObject({display:'standalone',id:'./',start_url:'./',scope:'./',name:'Out for Berries'});expect(new URL(manifest.data.start_url,manifest.url).pathname).toBe('/out-for-berries/');
 const icons=await page.evaluate(async()=>{
  const sizes=[['icons/apple-touch-icon.png',180],['icons/icon-192.png',192],['icons/icon-512.png',512],['icons/icon-maskable-512.png',512]] as const;
  return Promise.all(sizes.map(async([url,size])=>{const image=new Image();image.src=url;await image.decode();const canvas=document.createElement('canvas');canvas.width=canvas.height=size;const ctx=canvas.getContext('2d')!;ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,size,size).data;let opaque=true,safe=true,colored=0;
   for(let i=0;i<pixels.length;i+=4){if(pixels[i+3]!==255)opaque=false;// Ignore at most two RGB units of premultiplied-alpha background rounding.
   if(Math.max(Math.abs(pixels[i]-21),Math.abs(pixels[i+1]-42),Math.abs(pixels[i+2]-38))>2){colored++;const x=(i/4)%size,y=Math.floor(i/4/size);if(Math.hypot(x-size/2,y-size/2)>size*.4)safe=false;}}
   return {url,width:image.naturalWidth,height:image.naturalHeight,opaque,safe,colored};}));
 });
 for(const icon of icons){expect(icon.width).toBe(icon.height);expect(icon.opaque).toBe(true);expect(icon.colored).toBeGreaterThan(1000);}
 expect(icons[0].width).toBe(180);expect(icons[1].width).toBe(192);expect(icons[2].width).toBe(512);expect(icons[3].safe).toBe(true);
});

test('offline reload retains exact Falcon progress, help pictures, sound files and accepted-turn energy',async({page,context},info)=>{
 test.setTimeout(60000);const {state,choice}=energyScene('arc');await seed(page,state);await page.goto('./');await controlled(page);await page.locator('[data-action="resume"]').click();const names=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!).active.names,SESSION_KEY);
 await context.setOffline(true);try{
  await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(state);
  await page.locator('[data-action="help"]').click();const shot=page.getByRole('dialog').locator('img');await shot.scrollIntoViewIfNeeded();await expect.poll(()=>shot.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);await page.getByRole('button',{name:'Close Falcon help'}).click();expect(await saved(page)).toEqual(state);
  const audio=await page.evaluate(async()=>Promise.all(['crunch','footstep'].map(async name=>{const response=await fetch('audio/'+name+'.wav');return {status:response.status,bytes:(await response.arrayBuffer()).byteLength};})));expect(audio).toEqual([{status:200,bytes:19440},{status:200,bytes:13388}]);
  await page.locator(`[data-action="fly-target"][data-dx="${choice.dx}"][data-dy="${choice.dy}"]`).click();const next=act(state,{type:'fly',dx:choice.dx,dy:choice.dy}).state;expect(await saved(page)).toEqual(next);expect(decodeSave(JSON.stringify(next))).toEqual(next);await page.screenshot({path:info.outputPath('offline-falcon.png'),fullPage:true});
  await page.goto('./?from=home-screen');await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(next);expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!).active.names,SESSION_KEY)).toEqual(names);
 }finally{await context.setOffline(false);}
});

test('a never-before-started game prepares through the real module worker while offline',async({page,context})=>{
 test.setTimeout(60000);await page.goto('./');await controlled(page);await context.setOffline(true);try{
  await page.reload();await page.getByRole('button',{name:'New game',exact:true}).click();await page.getByRole('button',{name:'Falcon',exact:true}).click();await page.locator('[data-level="1"]').click();await expect(page.locator('[data-action="start-game"]')).toBeEnabled({timeout:30000});const names=await page.locator('.game-preview li').allTextContents();await page.locator('[data-action="start-game"]').click();await expect(page.locator('#board')).toBeVisible();
  const state=await saved(page);expect(state.trip?.version).toBe(19);expect(state.turn).toBe(0);expect(state.species).toBe('falcon');expect(decodeSave(JSON.stringify(state))).toEqual(state);await expect(page.locator('#trail-name')).toHaveText(names[0]);await expect(page.getByRole('meter',{name:'Energy'})).toBeVisible();
  await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(state);
 }finally{await context.setOffline(false);}
});

test('iPhone safe areas protect controls and modal navigation without changing the save',async({page},info)=>{
 const {state}=energyScene('arc');await seed(page,state);await page.setViewportSize({width:393,height:852});await page.goto('./');await page.locator('[data-action="resume"]').click();
 for(const viewport of [{width:393,height:852,top:59,bottom:34},{width:320,height:568,top:20,bottom:0}]){
  await page.setViewportSize(viewport);await page.addStyleTag({content:`:root{--safe-top:${viewport.top}px;--safe-bottom:${viewport.bottom}px;--safe-left:0px;--safe-right:0px}`});
  const masthead=(await page.locator('.masthead').boundingBox())!,controls=(await page.locator('.controls').boundingBox())!;expect(masthead.y).toBeGreaterThanOrEqual(viewport.top);expect(controls.y+controls.height).toBeLessThanOrEqual(viewport.height-viewport.bottom+.1);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('[data-action="help"]').click();const box=(await page.getByRole('dialog').boundingBox())!;expect(box.y).toBeGreaterThanOrEqual(viewport.top);expect(box.y+box.height).toBeLessThanOrEqual(viewport.height-viewport.bottom+.1);await page.getByRole('button',{name:'Close Falcon help'}).click();expect(await saved(page)).toEqual(state);
 }
 await page.setViewportSize({width:844,height:390});await page.addStyleTag({content:':root{--safe-top:0px;--safe-bottom:21px;--safe-left:44px;--safe-right:44px}'});await page.locator('[data-action="help"]').click();const box=(await page.getByRole('dialog').boundingBox())!;expect(box.x).toBeGreaterThanOrEqual(44);expect(box.x+box.width).toBeLessThanOrEqual(800);expect(box.y+box.height).toBeLessThanOrEqual(369);await page.screenshot({path:info.outputPath('iphone-safe-help-landscape.png'),fullPage:true});expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
});

test('unsupported service workers do not prevent ordinary saved play',async({page})=>{
 await page.addInitScript(()=>{delete (Navigator.prototype as unknown as {serviceWorker?:unknown}).serviceWorker;});const {state}=energyScene('arc');await seed(page,state);await page.goto('./');await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(state);await page.locator('#wait').click();expect(await saved(page)).toEqual(act(state,{type:'stop'}).state);
});

test('browser reports a valid install manifest and no Chromium installability errors',async({page,context,browserName})=>{
 test.skip(browserName!=='chromium','CDP diagnostics are Chromium-only; Safari metadata/offline/lifecycle cases run independently.');await page.goto('./');await controlled(page);const cdp=await context.newCDPSession(page);const manifest=await cdp.send('Page.getAppManifest');expect(manifest.errors).toEqual([]);await expect.poll(async()=>(await cdp.send('Page.getInstallabilityErrors')).installabilityErrors).toEqual([]);
});

test('updates wait for all game windows, preserve old assets mid-game, then activate without losing saves',async({page,context})=>{
 test.setTimeout(90000);const server=await installServer(),url=server.origin+'/out-for-berries/',{state,choice}=energyScene('arc');await seed(page,state);
 try{
  await page.goto(url);await controlled(page);await expect(page.locator('body')).toHaveAttribute('data-release','one');await page.locator('[data-action="resume"]').click();
  const other=await context.newPage();await other.goto(url);await ready(other);server.update();
  await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r!.update();});await expect.poll(()=>page.evaluate(async()=>(await navigator.serviceWorker.getRegistration())?.waiting?.state)).toBe('installed');
  await expect(page.locator('#board')).toBeVisible();await expect(page.locator('body')).toHaveAttribute('data-release','one');expect(await saved(page)).toEqual(state);
  await page.locator(`[data-action="fly-target"][data-dx="${choice.dx}"][data-dy="${choice.dy}"]`).click();const next=act(state,{type:'fly',dx:choice.dx,dy:choice.dy}).state;expect(await saved(page)).toEqual(next);
  await page.reload();await expect(page.locator('body')).toHaveAttribute('data-release','one');expect(await saved(page)).toEqual(next);
  const probe=await context.newPage();await probe.goto(server.origin+'/outside.html');await page.close();await other.close();
  await expect.poll(()=>probe.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration('/out-for-berries/');return r?.active?.state==='activated'&&!r.waiting;})).toBe(true);
  await probe.goto(url);await expect(probe.locator('body')).toHaveAttribute('data-release','two');await probe.locator('[data-action="resume"]').click();expect(await saved(probe)).toEqual(next);
  const keys=await probe.evaluate(()=>caches.keys());expect(keys.filter(k=>k.startsWith('out-for-berries:offline:'))).toEqual(['out-for-berries:offline:/out-for-berries/:'+server.releases[1].revision]);await ready(probe);await probe.close();
 }finally{await server.close();}
});
