import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { test } from './fixtures';
import { newGame, visibleTiles } from '../../src/game/engine';
import { LEVELS } from '../../src/game/levels';
import { SAVE_KEY } from '../../src/game/storage';
import { boardLayout } from '../../src/view';
import type { GameState } from '../../src/game/types';

declare global { interface Window { crunchTest: { webAudio: number; plays: string[]; clip?: HTMLMediaElement } } }
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.crunchTest = { webAudio: 0, plays: [] };
    const forbidden = function () { window.crunchTest.webAudio++; throw new Error('Only the supplied crunch is allowed'); };
    for (const name of ['AudioContext', 'webkitAudioContext']) Object.defineProperty(window, name, { configurable: true, value: forbidden });
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      window.crunchTest.plays.push(this.src); window.crunchTest.clip = this;
      return play.call(this);
    };
    localStorage.setItem('out-for-berries:sound:v1', 'muted'); // retired preference does not control this requested clip
  });
});
test.afterEach(async ({ page }) => {
  if (!page.isClosed()) {
    expect(await page.evaluate(() => window.crunchTest.webAudio)).toBe(0);
    const plays = await page.evaluate(() => window.crunchTest.plays);
    expect(plays.every(url => url.endsWith('/out-for-berries/audio/crunch.wav'))).toBe(true);
    await expect(page.locator('[data-action="sound"]')).toHaveCount(0);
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
async function playCount(page: Page): Promise<number> { return page.evaluate(() => window.crunchTest.plays.length); }

test('only pickups crunch during a full trip; UI, steps and the ending stay silent', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'How to play' }).click();
  await expect(page.getByText('Food pickups play a short crunch.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Back to the woodland' }).click();
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await page.getByRole('button', { name: 'Fit mouse sight' }).click();
  expect(await playCount(page)).toBe(0);
  for (let level = 0; level < 3; level++) {
    for (let step = 0; step < 14; step++) await page.getByRole('button', { name: 'Move north', exact: true }).click();
    expect(await playCount(page)).toBe((level + 1) * 4);
    if (level < 2) await page.getByRole('button', { name: 'On to the next trail', exact: false }).click();
  }
  await expect(page.getByRole('heading', { name: 'Home, at last.' })).toBeVisible();
  await expect(page.getByTestId('final-score')).toHaveText('60');
  await page.reload(); await page.getByRole('button', { name: 'View homecoming' }).click();
  expect(await playCount(page)).toBe(0);
});
test('each food uses the supplied crunch once; sightings, loss and retry add no sound', async ({ page, hasTouch }) => {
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
    expect(await playCount(page)).toBe(0);
    const east = page.getByRole('button', { name: 'Move east', exact: true });
    if (hasTouch) await east.tap(); else await east.click();
    const current = await save(page); expect(current.status).toBe(status);
    if (food) expect(current.tally[food]).toBe(1);
    if (status === 'caught') {
      await page.getByRole('button', { name: 'Try this trail again', exact: false }).click();
      expect((await save(page)).turn).toBe(0);
    }
    expect(await playCount(page)).toBe(food ? 1 : 0);
  }
});
test('the exact WAV is served and native media can decode it', async ({ page, request }) => {
  const response = await request.get('audio/crunch.wav');
  expect(response.ok()).toBe(true);
  const bytes = await response.body();
  expect(bytes.length).toBe(19440);
  expect(bytes.subarray(0, 4).toString()).toBe('RIFF');
  await start(page);
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  expect(await playCount(page)).toBe(1);
  // Some Windows WebKit builds omit media codecs; pickup wiring remains tested above.
  const supported = await page.evaluate(() => !!window.crunchTest.clip?.canPlayType('audio/wav'));
  test.skip(!supported, 'This browser build has no WAV decoder.');
  await expect.poll(() => page.evaluate(() => window.crunchTest.clip?.readyState ?? 0)).toBeGreaterThanOrEqual(2);
  expect(await page.evaluate(() => window.crunchTest.clip!.duration)).toBeCloseTo(9698 / 48000, 3);
  await page.getByRole('button', { name: 'How to play' }).click();
  expect(await page.evaluate(() => window.crunchTest.clip!.paused)).toBe(true);
});
test('blocked playback leaves food scoring and saves usable', async ({ page }) => {
  await page.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.reject(new Error('Playback blocked')); });
  await start(page);
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  expect((await save(page)).tally.seed).toBe(1);
  await expect(page.locator('#score')).toHaveText('5');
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
