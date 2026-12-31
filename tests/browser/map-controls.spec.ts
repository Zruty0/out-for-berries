import { DATA_PREFIX } from '../../src/game/progress-epoch';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { test, startNewTrip } from './fixtures';
import { newGame, visibleTiles } from '../../src/game/engine';
import { LEVELS } from '../../src/game/levels';
import { SAVE_KEY } from '../../src/game/storage';
import type { GameState, Point } from '../../src/game/types';
import { boardLayout } from '../../src/view';

async function saved(page: Page): Promise<GameState> { return page.evaluate(key => JSON.parse(localStorage.getItem(key)!), SAVE_KEY); }
async function start(page: Page, state: GameState = newGame()): Promise<void> {
  if (state) {
    state.seen = [...visibleTiles(state)];
    await page.addInitScript(({ key, raw }) => localStorage.setItem(key, raw), { key: SAVE_KEY, raw: JSON.stringify(state) });
  }
  await page.goto('./');
  if (state) await page.getByRole('button', { name: 'Continue game' }).click();
  else await startNewTrip(page);
}
async function tapSquare(page: Page, p: Point, touch: boolean): Promise<void> {
  const s = await saved(page), box = (await page.locator('#board').boundingBox())!;
  const zoom = await page.evaluate(prefix => Number(localStorage.getItem(prefix+'zoom:v1') ?? 1),DATA_PREFIX);
  const v = boardLayout(box.width, box.height, LEVELS[s.levelIndex], s.mouse, zoom);
  const x = box.x + v.left + (p.x - v.cameraX + .5) * v.tile, y = box.y + v.top + (p.y - v.cameraY + .5) * v.tile;
  expect(x).toBeGreaterThanOrEqual(box.x); expect(x).toBeLessThan(box.x + box.width);
  expect(y).toBeGreaterThanOrEqual(box.y); expect(y).toBeLessThan(box.y + box.height);
  if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
}
test('map neighbors replace bottom arrows; far cardinal taps move exactly one step', async ({ page }, info) => {
  await start(page);
  await expect(page.locator('.map-stage .map-step:not(.squeeze-target)')).toHaveCount(4);
  await expect(page.locator('.squeeze-target:visible')).toHaveCount(0);
  await expect(page.locator('.controls button')).toHaveCount(2);
  await tapSquare(page, { x: 2, y: 11 }, !!info.project.use.hasTouch);
  expect((await saved(page)).mouse).toEqual({ x: 2, y: 13 });
  expect((await saved(page)).turn).toBe(1);
  await tapSquare(page, { x: 4, y: 11 }, !!info.project.use.hasTouch);
  expect((await saved(page)).turn).toBe(1);
  await tapSquare(page, { x: 5, y: 13 }, !!info.project.use.hasTouch);
  expect((await saved(page)).mouse).toEqual({ x: 3, y: 13 });
  expect((await saved(page)).turn).toBe(2);
  await page.screenshot({ path: info.outputPath('map-directions.png'), fullPage: true });
});
test('map directions still support keyboard/assistive activation exactly once', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'Move north', exact: true }).focus();
  await page.keyboard.press('Enter');
  expect((await saved(page)).turn).toBe(1);
  await page.keyboard.press('Space');
  expect((await saved(page)).turn).toBe(2);
});
test('zoom controls and Fit change only the view and persist across reloads', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await start(page);
  const before = await saved(page);
  const original = (await page.getByRole('button', { name: 'Move north', exact: true }).boundingBox())!.width;
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  const larger = (await page.getByRole('button', { name: 'Move north', exact: true }).boundingBox())!.width;
  expect(larger).toBeGreaterThan(original);
  await page.reload(); await page.getByRole('button', { name: 'Continue game' }).click();
  await expect(page.getByRole('button', { name: 'Fit mouse sight' })).toHaveText('120%');
  expect(await saved(page)).toEqual(before);
  await page.getByRole('button', { name: 'Fit mouse sight' }).click();
  expect((await page.getByRole('button', { name: 'Move north', exact: true }).boundingBox())!.width).toBeCloseTo(original, 1);
  expect(await saved(page)).toEqual(before);
});
test('two-finger handler zooms without releasing a stray tap or swipe on any engine', async ({ page }) => {
  await start(page);
  const before = await saved(page);
  // Synthetic multi-touch checks the WebKit/Firefox handlers; Chromium additionally gets real CDP touch below.
  await page.locator('.map-stage').evaluate(stage => {
    (stage as HTMLElement).setPointerCapture = () => {};
    const box = stage.getBoundingClientRect(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    const emit = (type: string, id: number, x: number, y: number) => stage.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: id, pointerType: 'touch', isPrimary: id === 11, button: 0, clientX: x, clientY: y }));
    emit('pointerdown', 11, cx - 60, cy); emit('pointerdown', 12, cx + 60, cy);
    emit('pointermove', 11, cx - 30, cy); emit('pointermove', 12, cx + 30, cy);
    emit('pointerup', 12, cx + 30, cy); // remaining finger must NEVER turn the pinch into movement
    emit('pointermove', 11, cx - 30, cy - 70); emit('pointerup', 11, cx - 30, cy - 70);
  });
  await expect(page.getByRole('button', { name: 'Fit mouse sight' })).toHaveText('50%');
  expect(await saved(page)).toEqual(before);
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  expect((await saved(page)).turn).toBe(1);
});
test('real two-finger touch pinches the board, not the browser page', async ({ page, context, browserName }, info) => {
  test.skip(browserName !== 'chromium' || !info.project.use.hasTouch, 'Native CDP multi-touch is Chromium-only; other engine handlers are checked separately.');
  await start(page);
  const before = await saved(page), box = (await page.locator('#board').boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const session = await context.newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 11, x: x - 60, y }, { id: 12, x: x + 60, y }] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 11, x: x - 30, y }, { id: 12, x: x + 30, y }] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.getByRole('button', { name: 'Fit mouse sight' })).toHaveText('50%');
  expect(await saved(page)).toEqual(before);
  expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);
  await tapSquare(page, { x: 2, y: 12 }, true);
  expect((await saved(page)).turn).toBe(1);
});
function hunting(): GameState {
  const s = newGame(); s.mouse = { x: 7, y: 4 };
  Object.assign(s.snakes[0], { lastSeen: { ...s.mouse }, searchTurns: 4, alert: true }); return s;
}
test('visible snake advertises a committed move and the mouse can dodge it', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await start(page, hunting());
  await expect(page.locator('#observations')).toContainText('snake: sees you; hunting !, next step column 8 row 5');
  await page.screenshot({ path: info.outputPath('snake-tracking.png'), fullPage: true });
  await page.getByRole('button', { name: 'Move west', exact: true }).click();
  const s = await saved(page);
  expect(s.status).toBe('playing'); expect(s.mouse).toEqual({ x: 6, y: 4 });
  expect({ x: s.snakes[0].x, y: s.snakes[0].y }).toEqual({ x: 7, y: 4 });
});
test('visible lost-sight snake uses ? and still advertises its next step', async ({ page }, info) => {
  const s = hunting(); s.mouse = { x: 7, y: 5 }; s.hidden = true; s.snakes[0].alert = false;
  await page.emulateMedia({ reducedMotion: 'reduce' }); await start(page, s);
  await expect(page.locator('#observations')).toContainText('snake: cannot see you, next step column 8 row 5');
  await page.screenshot({ path: info.outputPath('snake-lost-sight.png'), fullPage: true });
});
test('fourth-turn pause removes the arrow but preserves sight information', async ({ page }, info) => {
  const s = hunting(); s.turn = 3;
  await page.emulateMedia({ reducedMotion: 'reduce' }); await start(page, s);
  await expect(page.locator('#observations')).toContainText('snake: sees you; hunting !, pausing next turn');
  await expect(page.locator('#observations')).not.toContainText('next step');
  await page.screenshot({ path: info.outputPath('snake-pausing.png'), fullPage: true });
  await page.getByRole('button', { name: 'Wait', exact: false }).click();
  expect((await saved(page)).turn).toBe(4);
  expect((await saved(page)).snakes[0].x).toBe(8);
  await expect(page.locator('#observations')).toContainText('next step');
});
test('danger animation advances no turns and respects reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await start(page, hunting());
  const before = await saved(page);
  const first = await page.locator('#board').screenshot();
  // Two fixed samples can land on equal quantized pulse brightness; observe multiple real frames.
  await expect.poll(async () => (await page.locator('#board').screenshot()).equals(first), { timeout: 3000, intervals: [80, 130, 210] }).toBe(false);
  expect(await saved(page)).toEqual(before);
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(100);
  const still = await page.locator('#board').screenshot();
  await page.waitForTimeout(250);
  expect(await page.locator('#board').screenshot()).toEqual(still);
  expect(await saved(page)).toEqual(before);
});
