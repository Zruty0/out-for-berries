import {expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {test} from './fixtures';
import {bearThreatScene} from '../bear-threat-scenes';
import {act,planSnakes,visibleTiles,key,chargeTargets} from '../../src/game/engine';
import {SAVE_KEY,decodeSave} from '../../src/game/storage';
import type {GameState} from '../../src/game/types';
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!) as GameState,SAVE_KEY);
async function resume(page:Page,state:GameState){
 expect(decodeSave(JSON.stringify(state))).toEqual(state);
 await page.addInitScript(({k,v})=>{if(!localStorage.getItem(k))localStorage.setItem(k,v);},{k:SAVE_KEY,v:JSON.stringify(state)});
 await page.goto('./');await page.locator('[data-action="resume"]').click();
}
declare global{interface Window{bearPaint:{outlines:number;landings:number;sprites:number};}}
async function paintProbe(page:Page){
 await page.addInitScript(()=>{
  window.bearPaint={outlines:0,landings:0,sprites:0};
  const p=CanvasRenderingContext2D.prototype,reset=p.setTransform,stroke=p.strokeRect,fill=p.fillRect,draw=p.drawImage;
  p.setTransform=function(...args:unknown[]){if(this.canvas.id==='board')window.bearPaint={outlines:0,landings:0,sprites:0};Reflect.apply(reset,this,args);};
  p.strokeRect=function(...args:Parameters<typeof stroke>){if(this.canvas.id==='board'&&this.strokeStyle==='#f0b78b'&&this.getLineDash().join(',')==='3,3')window.bearPaint.outlines++;Reflect.apply(stroke,this,args);};
  p.fillRect=function(...args:Parameters<typeof fill>){if(this.canvas.id==='board'&&String(this.fillStyle).includes('247, 119, 96'))window.bearPaint.landings++;Reflect.apply(fill,this,args);};
  p.drawImage=function(...args:unknown[]){const source=args[0];if(this.canvas.id==='board'&&source instanceof HTMLCanvasElement&&source.dataset.sprite==='bear')window.bearPaint.sprites++;Reflect.apply(draw,this,args);};
 });
}
for(const species of ['rabbit','deer','moose'] as const)test(species+' native v19 preview, Start and saved names survive reload',async({page})=>{
 await page.goto('./');await page.locator('[data-action="new"]').click();await page.getByRole('button',{name:species[0].toUpperCase()+species.slice(1),exact:true}).click();await page.locator('[data-level="1"]').click();
 await expect(page.locator('[data-action="start-game"]')).toBeEnabled({timeout:30000});const names=await page.locator('.game-preview li').allTextContents();expect(names).toHaveLength(3);
 await page.locator('[data-action="start-game"]').click();await expect(page.locator('#board')).toBeVisible();
 const state=await saved(page);expect(state.trip?.version).toBe(19);expect(state.species).toBe(species);expect(state.snakes).toEqual([]);await expect(page.locator('#trail-name')).toHaveText(names[0]);
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(state);await expect(page.locator('#trail-name')).toHaveText(names[0]);
});
for(const species of ['rabbit','deer','moose'] as const)test(species+' Bear Grab uses Falcon-style outlines, exact saved capture and retry',async({page},info)=>{
 const state=bearThreatScene(species),plan=planSnakes(state).find(p=>p.kind==='bear')!,visible=visibleTiles(state);
 await paintProbe(page);await resume(page,state);
 await expect(page.locator('#observations')).toContainText('Grab after the next step, all threatened squares:');
 await expect(page.locator('#observations')).not.toContainText('direct-left-right');
 await expect.poll(()=>page.evaluate(()=>window.bearPaint.outlines)).toBe(plan.arc!.filter(p=>visible.has(key(p))).length);
 await expect.poll(()=>page.evaluate(()=>window.bearPaint.sprites)).toBeGreaterThan(0);
 await expect.poll(()=>page.evaluate(()=>window.bearPaint.landings)).toBeGreaterThan(0);
 expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
 await page.screenshot({path:info.outputPath(species+'-bear-grab.png'),fullPage:true});
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(state);
 await page.getByRole('button',{name:/^Wait/}).click();const next=act(state,{type:'wait'}).state;expect(next.status).toBe('caught');expect(await saved(page)).toEqual(next);
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(next);
 await page.locator('[data-action="retry"]').click();expect(await saved(page)).toEqual(act(next,{type:'retry'}).state);
});
test('Moose Charge cancels the outlined Grab and keeps the next stunned turn safe',async({page},info)=>{
 const state=bearThreatScene('moose'),bear=planSnakes(state).find(p=>p.kind==='bear')!,target=chargeTargets(state).find(p=>p.id===bear.id)!;expect(target).toBeDefined();
 await paintProbe(page);await resume(page,state);const button=page.locator('[data-action="distract-target"][data-id="'+bear.id+'"]');await expect(button).toBeVisible();
 if(info.project.use.hasTouch)await button.tap();else await button.click();
 const next=act(state,{type:'charge',id:bear.id,actor:'predator'}).state;expect(await saved(page)).toEqual(next);expect(next.status).toBe('playing');
 await expect(page.locator('#observations')).not.toContainText('Grab after the next step');await expect.poll(()=>page.evaluate(()=>window.bearPaint.outlines)).toBe(0);
 await page.getByRole('button',{name:/^Wait/}).click();expect(await saved(page)).toEqual(act(next,{type:'wait'}).state);
});
test('fogged Bear leaks no Grab outlines and cannot catch a newly arriving Rabbit',async({page})=>{
 const state=bearThreatScene('rabbit',true);await paintProbe(page);await resume(page,state);
 await expect(page.locator('#observations')).not.toContainText('Grab after the next step');await expect.poll(()=>page.evaluate(()=>window.bearPaint.outlines)).toBe(0);
 await page.keyboard.press('Shift+ArrowLeft');const next=act(state,{type:'bound',dx:-2,dy:0}).state;expect(next.status).toBe('playing');expect(await saved(page)).toEqual(next);
});
