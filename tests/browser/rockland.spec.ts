import {createHash} from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import {expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import {test} from './fixtures';
import {deerVaultScene,bobcatRockScene} from '../rockland-scenes';
import {act,levelOf,newGame,planPrey,visibleTiles,neighbors,passable} from '../../src/game/engine';
import {onRock} from '../../src/game/rock-rules';
import {decodeSave,SAVE_KEY} from '../../src/game/storage';
import {prepareTrip} from '../../src/game/prepare-trip';
import {generateEncounterTrip} from '../../src/game/encounter-generator';
import {certifyTrip} from '../../src/calibration/direct-viability';
import type {GameState} from '../../src/game/types';
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!)as GameState,SAVE_KEY);
async function resume(page:Page,state:GameState){
 expect(decodeSave(JSON.stringify(state))).toEqual(state);
 await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(state)});
 await page.goto('./');await page.locator('[data-action="resume"]').click();
}
declare global {interface Window {rocklandArt:{board:{kind:string;face:number}[];story:{kind:string;face:number}[];bars:number}}}
async function probe(page:Page){await page.addInitScript(()=>{
 window.rocklandArt={board:[],story:[],bars:0};const p=CanvasRenderingContext2D.prototype,draw=p.drawImage,transform=p.setTransform,clear=p.clearRect,stroke=p.stroke;
 p.setTransform=function(...args:unknown[]):void{if(this.canvas.id==='board'){window.rocklandArt.board=[];window.rocklandArt.bars=0;}Reflect.apply(transform,this,args);};
 p.clearRect=function(...args:unknown[]):void{if(this.canvas.id==='story-art')window.rocklandArt.story=[];Reflect.apply(clear,this,args);};
 p.stroke=function(...args:unknown[]):void{if(this.canvas.id==='board'&&this.strokeStyle==='#f5df9f')window.rocklandArt.bars++;Reflect.apply(stroke,this,args);};
 p.drawImage=function(...args:unknown[]):void{const s=args[0],which=this.canvas.id==='board'?'board':this.canvas.id==='story-art'?'story':null;
 if(which&&s instanceof HTMLCanvasElement&&s.dataset.sprite)window.rocklandArt[which].push({kind:s.dataset.sprite,face:Math.sign(this.getTransform().a)});Reflect.apply(draw,this,args);};
});}
const direction=(dx:number,dy:number)=>dx>0?'east':dx<0?'west':dy>0?'south':'north';
const arrow=(dx:number,dy:number)=>dx>0?'ArrowRight':dx<0?'ArrowLeft':dy>0?'ArrowDown':'ArrowUp';
for(const tree of [false,true])for(const input of ['pointer','Enter','Space','Shift']as const)test('Deer Vault to '+(tree?'tree':'ground')+' via '+input+' has saved three-turn recovery',async({page},info)=>{
 await probe(page);const {state,dx,dy}=deerVaultScene(tree);await resume(page,state);
 await expect.poll(()=>page.evaluate(()=>window.rocklandArt.board.some(p=>p.kind==='deer'))).toBe(true);
 const target=page.getByRole('button',{name:'Vault '+direction(dx,dy),exact:true});await expect(target).toBeVisible();
 if(input==='pointer'){if(info.project.use.hasTouch)await target.tap();else await target.click();}
 else if(input==='Shift')await page.keyboard.press('Shift+'+arrow(dx,dy));else{await target.focus();await page.keyboard.press(input);}
 let expected=act(state,{type:'vault',dx,dy}).state;expect(await saved(page)).toEqual(expected);expect(expected.turn).toBe(1);expect(expected.vaultRest).toBe(3);expect(levelOf(expected).tiles[expected.mouse.y][expected.mouse.x]==='tree').toBe(tree);
 await expect(page.locator('[data-action="vault-toggle"]')).toBeDisabled();await expect(page.locator('[data-action="vault-toggle"]')).toContainText('3 turns');
 await page.screenshot({path:info.outputPath('deer-vault-'+(tree?'tree':'ground')+'.png'),fullPage:true});
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);
 await page.keyboard.press('Shift+'+arrow(-dx,-dy));expect(await saved(page)).toEqual(expected);
 for(const remaining of [2,1,0]){await page.getByRole('button',{name:/^Wait/}).click();expected=act(expected,{type:'wait'}).state;expect(await saved(page)).toEqual(expected);expect(expected.vaultRest).toBe(remaining);}
 await expect(page.locator('[data-action="vault-toggle"]')).toContainText('1/1');
});
test('Vault target filter, Escape, zoom and reload do not spend a turn or preserve selection',async({page})=>{
 const {state}=deerVaultScene();await resume(page,state);const button=page.locator('[data-action="vault-toggle"]');await button.click();await expect(button).toHaveAttribute('aria-pressed','true');
 await expect(page.getByRole('button',{name:'Move north',exact:true})).toBeHidden();const box=(await page.locator('#board').boundingBox())!;await page.mouse.click(box.x+box.width/2,box.y+box.height/2);expect(await saved(page)).toEqual(state);
 await page.keyboard.press('Escape');await expect(button).toHaveAttribute('aria-pressed','false');await button.click();await page.getByRole('button',{name:'Zoom in',exact:true}).click();expect(await saved(page)).toEqual(state);
 await page.reload();await page.locator('[data-action="resume"]').click();await expect(page.locator('[data-action="vault-toggle"]')).toHaveAttribute('aria-pressed','false');expect(await saved(page)).toEqual(state);
});
for(const input of ['pointer','keyboard']as const)test('Bobcat '+input+' scrambles to safety, conceals from prey and restores rock state after reload',async({page},info)=>{
 await probe(page);const state=bobcatRockScene();await resume(page,state);await expect(page.getByRole('button',{name:/^(Hide|Climb|Pounce|Scramble)/})).toHaveCount(0);
 if(input==='pointer'){const b=page.getByRole('button',{name:'Move east',exact:true});if(info.project.use.hasTouch)await b.tap();else await b.click();}else await page.keyboard.press('ArrowRight');
 let expected=act(state,{type:'move',dx:1,dy:0}).state;expect(await saved(page)).toEqual(expected);expect(onRock(expected,levelOf(expected))).toBe(true);expect(expected.snakes[0].lastSeen).toBeNull();
 await expect(page.locator('#cover')).toHaveText('↑ On the rock');await expect(page.locator('#board')).toHaveAccessibleName(/On a rock; concealed from small prey/);
 await expect.poll(()=>page.evaluate(()=>window.rocklandArt.board.filter(p=>p.kind==='bobcat').map(p=>p.face))).toEqual([-1]);await expect.poll(()=>page.evaluate(()=>window.rocklandArt.bars)).toBeGreaterThan(0);
 expect(planPrey(expected).every(p=>!p.seesPlayer)).toBe(true);await page.screenshot({path:info.outputPath('bobcat-rock-refuge.png'),fullPage:true});
 await page.getByRole('button',{name:'Zoom in',exact:true}).click();await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);
 for(let i=0;i<6;i++){await page.getByRole('button',{name:/^Wait/}).click();expected=act(expected,{type:'wait'}).state;expect(await saved(page)).toEqual(expected);expect(expected.status).toBe('playing');}
 expect(Math.abs(expected.snakes[0].x-expected.mouse.x)+Math.abs(expected.snakes[0].y-expected.mouse.y)).toBeGreaterThan(1);
});
test('Bobcat descent into a visible Wolf remains fatal without triggering a ghost retry',async({page},info)=>{
 const before=bobcatRockScene(),state=act(before,{type:'move',dx:1,dy:0}).state;await resume(page,state);
 const button=page.getByRole('button',{name:'Move west',exact:true});if(info.project.use.hasTouch)await button.tap();else await button.click();
 const caught=act(state,{type:'move',dx:-1,dy:0}).state;expect(caught.status).toBe('caught');expect(await saved(page)).toEqual(caught);expect(caught.retries).toBe(0);
 await page.reload();await page.locator('[data-action="resume"]').click();await page.getByRole('button',{name:/Retry map/}).click();expect(await saved(page)).toEqual(act(caught,{type:'retry'}).state);
});
for(const species of ['deer','bobcat']as const)test(species+' native worker, nine explicit choices, art and small-screen accessibility',async({page},info)=>{
 await probe(page);await page.setViewportSize({width:320,height:568});await page.goto('./');await page.getByRole('button',{name:'New game'}).click();
 await expect(page.locator('.species-picker button')).toHaveCount(15);await expect(page.locator('[data-level="1"]')).toHaveCount(0);
 await page.getByRole('button',{name:species==='deer'?'Deer':'Bobcat',exact:true}).click();const go=(await page.locator('[data-level="1"]').boundingBox())!;expect(go.y+go.height).toBeLessThanOrEqual(568);
 await page.screenshot({path:info.outputPath(species+'-chooser-320.png'),fullPage:true});await page.locator('[data-level="1"]').click();await page.locator('[data-action="start-game"]').click();await expect(page.locator('#board')).toBeVisible();
 const s=await saved(page);expect(s.trip!.version).toBe(18);expect(s.species).toBe(species);expect(s.snakes).toHaveLength(0);expect(decodeSave(JSON.stringify(s))).toEqual(s);
 await expect.poll(()=>page.evaluate(kind=>window.rocklandArt.board.some(p=>p.kind===kind),species)).toBe(true);
 expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:info.outputPath(species+'-native-320.png'),fullPage:true});
});
test('supplied Deer/Bobcat originals are intact and the leaf crop renders',async({page,request},info)=>{
 for(const [kind,hash]of[['deer','f407d90c16afea1284199a3fc05319ec0d5747db4df819a4017a9be757b10b41'],['bobcat','2508f25d6f535d0ee9bdbcceab0545fd54ceb27a2fb14c4df2af09a8edcb2a89']]){
  const response=await request.get('./sprites/'+kind+'.webp');expect(response.ok()).toBe(true);expect(createHash('sha256').update(await response.body()).digest('hex')).toBe(hash);
 }
 await probe(page);const {state}=deerVaultScene(),leaf=state.food.find(p=>p.kind==='leaves')!;state.mouse=neighbors(leaf).find(p=>passable(levelOf(state),p)&&levelOf(state).tiles[p.y][p.x]!=='exit'&&!state.snakes.some(a=>a.x===p.x&&a.y===p.y))!;state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();await resume(page,state);
 await expect.poll(()=>page.evaluate(()=>window.rocklandArt.board.some(p=>p.kind==='leaves'))).toBe(true);await page.screenshot({path:info.outputPath('deer-leaf-art.png'),fullPage:true});
});
for(const species of ['deer','bobcat']as const)test(species+' real-input three-map homecoming, receipts, family and independent progression',async({page,browserName},info)=>{
 test.skip(browserName!=='chromium','Every engine covers native workers, mechanics and saves; one full UI journey per animal.');await probe(page);
 const trip=prepareTrip({species,difficulty:1,baseSeed:734111,exclude:[]}),maps=generateEncounterTrip(species,1,trip.seeds),proof=certifyTrip(maps,trip);expect(proof.status).toBe('survived');
 let expected=newGame(species,trip);await resume(page,expected);
 for(const a of proof.actions){
  if(a.type==='continue')await page.getByRole('button',{name:/Next map/}).click();
  else if(a.type==='move')await page.keyboard.press(arrow(a.dx,a.dy));else if(a.type==='wait')await page.getByRole('button',{name:/^Wait/}).click();else throw Error('Unexpected route action');
  expected=act(expected,a).state;expect(await saved(page)).toEqual(expected);
 }
 expect(expected.status).toBe('won');expect(expected.completed).toHaveLength(3);await expect(page.locator('.food-receipt')).toContainText(species==='deer'?'leaves':'rabbits');
 await expect.poll(()=>page.evaluate(kind=>window.rocklandArt.story.filter(p=>p.kind===kind).map(p=>p.face),species)).toEqual([1,1,1,-1]);await page.screenshot({path:info.outputPath(species+'-family.png'),fullPage:true});
 await page.getByRole('button',{name:/New game/}).click();await page.getByRole('button',{name:species==='deer'?'Deer':'Bobcat',exact:true}).click();await expect(page.locator('[data-level="2"]')).toBeEnabled();
 await page.locator('[data-action="animals"]').click();await page.getByRole('button',{name:'Fox',exact:true}).click();await expect(page.locator('[data-level="2"]')).toBeDisabled();
});
test('cancelling either new animal selection leaves an existing trip untouched',async({page})=>{
 const {state}=deerVaultScene();await resume(page,state);await page.getByRole('button',{name:'Out for Berries home'}).click();
 for(const name of ['Bobcat','Deer']){await page.getByRole('button',{name:'New game'}).click();await page.getByRole('button',{name,exact:true}).click();await page.locator('[data-level="1"]').click();await expect(page.locator('[data-action="start-game"]')).toBeEnabled();expect(await saved(page)).toEqual(state);await page.locator('[data-action="animals"]').click();await page.locator('[data-action="cancel-choice"]').click();}
});
