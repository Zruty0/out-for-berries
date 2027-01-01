import {expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {test} from './fixtures';
import {HELP_CONTENT,helpFoods} from '../../src/help-content';
import {ANIMAL_ROWS,PROFILE_KEY} from '../../src/game/unlocks';
import {SAVE_KEY} from '../../src/game/storage';
import {DATA_PREFIX} from '../../src/game/progress-epoch';
import {act,levelOf,newGame} from '../../src/game/engine';
import {helpScene} from '../help-scenes';
import {playerFalconScene} from '../player-falcon-scenes';
import type {GameState} from '../../src/game/types';
const storage=(page:Page)=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));
async function resume(page:Page,state:GameState){
 await page.addInitScript(({k,v})=>{if(!localStorage.getItem(k))localStorage.setItem(k,v);},{k:SAVE_KEY,v:JSON.stringify(state)});
 await page.goto('./');await page.locator('[data-action="resume"]').click();await expect(page.locator('#board')).toBeVisible();
}
for(const species of ANIMAL_ROWS.flat())test(species+' help has authored pictures, sorted current points, one screenshot and zero-turn accessible navigation',async({page},info)=>{
 await page.setViewportSize({width:320,height:568});await page.emulateMedia({reducedMotion:'reduce'});
 const {state,selection}=helpScene(species),content=HELP_CONTENT[species];await resume(page,state);
 if(selection==='bound'||selection==='vault')await page.locator('[data-action="'+selection+'-toggle"]').click();
 const before=await storage(page),observations=await page.locator('#observations').textContent(),button=page.getByRole('button',{name:'Help for '+content.name});
 const box=(await button.boundingBox())!;expect(box.width).toBeGreaterThanOrEqual(44);expect(box.height).toBeGreaterThanOrEqual(44);
 const header=(await page.locator('.masthead').boundingBox())!;expect(box.y).toBeGreaterThanOrEqual(header.y);expect(box.y+box.height).toBeLessThanOrEqual(header.y+header.height);expect(Math.abs(box.x+box.width-header.x-header.width)).toBeLessThan(2);
 await expect(page.locator('.masthead [data-action="help"]')).toHaveCount(1);await expect(page.locator('main [data-action="help"]')).toHaveCount(0);
 if(info.project.use.hasTouch)await button.tap();else await button.click();
 const dialog=page.getByRole('dialog',{name:content.name});await expect(dialog).toBeVisible();
 await expect(dialog.locator('.help-fact')).toHaveText(content.fact);await expect(dialog.locator('.help-portrait')).toHaveAttribute('data-help-sprite',species);
 await expect(dialog.locator('h3')).toHaveText(['Food · points','Predators','Special rules']);await expect(dialog.locator('.help-rules li')).toHaveCount(content.rules.length);
 const actual=await dialog.locator('.help-foods li').evaluateAll(es=>es.map(e=>({kind:(e as HTMLElement).dataset.food,points:Number((e as HTMLElement).dataset.points)})));
 expect(actual).toEqual(helpFoods(species,levelOf(state)).map(f=>({kind:f.kind,points:f.points})));expect(actual.map(f=>f.points)).toEqual(actual.map(f=>f.points).sort((a,b)=>a-b));
 await expect(dialog.locator('.help-predators li')).toHaveCount(content.predators.length);if(!content.predators.length)await expect(dialog.locator('.help-none')).toHaveText('None.');
 await expect.poll(()=>dialog.locator('canvas').evaluateAll(es=>es.every(e=>{const c=e as HTMLCanvasElement,d=c.getContext('2d')!.getImageData(0,0,c.width,c.height).data;return d.some((v,i)=>i%4===3&&v>0);}))).toBe(true);
 for(const key of ['ArrowUp','ArrowRight','w','a','c','f','p','h'])await page.keyboard.press(key);
 await page.evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true})));
 await expect(dialog).toBeVisible();expect(await storage(page)).toEqual(before);await expect(page.locator('#observations')).toHaveText(observations!);
 expect(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
 if(['mouse','bear','falcon'].includes(species))await page.screenshot({path:info.outputPath(species+'-help-top.png'),fullPage:true});
 const shot=dialog.locator('img');await expect(shot).toHaveCount(1);await expect(shot).toHaveAttribute('alt',content.shot);await shot.scrollIntoViewIfNeeded();await expect.poll(()=>shot.evaluate(e=>(e as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
 if(['mouse','bear','falcon'].includes(species))await page.screenshot({path:info.outputPath(species+'-help-bottom.png'),fullPage:true});
 const back=dialog.getByRole('button',{name:'Close '+content.name+' help'});await back.focus();await page.keyboard.press('Tab');expect(await page.evaluate(()=>document.activeElement?.closest('dialog')?.id)).toBe('animal-help');
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(button).toBeFocused();expect(await storage(page)).toEqual(before);
 if(selection==='bound'||selection==='vault')await expect(page.locator('#hide')).toHaveAttribute('aria-pressed','true');
 await button.click();await page.getByRole('button',{name:'Close '+content.name+' help'}).click();expect(await storage(page)).toEqual(before);
 await page.getByRole('button',{name:/^(Wait|Stop)/}).click();const next=act(state,{type:species==='falcon'?'stop':'wait'}).state;expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(next);
});
test('selected-animal help before Start survives a background refresh, restores focus, preserves preview and old save',async({page})=>{
 const state=newGame('mouse',{version:18,difficulty:1,seeds:[835111,835222,835333]});await resume(page,state);await page.getByRole('button',{name:'Out for Berries home'}).click();
 await page.locator('[data-action="new"]').click();await page.getByRole('button',{name:'Bear',exact:true}).click();await page.locator('[data-level="1"]').click();await expect(page.locator('[data-action="start-game"]')).toBeEnabled({timeout:30000});
 const before=await storage(page),names=await page.locator('.game-preview li').allTextContents();await expect(page.locator('.masthead [data-action="help"]')).toHaveAccessibleName('Help for Bear');await expect(page.locator('main [data-action="help"]')).toHaveCount(0);await page.getByRole('button',{name:'Help for Bear'}).click();
 const dialog=page.getByRole('dialog',{name:'Bear'});await expect(dialog.locator('.help-foods li strong')).toHaveText(helpFoods('bear').map(f=>String(f.points)));
 await page.evaluate(k=>dispatchEvent(new StorageEvent('storage',{key:k})),PROFILE_KEY);await expect(dialog).toBeVisible();await expect(page.locator('[data-action="start-game"]')).toBeEnabled();
 await dialog.getByRole('button',{name:'Close Bear help'}).click();await expect(page.getByRole('button',{name:'Help for Bear'})).toBeFocused();expect(await storage(page)).toEqual(before);expect(await page.locator('.game-preview li').allTextContents()).toEqual(names);
});
test('help does not cancel Falcon selected flight or toggle its persisted Preview mode',async({page})=>{
 const {state,choice}=playerFalconScene('arc');await page.addInitScript(p=>localStorage.setItem(p+'falcon-preview:v1','on'),DATA_PREFIX);await resume(page,state);
 const target=page.locator('[data-action="fly-target"][data-dx="'+choice.dx+'"][data-dy="'+choice.dy+'"]');await target.click();await expect(page.locator('#observations')).toContainText('Selected flight:');
 const before=await storage(page),observations=await page.locator('#observations').textContent();await page.getByRole('button',{name:'Help for Falcon'}).click();await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);await page.getByRole('button',{name:'Help for Falcon'}).click();await page.getByRole('button',{name:'Close Falcon help'}).click();
 expect(await storage(page)).toEqual(before);await expect(page.locator('#observations')).toHaveText(observations!);await target.click();expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(act(state,{type:'fly',dx:choice.dx,dy:choice.dy}).state);
});
test('cross-tab run conflict while help is open never overwrites the other save on close',async({page})=>{
 const state=newGame('mouse',{version:18,difficulty:1,seeds:[835111,835222,835333]});await resume(page,state);await page.getByRole('button',{name:'Help for Mouse'}).click();
 const other=act(state,{type:'wait'}).state;await page.evaluate(({k,v})=>{localStorage.setItem(k,v);dispatchEvent(new StorageEvent('storage',{key:k,newValue:v}));},{k:SAVE_KEY,v:JSON.stringify(other)});
 await expect(page.getByRole('dialog')).toBeVisible();await page.getByRole('button',{name:'Close Mouse help'}).click();await expect(page.locator('#storage-warning-text')).toContainText('Another tab changed');await page.getByRole('button',{name:/^Wait/}).click();expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(other);
});
