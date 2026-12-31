import {test} from './fixtures';
import {expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {DATA_PREFIX} from '../../src/game/progress-epoch';
import {SAVE_KEY} from '../../src/game/storage';
import {PROFILE_KEY,emptyProfile,claimReward} from '../../src/game/unlocks';
import type {UnlockProfile} from '../../src/game/unlocks';
import type {GameState} from '../../src/game/types';
import {mouseEnding,allAnimalsProfile} from '../unlock-scenes';
import {apexEnding} from '../apex-scenes';
test.use({allAnimals:false});
const profile=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!) as UnlockProfile,PROFILE_KEY);
async function resume(page:Page,s:GameState){await page.evaluate(({k,s})=>localStorage.setItem(k,JSON.stringify(s)),{k:SAVE_KEY,s});await page.reload();await page.locator('[data-action="resume"]').click();}
async function finish(page:Page,scene=mouseEnding()){
 await resume(page,scene.before);const a=scene.action;if(a.type!=='move')throw Error('Expected walking exit');await page.keyboard.press(a.dx===1?'ArrowRight':a.dx===-1?'ArrowLeft':a.dy===1?'ArrowDown':'ArrowUp');await expect(page.getByRole('heading',{name:'Dinner is served',exact:true})).toBeVisible();await expect.poll(async()=>Object.keys((await profile(page)).wins).length).toBeGreaterThan(0);
}
test('clean start wipes only old game data and presents the actual sprite triangle at 320px',async({page},info)=>{
 await page.addInitScript(({prefix})=>{if(!localStorage.getItem(prefix+'ready')){localStorage.setItem('out-for-berries:run:v1','legacy');localStorage.setItem('out-for-berries:best:falcon:d98:v1:star','gold');localStorage.setItem('out-for-berries:falcon-preview:v1','on');localStorage.setItem('another-game:save','keep');}},{prefix:DATA_PREFIX});
 await page.setViewportSize({width:320,height:568});await page.goto('./');await expect(page.locator('[data-action="new"]')).toBeVisible();await expect(page.locator('[data-action="resume"]')).toHaveCount(0);expect(await profile(page)).toEqual(emptyProfile());
 expect(await page.evaluate(()=>localStorage.getItem('out-for-berries:run:v1'))).toBeNull();expect(await page.evaluate(()=>localStorage.getItem('another-game:save'))).toBe('keep');
 await page.getByRole('button',{name:'New game',exact:false}).click();await expect(page.locator('.animal-node')).toHaveCount(15);await expect(page.locator('.animal-node[data-locked="true"]')).toHaveCount(14);await expect(page.locator('.animal-chart path')).toHaveCount(20);await expect(page.locator('.halo-star')).toHaveCount(0);
 const boxes=await page.locator('.animal-node').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};}));for(const b of boxes){expect(b.w).toBeGreaterThanOrEqual(48);expect(b.h).toBeGreaterThanOrEqual(48);expect(b.x).toBeGreaterThanOrEqual(0);expect(b.x+b.w).toBeLessThanOrEqual(320);}
 for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];expect(Math.min(a.x+a.w,b.x+b.w)<=Math.max(a.x,b.x)||Math.min(a.y+a.h,b.y+b.h)<=Math.max(a.y,b.y)).toBe(true);}
 expect(await page.locator('.node-art').evaluateAll(es=>es.every(e=>Math.abs(e.getBoundingClientRect().width-e.parentElement!.getBoundingClientRect().width)<1))).toBe(true);
 expect(await page.locator('.node-art canvas').evaluateAll(es=>es.every(e=>(e as HTMLCanvasElement).toDataURL().length>1500))).toBe(true);
 await page.screenshot({path:info.outputPath('animal-triangle-fresh-320.png'),fullPage:true});expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
 await page.getByRole('button',{name:'Falcon, locked',exact:true}).click();await expect(page.locator('.chart-detail')).toHaveText('Falcon');await expect(page.locator('.level-choice')).toHaveCount(0);
 await page.getByRole('button',{name:'Mouse',exact:true}).click();await expect(page.locator('.level-choice')).toBeVisible();await expect(page.locator('[data-level="2"]')).toBeDisabled();await expect(page.getByRole('button',{name:'Go',exact:true})).toHaveCount(0);await page.locator('[data-action="animals"]').click();await expect(page.locator('.animal-chart')).toBeVisible();
 await page.getByRole('button',{name:'Mouse',exact:true}).click();await page.locator('[data-level="1"]').click();await page.locator('[data-action="start-game"]').click();await expect(page.locator('#board')).toBeVisible();const saved=await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY);await page.reload();await page.locator('[data-action="resume"]').click();expect(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY)).toBe(saved);
});
test('real victory choice survives navigation and reload; replays do not reward; a new level auto-unlocks the remaining child',async({page},info)=>{
 await page.goto('./');await finish(page);await expect(page.getByRole('button',{name:'Unlock Rabbit',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Unlock Squirrel',exact:true})).toBeVisible();
 const saved=await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY);await page.getByRole('button',{name:'New game',exact:false}).click();await page.reload();await page.getByRole('button',{name:'New game',exact:false}).click();await page.getByRole('button',{name:'Unlock Rabbit',exact:true}).click();await expect(page.getByRole('button',{name:'Rabbit',exact:true})).toBeVisible();expect(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY)).toBe(saved);
 await finish(page,mouseEnding(1,935111));expect(Object.keys((await profile(page)).wins)).toHaveLength(1);await expect(page.locator('.unlock-reward')).toHaveCount(0);
 await finish(page,mouseEnding(2));await expect(page.getByRole('heading',{name:'Squirrel unlocked',exact:true})).toBeVisible();expect((await profile(page)).wins['mouse:2'].choice).toBe('squirrel');expect((await profile(page)).unlocked).toEqual(['mouse','rabbit','squirrel']);await page.screenshot({path:info.outputPath('automatic-squirrel-unlock.png'),fullPage:true});
 await page.reload();await page.locator('[data-action="resume"]').click();expect(Object.keys((await profile(page)).wins)).toHaveLength(2);await page.getByRole('button',{name:'New game',exact:false}).click();await expect(page.locator('.halo-star')).toHaveCount(2);
});
test('two tabs serialize competing claims of the same victory without duplicate rewards or lost access',async({page,context})=>{
 await page.goto('./');await finish(page);const other=await context.newPage();await other.goto('./');await other.locator('[data-action="resume"]').click();await expect(other.getByRole('button',{name:'Unlock Squirrel',exact:true})).toBeVisible();
 await page.evaluate(async()=>{const w=window as unknown as {releaseUnlockGate:()=>void};await new Promise<void>(started=>{void navigator.locks.request('out-for-berries:progress-v2',()=>new Promise<void>(release=>{w.releaseUnlockGate=release;started();}));});});
 await Promise.all([page.getByRole('button',{name:'Unlock Rabbit',exact:true}).click(),other.getByRole('button',{name:'Unlock Squirrel',exact:true}).click()]);await page.evaluate(()=>(window as unknown as {releaseUnlockGate:()=>void}).releaseUnlockGate());
 await expect.poll(async()=>(await profile(page)).unlocked.length).toBe(2);const p=await profile(page);expect(['rabbit','squirrel']).toContain(p.wins['mouse:1'].choice);expect(Object.keys(p.wins)).toHaveLength(1);expect(await profile(other)).toEqual(p);await other.close();
});
test('alternate-parent unlock reconciles a deferred reward without replacing a trip',async({page,context})=>{
 const p:UnlockProfile={version:1,unlocked:['mouse','rabbit','squirrel'],wins:{'mouse:1':{run:'a',star:'bronze',choice:'rabbit'},'mouse:2':{run:'b',star:'bronze',choice:'squirrel'},'rabbit:1':{run:'c',star:'bronze',choice:null},'squirrel:1':{run:'d',star:'bronze',choice:null}}};
 await page.goto('./');await page.evaluate(({k,p})=>localStorage.setItem(k,JSON.stringify(p)),{k:PROFILE_KEY,p});await page.reload();await page.getByRole('button',{name:'New game',exact:false}).click();await expect(page.getByRole('button',{name:'Unlock Deer',exact:true})).toBeVisible();
 const other=await context.newPage();await other.goto('./');await other.evaluate(({k,p})=>localStorage.setItem(k,JSON.stringify(p)),{k:PROFILE_KEY,p:claimReward(p,'squirrel:1','bobcat')});
 await expect.poll(async()=>(await profile(page)).wins['rabbit:1'].choice).toBe('deer');await expect(page.getByRole('button',{name:'Deer',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Bobcat',exact:true})).toBeVisible();expect(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY)).toBeNull();await other.close();
});
test('profile write failure retains the saved victory for retry and never starts a replacement trip',async({page})=>{
 await page.addInitScript(key=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===key&&(window as unknown as {blockRewards?:boolean}).blockRewards)throw Error('Simulated quota');return set.call(this,k,v);};},PROFILE_KEY);
 await page.goto('./');const scene=mouseEnding();await resume(page,scene.before);await page.evaluate(()=>(window as unknown as {blockRewards:boolean}).blockRewards=true);const a=scene.action;if(a.type!=='move')throw Error('move');await page.keyboard.press(a.dx===1?'ArrowRight':a.dx===-1?'ArrowLeft':a.dy===1?'ArrowDown':'ArrowUp');
 await expect(page.getByRole('button',{name:'Retry saving progress',exact:true})).toBeVisible();expect((await profile(page)).wins).toEqual({});const saved=await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY);
 await page.getByRole('button',{name:'New game',exact:false}).click();await page.getByRole('button',{name:'Mouse',exact:true}).click();await page.locator('[data-level="1"]').click();expect(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY)).toBe(saved);
 await page.evaluate(()=>(window as unknown as {blockRewards:boolean}).blockRewards=false);await page.getByRole('button',{name:'Retry saving progress',exact:true}).click();await expect.poll(async()=>Object.keys((await profile(page)).wins).length).toBe(1);await page.reload();await page.locator('[data-action="resume"]').click();await expect(page.getByRole('button',{name:'Unlock Rabbit',exact:true})).toBeVisible();
});
test('successful reward persistence never hides a failed run-save warning',async({page})=>{
 await page.addInitScript(key=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===key&&(window as unknown as {blockRun?:boolean}).blockRun)throw Error('Simulated run quota');return set.call(this,k,v);};},SAVE_KEY);
 await page.goto('./');const scene=mouseEnding();await resume(page,scene.before);const old=await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY);await page.evaluate(()=>(window as unknown as {blockRun:boolean}).blockRun=true);const a=scene.action;if(a.type!=='move')throw Error('move');await page.keyboard.press(a.dx===1?'ArrowRight':a.dx===-1?'ArrowLeft':a.dy===1?'ArrowDown':'ArrowUp');
 await expect(page.getByRole('button',{name:'Unlock Rabbit',exact:true})).toBeVisible();await expect(page.locator('.storage-warning')).toContainText('Saving is unavailable');expect(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY)).toBe(old);expect(Object.keys((await profile(page)).wins)).toEqual(['mouse:1']);
});
test('strongest-six earned medal halo is lossy display only, not a gate or record rewrite',async({page},info)=>{
 const p=emptyProfile();(['gold','gold','silver','silver','silver','bronze','bronze','bronze','bronze','bronze'] as const).forEach((star,i)=>p.wins['mouse:'+(i+1)]={run:'medal'+i,star,choice:i===0?'rabbit':i===1?'squirrel':null});p.unlocked=['mouse','rabbit','squirrel'];
 await page.goto('./');await page.evaluate(({k,p})=>localStorage.setItem(k,JSON.stringify(p)),{k:PROFILE_KEY,p});await page.reload();await page.getByRole('button',{name:'New game',exact:false}).click();await expect(page.locator('.halo-star.gold')).toHaveCount(2);await expect(page.locator('.halo-star.silver')).toHaveCount(3);await expect(page.locator('.halo-star.bronze')).toHaveCount(1);expect(Object.keys((await profile(page)).wins)).toHaveLength(10);await page.screenshot({path:info.outputPath('earned-medal-halo.png'),fullPage:true});
 await page.getByRole('button',{name:'Mouse',exact:true}).click();await expect(page.locator('[data-level="11"]')).toBeEnabled();await expect(page.locator('[data-level="12"]')).toBeDisabled();
});
for(const species of ['wolf','bear'] as const)test(species+' zero-star Hungry homecoming is not a victory and awards no level or animal unlock',async({page})=>{
 await page.goto('./');await page.evaluate(({k,p})=>localStorage.setItem(k,JSON.stringify(p)),{k:PROFILE_KEY,p:allAnimalsProfile()});const {state}=apexEnding(species,true);expect(state.status).toBe('home-hungry');await resume(page,state);await expect(page.locator('.completion-award')).toHaveAccessibleName('No victory');await expect(page.locator('.unlock-reward')).toHaveCount(0);expect((await profile(page)).wins).toEqual({});await page.getByRole('button',{name:'New game',exact:false}).click();await page.getByRole('button',{name:species==='wolf'?'Wolf':'Bear',exact:true}).click();await expect(page.locator('[data-level="2"]')).toBeDisabled();
});
test('blocked storage starts a warned Mouse-only session without losing basic play',async({page})=>{
 await page.addInitScript(()=>{Storage.prototype.setItem=function(){throw Error('Storage blocked');};});await page.goto('./');await expect(page.locator('.storage-warning')).toContainText('only while this tab');await page.getByRole('button',{name:'New game',exact:false}).click();await expect(page.locator('.animal-node[data-locked="true"]')).toHaveCount(14);await page.getByRole('button',{name:'Mouse',exact:true}).click();await page.locator('[data-level="1"]').click();await page.locator('[data-action="start-game"]').click();await expect(page.locator('#board')).toBeVisible();await page.reload();await expect(page.locator('[data-action="resume"]')).toHaveCount(0);
});
