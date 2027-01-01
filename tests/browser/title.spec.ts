import {expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {test} from './fixtures';
import {newGame} from '../../src/game/engine';
import {SAVE_KEY,difficultyBestKey} from '../../src/game/storage';
import {mouseEnding} from '../unlock-scenes';

async function minimalTitle(page:Page){
 const title=page.locator('.title-card');await expect(title.getByRole('heading',{name:'Out for Berries'})).toBeVisible();
 await expect(title).not.toContainText(/woodland errand|little mouths|big wilderness|take the long way|just remember|saved game|3 maps|turn-based|no rush|best score|woodland lives/i);
 await expect(title.locator('.eyebrow,.tagline,.intro-copy,.title-meta,.prototype-label,.credits')).toHaveCount(0);
 expect(await title.evaluate(e=>e.lastElementChild?.classList.contains('title-actions'))).toBe(true);
 const button=title.locator('[data-action="new"]');await expect(button).toBeVisible();expect(await button.evaluate(e=>{const s=getComputedStyle(e),shell=getComputedStyle(e.closest('.app-shell')!);return s.backgroundColor!=='rgba(0, 0, 0, 0)'&&s.backgroundColor!==shell.backgroundColor&&s.color!==s.backgroundColor;})).toBe(true);
 expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
}
test('first screen has only title, art and a filled New game action without saved progress',async({page},info)=>{
 await page.goto('./');await minimalTitle(page);await expect(page.locator('#story-art')).toHaveAttribute('aria-label','Mouse among woodland leaves');await expect(page.locator('.saved-animal,[data-action="resume"]')).toHaveCount(0);
 await page.screenshot({path:info.outputPath('title-fresh.png'),fullPage:true});await page.locator('[data-action="new"]').click();await expect(page.locator('.animal-chart')).toBeVisible();
});
test('first screen labels Current game Rabbit and keeps both filled actions without changing the save',async({page},info)=>{
 const state=newGame('rabbit',{version:17,difficulty:1,seeds:[835111,835222,835333]}),raw=JSON.stringify(state);await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw});
 await page.goto('./');await minimalTitle(page);await expect(page.locator('.saved-animal')).toHaveText('Current game: Rabbit · Level 1');await expect(page.getByRole('button',{name:'Continue game',exact:false})).toBeVisible();await expect(page.locator('#story-art')).toHaveAttribute('aria-label','Rabbit among woodland leaves');
 await page.screenshot({path:info.outputPath('title-current-rabbit.png'),fullPage:true});await page.locator('[data-action="new"]').click();await expect(page.locator('.animal-chart')).toBeVisible();await page.locator('[data-action="cancel-choice"]').click();expect(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY)).toBe(raw);
 await page.locator('[data-action="resume"]').click();await expect(page.locator('#board')).toBeVisible();expect(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY)).toBe(raw);
});
test('first screen retains View results but has no footer even when a best score exists',async({page})=>{
 const state=mouseEnding().state;await page.addInitScript(({key,raw,best})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);localStorage.setItem(best,'9999');},{key:SAVE_KEY,raw:JSON.stringify(state),best:difficultyBestKey('mouse',1,17)});
 await page.goto('./');await minimalTitle(page);await expect(page.locator('.saved-animal')).toHaveText('Current game: Mouse · Level 1');await page.getByRole('button',{name:'View results',exact:false}).click();await expect(page.getByRole('heading',{name:'Dinner is served'})).toBeVisible();await expect(page.locator('.best-score')).toContainText('Mouse best score');
});
