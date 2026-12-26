import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { test } from './fixtures';
import { newGame, visibleTiles } from '../../src/game/engine';
import { LEVELS } from '../../src/game/levels';
import { SAVE_KEY } from '../../src/game/storage';
import { boardLayout } from '../../src/view';
import type { GameState } from '../../src/game/types';

declare global { interface Window { audioAttempts: number } }
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.audioAttempts = 0;
    const forbidden = function () { window.audioAttempts++; throw new Error('Game must remain silent'); };
    for (const name of ['AudioContext', 'webkitAudioContext', 'Audio']) Object.defineProperty(window, name, { configurable: true, value: forbidden });
    HTMLMediaElement.prototype.play = function () { window.audioAttempts++; return Promise.reject(new Error('Game must remain silent')); };
    localStorage.setItem('out-for-berries:sound:v1', 'on'); // old preference cannot re-enable removed audio
  });
});
test.afterEach(async ({ page }) => {
  if (!page.isClosed()) {
    expect(await page.evaluate(() => window.audioAttempts)).toBe(0);
    await expect(page.locator('audio, video, [data-action="sound"]')).toHaveCount(0);
  }
});
async function start(page: Page, state?: GameState): Promise<void> {
  if (state) {
    state.seen = [...visibleTiles(state)];
    await page.addInitScript(({ key, raw }) => localStorage.setItem(key, raw), { key: SAVE_KEY, raw: JSON.stringify(state) });
  }
  await page.goto('./'); await page.getByRole('button', { name: state ? 'Continue trip' : 'Out we go' }).click();
}
async function save(page: Page): Promise<GameState> { return page.evaluate(key => JSON.parse(localStorage.getItem(key)!), SAVE_KEY); }

test('full trip, pickups, zoom, help and homecoming remain silent with an old sound-on preference', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'How to play' }).click();
  await expect(page.getByText('This game is silent.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Back to the woodland' }).click();
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await page.getByRole('button', { name: 'Fit mouse sight' }).click();
  for (let level = 0; level < 3; level++) {
    for (let step = 0; step < 14; step++) await page.getByRole('button', { name: 'Move north', exact: true }).click();
    if (level < 2) await page.getByRole('button', { name: 'On to the next trail', exact: false }).click();
  }
  await expect(page.getByRole('heading', { name: 'Home, at last.' })).toBeVisible();
  await expect(page.getByTestId('final-score')).toHaveText('60');
  expect(await page.evaluate(() => window.audioAttempts)).toBe(0);
  await page.reload();
  await page.getByRole('button', { name: 'View homecoming' }).click();
  await expect(page.getByRole('heading', { name: 'Home, at last.' })).toBeVisible();
});
test('all food types, newly visible snakes, loss and retry stay silent', async ({ page, hasTouch }) => {
  for (const [mouse, status, food] of [
    [{ x: 5, y: 13 }, 'playing', 'berry'],
    [{ x: 1, y: 12 }, 'playing', 'seed'],
    [{ x: 7, y: 12 }, 'playing', 'beetle'],
    [{ x: 4, y: 4 }, 'playing', null],
    [{ x: 7, y: 4 }, 'caught', null],
  ] as const) {
    const state = newGame(); state.mouse = mouse; state.seen = [...visibleTiles(state)];
    await page.goto('./');
    await page.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key: SAVE_KEY, raw: JSON.stringify(state) });
    await page.reload(); await page.getByRole('button', { name: 'Continue trip' }).click();
    const east = page.getByRole('button', { name: 'Move east', exact: true });
    if (hasTouch) await east.tap(); else await east.click();
    const current = await save(page);
    expect(current.status).toBe(status);
    if (food) expect(current.tally[food]).toBe(1);
    if (status === 'caught') {
      await page.getByRole('button', { name: 'Try this trail again', exact: false }).click();
      expect((await save(page)).turn).toBe(0);
    }
    expect(await page.evaluate(() => window.audioAttempts)).toBe(0);
    await expect(page.locator('[data-action="sound"]')).toHaveCount(0);
  }
});

test('rock neighbors have neither movement targets nor painted glow/arrows', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page);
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
