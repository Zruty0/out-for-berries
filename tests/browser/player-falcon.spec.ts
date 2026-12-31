import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { test } from './fixtures';
import { playerFalconScene,playerFalconTreeScene,playerFalconOwlScene,playerFalconShelteredScene } from '../player-falcon-scenes';
import { act,newGame,flightChoices } from '../../src/game/engine';
import { decodeSave,SAVE_KEY } from '../../src/game/storage';
import { generateFalconTrip } from '../../src/game/falcon-generator';
import { certifyFalcon } from '../../src/game/falcon-certificate';
import type { Action,GameState } from '../../src/game/types';
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!) as GameState,SAVE_KEY);
async function resume(page:Page,state:GameState){expect(decodeSave(JSON.stringify(state))).toEqual(state);await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(state)});await page.goto('./');await page.locator('[data-action="resume"]').click();}
const target=(page:Page,dx:number,dy:number)=>page.locator(`[data-action="fly-target"][data-dx="${dx}"][data-dy="${dy}"]`);
async function input(page:Page,action:Action,touch=false){const button=action.type==='fly'?target(page,action.dx,action.dy):page.locator(`[data-action="${action.type}"]`);if(touch)await button.tap();else await button.click();}

test('Falcon native worker, fifteen animals, supplied art, no hunger and accessible 320px controls',async({page},info)=>{
 await page.setViewportSize({width:320,height:568});await page.goto('./');await page.getByRole('button',{name:'New game'}).click();
 await expect(page.locator('.species-picker button')).toHaveCount(15);await expect(page.locator('[data-level="1"]')).toHaveCount(0);
 await page.getByRole('button',{name:'Falcon',exact:true}).click();const go=page.locator('[data-level="1"]'),box=(await go.boundingBox())!;expect(box.y+box.height).toBeLessThanOrEqual(568);
 await page.screenshot({path:info.outputPath('falcon-chooser-320.png'),fullPage:true});await go.click();await page.locator('[data-action="start-game"]').click();await expect(page.locator('#board')).toBeVisible({timeout:60000});
 const s=await saved(page);expect(s.species).toBe('falcon');expect(s.trip!.version).toBe(17);expect(s.flight).toEqual({heading:null,steps:0});expect(s.hunger).toBeUndefined();expect(s.snakes).toEqual([]);expect(s.competitors).toEqual([]);expect(decodeSave(JSON.stringify(s))).toEqual(s);
 await expect(page.locator('.abilities button')).toHaveCount(2);await expect(page.locator('.abilities button').first()).toHaveText('Stop Slow down');await expect(page.locator('#wait')).toBeDisabled();await expect(page.getByRole('button',{name:'Preview Off',exact:true})).toBeVisible();
 await expect(page.getByRole('meter',{name:'Hunger'})).toHaveCount(0);await expect(page.locator('#cover')).toHaveText('Stopped');await expect(page.locator('.flight-target:visible')).toHaveCount(flightChoices(s).length);
 expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:info.outputPath('falcon-native-320.png'),fullPage:true});await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(s);
});
for(const mode of ['double','arc'] as const)test('Falcon '+mode+' capture previews cost zero turns and committed pointer flight reloads exactly',async({page},info)=>{
 const {state,choice}=playerFalconScene(mode);await page.setViewportSize({width:320,height:568});await resume(page,state);
 await page.getByRole('button',{name:'Preview Off',exact:true}).click();await input(page,{type:'fly',dx:choice.dx,dy:choice.dy},!!info.project.use.hasTouch);
 expect(await saved(page)).toEqual(state);await expect(page.locator('#observations')).toContainText('Selected flight');await expect(page.locator('#observations')).toContainText(mode==='double'?'path capture; no arc':'direct then left then right');
 await page.screenshot({path:info.outputPath('falcon-'+mode+'-preview.png'),fullPage:true});await page.keyboard.press('Escape');expect(await saved(page)).toEqual(state);
 await expect(page.getByRole('button',{name:'Preview On',exact:true})).toBeVisible();await input(page,{type:'fly',dx:choice.dx,dy:choice.dy},!!info.project.use.hasTouch);await input(page,{type:'fly',dx:choice.dx,dy:choice.dy},!!info.project.use.hasTouch);
 const next=act(state,{type:'fly',dx:choice.dx,dy:choice.dy}).state;expect(next.turn).toBe(state.turn+1);expect(next.tally.mouse).toBe(1);expect(next.tally.rabbit??0).toBe(mode==='double'?1:0);expect(await saved(page)).toEqual(next);expect(decodeSave(JSON.stringify(next))).toEqual(next);
 if(mode==='double')await expect(page.locator('#wait')).toBeDisabled();else await expect(page.getByRole('button',{name:/^Stop/})).toBeEnabled();
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(next);await expect(page.getByRole('button',{name:'Preview On',exact:true})).toBeVisible();await expect(page.locator('#observations')).not.toContainText('Selected flight');
});
test('Falcon keyboard bend, slow, stop and reversal match explicit map flight controls',async({page})=>{
 let {state}=playerFalconScene('bend');await resume(page,state);await page.locator('#board').focus();
 await page.keyboard.press('Shift+ArrowRight');state=act(state,{type:'fly',dx:2,dy:-1}).state;expect(await saved(page)).toEqual(state);expect(state.flight).toEqual({heading:{x:1,y:0},steps:2});
 await page.keyboard.press('Space');await page.keyboard.press('ArrowLeft');expect(await saved(page)).toEqual(state);
 await page.keyboard.press('ArrowRight');state=act(state,{type:'fly',dx:1,dy:0}).state;expect(await saved(page)).toEqual(state);
 await page.keyboard.press('Space');state=act(state,{type:'stop'}).state;expect(await saved(page)).toEqual(state);expect(state.flight).toEqual({heading:null,steps:0});
 await page.keyboard.press('ArrowLeft');state=act(state,{type:'fly',dx:-1,dy:0}).state;expect(await saved(page)).toEqual(state);expect(state.flight!.heading).toEqual({x:-1,y:0});
});
test('Falcon complete real-input three-trail homecoming, family art and independent progression',async({page},info)=>{
 test.setTimeout(120000);const trip={version:17 as const,difficulty:1,seeds:[835111,835222,835333]},proof=certifyFalcon(generateFalconTrip('falcon',1,trip.seeds),trip);expect(proof.status).toBe('survived');let state=newGame('falcon',trip);await resume(page,state);
 for(const action of proof.actions){await input(page,action,!!info.project.use.hasTouch);state=act(state,action).state;expect(await saved(page)).toEqual(state);expect(decodeSave(JSON.stringify(state))).toEqual(state);}
 expect(state.status).toBe('won');await expect(page.getByRole('heading',{name:/Dinner is served/})).toBeVisible();await page.screenshot({path:info.outputPath('falcon-family.png'),fullPage:true});
 await page.getByRole('button',{name:/New game/}).click();await page.getByRole('button',{name:'Falcon',exact:true}).click();await expect(page.locator('[data-level="2"]')).toBeEnabled();await page.locator('[data-action="animals"]').click();await page.getByRole('button',{name:'Mouse',exact:true}).click();await expect(page.locator('[data-level="2"]')).toBeDisabled();
});
test('Falcon replacement cancellation and cross-tab pause preserve the active momentum save',async({page,context})=>{
 const {state,choice}=playerFalconScene();await resume(page,state);await page.locator('[data-action="home"]').click();await page.getByRole('button',{name:/New game/}).click();await page.getByRole('button',{name:'Rabbit',exact:true}).click();await page.locator('[data-level="1"]').click();await expect(page.locator('[data-action="start-game"]')).toBeEnabled();expect(await saved(page)).toEqual(state);
 await page.locator('[data-action="animals"]').click();await page.getByRole('button',{name:'Back',exact:true}).click();await page.locator('[data-action="resume"]').click();const other=await context.newPage();await other.goto('./');await other.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:JSON.stringify({...state,message:'Another tab owns this trip.'})});
 await expect(page.locator('.storage-warning')).toContainText('Another tab changed this game');const raw=await saved(page);await input(page,{type:'fly',dx:choice.dx,dy:choice.dy});expect(await saved(page)).toEqual(raw);await other.close();
});
test('Falcon two-tap preview cancels instead of switching targets, persists its mode and paints no numbers or blue boxes',async({page},info)=>{
 await page.addInitScript(()=>{
  const w=window as unknown as {paints:{method:string;value:string}[]};w.paints=[];
  const ctx=CanvasRenderingContext2D.prototype,text=ctx.fillText,stroke=ctx.strokeRect,fill=ctx.fillRect;
  ctx.fillText=function(...args){if(this.canvas.id==='board')w.paints.push({method:'text',value:String(args[0])});return Reflect.apply(text,this,args);};
  ctx.strokeRect=function(...args){if(this.canvas.id==='board')w.paints.push({method:'stroke',value:String(this.strokeStyle)+':'+this.getLineDash().join(',')});return Reflect.apply(stroke,this,args);};
  ctx.fillRect=function(...args){if(this.canvas.id==='board')w.paints.push({method:'fill',value:String(this.fillStyle)});return Reflect.apply(fill,this,args);};
 });
 const {state,choice}=playerFalconScene('arc');await resume(page,state);
 const paint=()=>page.evaluate(()=>(window as unknown as {paints:{method:string;value:string}[]}).paints);
 expect((await paint()).some(p=>p.method==='text'&&/^\d+$/.test(p.value))).toBe(false);expect((await paint()).some(p=>p.method==='stroke'&&p.value.startsWith('#c0ddf5'))).toBe(false);
 await page.getByRole('button',{name:'Preview Off',exact:true}).click();const action:Action={type:'fly',dx:choice.dx,dy:choice.dy};await input(page,action,!!info.project.use.hasTouch);
 expect((await paint()).some(p=>p.method==='fill'&&p.value.includes('219')&&p.value.includes('231'))).toBe(true);
 expect((await paint()).some(p=>p.method==='stroke'&&p.value==='#dbe799:3,3')).toBe(true);
 await page.evaluate(()=>(window as unknown as {paints:unknown[]}).paints=[]);
 const other=flightChoices(state).find(p=>p.dx!==choice.dx||p.dy!==choice.dy)!;await input(page,{type:'fly',dx:other.dx,dy:other.dy},!!info.project.use.hasTouch);
 expect((await paint()).some(p=>p.method==='stroke'&&p.value==='#dbe799:3,3')).toBe(false);
 expect(await saved(page)).toEqual(state);await expect(page.locator('#observations')).not.toContainText('Selected flight');await expect(page.getByRole('button',{name:'Preview On',exact:true})).toBeVisible();
 await input(page,action,!!info.project.use.hasTouch);await page.locator('#trail-name').click();expect(await saved(page)).toEqual(state);await expect(page.locator('#observations')).not.toContainText('Selected flight');
 await input(page,action,!!info.project.use.hasTouch);const box=(await target(page,choice.dx,choice.dy).boundingBox())!;
 const empty={x:box.x+box.width/2-choice.dx*box.width,y:box.y+box.height/2-choice.dy*box.height};
 if(info.project.use.hasTouch)await page.touchscreen.tap(empty.x,empty.y);else await page.mouse.click(empty.x,empty.y);
 expect(await saved(page)).toEqual(state);await expect(page.locator('#observations')).not.toContainText('Selected flight');
 await input(page,action,!!info.project.use.hasTouch);await page.keyboard.press('Escape');expect(await saved(page)).toEqual(state);
 // Keyboard/assistive activation obeys the same two-step contract.
 await target(page,choice.dx,choice.dy).press('Enter');expect(await saved(page)).toEqual(state);await target(page,choice.dx,choice.dy).press('Enter');const next=act(state,action).state;expect(await saved(page)).toEqual(next);
 const following=flightChoices(next)[0];await input(page,{type:'fly',dx:following.dx,dy:following.dy},!!info.project.use.hasTouch);expect(await saved(page)).toEqual(next);
 await page.reload();await page.locator('[data-action="resume"]').click();await expect(page.getByRole('button',{name:'Preview On',exact:true})).toBeVisible();await expect(page.locator('#observations')).not.toContainText('Selected flight');
 await page.getByRole('button',{name:'Preview On',exact:true}).click();await input(page,{type:'fly',dx:following.dx,dy:following.dy},!!info.project.use.hasTouch);expect(await saved(page)).toEqual(act(next,{type:'fly',dx:following.dx,dy:following.dy}).state);
});
for(const kind of ['owl','squirrel'] as const)test('Falcon grab preview excludes sheltered '+kind,async({page},info)=>{
 await page.addInitScript(()=>{
  const w=window as unknown as {grabOutlines:string[]};w.grabOutlines=[];const stroke=CanvasRenderingContext2D.prototype.strokeRect;
  CanvasRenderingContext2D.prototype.strokeRect=function(...args){if(this.canvas.id==='board'&&this.strokeStyle==='#dbe799'&&this.getLineDash().join(',')==='3,3')w.grabOutlines.push(args.join(','));return Reflect.apply(stroke,this,args);};
 });
 const {state,choice}=playerFalconShelteredScene(kind);await resume(page,state);await page.getByRole('button',{name:'Preview Off',exact:true}).click();await input(page,{type:'fly',dx:1,dy:0},!!info.project.use.hasTouch);
 const outlines=await page.evaluate(()=>(window as unknown as {grabOutlines:string[]}).grabOutlines);expect(new Set(outlines).size).toBe(choice.arc.length);
 const landing=(await target(page,1,0).boundingBox())!,board=(await page.locator('#board').boundingBox())!;
 const protectedX=landing.x+landing.width-board.x+3,protectedY=landing.y-board.y+3;
 expect(outlines.some(s=>{const [x,y]=s.split(',').map(Number);return Math.abs(x-protectedX)<.1&&Math.abs(y-protectedY)<.1;})).toBe(false);
 expect(await saved(page)).toEqual(state);await page.screenshot({path:info.outputPath('falcon-protected-'+kind+'-preview.png'),fullPage:true});
});
test('Falcon lands and Stops above a real tree with exact saved heading',async({page},info)=>{
 const {state,choice}=playerFalconTreeScene();await resume(page,state);const action:Action={type:'fly',dx:choice.dx,dy:choice.dy};await input(page,action,!!info.project.use.hasTouch);
 const landed=act(state,action).state;expect(await saved(page)).toEqual(landed);await expect(page.getByRole('button',{name:'Stop',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Stop',exact:true}).click();const stopped=act(landed,{type:'stop'}).state;expect(await saved(page)).toEqual(stopped);
 await page.screenshot({path:info.outputPath('falcon-tree-hover.png'),fullPage:true});await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(stopped);expect(decodeSave(JSON.stringify(stopped))).toEqual(stopped);
});
test('Falcon Owl observes, flees an observed approach, and patrols after retreat across reload',async({page},info)=>{
 let {state}=playerFalconOwlScene();await resume(page,state);await expect(page.locator('#observations')).toContainText('watching Falcon');
 await input(page,{type:'fly',dx:1,dy:0},!!info.project.use.hasTouch);state=act(state,{type:'fly',dx:1,dy:0}).state;expect(await saved(page)).toEqual(state);await expect(page.locator('#observations')).toContainText('owl: sees you; fleeing');
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(state);await expect(page.locator('#observations')).toContainText('owl: sees you; fleeing');
 await page.getByRole('button',{name:'Stop',exact:true}).click();state=act(state,{type:'stop'}).state;await input(page,{type:'fly',dx:-1,dy:0},!!info.project.use.hasTouch);state=act(state,{type:'fly',dx:-1,dy:0}).state;expect(await saved(page)).toEqual(state);await expect(page.locator('#observations')).toContainText('owl: sees you; patrolling');
 await page.screenshot({path:info.outputPath('owl-patrolling-after-retreat.png'),fullPage:true});
});
