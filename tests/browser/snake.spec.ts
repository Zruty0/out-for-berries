import { DATA_PREFIX } from '../../src/game/progress-epoch';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { test, startNewTrip } from './fixtures';
import { act, newGame, levelOf, planPrey, planSnakes, visibleTiles } from '../../src/game/engine';
import { SAVE_KEY } from '../../src/game/storage';
import { boardLayout } from '../../src/view';
import type { GameState, Point } from '../../src/game/types';
async function press(button: Locator): Promise<void> { if (test.info().project.use.hasTouch) await button.tap(); else await button.click(); }
async function saved(page: Page): Promise<GameState> { return page.evaluate(k => JSON.parse(localStorage.getItem(k)!), SAVE_KEY); }
async function start(page: Page, state: GameState = newGame('snake')): Promise<void> {
  if (state) {
    state.seen = [...visibleTiles(state)];
    await page.addInitScript(({ k, s }) => { if (!localStorage.getItem(k)) localStorage.setItem(k, s); }, { k: SAVE_KEY, s: JSON.stringify(state) });
  }
  await page.goto('./');
  if (state) await press(page.getByRole('button', { name: 'Continue game' }));
  else await startNewTrip(page, 'Snake');
}
async function square(page: Page, p: Point): Promise<void> {
  const s = await saved(page), box = (await page.locator('#board').boundingBox())!;
  const zoom = await page.evaluate(prefix => Number(localStorage.getItem(prefix+'zoom:v1') ?? 1),DATA_PREFIX);
  const v = boardLayout(box.width, box.height, levelOf(s), s.mouse, zoom);
  const x = box.x + v.left + (p.x - v.cameraX + .5) * v.tile, y = box.y + v.top + (p.y - v.cameraY + .5) * v.tile;
  if (test.info().project.use.hasTouch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
}
function ready(kind: 'mouse' | 'lizard' = 'mouse', dx = 0, dy = -2): GameState {
  const s = newGame('snake'); s.turn = 2; s.stillTurns = 2;
  Object.assign(s.prey!.find(p => p.kind === kind)!, { x: s.mouse.x + dx, y: s.mouse.y + dy }); return s;
}
test('every new walk requires a fresh icon choice; cancel and resume protect the old animal and progress', async ({ page }) => {
  await page.goto('./'); await startNewTrip(page);
  const before = await saved(page);
  await page.getByRole('button', { name: 'Out for Berries home' }).click();
  await press(page.getByRole('button', { name: 'New game', exact: true }));
  await expect(page.locator('[data-level="1"]')).toHaveCount(0);
  await expect(page.locator('.species-picker [aria-pressed="true"]')).toHaveCount(0);
  await press(page.getByRole('button', { name: 'Snake', exact: true }).locator('canvas'));
  expect(await saved(page)).toEqual(before);
  await press(page.locator('[data-level="1"]'));
  await expect(page.locator('[data-action="start-game"]')).toBeEnabled(); expect(await saved(page)).toEqual(before);
  await page.locator('[data-action="animals"]').click();await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Continue game' }).click(); expect(await saved(page)).toEqual(before);
  await expect(page.locator('#pounce')).toHaveCount(0);
  await page.getByRole('button', { name: 'Out for Berries home' }).click();
  await startNewTrip(page, 'Snake');

  await expect(page.locator('#board')).toBeVisible();
  expect((await saved(page)).species).toBe('snake');
  await expect(page.locator('#trail-name')).toHaveText(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
  await expect(page.locator('.controls button')).toHaveCount(3);
});
test('icon chooser fits a small phone, supports keyboard selection and never starts without a choice', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 568 }); await page.goto('./');
  await press(page.getByRole('button', { name: 'New game' }));
  await expect(page.locator('[data-level="1"]')).toHaveCount(0);
  await page.keyboard.press('Enter'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Space');
  expect(await page.evaluate(k => localStorage.getItem(k), SAVE_KEY)).toBeNull();
  const animals = ['Mouse','Snake','Squirrel','Fox','Owl','Rabbit','Raccoon','Deer','Bobcat','Hedgehog','Badger','Moose','Wolf','Bear','Falcon'];
  await expect(page.locator('.species-picker button')).toHaveCount(animals.length);
  const boxes = [];
  for (const animal of animals) {
    const box = (await page.getByRole('button', { name: animal, exact: true }).boundingBox())!;
    // The fifteen-sprite triangle keeps five rows and comfortably tappable 48px+ targets.
    expect(box.width).toBeGreaterThanOrEqual(48); expect(box.height).toBeGreaterThanOrEqual(48);
    expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(320);
    expect(box.y).toBeGreaterThanOrEqual(0); expect(box.y + box.height).toBeLessThanOrEqual(568);
    boxes.push(box);
  }
  expect(new Set(boxes.map(box => Math.round(box.x))).size).toBe(9);
  // Capture row centers together, avoiding sequential measurements during the entrance animation.
  expect(await page.locator('.animal-node').evaluateAll(nodes=>new Set(nodes.map(n=>{const b=n.getBoundingClientRect();return Math.round(b.y+b.height/2);})).size)).toBe(5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.locator('.difficulty-picker')).toHaveCount(0);
  expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
  await page.getByRole('button', { name: 'Snake', exact: true }).focus(); await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Snake', exact: true })).toBeVisible();
  expect(await page.evaluate(k => localStorage.getItem(k), SAVE_KEY)).toBeNull();
  await page.screenshot({ path: info.outputPath('animal-choice-320.png'), fullPage: true });
  await page.locator('[data-level="1"]').focus(); await page.keyboard.press('Enter');await expect(page.locator('[data-action="start-game"]')).toBeEnabled();await page.locator('[data-action="start-game"]').focus();await page.keyboard.press('Enter');
  await expect(page.locator('#board')).toBeVisible();
  expect((await saved(page)).species).toBe('snake');
});
test('roaming mice leave small loops and retain exact routes through browser reload', async ({ page }) => {
  await start(page);
  const initial = await saved(page), id = initial.prey!.find(p => p.kind === 'mouse')!.id;
  const visited = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const p = (await saved(page)).prey!.find(p => p.id === id)!; visited.add(p.x + ',' + p.y);
    await press(page.locator('[data-action="wait"]'));
  }
  expect(visited.size).toBeGreaterThan(4);
  const before = await saved(page);
  expect(before.prey!.find(p => p.id === id)!.roamRecent!.length).toBeGreaterThan(0);
  await page.reload(); await press(page.getByRole('button', { name: 'Continue game' }));
  expect(await saved(page)).toEqual(before);
  await press(page.locator('[data-action="wait"]'));
  expect(await saved(page)).toEqual(act(before, { type: 'wait' }).state);
});
test('Pounce enables with a target and acts directly after reload without an arming step', async ({ page }) => {
  const s = newGame('snake'); s.mouse = { x: 4, y: 17 }; // static egg two squares north
  await start(page, s);
  await expect(page.locator('#pounce')).toBeDisabled(); await expect(page.locator('#pounce')).toContainText('0/2');
  await expect(page.locator('.pounce-target:visible')).toHaveCount(0);
  await press(page.locator('[data-action="wait"]')); await expect(page.locator('#pounce')).toContainText('1/2');
  await expect(page.locator('.pounce-target:visible')).toHaveCount(0);
  await press(page.locator('[data-action="wait"]'));
  const before = await saved(page);
  await expect(page.locator('#pounce')).toContainText('Ready'); await expect(page.locator('#pounce')).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Pounce north', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Move north', exact: true })).toBeVisible();
  await page.reload(); await press(page.getByRole('button', { name: 'Continue game' }));
  expect(await saved(page)).toEqual(before);
  await press(page.locator('#pounce')); // one tap chooses the available food target
  const after = await saved(page);
  expect(after.mouse).toEqual({ x: 4, y: 15 }); expect(after.tally.egg).toBe(1); expect(after.turn).toBe(3);
  expect(after.stillTurns).toBe(0); await expect(page.locator('#pounce')).toContainText('0/2');
});
test('a fresh snake walks into cover, charges and pounces straight to an egg', async ({ page }) => {
  await start(page);
  for (const name of ['Move east','Move north','Move east']) await press(page.getByRole('button', { name, exact: true }));
  await press(page.locator('#hide')); await press(page.locator('[data-action="wait"]'));
  expect((await saved(page)).hidden).toBe(true); expect((await saved(page)).stillTurns).toBe(2);
  await press(page.getByRole('button', { name: 'Pounce north', exact: true }));
  const s = await saved(page); expect(s.mouse).toEqual({ x: 4, y: 15 }); expect(s.tally.egg).toBe(1);
  expect(s.levelScore).toBeGreaterThanOrEqual(10); expect(s.status).toBe('playing');
});
test('a charged diagonal prey arrow is immediately tappable and retains full-sized targets', async ({ page }) => {
  await start(page, ready('lizard', 1, -1));
  const ordinaryWidth = (await page.getByRole('button', { name: 'Move east', exact: true }).boundingBox())!.width;
  expect((await page.getByRole('button', { name: 'Pounce northeast', exact: true }).boundingBox())!.width).toBeCloseTo(ordinaryWidth, 2);
  await square(page, { x: 3, y: 17 });
  const s = await saved(page); expect(s.mouse).toEqual({ x: 3, y: 17 }); expect(s.turn).toBe(3); expect(s.tally.lizard).toBe(1);
  await expect(page.locator('#pounce')).toContainText('0/2');
});
test('empty targets never get pounce arrows; ordinary taps and unmodified keys still walk', async ({ page }) => {
  await start(page, ready());
  await expect(page.getByRole('button', { name: 'Pounce east', exact: true, includeHidden: true })).toBeHidden();
  const before = await saved(page);
  await square(page, { x: 3, y: 17 }); expect(await saved(page)).toEqual(before); // empty diagonal
  await square(page, { x: 4, y: 18 }); expect((await saved(page)).mouse).toEqual({ x: 3, y: 18 }); // empty far cardinal = ONE walk
  expect((await saved(page)).stillTurns).toBe(0);
  await page.locator('#board').focus(); await page.keyboard.press('ArrowUp');
  expect((await saved(page)).mouse).toEqual({ x: 3, y: 17 });
});
for (const method of ['keyboard', 'assistive'] as const) test(method + ' pounce targets food in one turn without arming', async ({ page }) => {
  await start(page, ready());
  if (method === 'keyboard') { await page.locator('#board').focus(); await page.keyboard.press('Shift+ArrowUp'); }
  else { await page.getByRole('button', { name: 'Pounce north', exact: true }).focus(); await page.keyboard.press('Enter'); }
  const s = await saved(page); expect(s.turn).toBe(3); expect(s.mouse).toEqual({ x: 2, y: 16 }); expect(s.tally.mouse).toBe(1);
});
test('fleeing prey removes its old pounce arrow while the charge remains ready', async ({ page }) => {
  await start(page, ready());
  await expect(page.getByRole('button', { name: 'Pounce north', exact: true })).toBeVisible();
  await press(page.locator('[data-action="wait"]'));
  expect((await saved(page)).stillTurns).toBe(2);
  await expect(page.getByRole('button', { name: 'Pounce north', exact: true, includeHidden: true })).toBeHidden();
  const before = await saved(page); await page.locator('#board').focus(); await page.keyboard.press('Shift+ArrowUp');
  expect(await saved(page)).toEqual(before);
});
test('blocked food paths have no interactive pounce target or diagonal shortcut', async ({ page }) => {
  const s = ready(); s.mouse = { x: 4, y: 11 }; Object.assign(s.prey![0], { x: 5, y: 10 });
  await start(page, s); const before = await saved(page);
  await expect(page.getByRole('button', { name: 'Pounce northeast', exact: true, includeHidden: true })).toBeHidden();
  await square(page, { x: 5, y: 10 }); expect(await saved(page)).toEqual(before);
  await page.keyboard.press('e'); expect(await saved(page)).toEqual(before);
});
test('pinching with a ready food target neither spends charge nor triggers an accidental pounce', async ({ page }) => {
  await start(page, ready()); const before = await saved(page);
  await page.locator('.map-stage').evaluate(stage => {
    (stage as HTMLElement).setPointerCapture = () => {};
    const box = stage.getBoundingClientRect(), x = box.x + box.width / 2, y = box.y + box.height / 2;
    const emit = (type: string, id: number, px: number) => stage.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: id, pointerType: 'touch', button: 0, clientX: px, clientY: y }));
    emit('pointerdown', 11, x - 60); emit('pointerdown', 12, x + 60);
    emit('pointermove', 11, x - 30); emit('pointermove', 12, x + 30);
    emit('pointerup', 12, x + 30); emit('pointerup', 11, x - 30);
  });
  expect(await saved(page)).toEqual(before);
  await expect(page.locator('#pounce')).toContainText('Ready');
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
test('snake mode fits small phones and its choice, pounce and confirmation pass accessibility checks', async ({ page }, info) => {
  await page.goto('./'); await press(page.getByRole('button', { name: 'New game' }));
  await press(page.getByRole('button', { name: 'Snake', exact: true }).locator('canvas'));
  expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
  await press(page.locator('[data-level="1"]'));await press(page.locator('[data-action="start-game"]'));
  for (let i = 0; i < 2; i++) await press(page.locator('[data-action="wait"]'));
  for (const [width, height] of [[320,568],[390,844],[412,915]]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const id of ['#hide','#pounce']) { const box = (await page.locator(id).boundingBox())!; expect(box.height).toBeGreaterThanOrEqual(44); expect(box.y + box.height).toBeLessThanOrEqual(height + 1); }
    await page.screenshot({ path: info.outputPath('snake-pounce-' + width + '.png'), fullPage: true });
  }
  expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
  await expect(page.getByRole('button', { name: 'How to play' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Out for Berries home', exact: true }).click();
  await startNewTrip(page, 'Snake');
  await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.locator('#board')).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
});
test('three larger trails finish with food to snake babies, and a fresh trip can switch back to mouse', async ({ page }, info) => {
  await start(page);
  for (let level = 0; level < 3; level++) {
    for (let step = 0; step < 18; step++) await page.getByRole('button', { name: 'Move north', exact: true }).click();
    if (level < 2) {
      await expect(page.getByRole('heading', { name: 'A little closer.' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Dinner is served' })).toHaveCount(0);
      await page.getByRole('button', { name: 'Next map', exact: false }).click();
    }
  }
  await expect(page.getByRole('heading', { name: 'Dinner is served' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'A snake returns to its babies in a cozy nest with dinner' })).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
  await page.screenshot({ path: info.outputPath('snake-family-homecoming.png'), fullPage: true });
  await startNewTrip(page, 'Mouse');
  expect((await saved(page)).species).toBeUndefined();
  await expect(page.locator('#pounce')).toHaveCount(0);
});
