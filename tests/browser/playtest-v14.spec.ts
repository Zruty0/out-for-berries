import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { test } from './fixtures';
import { playtestApexScene,playtestEnding,bearLargeScene,wolfSightScene } from '../playtest-scenes';
import { thicketScene } from '../thicket-scenes';
import { act,dazeTargets,chargeTargets,wolfPath } from '../../src/game/engine';
import { SAVE_KEY,decodeSave } from '../../src/game/storage';
import { hungerGauge } from '../../src/game/hunger';
import type { GameState } from '../../src/game/types';
const saved=(p:Page)=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)!)as GameState,SAVE_KEY);
async function resume(page:Page,s:GameState){
 expect(decodeSave(JSON.stringify(s))).toEqual(s);await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(s)});
 await page.goto('./');await page.locator('[data-action="resume"]').click();
}
for(const species of ['wolf','bear']as const)test(species+' v14 bottom gauge beside Wait, accessible midpoint and exact reserve across hungry pickup/reload at320',async({page},info)=>{
 await page.setViewportSize({width:320,height:568});const s=playtestApexScene(species,99);await resume(page,s);const meter=page.getByRole('meter',{name:'Hunger'});
 await expect(meter).toHaveAttribute('aria-valuemin','0');await expect(meter).toHaveAttribute('aria-valuemax','200');await expect(meter).toHaveAttribute('aria-valuenow','99');await expect(meter).toHaveAttribute('aria-valuetext','Hungry');await expect(page.locator('#cover')).toBeHidden();
 const m=(await meter.boundingBox())!,w=(await page.getByRole('button',{name:/^Wait/}).boundingBox())!;expect(Math.abs(m.y-w.y)).toBeLessThan(2);expect(m.x).toBeGreaterThan(w.x);expect(m.y+m.height).toBeLessThanOrEqual(568);expect(m.width).toBeGreaterThanOrEqual(82);
 expect(await page.locator('.hunger-track').evaluate(e=>getComputedStyle(e,'::after').borderLeftWidth)).toBe('2px');
 const before=s;await page.keyboard.press('Escape');expect(await saved(page)).toEqual(before);await page.keyboard.press(species==='wolf'?'c':'ArrowRight');
 const expected=act(s,{type:'move',dx:1,dy:species==='wolf'?1:0}).state;expect(await saved(page)).toEqual(expected);await expect(meter).toHaveAttribute('aria-valuenow',String(hungerGauge(expected)));expect(expected.hunger!.reserve).toBeLessThan(200);
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);
 expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);await page.screenshot({path:info.outputPath(species+'-gauge-320.png'),fullPage:true});
});
for(const coLocated of [false,true])for(const landing of [false,true])test('Bear large Deer '+(coLocated?'on a berry ':'')+(landing?'landing capture':'excluded from adjacent Grab')+' matches pointer controls',async({page},info)=>{
 const s=bearLargeScene(landing,coLocated);await resume(page,s);const b=page.getByRole('button',{name:'Move east',exact:true});if(info.project.use.hasTouch)await b.tap();else await b.click();
 const expected=act(s,{type:'move',dx:1,dy:0}).state;expect(await saved(page)).toEqual(expected);expect(expected.tally.deer??0).toBe(landing?1:0);if(!landing)expect(expected.tally.rabbit).toBe(1);if(coLocated)expect(expected.tally.berry).toBe(1);
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);
});
test('Hungry Wolf cannot use remembered tree shadow as second cell, including pointer preview and keyboard',async({page})=>{
 const {state:s,dx,dy,first,second}=wolfSightScene();await resume(page,s);const name=dy<0?'north':dy>0?'south':dx>0?'east':'west';
 const b=page.locator('[data-action="'+name+'"]');await expect(b).toBeVisible();await expect(b).not.toHaveAccessibleName(/ then /);expect(wolfPath(s,dx,dy)).toEqual([first]);
 await b.focus();await page.keyboard.press('Enter');const n=act(s,{type:'move',dx,dy}).state;expect(await saved(page)).toEqual(n);expect(n.mouse).toEqual(first);expect(n.mouse).not.toEqual(second);
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(n);
});
for(const species of ['badger','moose']as const)test(species+' default outlined target survives redraw/zoom/reload without ability activation or overlapping move controls',async({page},info)=>{
 const {state:s,target}=thicketScene(species);await page.setViewportSize({width:320,height:568});await resume(page,s);
 const t=page.locator('.distract-target[data-id="'+target.id+'"]');await expect(t).toBeVisible();
 for(const action of ['zoom-in','zoom-out','zoom-fit'])await page.locator('[data-action="'+action+'"]').click();expect(await saved(page)).toEqual(s);await expect(t).toBeVisible();
 await page.reload();await page.locator('[data-action="resume"]').click();await expect(t).toBeVisible();
 const boxes=await page.locator('.map-step:visible').evaluateAll(elements=>elements.map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].join(',');}));expect(new Set(boxes).size).toBe(boxes.length);
 expect((species==='badger'?dazeTargets(s):chargeTargets(s)).some(p=>p.id===target.id)).toBe(true);await page.screenshot({path:info.outputPath(species+'-default-targets-320.png'),fullPage:true});await t.focus();await page.keyboard.press('Space');
 const expected=act(s,{type:species==='badger'?'daze':'charge',...target}).state;expect(await saved(page)).toEqual(expected);await expect(page.locator('#observations')).toContainText('stunned; skips next turn');
});
for(const species of ['wolf','bear']as const)for(const hungry of [false,true])test(species+' v14 '+(hungry?'Hungry':'Sated')+' receipts and family ending survive reload with independent advancement',async({page})=>{
 const {state:s}=playtestEnding(species,hungry);expect(s.status).toBe(species==='bear'&&hungry?'home-hungry':'won');await resume(page,s);
 await expect(page.locator('#story-art')).toBeVisible();await expect(page.getByRole('heading',{name:species==='bear'&&hungry?'Home, but hungry.':'Home, at last.',exact:true})).toBeVisible();
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(s);await page.locator('[data-action="new"]').click();await page.getByRole('button',{name:species==='wolf'?'Wolf':'Bear',exact:true}).click();
 await expect(page.getByRole('button',{name:species==='bear'&&hungry?'Level 2, locked':'Level 2',exact:true}))[species==='bear'&&hungry?'toBeDisabled':'toBeEnabled']();
});
