import {expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {test,resumeLegacyTrip} from './fixtures';
import {SAVE_KEY} from '../../src/game/storage';
import {SESSION_KEY} from '../../src/game/game-session';
import {totalScore} from '../../src/game/engine';
import {formatScore} from '../../src/game/awards';

test('exit arrows track north and both diagonals through movement and reload',async({page},info)=>{
 await page.goto('./');await resumeLegacyTrip(page);const arrow=page.locator('#exit-direction');await expect(arrow).toHaveText('↑');await expect(arrow).toHaveAttribute('aria-label','Exit north');
 await page.getByRole('button',{name:'Move east',exact:true}).click();await expect(arrow).toHaveText('↖');await expect(arrow).toHaveAttribute('aria-label','Exit northwest');
 await page.getByRole('button',{name:'Move west',exact:true}).click();await expect(arrow).toHaveText('↑');await page.getByRole('button',{name:'Move west',exact:true}).click();await expect(arrow).toHaveText('↗');await expect(arrow).toHaveAttribute('aria-label','Exit northeast');await expect(page.locator('#observations')).toContainText('Exit northeast.');
 const raw=await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY);await page.reload();await page.locator('[data-action="resume"]').click();await expect(arrow).toHaveText('↗');expect(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY)).toBe(raw);
 await page.screenshot({path:info.outputPath('exit-arrow.png')});expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
});
test('both map completions show pinned names, complete/current states and the exact cumulative score',async({page},info)=>{
 await page.goto('./');await resumeLegacyTrip(page);const names=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!).active.names as string[],SESSION_KEY);
 for(let completed=1;completed<=2;completed++){
  for(let i=0;i<14;i++)await page.getByRole('button',{name:'Move north',exact:true}).click();
  const chapter=page.locator('.between-maps');await expect(chapter).toBeVisible();await expect(chapter).not.toContainText(/crossed|satchel|no nest yet|woodland ahead|behind you/i);await expect(chapter.locator('.eyebrow,.trail-glyph,.journey-dots')).toHaveCount(0);
  await expect(chapter.locator('.map-progress strong')).toHaveText(names);await expect(chapter.locator('li.complete')).toHaveCount(completed);await expect(chapter.locator('li.current')).toHaveCount(1);await expect(chapter.locator('li[aria-current="step"] strong')).toHaveText(names[completed]);await expect(chapter.locator('li.upcoming')).toHaveCount(2-completed);
  const state=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY);expect(state.status).toBe('between');expect(state.completed).toHaveLength(completed);expect(totalScore(state)).toBe(20*completed);await expect(chapter.getByTestId('intermediate-score')).toHaveText(formatScore(totalScore(state)));await expect(chapter.locator('.progress-score')).toContainText('Score so far');
  await page.screenshot({path:info.outputPath('map-'+completed+'-complete.png'),fullPage:true});expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
  const raw=await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY);await page.reload();await page.locator('[data-action="resume"]').click();await expect(chapter.locator('.map-progress strong')).toHaveText(names);await expect(chapter.getByTestId('intermediate-score')).toHaveText(formatScore(totalScore(state)));expect(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY)).toBe(raw);
  await page.getByRole('button',{name:'Next map',exact:false}).click();await expect(page.locator('#trail-name')).toHaveText(names[completed]);await expect(page.locator('#score')).toHaveText(formatScore(totalScore(state)));
 }
});
