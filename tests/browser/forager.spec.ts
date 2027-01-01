import { createHash } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { test } from './fixtures';
import { foxDistractScene,raccoonGrabScene } from '../forager-scenes';
import { act,levelOf,newGame,planPrey,planSnakes,visibleTiles } from '../../src/game/engine';
import { decodeSave,SAVE_KEY } from '../../src/game/storage';
import { prepareTrip } from '../../src/game/prepare-trip';
import { generateEncounterTrip } from '../../src/game/encounter-generator';
import { certifyTrip } from '../../src/calibration/direct-viability';
import type { GameState } from '../../src/game/types';
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!)as GameState,SAVE_KEY);
async function resume(page:Page,s:GameState){expect(decodeSave(JSON.stringify(s))).toEqual(s);await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(s)});await page.goto('./');await page.locator('[data-action="resume"]').click();}
declare global {interface Window {foragerArt:{board:{kind:string;face:number}[];story:{kind:string;face:number}[]}}}
async function probe(page:Page){await page.addInitScript(()=>{
  window.foragerArt={board:[],story:[]};const p=CanvasRenderingContext2D.prototype,draw=p.drawImage,transform=p.setTransform,clear=p.clearRect;
  p.setTransform=function(...args:unknown[]):void{if(this.canvas.id==='board')window.foragerArt.board=[];Reflect.apply(transform,this,args);};
  p.clearRect=function(...args:unknown[]):void{if(this.canvas.id==='story-art')window.foragerArt.story=[];Reflect.apply(clear,this,args);};
  p.drawImage=function(...args:unknown[]):void{const source=args[0],which=this.canvas.id==='board'?'board':this.canvas.id==='story-art'?'story':null;
    if(which&&source instanceof HTMLCanvasElement&&source.dataset.sprite)window.foragerArt[which].push({kind:source.dataset.sprite,face:Math.sign(this.getTransform().a)});Reflect.apply(draw,this,args);};
});}
for(const version of [3,8,9]as const)for(const input of ['pointer','Enter','Space']as const)test('Fox v'+version+' Distract via '+input+' is zero-turn and its committed override survives reload',async({page},info)=>{
  const {state,id,actor}=foxDistractScene(version);await resume(page,state);await expect(page.getByRole('button',{name:/^Listen/})).toHaveCount(0);
  await page.getByRole('button',{name:/^Distract/}).click();expect(await saved(page)).toEqual(state);
  const button=page.locator('.distract-target').and(page.locator('[data-id='+JSON.stringify(id)+']'));
  await expect(button).toBeVisible();await expect(button).toHaveAccessibleName(/Distract mouse at column/);
  if(version===9&&input==='pointer')await page.screenshot({path:info.outputPath('fox-distract-targets.png'),fullPage:true});
  if(input==='pointer'){if(info.project.use.hasTouch)await button.tap();else await button.click();}else{await button.focus();await page.keyboard.press(input);}
  const expected=act(state,{type:'distract',id,actor}).state;expect(await saved(page)).toEqual(expected);expect(expected.turn).toBe(state.turn);
  expect(planPrey(expected).find(p=>p.id===id)!.to).not.toEqual(planPrey(state).find(p=>p.id===id)!.to);
  await expect(page.locator('.distract-target')).toHaveCount(0);await expect(page.getByRole('button',{name:/^Distract/})).toBeDisabled();
  await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);expect(planPrey(await saved(page))).toEqual(planPrey(expected));
  await page.screenshot({path:info.outputPath('fox-distracted-v'+version+'.png'),fullPage:true});
});
test('Distract selection cancels freely, empty map taps do nothing, and cooldown needs two accepted world actions',async({page})=>{
  const {state,id,actor}=foxDistractScene();await resume(page,state);await page.keyboard.press('f');await expect(page.locator('[data-action="distract-toggle"]')).toHaveAttribute('aria-pressed','true');
  await page.keyboard.press('Escape');expect(await saved(page)).toEqual(state);await expect(page.locator('.distract-target')).toHaveCount(0);
  await page.keyboard.press('f');const board=(await page.locator('#board').boundingBox())!;await page.mouse.click(board.x+board.width/2,board.y+board.height/2);expect(await saved(page)).toEqual(state);
  await page.locator('.distract-target').and(page.locator('[data-id='+JSON.stringify(id)+']')).click();let expected=act(state,{type:'distract',id,actor}).state;
  await page.keyboard.press('f');expect(await saved(page)).toEqual(expected);
  await page.getByRole('button',{name:/^Wait/}).click();expected=act(expected,{type:'wait'}).state;expect(await saved(page)).toEqual(expected);await expect(page.getByRole('button',{name:/^Distract/})).toBeDisabled();
  await page.reload();await page.locator('[data-action="resume"]').click();await expect(page.getByRole('button',{name:/^Distract/})).toBeDisabled();
  await page.getByRole('button',{name:/^Wait/}).click();expected=act(expected,{type:'wait'}).state;expect(await saved(page)).toEqual(expected);expect(expected.distractReadyTurn).toBeUndefined();
});
test('Fox can redirect a visible Wolf without advancing it or receiving collision immunity',async({page},info)=>{
  const {state,id,actor}=foxDistractScene(9,true);await resume(page,state);await page.getByRole('button',{name:/^Distract/}).click();await page.getByRole('button',{name:/^Distract wolf at column/}).click();
  const expected=act(state,{type:'distract',id,actor}).state;expect(await saved(page)).toEqual(expected);expect(planSnakes(expected).find(p=>p.id===id)!.seesMouse).toBe(false);
  const wolf=state.snakes.find(p=>p.id===id)!,dx=wolf.x-state.mouse.x,dy=wolf.y-state.mouse.y;await page.keyboard.press(dx===1?'ArrowRight':dx===-1?'ArrowLeft':dy===1?'ArrowDown':'ArrowUp');
  const caught=act(expected,{type:'move',dx,dy}).state;expect(await saved(page)).toEqual(caught);expect(caught.status).toBe('caught');await expect(page.getByRole('button',{name:/Retry map/})).toBeVisible();
  await page.screenshot({path:info.outputPath('distract-no-immunity.png'),fullPage:true});
});
test('another-tab conflict prevents free Distract from overwriting the saved trip',async({page})=>{
  const {state,id}=foxDistractScene();await resume(page,state);await page.getByRole('button',{name:/^Distract/}).click();
  await page.evaluate(key=>dispatchEvent(new StorageEvent('storage',{key,newValue:'another save'})),SAVE_KEY);
  await page.locator('.distract-target').and(page.locator('[data-id='+JSON.stringify(id)+']')).click();expect(await saved(page)).toEqual(state);
  await expect(page.locator('#storage-warning-text')).toContainText('Another tab changed');
});
test('legacy Listen markers migrate away without revealing terrain or losing the Fox trip',async({page})=>{
  const {state}=foxDistractScene(8),old={...state,heard:[{...state.prey![0]}]};const restored=decodeSave(JSON.stringify(old))!;expect(restored.heard).toBeUndefined();expect(restored.seen).toEqual(state.seen);
  await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:JSON.stringify(old)});await page.goto('./');await page.locator('[data-action="resume"]').click();
  await expect(page.locator('#observations')).not.toContainText('heard movement');await expect(page.getByRole('button',{name:/^Distract/})).toBeVisible();
  await page.getByRole('button',{name:/^Wait/}).click();expect(await saved(page)).toEqual(act(restored,{type:'wait'}).state);
});
for(const input of ['pointer','keyboard']as const)test('Raccoon '+input+' collects all adjacent prey and landing food with supplied art and reload-safe accounting',async({page},info)=>{
  await probe(page);const state=raccoonGrabScene();await resume(page,state);await expect.poll(()=>page.evaluate(()=>window.foragerArt.board.some(p=>p.kind==='raccoon'))).toBe(true);
  await expect(page.getByRole('button',{name:/^(Hide|Listen|Pounce|Swoop)/})).toHaveCount(0);
  await expect(page.getByRole('button',{name:/^Climb/})).toBeVisible();
  if(input==='pointer'){const b=page.getByRole('button',{name:'Move east',exact:true});if(info.project.use.hasTouch)await b.tap();else await b.click();}else await page.keyboard.press('ArrowRight');
  const expected=act(state,{type:'move',dx:1,dy:0}).state;expect(await saved(page)).toEqual(expected);expect(expected.turn).toBe(1);expect(expected.tally).toMatchObject({berry:1,beetle:1,mouse:1,snake:1});expect(expected.levelScore).toBeGreaterThanOrEqual(90);
  await expect.poll(()=>page.evaluate(()=>window.foragerArt.board.filter(p=>p.kind==='raccoon').map(p=>p.face))).toEqual([-1]);await page.screenshot({path:info.outputPath('raccoon-multi-grab.png'),fullPage:true});
  await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);
});
test('nine explicit choices, native Raccoon worker, independent level and small-screen accessibility',async({page},info)=>{
  await probe(page);await page.setViewportSize({width:320,height:568});await page.goto('./');await page.getByRole('button',{name:'New game'}).click();
  await expect(page.locator('.species-picker button')).toHaveCount(15);await expect(page.locator('[data-level="1"]')).toHaveCount(0);await page.getByRole('button',{name:'Raccoon',exact:true}).click();
  const go=(await page.locator('[data-level="1"]').boundingBox())!;expect(go.y+go.height).toBeLessThanOrEqual(568);
  await page.screenshot({path:info.outputPath('raccoon-chooser-320.png'),fullPage:true});await page.locator('[data-level="1"]').click();await page.locator('[data-action="start-game"]').click();await expect(page.locator('#board')).toBeVisible();
  const s=await saved(page);expect(s.species).toBe('raccoon');expect(s.trip!.version).toBe(18);expect(s.snakes).toHaveLength(0);expect(decodeSave(JSON.stringify(s))).toEqual(s);
  await expect.poll(()=>page.evaluate(()=>window.foragerArt.board.some(p=>p.kind==='raccoon'))).toBe(true);expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('supplied food sheet is intact and the egg crop renders on the board',async({page,request},info)=>{
  const response=await request.get('./sprites/woodland-foods.webp');expect(response.ok()).toBe(true);expect(createHash('sha256').update(await response.body()).digest('hex')).toBe('9ac70c7e4abc67b63dfc3bc055b6af9637e82e9847ccc213cf2444b7695e9605');
  await probe(page);const s=raccoonGrabScene(),level=levelOf(s),egg=s.food.find(p=>p.kind==='egg')!;
  const p=[{x:egg.x-1,y:egg.y},{x:egg.x+1,y:egg.y},{x:egg.x,y:egg.y-1},{x:egg.x,y:egg.y+1}].find(p=>['ground','grass','tree'].includes(level.tiles[p.y]?.[p.x])&&![...s.prey!,...s.beetles].some(a=>a.x===p.x&&a.y===p.y))!;
  s.mouse=p;s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();await resume(page,s);await expect.poll(()=>page.evaluate(()=>window.foragerArt.board.some(p=>p.kind==='egg'))).toBe(true);await page.screenshot({path:info.outputPath('raccoon-egg-art.png'),fullPage:true});
});
test('Raccoon completes three ascending maps through real controls, family, receipts and independent progression',async({page,browserName},info)=>{
  test.skip(browserName!=='chromium','Journey duplicated across engines in unit and native-worker checks.');await probe(page);
  const trip=prepareTrip({species:'raccoon',difficulty:1,baseSeed:734111,exclude:[]}),s=newGame('raccoon',trip),maps=generateEncounterTrip('raccoon',1,trip.seeds),proof=certifyTrip(maps,trip);expect(proof.status).toBe('survived');await resume(page,s);let expected=s;
  for(const action of proof.actions){
    if(action.type==='continue')await page.getByRole('button',{name:/Next map/}).click();
    else if(action.type==='move')await page.keyboard.press(action.dx===1?'ArrowRight':action.dx===-1?'ArrowLeft':action.dy===1?'ArrowDown':'ArrowUp');
    else if(action.type==='wait')await page.getByRole('button',{name:/^Wait/}).click();else throw Error('Unexpected route action');
    expected=act(expected,action).state;expect(await saved(page)).toEqual(expected);
  }
  expect(expected.status).toBe('won');await expect(page.locator('.food-receipt')).toContainText('snakes');await expect.poll(()=>page.evaluate(()=>window.foragerArt.story.filter(p=>p.kind==='raccoon').map(p=>p.face))).toEqual([1,1,1,-1]);
  await page.screenshot({path:info.outputPath('raccoon-family.png'),fullPage:true});await page.getByRole('button',{name:/New game/}).click();await page.getByRole('button',{name:'Raccoon',exact:true}).click();await expect(page.locator('[data-level="2"]')).toBeEnabled();await page.locator('[data-action="animals"]').click();await page.getByRole('button',{name:'Fox',exact:true}).click();await expect(page.locator('[data-level="2"]')).toBeDisabled();
});
