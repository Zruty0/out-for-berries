import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { test } from './fixtures';
import { newGame, levelOf, planPrey, planSnakes, visibleTiles } from '../../src/game/engine';
import { SAVE_KEY } from '../../src/game/storage';
import { boardLayout } from '../../src/view';
import type { GameState, Point } from '../../src/game/types';
async function press(button: Locator): Promise<void> { if (test.info().project.use.hasTouch) await button.tap(); else await button.click(); }
async function saved(page: Page): Promise<GameState> { return page.evaluate(k => JSON.parse(localStorage.getItem(k)!), SAVE_KEY); }
async function start(page: Page, state?: GameState): Promise<void> {
  if (state) {
    state.seen = [...visibleTiles(state)];
    await page.addInitScript(({ k, s }) => localStorage.setItem(k, s), { k: SAVE_KEY, s: JSON.stringify(state) });
  }
  await page.goto('./');
  if (!state) await press(page.getByRole('button', { name: 'Snake', exact: true }));
  await press(page.getByRole('button', { name: state ? 'Continue trip' : 'Out we go' }));
}
async function square(page: Page, p: Point): Promise<void> {
  const s = await saved(page), box = (await page.locator('#board').boundingBox())!;
  const zoom = await page.evaluate(() => Number(localStorage.getItem('out-for-berries:zoom:v1') ?? 1));
  const v = boardLayout(box.width, box.height, levelOf(s), s.mouse, zoom);
  const x = box.x + v.left + (p.x - v.cameraX + .5) * v.tile, y = box.y + v.top + (p.y - v.cameraY + .5) * v.tile;
  if (test.info().project.use.hasTouch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
}
function ready(): GameState { const s = newGame('snake'); s.turn = 2; s.stillTurns = 2; return s; }
test('start choice preserves the old mouse trip until replacement is confirmed', async ({ page }) => {
  await page.goto('./'); await page.getByRole('button', { name: 'Out we go' }).click();
  const before = await saved(page);
  await page.getByRole('button', { name: 'Out for Berries home' }).click();
  await press(page.getByRole('button', { name: 'Snake', exact: true }));
  expect(await saved(page)).toEqual(before);
  await page.getByRole('button', { name: 'Start a new trip' }).click();
  await page.getByRole('button', { name: 'Keep this trip' }).click(); expect(await saved(page)).toEqual(before);
  await page.getByRole('button', { name: 'Start a new trip' }).click();
  await page.getByRole('button', { name: 'Start fresh', exact: true }).click();
  expect((await saved(page)).species).toBe('snake');
  await expect(page.getByRole('heading', { name: 'The Long Hedge' })).toBeVisible();
  await expect(page.locator('.controls button')).toHaveCount(3);
});
test('two waits charge a touch pounce; arming and canceling cost nothing; reload preserves charge', async ({ page }) => {
  await start(page); await expect(page.locator('#pounce')).toBeDisabled();
  for (let i = 0; i < 2; i++) await press(page.locator('[data-action="wait"]'));
  const before = await saved(page); expect(before.stillTurns).toBe(2);
  await press(page.locator('#pounce')); await expect(page.locator('#pounce')).toHaveAttribute('aria-pressed', 'true');
  expect(await saved(page)).toEqual(before);
  await press(page.locator('#pounce')); expect(await saved(page)).toEqual(before);
  await page.reload(); await press(page.getByRole('button', { name: 'Continue trip' }));
  await expect(page.locator('#pounce')).toBeEnabled(); expect(await saved(page)).toEqual(before);
  await press(page.locator('#pounce'));
  await press(page.getByRole('button', { name: 'Pounce north', exact: true }));
  const after = await saved(page); expect(after.mouse).toEqual({ x: 2, y: 16 }); expect(after.turn).toBe(3);
  expect(after.stillTurns).toBe(0); await expect(page.locator('#pounce')).toBeDisabled();
});
test('a fresh snake can hide, charge, pounce diagonally and hunt an egg without a seeded save', async ({ page }) => {
  await start(page);
  await press(page.getByRole('button', { name: 'Move east', exact: true }));
  await press(page.locator('#hide')); await press(page.locator('[data-action="wait"]'));
  expect((await saved(page)).hidden).toBe(true); expect((await saved(page)).stillTurns).toBe(2);
  await press(page.locator('#pounce')); await press(page.getByRole('button', { name: 'Pounce northeast', exact: true }));
  expect((await saved(page)).mouse).toEqual({ x: 4, y: 17 });
  for (let i = 0; i < 2; i++) await press(page.locator('[data-action="wait"]'));
  await press(page.locator('#pounce')); await press(page.getByRole('button', { name: 'Pounce north', exact: true }));
  const s = await saved(page); expect(s.mouse).toEqual({ x: 4, y: 15 }); expect(s.tally.egg).toBe(1);
  expect(s.levelScore).toBeGreaterThanOrEqual(10); expect(s.status).toBe('playing');
});
test('ordinary diagonal taps stay inert; armed diagonal landings move once and preserve target size', async ({ page }) => {
  await start(page, ready()); const before = await saved(page);
  const ordinaryWidth = (await page.getByRole('button', { name: 'Move east', exact: true }).boundingBox())!.width;
  await square(page, { x: 3, y: 17 }); expect(await saved(page)).toEqual(before);
  await press(page.locator('#pounce'));
  expect((await page.getByRole('button', { name: 'Pounce northeast', exact: true }).boundingBox())!.width).toBeCloseTo(ordinaryWidth, 2);
  await square(page, { x: 3, y: 17 });
  expect((await saved(page)).mouse).toEqual({ x: 3, y: 17 }); expect((await saved(page)).turn).toBe(3);
  await press(page.getByRole('button', { name: 'Move north', exact: true }));
  await expect(page.locator('#pounce')).toBeDisabled();
});
test('pounce keyboard selection and assistive target activation each consume exactly one turn', async ({ page }) => {
  await start(page, ready()); await page.locator('#board').focus();
  await page.keyboard.press('p'); expect((await saved(page)).turn).toBe(2);
  await page.keyboard.press('e'); expect((await saved(page)).mouse).toEqual({ x: 3, y: 17 });
  await page.keyboard.press('h'); await page.keyboard.press('Space');
  expect((await saved(page)).hidden).toBe(true);
  await page.keyboard.press('p');
  await page.getByRole('button', { name: 'Pounce north', exact: true }).focus();
  await page.keyboard.press('Enter');
  expect((await saved(page)).turn).toBe(6); expect((await saved(page)).mouse).toEqual({ x: 3, y: 15 });
});
test('blocked pounce paths have no interactive landing target or corner shortcut', async ({ page }) => {
  const s = ready(); s.mouse = { x: 4, y: 11 };
  await start(page, s); await press(page.locator('#pounce')); const before = await saved(page);
  await expect(page.getByRole('button', { name: 'Pounce northeast', exact: true, includeHidden: true })).toBeHidden();
  await square(page, { x: 5, y: 10 }); expect(await saved(page)).toEqual(before);
  await page.keyboard.press('e'); expect(await saved(page)).toEqual(before);
});
test('pinching while pounce is armed neither spends charge nor triggers an accidental landing', async ({ page }) => {
  await start(page, ready()); await press(page.locator('#pounce')); const before = await saved(page);
  await page.locator('.map-stage').evaluate(stage => {
    (stage as HTMLElement).setPointerCapture = () => {};
    const box = stage.getBoundingClientRect(), x = box.x + box.width / 2, y = box.y + box.height / 2;
    const emit = (type: string, id: number, px: number) => stage.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: id, pointerType: 'touch', button: 0, clientX: px, clientY: y }));
    emit('pointerdown', 11, x - 60); emit('pointerdown', 12, x + 60);
    emit('pointermove', 11, x - 30); emit('pointermove', 12, x + 30);
    emit('pointerup', 12, x + 30); emit('pointerup', 11, x - 30);
  });
  expect(await saved(page)).toEqual(before);
  await expect(page.locator('#pounce')).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Fit snake sight' }).click();
  expect(await saved(page)).toEqual(before);
});
declare global { interface Window { previewPaints: { color: string; alpha: number }[] } }
test('non-tracking predators and prey paint faint red/blue committed arrows with smaller prey artwork', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    window.previewPaints = [];
    const fill = CanvasRenderingContext2D.prototype.fill;
    CanvasRenderingContext2D.prototype.fill = function (...args: unknown[]): void {
      if (this.canvas.id === 'board' && ['#ff8d80', '#8fc8fa'].includes(String(this.fillStyle)) && window.previewPaints.length < 1000)
        window.previewPaints.push({ color: String(this.fillStyle), alpha: this.globalAlpha });
      Reflect.apply(fill, this, args);
    };
  });
  const s = ready(); s.turn = 4; s.hidden = true; s.mouse = { x: 4, y: 16 };
  Object.assign(s.prey![0], { x: 5, y: 16 }); Object.assign(s.prey!.find(p => p.kind === 'lizard')!, { x: 5, y: 17 });
  Object.assign(s.snakes[0], { x: 7, y: 16 });
  await start(page, s);
  await expect(page.locator('#observations')).toContainText('raccoon: cannot see you, next step');
  await expect(page.locator('#observations')).toContainText('mouse: cannot see you, next step');
  const paints = await page.evaluate(() => window.previewPaints);
  for (const color of ['#ff8d80', '#8fc8fa']) {
    const arrows = paints.filter(p => p.color === color); expect(arrows.length).toBeGreaterThan(0);
    for (const p of arrows) expect(p.alpha).toBeCloseTo(.27, 3);
  }
  await page.screenshot({ path: info.outputPath('snake-prey-raccoon-arrows.png'), fullPage: true });
  const predators = planSnakes(s), prey = planPrey(s, predators);
  await press(page.getByRole('button', { name: 'Wait', exact: false }));
  const after = await saved(page);
  for (const plan of [...predators, ...prey]) {
    const animal = [...after.snakes, ...after.prey!].find(p => p.id === plan.id);
    if (animal) expect({ x: animal.x, y: animal.y }).toEqual(plan.to ?? plan.from);
  }
});
test('snake mode fits small phones and its choice, pounce, help and family ending pass accessibility checks', async ({ page }, info) => {
  await page.goto('./'); await press(page.getByRole('button', { name: 'Snake', exact: true }));
  expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
  await press(page.getByRole('button', { name: 'Out we go' }));
  for (let i = 0; i < 2; i++) await press(page.locator('[data-action="wait"]'));
  await press(page.locator('#pounce'));
  for (const [width, height] of [[320,568],[390,844],[412,915]]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const id of ['#hide','#pounce']) { const box = (await page.locator(id).boundingBox())!; expect(box.height).toBeGreaterThanOrEqual(44); expect(box.y + box.height).toBeLessThanOrEqual(height + 1); }
    await page.screenshot({ path: info.outputPath('snake-pounce-' + width + '.png'), fullPage: true });
  }
  expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
  await page.getByRole('button', { name: 'How to play' }).click();
  await expect(page.getByRole('dialog')).toContainText('Raccoons');
  expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
});
test('three larger trails finish with food to snake babies, and a fresh trip can switch back to mouse', async ({ page }, info) => {
  await start(page);
  for (let level = 0; level < 3; level++) {
    for (let step = 0; step < 18; step++) await page.getByRole('button', { name: 'Move north', exact: true }).click();
    if (level < 2) {
      await expect(page.getByRole('heading', { name: 'A little closer.' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Home, at last.' })).toHaveCount(0);
      await page.getByRole('button', { name: 'On to the next trail', exact: false }).click();
    }
  }
  await expect(page.getByRole('heading', { name: 'Home, at last.' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'A snake returns to its babies in a cozy nest with dinner' })).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
  await page.screenshot({ path: info.outputPath('snake-family-homecoming.png'), fullPage: true });
  await page.getByRole('button', { name: 'Mouse', exact: true }).click();
  await page.getByRole('button', { name: 'Another trip?' }).click();
  expect((await saved(page)).species).toBeUndefined();
  await expect(page.locator('#pounce')).toHaveCount(0);
});
