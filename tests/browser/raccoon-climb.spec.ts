import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { test } from './fixtures';
import { raccoonClimbScene } from '../raccoon-climb-scenes';
import { act,levelOf,planSnakes } from '../../src/game/engine';
import { decodeSave,SAVE_KEY } from '../../src/game/storage';
import type { GameState } from '../../src/game/types';
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!)as GameState,SAVE_KEY);
async function resume(page:Page,s:GameState){
  expect(decodeSave(JSON.stringify(s))).toEqual(s);
  await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(s)});
  await page.goto('./');await page.locator('[data-action="resume"]').click();
}
declare global {interface Window {raccoonClimbArt:{raccoons:number;bars:number}}}
async function probe(page:Page){await page.addInitScript(()=>{
  window.raccoonClimbArt={raccoons:0,bars:0};const p=CanvasRenderingContext2D.prototype,draw=p.drawImage,stroke=p.stroke,transform=p.setTransform;
  p.setTransform=function(...args:unknown[]):void{if(this.canvas.id==='board')window.raccoonClimbArt={raccoons:0,bars:0};Reflect.apply(transform,this,args);};
  p.drawImage=function(...args:unknown[]):void{const source=args[0];if(this.canvas.id==='board'&&source instanceof HTMLCanvasElement&&source.dataset.sprite==='raccoon')window.raccoonClimbArt.raccoons++;Reflect.apply(draw,this,args);};
  p.stroke=function(...args:unknown[]):void{if(this.canvas.id==='board'&&this.strokeStyle==='#f5df9f')window.raccoonClimbArt.bars++;Reflect.apply(stroke,this,args);};
});}
for(const version of [9,10,11]as const)for(const input of ['pointer','Enter','Space','c']as const)test('Raccoon v'+version+' '+input+' Climb cancels adjacent Wolf, persists Tall refuge and restores grounded controls',async({page},info)=>{
  await probe(page);if(input==='pointer')await page.setViewportSize({width:320,height:568});
  const state=raccoonClimbScene(version);await resume(page,state);
  const climb=page.getByRole('button',{name:/^Climb/});await expect(climb).toBeEnabled();await expect(climb).toHaveAttribute('aria-pressed','false');
  expect(planSnakes(state)[0].to).toEqual(state.mouse);
  if(input==='pointer'){if(info.project.use.hasTouch)await climb.tap();else await climb.click();}
  else if(input==='c')await page.keyboard.press('c');else{await climb.focus();await page.keyboard.press(input);}
  let expected=act(state,{type:'climb'}).state;expect(await saved(page)).toEqual(expected);expect(expected.status).toBe('playing');expect(expected.turn).toBe(1);
  await expect(page.locator('#cover')).toHaveText('↑ In the tree');await expect(page.locator('#map-hint')).toContainText('Tall view');await expect(page.locator('#board')).toHaveAccessibleName(/Raccoon.*Climbed/);
  await expect(page.getByRole('button',{name:/^Descend/})).toHaveAttribute('aria-pressed','true');await expect(page.getByRole('button',{name:/^Move /})).toHaveCount(0);
  await expect.poll(()=>page.evaluate(()=>window.raccoonClimbArt.raccoons)).toBeGreaterThan(0);await expect.poll(()=>page.evaluate(()=>window.raccoonClimbArt.bars)).toBe(1);
  for(const key of ['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'])await page.keyboard.press(key);expect(await saved(page)).toEqual(expected);
  const board=(await page.locator('#board').boundingBox())!;await page.mouse.click(board.x+board.width*.6,board.y+board.height*.5);expect(await saved(page)).toEqual(expected);
  await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);expect(planSnakes(await saved(page))).toEqual(planSnakes(expected));
  if(input==='pointer'){
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    const button=(await page.getByRole('button',{name:/^Descend/}).boundingBox())!;expect(button.width).toBeGreaterThanOrEqual(44);expect(button.height).toBeGreaterThanOrEqual(44);
    await page.screenshot({path:info.outputPath('raccoon-climbed-v'+version+'-320.png'),fullPage:true});
    if(version===11)expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
  }
  await page.getByRole('button',{name:/^Wait/}).click();expected=act(expected,{type:'wait'}).state;expect(await saved(page)).toEqual(expected);expect(expected.levelScore).toBe(0);expect(expected.climbed).toBe(true);
  if(input==='c')await page.keyboard.press('c');else{const down=page.getByRole('button',{name:/^Descend/});if(input==='pointer')await down.click();else{await down.focus();await page.keyboard.press(input);}}
  expected=act(expected,{type:'descend'}).state;expect(await saved(page)).toEqual(expected);expect(expected.climbed).toBe(false);expect(expected.turn).toBe(3);
  await expect(page.getByRole('button',{name:/^Climb/})).toBeEnabled();await expect(page.locator('#cover')).not.toContainText('In the tree');await expect.poll(()=>page.evaluate(()=>window.raccoonClimbArt.bars)).toBe(0);
  await expect(page.getByRole('button',{name:/^Move /}).first()).toBeVisible();await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);
});
test('Raccoon Climb respects another-tab protection and retry restores grounded original map',async({page})=>{
  const state=raccoonClimbScene(11);await resume(page,state);
  await page.evaluate(key=>dispatchEvent(new StorageEvent('storage',{key,newValue:'another save'})),SAVE_KEY);
  await page.getByRole('button',{name:/^Climb/}).click();expect(await saved(page)).toEqual(state);await expect(page.locator('#storage-warning-text')).toContainText('Another tab changed');
  await page.reload();await page.locator('[data-action="resume"]').click();await page.getByRole('button',{name:/^Wait/}).click();const caught=act(state,{type:'wait'}).state;expect(caught.status).toBe('caught');expect(await saved(page)).toEqual(caught);
  await page.getByRole('button',{name:/Try this trail again/}).click();const retry=act(caught,{type:'retry'}).state;expect(await saved(page)).toEqual(retry);expect(retry.climbed).toBeFalsy();expect(retry.trip).toEqual(state.trip);expect(levelOf(retry)).toEqual(levelOf(state));
});
