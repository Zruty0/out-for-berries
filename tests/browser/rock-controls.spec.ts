import { expect, type Page } from '@playwright/test';
import { test } from './fixtures';
import { newGame } from '../../src/game/engine';
import { LEVELS } from '../../src/game/levels';
import { SAVE_KEY } from '../../src/game/storage';
import { boardLayout } from '../../src/view';
import type { GameState } from '../../src/game/types';

const save = (page: Page): Promise<GameState> => page.evaluate(key => JSON.parse(localStorage.getItem(key)!), SAVE_KEY);
async function resume(page: Page) {
  await page.addInitScript(({key,state}) => localStorage.setItem(key,JSON.stringify(state)), {key:SAVE_KEY,state:newGame()});
  await page.goto('./');
  await page.locator('[data-action="resume"]').click();
  await expect(page.locator('#board')).toBeVisible();
}

test('rock neighbors have neither movement targets nor painted glow/arrows', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await resume(page);
  await expect(page.locator('.map-step[data-action="south"]')).toBeHidden();
  const rockPixels = async () => {
    const s = await save(page), box = (await page.locator('#board').boundingBox())!;
    const v = boardLayout(box.width, box.height, LEVELS[s.levelIndex], s.mouse);
    return page.locator('#board').evaluate((node, v) => {
      const canvas = node as HTMLCanvasElement, ratio = canvas.width / canvas.getBoundingClientRect().width;
      const x = Math.round((v.left + (2 - v.cameraX) * v.tile + 4) * ratio);
      const y = Math.round((v.top + (15 - v.cameraY) * v.tile + 4) * ratio);
      const side = Math.floor((v.tile - 8) * ratio);
      return [...canvas.getContext('2d')!.getImageData(x, y, side, side).data];
    }, v);
  };
  const adjacent = await rockPixels();
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  expect(await rockPixels()).toEqual(adjacent); // same rock, now two squares away: no adjacency paint at all
  await page.screenshot({ path: info.outputPath('rock-no-movement-overlay.png'), fullPage: true });
});
