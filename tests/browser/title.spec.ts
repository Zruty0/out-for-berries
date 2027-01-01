import {expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {test} from './fixtures';
import {newGame} from '../../src/game/engine';
import {SAVE_KEY,difficultyBestKey} from '../../src/game/storage';
import {mouseEnding} from '../unlock-scenes';
import {apexEnding} from '../apex-scenes';

async function minimalTitle(page:Page){
 const title=page.locator('.title-card');await expect(title.getByRole('heading',{name:'Out for Berries'})).toBeVisible();
 await expect(title.locator('h1 + .title-subtitle')).toHaveText('A game of grocery collection and natural selection');await expect(title.locator('.title-subtitle')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await expect(title).not.toContainText(/woodland errand|little mouths|big wilderness|take the long way|just remember|saved game|3 maps|turn-based|no rush|best score|woodland lives/i);
 await expect(title.locator('.eyebrow,.tagline,.intro-copy,.title-meta,.prototype-label,.credits')).toHaveCount(0);
 expect(await title.evaluate(e=>e.lastElementChild?.classList.contains('title-actions'))).toBe(true);
 const button=title.locator('[data-action="new"]');await expect(button).toBeVisible();expect(await button.evaluate(e=>{const s=getComputedStyle(e),shell=getComputedStyle(e.closest('.app-shell')!);return s.backgroundColor!=='rgba(0, 0, 0, 0)'&&s.backgroundColor!==shell.backgroundColor&&s.color!==s.backgroundColor;})).toBe(true);
 const actions=title.locator('.title-actions button');await expect(actions.first()).toHaveClass(/primary/);await expect(actions.first()).toHaveCSS('background-color','rgb(232, 161, 172)');await expect(title.locator('.title-actions .primary')).toHaveCount(1);for(const button of await actions.all())await expect(button.locator('span[aria-hidden="true"]')).toHaveText('→');if(await actions.count()>1){await expect(actions.nth(1)).not.toHaveClass(/primary/);await expect(actions.nth(1)).toHaveCSS('background-color','rgb(41, 69, 54)');}
 expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
}
test('first screen has title, requested subtitle, art and a filled New game action without saved progress',async({page},info)=>{
 await page.goto('./');await minimalTitle(page);await expect(page.locator('#story-art')).toHaveAttribute('aria-label','Mouse among woodland leaves');await expect(page.locator('.saved-animal,[data-action="resume"]')).toHaveCount(0);
 await page.screenshot({path:info.outputPath('title-fresh.png'),fullPage:true});await page.locator('[data-action="new"]').click();await expect(page.locator('.animal-chart')).toBeVisible();
});
test('first screen labels Current game Rabbit and keeps both filled actions without changing the save',async({page},info)=>{
 const state=newGame('rabbit',{version:17,difficulty:1,seeds:[835111,835222,835333]}),raw=JSON.stringify(state);await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw});
 await page.goto('./');await minimalTitle(page);await expect(page.locator('.title-actions button')).toHaveText(['Continue game →','New game →']);await expect(page.locator('.saved-animal')).toHaveText('Current game: Rabbit · Level 1');await expect(page.getByRole('button',{name:'Continue game',exact:false})).toBeVisible();await expect(page.locator('#story-art')).toHaveAttribute('aria-label','Rabbit among woodland leaves');
 await page.screenshot({path:info.outputPath('title-current-rabbit.png'),fullPage:true});await page.locator('[data-action="new"]').click();await expect(page.locator('.animal-chart')).toBeVisible();await page.locator('[data-action="cancel-choice"]').click();expect(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY)).toBe(raw);
 await page.locator('[data-action="resume"]').click();await expect(page.locator('#board')).toBeVisible();expect(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY)).toBe(raw);
});
for(const species of ['wolf','bear'] as const)test('first screen treats '+species+' hungry endings as completed games',async({page})=>{
 const state=apexEnding(species,true).state;expect(state.status).toBe('home-hungry');await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(state)});
 await page.goto('./');await minimalTitle(page);await expect(page.locator('.title-actions button')).toHaveText(['New game →','View results →']);await page.getByRole('button',{name:'View results',exact:false}).click();await expect(page.getByRole('heading',{name:'Still hungry',exact:true})).toBeVisible();
});
test('first screen prioritizes New game above green View results when complete',async({page},info)=>{
 const state=mouseEnding().state;await page.addInitScript(({key,raw,best})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);localStorage.setItem(best,'9999');},{key:SAVE_KEY,raw:JSON.stringify(state),best:difficultyBestKey('mouse',1,17)});
 await page.goto('./');await minimalTitle(page);await expect(page.locator('.title-actions button')).toHaveText(['New game →','View results →']);await page.screenshot({path:info.outputPath('title-completed.png'),fullPage:true});await expect(page.locator('.saved-animal')).toHaveText('Current game: Mouse · Level 1');await page.getByRole('button',{name:'View results',exact:false}).click();await expect(page.getByRole('heading',{name:'Dinner is served'})).toBeVisible();await expect(page.locator('.best-score')).toContainText('Mouse best score');
});
