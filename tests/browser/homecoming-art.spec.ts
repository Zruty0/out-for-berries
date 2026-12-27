import { expect } from '@playwright/test';
import { test } from './fixtures';
import { act, newGame } from '../../src/game/engine';
import { SAVE_KEY } from '../../src/game/storage';

declare global { interface Window { familyPaints: { kind: string; direction: number; x: number; width: number }[] } }

for (const species of ['mouse', 'snake'] as const) test(species + ' homecoming parent faces right toward three left-facing babies', async ({ page }, info) => {
  let state = newGame(species);
  for (let trail = 0; trail < 3; trail++) {
    for (let step = 0; step < (species === 'mouse' ? 14 : 18); step++) state = act(state, { type: 'move', dx: 0, dy: -1 }).state;
    if (trail < 2) state = act(state, { type: 'continue' }).state;
  }
  expect(state.status).toBe('won');
  state.facing = 'left'; // Homecoming composition must not inherit the player's last travel direction.
  await page.addInitScript(({ k, value }) => {
    if (!localStorage.getItem(k)) localStorage.setItem(k, value);
    window.familyPaints = [];
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...args: unknown[]): void {
      const source = args[0];
      if (this.canvas.id === 'story-art' && source instanceof HTMLCanvasElement && ['mouse', 'snake'].includes(source.dataset.sprite ?? '')) {
        const transform = this.getTransform();
        window.familyPaints.push({ kind: source.dataset.sprite!, direction: Math.sign(transform.a), x: transform.e, width: Number(args[7]) });
      }
      Reflect.apply(draw, this, args);
    };
  }, { k: SAVE_KEY, value: JSON.stringify(state) });
  for (let reload = 0; reload < 2; reload++) {
    if (reload) await page.reload(); else await page.goto('./');
    await expect(page.getByRole('button', { name: 'View homecoming' })).toBeVisible();
    const title = await page.evaluate(() => window.familyPaints);
    expect(title).toHaveLength(1); expect(title[0].direction).toBe(1); // Title illustration unchanged.
    await page.evaluate(() => { window.familyPaints = []; });
    const button = page.getByRole('button', { name: 'View homecoming' });
    if (info.project.use.hasTouch) await button.tap(); else await button.click();
    await expect(page.getByRole('heading', { name: 'Home, at last.' })).toBeVisible();
    const family = await page.evaluate(() => window.familyPaints.sort((a, b) => b.width - a.width));
    expect(family).toHaveLength(4);
    expect(family[0]).toMatchObject({ kind: species, direction: -1 });
    for (const baby of family.slice(1)) {
      expect(baby).toMatchObject({ kind: species, direction: 1 });
      expect(baby.x).toBeGreaterThan(family[0].x);
    }
    expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)!).facing, SAVE_KEY)).toBe('left');
  }
  await page.locator('#story-art').screenshot({ path: info.outputPath(species + '-inward-facing-family.png') });
});
