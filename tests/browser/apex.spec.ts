import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { test } from './fixtures';
import { apexScene,apexEnding } from '../apex-scenes';
import { act,newGame,wolfPath,levelOf,planSnakes,key,visibleTiles,passable } from '../../src/game/engine';
import { decodeSave,SAVE_KEY } from '../../src/game/storage';
import { completionStar } from '../../src/game/awards';
import type { GameState } from '../../src/game/types';
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!)as GameState,SAVE_KEY);
async function resume(page:Page,s:GameState){
 expect(decodeSave(JSON.stringify(s))).toEqual(s);
 await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(s)});
 await page.goto('./');await page.locator('[data-action="resume"]').click();
}
declare global {interface Window {apexArt:Record<string,number>;apexFamily:{sprite:string;scale:number}[]}}
async function artProbe(page:Page){await page.addInitScript(()=>{
 window.apexArt={};window.apexFamily=[];const p=CanvasRenderingContext2D.prototype,draw=p.drawImage,reset=p.setTransform;
 p.setTransform=function(...args:unknown[]):void{if(this.canvas.id==='board')window.apexArt={};Reflect.apply(reset,this,args);};
 p.drawImage=function(...args:unknown[]):void{const s=args[0];if(s instanceof HTMLCanvasElement&&s.dataset.sprite){if(this.canvas.id==='board')window.apexArt[s.dataset.sprite]=(window.apexArt[s.dataset.sprite]??0)+1;if(this.canvas.id==='story-art')window.apexFamily.push({sprite:s.dataset.sprite,scale:this.getTransform().a});}Reflect.apply(draw,this,args);};
});}
for(const species of ['wolf','bear']as const)test(species+' native worker, fourteen choices with Go visible at320, supplied art and hunger reload',async({page},info)=>{
 await artProbe(page);await page.setViewportSize({width:320,height:568});await page.goto('./');await page.getByRole('button',{name:'New trail',exact:true}).click();
 await expect(page.locator('.species-picker button')).toHaveCount(14);await expect(page.locator('.species-picker [aria-pressed="true"]')).toHaveCount(0);const go=page.getByRole('button',{name:'Go',exact:true});await expect(go).toBeDisabled();await page.getByRole('button',{name:species==='wolf'?'Wolf':'Bear',exact:true}).click();await expect(page.getByRole('button',{name:'Level 2, locked',exact:true})).toBeDisabled();
 const box=(await go.boundingBox())!;expect(box.y+box.height).toBeLessThanOrEqual(568);expect(box.height).toBeGreaterThanOrEqual(44);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:info.outputPath(species+'-chooser-320.png'),fullPage:true});await go.click();await expect(page.locator('#board')).toBeVisible({timeout:60000});const s=await saved(page);expect(s.species).toBe(species);expect(s.trip?.version).toBe(14);expect(s.hunger?.reserve).toBe(75);expect(s.hunger?.entry).toBe(75);expect(s.turn).toBe(0);expect(s.snakes).toEqual([]);expect(s.competitors).toEqual([]);expect(decodeSave(JSON.stringify(s))).toEqual(s);
 await expect(page.locator('#cover')).toBeHidden();await expect(page.getByRole('meter',{name:'Hunger'})).toHaveAttribute('aria-valuenow','75');await expect(page.getByRole('meter',{name:'Hunger'})).toHaveAttribute('aria-valuetext','Hungry');await expect(page.locator('#hide')).toBeHidden();await expect.poll(()=>page.evaluate(k=>window.apexArt[k]??0,species)).toBeGreaterThan(0);await page.screenshot({path:info.outputPath(species+'-native-320.png'),fullPage:true});
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(s);
});
for(const input of ['pointer','Enter','Space','c']as const)for(const hungry of [false,true])test('Wolf '+input+' diagonal '+(hungry?'Hungry exact two-cell path':'Sated one-cell path')+' collects before NPCs and reloads',async({page},info)=>{
 await artProbe(page);await page.setViewportSize({width:320,height:568});const s=apexScene('wolf',hungry?119:360);await resume(page,s);const path=wolfPath(s,1,1)!;expect(path).toHaveLength(hungry?2:1);
 const button=page.locator('[data-action="southeast"]');await expect(button).toBeVisible();await expect(button).toHaveAccessibleName(new RegExp('Move southeast via column '+(path[0].x+1)));if(hungry)await expect(button).toHaveAccessibleName(/ then column /);
 await page.screenshot({path:info.outputPath('wolf-'+(hungry?'hungry':'sated')+'-'+input+'-320.png'),fullPage:true});
 if(input==='pointer'){if(info.project.use.hasTouch)await button.tap();else await button.click();}else if(input==='c')await page.keyboard.press('c');else{await button.focus();await page.keyboard.press(input);}
 const expected=act(s,{type:'move',dx:1,dy:1}).state;expect(await saved(page)).toEqual(expected);expect(expected.mouse).toEqual(path.at(-1));expect(expected.levelScore).toBeGreaterThan(0);expect(expected.hunger!.expense).toBe(s.hunger!.expense+1);
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);if(input==='pointer')expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
});
for(const input of ['pointer','ArrowRight']as const)test('Bear '+input+' all-eight automatic Grab, Tall art and concise hunger, no stationary gathering',async({page},info)=>{
 await artProbe(page);await page.setViewportSize({width:320,height:568});const s=apexScene('bear',360);await resume(page,s);await expect(page.locator('#map-hint')).toContainText('come home Sated');await expect(page.locator('#hide')).toBeHidden();
 await page.screenshot({path:info.outputPath('bear-grab-'+input+'-320.png'),fullPage:true});if(input==='pointer'){const b=page.getByRole('button',{name:'Move east',exact:true});if(info.project.use.hasTouch)await b.tap();else await b.click();}else await page.keyboard.press('ArrowRight');
 const expected=act(s,{type:'move',dx:1,dy:0}).state;expect(await saved(page)).toEqual(expected);expect(Object.values(expected.tally).reduce((n,v)=>n+v,0)).toBe(8);await page.getByRole('button',{name:/^Wait/}).click();const wait=act(expected,{type:'wait'}).state;expect(await saved(page)).toEqual(wait);expect(wait.levelScore).toBe(expected.levelScore);
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(wait);
});
for(const species of ['wolf','bear']as const)test(species+' Empty is an immediate saved death, retry restores entry reserve without food advantages',async({page})=>{
 const s=apexScene(species,1);await resume(page,s);await expect(page.locator('#cover')).toBeHidden();await expect(page.getByRole('meter',{name:'Hunger'})).toHaveAttribute('aria-valuetext','Hungry');await expect(page.getByRole('meter',{name:'Hunger'})).toHaveAttribute('aria-valuenow','0.83');await page.getByRole('button',{name:/^Wait/}).click();const dead=act(s,{type:'wait'}).state;expect(await saved(page)).toEqual(dead);await expect(page.getByRole('heading',{name:'Empty.',exact:true})).toBeVisible();await page.reload();await page.locator('[data-action="resume"]').click();await expect(page.getByRole('heading',{name:'Empty.',exact:true})).toBeVisible();await page.locator('[data-action="retry"]').click();const retry=act(dead,{type:'retry'}).state;expect(await saved(page)).toEqual(retry);expect(retry.hunger?.reserve).toBe(360);expect(retry.levelScore).toBe(0);
});
for(const species of ['wolf','bear']as const)for(const hungry of [false,true])test(species+' '+(hungry?'Hungry':'Sated')+' homecoming distinguishes victory, zero stars, advancement and family art',async({page},info)=>{
 await artProbe(page);const ending=apexEnding(species,hungry),s=ending.state;expect(s.status).toBe(species==='bear'&&hungry?'home-hungry':'won');if(hungry&&species==='wolf')expect(completionStar(s)).toBeNull();await resume(page,s);
 await expect(page.getByRole('heading',{name:species==='bear'&&hungry?'Home, but hungry.':'Home, at last.',exact:true})).toBeVisible();await expect(page.locator('.completion-award')).toHaveAccessibleName(hungry?species==='bear'?'No victory':'Trail completed':/star/);
 await expect.poll(()=>page.evaluate(k=>window.apexFamily.filter(p=>p.sprite===k).length,species)).toBeGreaterThanOrEqual(4);const family=await page.evaluate(k=>window.apexFamily.filter(p=>p.sprite===k).slice(-4),species);expect(family.map(p=>Math.sign(p.scale))).toEqual([1,1,1,-1]);await expect(page.locator('.food-receipt')).toContainText('rabbits');await expect(page.locator('.food-receipt')).toContainText('deer');await expect(page.locator('.food-receipt')).not.toContainText('seed piles');await page.screenshot({path:info.outputPath(species+'-'+(hungry?'hungry':'sated')+'-family.png'),fullPage:true});
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(s);await page.locator('[data-action="new"]').click();await page.getByRole('button',{name:species==='wolf'?'Wolf':'Bear',exact:true}).click();if(species==='bear'&&hungry)await expect(page.getByRole('button',{name:'Level 2, locked',exact:true})).toBeDisabled();else await expect(page.getByRole('button',{name:'Level 2',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Mouse',exact:true}).click();await expect(page.getByRole('button',{name:'Level 2, locked',exact:true})).toBeDisabled();
});
test('v13 Deer sees supplied NPC Bear and its committed capture; Tall predator state persists',async({page},info)=>{
 let scene:GameState|undefined;
 for(let seed=1;seed<=40&&!scene;seed++){
  const s=newGame('deer',{version:13,difficulty:2,seeds:[seed,seed+100,seed+200]}),l=levelOf(s);if(l.snakes[0].kind!=='bear')continue;
  const near=[{x:s.mouse.x+1,y:s.mouse.y},{x:s.mouse.x-1,y:s.mouse.y},{x:s.mouse.x,y:s.mouse.y-1}].find(p=>passable(l,p)&&!s.food.some(f=>key(f)===key(p)));if(!near)continue;
  Object.assign(s.snakes[0],near,{lastSeen:{...s.mouse},searchTurns:4,alert:true});s.turn=1;s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();if(decodeSave(JSON.stringify(s))&&key(planSnakes(s)[0].to!)===key(s.mouse))scene=s;
 }
 expect(scene).toBeDefined();await artProbe(page);await page.setViewportSize({width:320,height:568});await resume(page,scene!);await expect.poll(()=>page.evaluate(()=>window.apexArt.bear??0)).toBeGreaterThan(0);await expect(page.locator('#observations')).toContainText('bear: sees you');await page.screenshot({path:info.outputPath('deer-npc-bear-320.png'),fullPage:true});
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(scene);await page.getByRole('button',{name:/^Wait/}).click();const caught=act(scene!,{type:'wait'}).state;expect(caught.status).toBe('caught');expect(await saved(page)).toEqual(caught);await expect(page.getByRole('heading',{name:'Caught in the open.',exact:true})).toBeVisible();
});
for(const species of ['wolf','bear']as const)test(species+' concurrent-tab protection blocks movement and hunger expense',async({page})=>{
 const s=newGame(species,{version:13,difficulty:1,seeds:[835111,835222,835333]});await resume(page,s);await page.evaluate(k=>dispatchEvent(new StorageEvent('storage',{key:k,newValue:'external'})),SAVE_KEY);await page.getByRole('button',{name:/^Wait/}).click();await page.keyboard.press('ArrowUp');expect(await saved(page)).toEqual(s);await expect(page.locator('#storage-warning-text')).toContainText('Another tab changed');
});
