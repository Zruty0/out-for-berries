import {expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {test} from './fixtures';
import {SAVE_KEY,difficultyBestKey} from '../../src/game/storage';
import {SESSION_KEY,SESSION_LOCK} from '../../src/game/game-session';
import {PROFILE_KEY,emptyProfile} from '../../src/game/unlocks';
import {adjectivePool} from '../../src/game/map-names';
import {act,totalScore} from '../../src/game/engine';
import {mouseEnding} from '../unlock-scenes';
test.use({allAnimals:false});
const run=(p:Page)=>p.evaluate(k=>localStorage.getItem(k),SAVE_KEY);
const session=(p:Page)=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)??'{"version":1,"ended":0,"active":null}'),SESSION_KEY);
async function select(p:Page){await p.locator('[data-action="new"]').click();await p.getByRole('button',{name:'Mouse',exact:true}).click();await p.locator('[data-level="1"]').click();await expect(p.getByRole('button',{name:'Start',exact:true})).toBeEnabled();return p.locator('.game-preview li').allTextContents();}
async function start(p:Page){await p.getByRole('button',{name:'Start',exact:true}).click();await expect(p.locator('#board')).toBeVisible();}
async function ending(p:Page,seed?:number){const scene=mouseEnding(1,seed);await p.evaluate(({k,s})=>localStorage.setItem(k,JSON.stringify(s)),{k:SAVE_KEY,s:scene.before});await p.reload();await p.locator('[data-action="resume"]').click();return scene;}
async function finish(p:Page,scene:ReturnType<typeof mouseEnding>){const a=scene.action;if(a.type!=='move')throw Error('move');await p.keyboard.press(a.dx===1?'ArrowRight':a.dx===-1?'ArrowLeft':a.dy===1?'ArrowDown':'ArrowUp');await expect(p.getByRole('heading',{name:'Dinner is served',exact:true})).toBeVisible();}

test('picture-only chart distinguishes reachable animals and silhouettes, names only on inspection, links only from open parents',async({page},info)=>{
 await page.setViewportSize({width:320,height:568});await page.goto('./');await page.locator('[data-action="new"]').click();
 await expect(page.locator('.animal-node')).toHaveCount(15);await expect(page.locator('.animal-node strong')).toHaveCount(0);await expect(page.getByText('Woodland paths',{exact:true})).toHaveCount(0);await expect(page.locator('.animal-node.reachable')).toHaveCount(2);await expect(page.locator('.animal-node.silhouette')).toHaveCount(12);
 expect(await page.locator('[data-action="choose-rabbit"] canvas').evaluate(e=>getComputedStyle(e).filter)).toBe('none');expect(await page.locator('[data-action="choose-fox"] canvas').evaluate(e=>getComputedStyle(e).filter)).toBe('brightness(0)');
 await expect(page.locator('.node-lock')).toHaveCount(14);expect(await page.locator('.node-lock').evaluateAll(es=>es.every(e=>getComputedStyle(e).fontSize==='18px'))).toBe(true);
 await page.getByRole('button',{name:'Rabbit, locked',exact:true}).locator('.node-lock').click();await expect(page.locator('.chart-detail')).toHaveText('Rabbit is locked');await expect(page.locator('path.highlight')).toHaveCount(1);
 await page.getByRole('button',{name:'Bobcat, locked',exact:true}).click();await expect(page.locator('.chart-detail')).toHaveText('Bobcat');await expect(page.locator('path.highlight')).toHaveCount(0);
 const back=page.locator('[data-action="cancel-choice"]');expect(await back.evaluate(e=>{const s=getComputedStyle(e);return s.borderTopStyle!=='none'&&parseFloat(s.borderTopWidth)>=1&&s.borderTopColor!==s.backgroundColor&&s.backgroundColor!=='rgba(0, 0, 0, 0)';})).toBe(true);
 expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);await page.screenshot({path:info.outputPath('picture-triangle.png'),fullPage:true});
});
test('level preview is pinned through Back/reload and Start plays its exact names without a dialog',async({page},info)=>{
 await page.goto('./');const names=await select(page);expect(names).toHaveLength(3);expect(new Set(names.map(n=>n.split(' ')[0])).size).toBe(3);expect(new Set(names.map(n=>n.split(' ')[1])).size).toBe(3);expect(await run(page)).toBeNull();expect((await session(page)).ended).toBe(0);
 await page.locator('[data-action="animals"]').click();await page.locator('[data-action="cancel-choice"]').click();expect(await run(page)).toBeNull();await page.reload();expect(await select(page)).toEqual(names);
 expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);await page.screenshot({path:info.outputPath('named-level-preview.png'),fullPage:true});await start(page);await expect(page.locator('dialog')).toHaveCount(0);await expect(page.locator('#trail-name')).toHaveText(names[0]);expect((await session(page)).active.names).toEqual(names);
 await page.keyboard.press(' ');const saved=await run(page);await page.reload();await page.locator('[data-action="resume"]').click();expect(await run(page)).toBe(saved);await expect(page.locator('#trail-name')).toHaveText(names[0]);expect((await session(page)).ended).toBe(0);
});
test('level sixteen previews the final adjective band and preserves it through Start and reload',async({page})=>{
 const profile=emptyProfile();profile.wins['mouse:15']={run:'fixture',star:'bronze',choice:null};await page.addInitScript(({key,p})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(p));},{key:PROFILE_KEY,p:profile});
 await page.goto('./');await page.locator('[data-action="new"]').click();await page.getByRole('button',{name:'Mouse',exact:true}).click();await page.locator('[data-level="16"]').click();await expect(page.getByRole('button',{name:'Start',exact:true})).toBeEnabled({timeout:30000});
 const names=await page.locator('.game-preview li').allTextContents();expect(names).toHaveLength(3);for(const name of names)expect(adjectivePool(16)).toContain(name.split(' ')[0]);expect(new Set(names.map(n=>n.split(' ')[0])).size).toBe(3);expect(new Set(names.map(n=>n.split(' ')[1])).size).toBe(3);
 await start(page);await expect(page.locator('#trail-name')).toHaveText(names[0]);expect((await session(page)).active.names).toEqual(names);await page.reload();await page.locator('[data-action="resume"]').click();await expect(page.locator('#trail-name')).toHaveText(names[0]);expect((await session(page)).active.names).toEqual(names);
});
test('saved names survive vocabulary updates even when old adjectives repeat',async({page})=>{
 await page.goto('./');await select(page);await start(page);const raw=await run(page),oldNames=['Serene Glade','Serene Grove','Quiet Meadows'];await page.evaluate(({key,names})=>{const s=JSON.parse(localStorage.getItem(key)!);s.active.names=names;localStorage.setItem(key,JSON.stringify(s));},{key:SESSION_KEY,names:oldNames});
 await page.reload();await page.locator('[data-action="resume"]').click();await expect(page.locator('#trail-name')).toHaveText(oldNames[0]);expect((await session(page)).active.names).toEqual(oldNames);expect((await session(page)).ended).toBe(0);expect(await run(page)).toBe(raw);
});
test('replacement counts abandonment only on Start, preserves the preview, never grants achievements',async({page})=>{
 await page.goto('./');await select(page);await start(page);const old=await run(page);await page.locator('[data-action="home"]').click();const names=await select(page);expect(await run(page)).toBe(old);expect((await session(page)).ended).toBe(0);
 await page.locator('[data-action="animals"]').click();await page.locator('[data-action="cancel-choice"]').click();expect(await run(page)).toBe(old);expect(await select(page)).toEqual(names);await start(page);expect(await run(page)).not.toBe(old);expect((await session(page)).ended).toBe(1);expect((await session(page)).active.names).toEqual(names);expect(await page.evaluate(k=>Object.keys(JSON.parse(localStorage.getItem(k)!).wins),PROFILE_KEY)).toEqual([]);
});
test('minimal victory, species best score and silent celebratory puff; finish and replay each count once',async({page},info)=>{
 await page.goto('./');const scene=await ending(page);await finish(page,scene);await expect(page.locator('.best-score')).toContainText('Mouse best score');await expect(page.locator('.score-puff i')).toHaveCount(12);
 await expect(page.locator('.homecoming')).not.toContainText(/homecoming|the end of a very|home, at last|they heard you|level 1|little mouths|thanks for|Animal Quest/i);await expect(page.locator('.homecoming .credits')).toHaveCount(0);await expect(page.getByRole('button',{name:'New game',exact:false})).toBeVisible();await expect.poll(async()=>(await session(page)).ended).toBe(1);await page.screenshot({path:info.outputPath('victory-puff.png'),fullPage:true});
 await page.getByRole('button',{name:'Unlock Rabbit',exact:true}).click();await expect(page.getByRole('heading',{name:'Rabbit unlocked',exact:true})).toBeVisible();await page.reload();await page.locator('[data-action="resume"]').click();expect((await session(page)).ended).toBe(1);
 const again=await ending(page,935111);await finish(page,again);await expect.poll(async()=>(await session(page)).ended).toBe(2);expect(await page.evaluate(k=>Object.keys(JSON.parse(localStorage.getItem(k)!).wins).length,PROFILE_KEY)).toBe(1);await expect(page.locator('.unlock-reward')).toHaveCount(0);
});
test('a tied best score has no celebratory puff; reduced motion suppresses new-record animation',async({page})=>{
 await page.goto('./');const scene=mouseEnding(),score=totalScore(act(scene.before,scene.action).state);await page.evaluate(({k,v})=>localStorage.setItem(k,String(v)),{k:difficultyBestKey('mouse',1,17),v:score});const ready=await ending(page);await finish(page,ready);await expect(page.locator('.score-puff')).toHaveCount(0);
 await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(k=>localStorage.removeItem(k),SESSION_KEY);await page.evaluate(k=>localStorage.removeItem(k),difficultyBestKey('mouse',1,17));const next=await ending(page,935111);await finish(page,next);await expect(page.locator('.score-puff')).toBeHidden();
});
test('competing Start clicks serialize and cannot overwrite the first game or double-count abandonment',async({page,context})=>{
 await page.goto('./');await select(page);const other=await context.newPage();await other.goto('./');await select(other);
 await page.evaluate(async lock=>{const w=window as unknown as {release:()=>void};await new Promise<void>(started=>{void navigator.locks.request(lock,()=>new Promise<void>(release=>{w.release=release;started();}));});},SESSION_LOCK);
 await Promise.all([page.getByRole('button',{name:'Start',exact:true}).click(),other.getByRole('button',{name:'Start',exact:true}).click()]);await page.evaluate(()=>(window as unknown as {release:()=>void}).release());
 await expect.poll(async()=>Number(await page.locator('#board').count())+Number(await other.locator('#board').count())).toBe(1);expect((await session(page)).ended).toBe(0);expect(await run(page)).toBe(await run(other));await other.close();
});
for(const failure of ['run','metadata'])test('interrupted '+failure+' write recovers the same named replacement once',async({page})=>{
 await page.addInitScript(({runKey,sessionKey,failure})=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if((window as unknown as {breakStart?:boolean}).breakStart&&(failure==='run'?k===runKey:k===sessionKey&&!JSON.parse(v).pending))throw Error('Simulated interrupted start');return original.call(this,k,v);};},{runKey:SAVE_KEY,sessionKey:SESSION_KEY,failure});
 await page.goto('./');await select(page);await start(page);await page.locator('[data-action="home"]').click();const names=await select(page);await page.evaluate(()=>(window as unknown as {breakStart:boolean}).breakStart=true);await page.getByRole('button',{name:'Start',exact:true}).click();await expect(page.getByRole('button',{name:'Reload saved game',exact:true})).toBeVisible();await page.reload();await page.locator('[data-action="resume"]').click();await expect(page.locator('#board')).toBeVisible();expect((await session(page)).ended).toBe(1);expect((await session(page)).active.names).toEqual(names);await expect(page.locator('#trail-name')).toHaveText(names[0]);await page.reload();expect((await session(page)).ended).toBe(1);
});
test('failed bounded preparation can retry, then its successful candidate stays pinned through reload',async({page})=>{
 await page.addInitScript(()=>{const w=window as unknown as {previewRequests:number[]};w.previewRequests=[];window.Worker=class {onmessage:((e:{data:unknown})=>void)|null=null;onerror=null;stopped=false;postMessage(r:{baseSeed:number}){w.previewRequests.push(r.baseSeed);queueMicrotask(()=>{if(!this.stopped)this.onmessage?.({data:w.previewRequests.length===1?{type:'error',message:'Test bounded failure'}:{type:'ready',seeds:[835111,835222,835333]}});});}terminate(){this.stopped=true;}} as unknown as typeof Worker;});
 await page.goto('./');await page.locator('[data-action="new"]').click();await page.getByRole('button',{name:'Mouse',exact:true}).click();await page.locator('[data-level="1"]').click();await expect(page.locator('.game-preview')).toContainText('Test bounded failure');await expect(page.getByRole('button',{name:'Start',exact:true})).toBeDisabled();expect(await run(page)).toBeNull();await page.getByRole('button',{name:'Try again',exact:true}).click();await expect(page.getByRole('button',{name:'Start',exact:true})).toBeEnabled();const names=await page.locator('.game-preview li').allTextContents();expect(await page.evaluate(()=>new Set((window as unknown as {previewRequests:number[]}).previewRequests).size)).toBe(2);expect((await session(page)).ended).toBe(0);
 await page.reload();expect(await select(page)).toEqual(names);expect(await page.evaluate(()=>(window as unknown as {previewRequests:number[]}).previewRequests)).toEqual([]);await start(page);await expect(page.locator('#trail-name')).toHaveText(names[0]);
});
test('blocked storage retains named play and the warning for this tab only',async({page})=>{
 await page.addInitScript(()=>{Storage.prototype.setItem=function(){throw Error('blocked');};});await page.goto('./');const names=await select(page);await start(page);await expect(page.locator('#trail-name')).toHaveText(names[0]);await expect(page.locator('.storage-warning')).toContainText('only while this tab');await page.reload();await expect(page.locator('[data-action="resume"]')).toHaveCount(0);
});
