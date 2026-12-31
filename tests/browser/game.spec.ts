import { expect } from '@playwright/test';
import { test, startNewTrip, resumeLegacyTrip } from './fixtures';
import type { Page } from '@playwright/test';
import { act, newGame, visibleTiles } from '../../src/game/engine';
import { SAVE_KEY, BEST_KEY } from '../../src/game/storage';
import type { GameState } from '../../src/game/types';
import { LEVELS } from '../../src/game/levels';
import { boardLayout } from '../../src/view';

async function start(page: Page): Promise<void> {
  await page.goto('./');
  await resumeLegacyTrip(page);
  await expect(page.locator('#board')).toBeVisible();
  await expect(page.getByRole('button', { name: 'How to play' })).toHaveCount(0);
  await expect(page.locator('#help')).toHaveCount(0);
}
async function saved(page: Page): Promise<GameState> {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)!), SAVE_KEY);
}
async function seed(page: Page, state: GameState): Promise<void> {
  await page.addInitScript(({ key, value }) => { localStorage.setItem(key, value); }, { key: SAVE_KEY, value: JSON.stringify(state) });
}
async function north(page: Page, count: number): Promise<void> {
  for (let i = 0; i < count; i++) await page.getByRole('button', { name: 'Move north', exact: true }).click();
}
test('title and a fresh trip have no asset failures or removed help panel', async ({ page }, info) => {
  await page.goto('./');
  await expect(page).toHaveTitle('Out for Berries');
  await expect(page.getByRole('heading', { name: 'Out for Berries' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('title.png'), fullPage: true });
  await expect(page.getByRole('button', { name: 'How to play' })).toHaveCount(0);
  await expect(page.locator('#help')).toHaveCount(0);
  await startNewTrip(page);
  await expect(page.getByRole('heading', { name: 'Woodland 1' })).toBeVisible();
  await expect(page.locator('#hide')).toBeEnabled();
  await page.screenshot({ path: info.outputPath('first-trail.png'), fullPage: true });
});
test('a complete real-input three-level journey ends only at the nest', async ({ page }, info) => {
  await start(page);
  for (let level = 0; level < 3; level++) {
    await north(page, 14);
    if (level < 2) {
      await expect(page.getByRole('heading', { name: 'A little closer.' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Home, at last.' })).toHaveCount(0);
      const s = await saved(page);
      expect(s.status).toBe('between'); expect(s.completed).toHaveLength(level + 1);
      await page.getByRole('button', { name: 'On to the next trail' }).click();
      await expect(page.locator('#trail-number')).toHaveText('Trail ' + (level + 2) + ' / 3');
    }
  }
  await expect(page.getByRole('heading', { name: 'Home, at last.' })).toBeVisible();
  await expect(page.getByTestId('final-score')).toHaveText('60');
  await expect(page.getByText('12 seed piles')).toBeVisible();
  expect((await saved(page)).status).toBe('won');
  await page.screenshot({ path: info.outputPath('homecoming.png'), fullPage: true });
  await page.reload();
  await page.getByRole('button', { name: 'View homecoming' }).click();
  await expect(page.getByTestId('final-score')).toHaveText('60');
  await startNewTrip(page);
  expect((await saved(page)).completed).toHaveLength(0);
  expect(await page.evaluate(key => localStorage.getItem(key), BEST_KEY)).toBe('60');
});
test('turns advance only on accepted actions; walls and idle time cost nothing', async ({ page }) => {
  await start(page);
  await expect(page.locator('.map-step[data-action="south"]')).toBeHidden();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#turn')).toHaveText('0');
  await page.waitForTimeout(300);
  await expect(page.locator('#turn')).toHaveText('0');
  await page.getByRole('button', { name: 'Wait', exact: false }).click();
  await expect(page.locator('#turn')).toHaveText('1');
  expect((await saved(page)).mouse).toEqual({ x: 2, y: 14 });
});
test('Hide works only in grass, waiting keeps cover and stepping breaks it', async ({ page }) => {
  await start(page); await north(page, 1);
  await expect(page.locator('#hide')).toBeEnabled();
  await page.locator('#hide').click();
  await expect(page.locator('#cover')).toContainText('Hidden');
  await page.getByRole('button', { name: 'Wait', exact: false }).click();
  expect((await saved(page)).hidden).toBe(true);
  await north(page, 1);
  expect((await saved(page)).hidden).toBe(false);
  await expect(page.locator('#score')).toHaveText('5');
});
test('reload restores position, turn, score, enemies and cover exactly', async ({ page }) => {
  await start(page); await north(page, 2);
  const before = await saved(page);
  await page.reload();
  await page.getByRole('button', { name: 'Continue trip' }).click();
  expect(await saved(page)).toEqual(before);
  await expect(page.locator('#turn')).toHaveText('2');
  await expect(page.locator('#score')).toHaveText('5');
});
test('new-trip confirmation remains modal and keyboard input cannot advance the saved game', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'Out for Berries home', exact: true }).click();
  await startNewTrip(page);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('h');
  expect((await saved(page)).turn).toBe(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.locator('[data-action="animals"]').click();await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Continue trip' }).click();
  await page.keyboard.press('ArrowUp');
  expect((await saved(page)).turn).toBe(1);
});
test('keyboard movement, wait and hide each produce one turn', async ({ page }) => {
  await start(page);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('h');
  await page.keyboard.press('Space');
  expect((await saved(page)).turn).toBe(3);
  expect((await saved(page)).hidden).toBe(true);
  await page.keyboard.press('w');
  expect((await saved(page)).mouse).toEqual({ x: 2, y: 12 });
});
test('adjacent map tap steps once; diagonal taps never auto-walk', async ({ page }, info) => {
  await start(page);
  const box = (await page.locator('#board').boundingBox())!;
  const s = await saved(page), v = boardLayout(box.width, box.height, LEVELS[s.levelIndex], s.mouse);
  const x = box.x + v.left + (2 - v.cameraX + .5) * v.tile, y = box.y + v.top + (13 - v.cameraY + .5) * v.tile;
  if (info.project.use.hasTouch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
  expect((await saved(page)).mouse).toEqual({ x: 2, y: 13 });
  const turn = (await saved(page)).turn;
  if (info.project.use.hasTouch) await page.touchscreen.tap(box.x + box.width - 15, box.y + 15); else await page.mouse.click(box.x + box.width - 15, box.y + 15);
  expect((await saved(page)).turn).toBe(turn);
});
test('drag gesture advances one square, not one per pointer event', async ({ page }) => {
  await start(page);
  const box = (await page.locator('#board').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 60, { steps: 8 });
  await page.mouse.up();
  expect((await saved(page)).mouse).toEqual({ x: 2, y: 13 });
  expect((await saved(page)).turn).toBe(1);
});
test('real Android touch swipe steps once without scrolling the page', async ({ page, context, browserName }, info) => {
  test.skip(browserName !== 'chromium' || !info.project.use.hasTouch, 'CDP touch gesture is Chromium-only; WebKit is covered by real touchscreen taps.');
  await start(page);
  const box = (await page.locator('#board').boundingBox())!, x = box.x + box.width / 2, y = box.y + box.height / 2;
  const session = await context.newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 70 }] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  expect((await saved(page)).turn).toBe(1);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
test('caught screen retries the current trail and does not bank its food', async ({ page }) => {
  let s = newGame();
  for (let i = 0; i < 14; i++) s = act(s, { type: 'move', dx: 0, dy: -1 }).state;
  s = act(s, { type: 'continue' }).state;
  s = act(act(s, { type: 'move', dx: 0, dy: -1 }).state, { type: 'move', dx: 0, dy: -1 }).state;
  s.mouse = { x: 7, y: 6 }; s.seen = [...new Set([...s.seen, ...visibleTiles(s)])];
  // Advance the real engine into a catch, then exercise the normal persisted failure UI.
  s.snakes[0].x = 8; s.snakes[0].y = 6; s.snakes[0].lastSeen = { ...s.mouse }; s.snakes[0].searchTurns = 4;
  s = act(s, { type: 'wait' }).state;
  expect(s.status).toBe('caught');
  await seed(page, s); await page.goto('./');
  await page.getByRole('button', { name: 'Continue trip' }).click();
  await expect(page.getByRole('heading', { name: 'Caught in the open.' })).toBeVisible();
  await page.getByRole('button', { name: 'Try this trail again' }).click();
  const retried = await saved(page);
  expect(retried.levelIndex).toBe(1); expect(retried.levelScore).toBe(0); expect(retried.completed[0].score).toBe(20);
  expect(retried.retries).toBe(1);
});
test('new-trip confirmation protects progress, and cancel preserves it', async ({ page }) => {
  await start(page); await north(page, 2);
  await page.getByRole('button', { name: 'Out for Berries home' }).click();
  await startNewTrip(page);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Keep this trip' }).click();
  expect((await saved(page)).turn).toBe(2);
  await page.locator('[data-level="1"]').click();
  await page.getByRole('button', { name: 'Start fresh', exact: true }).click();
  await expect(page.locator('#board')).toBeVisible();
  expect((await saved(page)).turn).toBe(0);
});
test('corrupt saves show a recovery message rather than a blank screen', async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, '{"version":1,"levelIndex":99}'), SAVE_KEY);
  await page.goto('./');
  await expect(page.getByText('This saved trip could not be restored. Start a fresh trip.')).toBeVisible();
  await startNewTrip(page);
  await expect(page.locator('#board')).toBeVisible();
  expect((await saved(page)).version).toBe(1);
});
test('blocked storage permits a complete usable session and shows a warning', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage disabled'); } }); });
  await page.goto('./'); await startNewTrip(page);
  await page.getByRole('button', { name: /^Wait/ }).click();
  await expect(page.locator('#turn')).toHaveText('1');
  await expect(page.locator('.storage-warning')).toContainText('Saving is unavailable');
});
test('phone layouts fit sight and keep ability controls large without horizontal overflow', async ({ page }, info) => {
  for (const size of [{ width: 320, height: 568 }, { width: 375, height: 667 }, { width: 390, height: 844 }, { width: 430, height: 932 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(size);
    await page.goto('./');
    const resume = page.getByRole('button', { name: 'Continue trip' });
    if (await resume.count()) await resume.click(); else await resumeLegacyTrip(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.locator('.controls .map-step, .dpad')).toHaveCount(0);
    const map = (await page.locator('#board').boundingBox())!;
    const cell = (await page.getByRole('button', { name: 'Move north', exact: true }).boundingBox())!;
    expect(cell.width * 7).toBeLessThanOrEqual(map.width + 1);
    expect(cell.height * 7).toBeLessThanOrEqual(map.height + 1);
    for (const selector of ['#hide', '[data-action="wait"]', '[data-action="zoom-in"]', '[data-action="zoom-out"]']) {
      const box = (await page.locator(selector).boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44);
      if (size.height >= 568) expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    }
    await page.screenshot({ path: info.outputPath('layout-' + size.width + 'x' + size.height + '.png'), fullPage: true });
  }
});
