import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { test } from './fixtures';
import { newGame, planPrey, visibleTiles } from '../../src/game/engine';
import { SAVE_KEY } from '../../src/game/storage';
import type { GameState } from '../../src/game/types';

async function press(button: Locator): Promise<void> { if (test.info().project.use.hasTouch) await button.tap(); else await button.click(); }
async function saved(page: Page): Promise<GameState> { return page.evaluate(k => JSON.parse(localStorage.getItem(k)!), SAVE_KEY); }
async function start(page: Page, s: GameState): Promise<void> {
  s.seen = [...visibleTiles(s)];
  await page.addInitScript(({ k, value }) => localStorage.setItem(k, value), { k: SAVE_KEY, value: JSON.stringify(s) });
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('./');
  await press(page.getByRole('button', { name: 'Continue trip' }));
}
for (const kind of ['mouse', 'lizard', 'beetle'] as const) test(kind + ' stops when the player steps into its planned destination', async ({ page }) => {
  const s = newGame(kind === 'beetle' ? 'mouse' : 'snake'); s.hidden = true;
  s.mouse = kind === 'beetle' ? { x: 3, y: 13 } : { x: 3, y: 17 };
  if (kind === 'beetle') s.turn = 2;
  const prey = kind === 'beetle' ? s.beetles[0] : s.prey!.find(p => p.kind === kind)!;
  Object.assign(prey, kind === 'beetle' ? { x: 4, y: 12 } : { x: 4, y: 16 });
  if (kind === 'mouse') Object.assign(prey, { roamTarget: { x: 4, y: 18 } });
  const plan = planPrey(s).find(p => p.id === prey.id)!; expect(plan.to).not.toBeNull();
  await start(page, s);
  if (kind === 'beetle') await expect(page.locator('#observations')).not.toContainText('beetle:');
  else await expect(page.locator('#observations')).toContainText(kind + ': cannot see you, next step column ' + (plan.to!.x + 1) + ' row ' + (plan.to!.y + 1));
  await press(page.getByRole('button', { name: kind === 'beetle' ? 'Move north' : 'Move east', exact: true }));
  const next = await saved(page), animal = [...next.beetles, ...(next.prey ?? [])].find(p => p.id === prey.id)!;
  expect(next.mouse).toEqual(plan.to); expect({ x: animal.x, y: animal.y }).toEqual(plan.from);
  expect(next.tally[kind]).toBe(0); expect(next.levelScore).toBe(0);
});
test('waiting in cover does not automatically eat approaching prey', async ({ page }) => {
  const s = newGame('snake'); s.hidden = true; s.mouse = { x: 3, y: 17 };
  Object.assign(s.prey![0], { x: 4, y: 17, roamTarget: { x: 2, y: 17 } });
  await start(page, s); await press(page.locator('[data-action="wait"]'));
  const next = await saved(page); expect(next.hidden).toBe(true); expect(next.tally.mouse).toBe(0);
  expect(next.prey!.some(p => p.id === s.prey![0].id)).toBe(true);
});
for (const diagonal of [false, true]) test('sniff detects hidden player ' + (diagonal ? 'diagonally' : 'alongside') + ' without moving the raccoon', async ({ page }, info) => {
  const s = newGame('snake'); s.mouse = { x: 3, y: 17 }; s.hidden = true; s.turn = 3;
  Object.assign(s.snakes[0], { x: 4, y: diagonal ? 16 : 17 });
  await start(page, s);
  await expect(page.locator('#observations')).toContainText('raccoon: cannot see you, pausing next turn');
  await press(page.locator('[data-action="wait"]'));
  const next = await saved(page);
  expect(next.snakes[0]).toMatchObject({ x: 4, y: diagonal ? 16 : 17, lastSeen: s.mouse, alert: true });
  expect(next.hidden).toBe(true); expect(next.status).toBe('playing');
  await expect(page.locator('#message')).toContainText('sniffs out your hiding place');
  await expect(page.locator('#observations')).toContainText('raccoon: sees you; hunting !, next step');
  await page.screenshot({ path: info.outputPath('raccoon-sniff-detection.png'), fullPage: true });
});

declare global { interface Window { reactionPaints: { text: string[]; rectangles: string[]; arrows: string[] } } }
async function trackPaints(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.reactionPaints = { text: [], rectangles: [], arrows: [] };
    const proto = CanvasRenderingContext2D.prototype;
    for (const method of ['setTransform', 'fillText', 'fillRect', 'fill'] as const) {
      const original = proto[method];
      Object.defineProperty(proto, method, { configurable: true, writable: true, value: function (this: CanvasRenderingContext2D, ...args: unknown[]) {
        if (this.canvas.id === 'board') {
          if (method === 'setTransform') window.reactionPaints = { text: [], rectangles: [], arrows: [] };
          if (method === 'fillText') window.reactionPaints.text.push(String(args[0]));
          if (method === 'fillRect') window.reactionPaints.rectangles.push(String(this.fillStyle));
          if (method === 'fill' && ['#ff8d80', '#8fc8fa'].includes(String(this.fillStyle))) window.reactionPaints.arrows.push(String(this.fillStyle));
        }
        return Reflect.apply(original, this, args);
      } });
    }
  });
}
test('moving and resting beetles have no awareness marks, arrows or perception/intent text', async ({ page }, info) => {
  await trackPaints(page);
  const s = newGame(); s.mouse = { x: 3, y: 13 }; s.turn = 2;
  Object.assign(s.beetles[0], { x: 4, y: 12 });
  expect(planPrey(s)[0]).toMatchObject({ seesPlayer: false, to: { x: 3, y: 12 } });
  await start(page, s);
  const check = async () => {
    const paints = await page.evaluate(() => window.reactionPaints);
    expect(paints.text).toEqual([]); expect(paints.arrows).toEqual([]);
    await expect(page.locator('#observations')).toContainText('beetle at column');
    await expect(page.locator('#observations')).not.toContainText('beetle:');
    await expect(page.locator('#observations')).not.toContainText('next step');
  };
  await check();
  await page.screenshot({ path: info.outputPath('unaware-beetle-no-overlays.png'), fullPage: true });
  await press(page.locator('[data-action="wait"]'));
  expect((await saved(page)).beetles[0]).toMatchObject({ x: 3, y: 12 });
  await check();
});
for (const species of ['mouse', 'snake'] as const) test(species + ' stationary animals have awareness marks but no pause glyphs or movement arrows', async ({ page }, info) => {
  await trackPaints(page);
  const s = newGame(species); s.hidden = true;
  if (species === 'mouse') {
    s.turn = 3; s.mouse = { x: 7, y: 5 };
    Object.assign(s.snakes[0], { x: 8, y: 5 }); Object.assign(s.beetles[0], { x: 7, y: 4 });
  } else {
    s.turn = 11; s.mouse = { x: 3, y: 17 };
    Object.assign(s.snakes[0], { x: 4, y: 17 });
    Object.assign(s.prey!.find(p => p.kind === 'lizard')!, { x: 4, y: 16 });
    Object.assign(s.prey!.filter(p => p.kind === 'mouse').at(-1)!, { x: 11, y: 4 }); // no moving mouse in view
  }
  await start(page, s);
  const paint = await page.evaluate(() => window.reactionPaints);
  expect(paint.text).toContain('?'); expect(paint.text).not.toContain('Ⅱ');
  expect(paint.rectangles).not.toContain('#f3baaa'); expect(paint.arrows).toEqual([]);
  await page.screenshot({ path: info.outputPath('stationary-without-pause.png'), fullPage: true });
});
