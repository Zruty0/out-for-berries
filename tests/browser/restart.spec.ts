import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { test } from './fixtures';
import { act, levelOf, neighbors, newGame, passable, visibleTiles } from '../../src/game/engine';
import { SAVE_KEY } from '../../src/game/storage';
import type { GameState, Species } from '../../src/game/types';

async function press(button: Locator): Promise<void> { if (test.info().project.use.hasTouch) await button.tap(); else await button.click(); }
async function saved(page: Page): Promise<GameState> { return page.evaluate(k => JSON.parse(localStorage.getItem(k)!), SAVE_KEY); }
async function caught(page: Page, species: Species): Promise<GameState> {
  let s = newGame(species);
  for (let i = 0; i < (species === 'snake' ? 18 : 14); i++) s = act(s, { type: 'move', dx: 0, dy: -1 }).state;
  expect(s.status).toBe('between');
  s = act(s, { type: 'continue' }).state;
  const predator = s.snakes[0], from = neighbors(predator).find(p => passable(levelOf(s), p))!;
  s.mouse = from;
  s = act(s, { type: 'move', dx: predator.x - from.x, dy: predator.y - from.y }).state;
  expect(s.status).toBe('caught'); expect(s.completed).toHaveLength(1);
  await page.addInitScript(({ k, value }) => localStorage.setItem(k, value), { k: SAVE_KEY, value: JSON.stringify(s) });
  await page.goto('./'); await press(page.getByRole('button', { name: 'Continue trip' }));
  return s;
}
for (const species of ['mouse', 'snake'] as const) {
  test(species + ' fatal map tap cannot click through into retry or restart controls', async ({ page }) => {
    const s = newGame(species), predator = s.snakes[0];
    const from = species === 'mouse' ? { x: 7, y: 4 } : { x: 10, y: 4 };
    s.mouse = from; s.seen = [...visibleTiles(s)];
    await page.addInitScript(({ k, value }) => localStorage.setItem(k, value), { k: SAVE_KEY, value: JSON.stringify(s) });
    await page.goto('./'); await press(page.getByRole('button', { name: 'Continue trip' }));
    const direction = predator.x > from.x ? 'east' : 'south';
    await press(page.getByRole('button', { name: 'Move ' + direction, exact: true }));
    await expect(page.getByRole('heading', { name: 'Caught in the open.' })).toBeVisible();
    const dead = await saved(page);
    expect(dead.status).toBe('caught'); expect(dead.retries).toBe(0); expect(dead.turn).toBe(1);
    await expect(page.getByRole('heading', { name: 'Choose your animal' })).toHaveCount(0);
    // A separate deliberate press must still work immediately.
    await press(page.getByRole('button', { name: 'Start from the beginning', exact: true }));
    await expect(page.getByRole('button', { name: 'Go', exact: true })).toBeDisabled();
    await press(page.getByRole('button', { name: 'Back', exact: true }));
    await press(page.getByRole('button', { name: 'Try this trail again', exact: false }));
    expect((await saved(page)).retries).toBe(1);
  });
  test(species + ' death offers a fresh animal choice and first-trail restart without losing progress on cancel', async ({ page }, info) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const before = await caught(page, species), animal = species === 'mouse' ? 'Snake' : 'Mouse';
    const restart = page.getByRole('button', { name: 'Start from the beginning', exact: true });
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(restart).toBeVisible();
    const box = (await restart.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44); expect(box.y + box.height).toBeLessThanOrEqual(568);
    expect((await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath('death-restart-320.png'), fullPage: true });
    await press(restart);
    await expect(page.getByRole('heading', { name: 'Choose your animal' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Go', exact: true })).toBeDisabled();
    await expect(page.locator('.species-picker [aria-pressed="true"]')).toHaveCount(0);
    await press(page.getByRole('button', { name: animal, exact: true }).locator('canvas'));
    expect(await saved(page)).toEqual(before);
    await press(page.getByRole('button', { name: 'Back', exact: true }));
    await expect(page.getByRole('heading', { name: 'Caught in the open.' })).toBeVisible();
    expect(await saved(page)).toEqual(before);
    await press(restart);
    await expect(page.getByRole('button', { name: 'Go', exact: true })).toBeDisabled();
    await press(page.getByRole('button', { name: animal, exact: true }).locator('canvas'));
    await press(page.getByRole('button', { name: 'Go', exact: true }));
    await press(page.getByRole('button', { name: 'Keep this trip', exact: true }));
    expect(await saved(page)).toEqual(before);
    await press(page.getByRole('button', { name: 'Go', exact: true }));
    await press(page.getByRole('button', { name: 'Start fresh', exact: true }));
    await expect(page.locator('#board')).toBeVisible();
    const fresh = await saved(page);
    expect(fresh.species ?? 'mouse').toBe(species === 'mouse' ? 'snake' : 'mouse');
    expect(fresh.levelIndex).toBe(0); expect(fresh.turn).toBe(0); expect(fresh.retries).toBe(0);
    expect(fresh.completed).toEqual([]); expect(fresh.levelScore).toBe(0);
    expect(fresh.trip?.difficulty).toBe(1);
    await expect(page.locator('#trail-number')).toHaveText('Level 1 · Trail 1 / 3');
  });
  test(species + ' death still supports retrying the current trail with the same animal and banked progress', async ({ page }) => {
    const before = await caught(page, species);
    await press(page.getByRole('button', { name: 'Try this trail again', exact: false }));
    const next = await saved(page);
    expect(next.species ?? 'mouse').toBe(species); expect(next.levelIndex).toBe(1);
    expect(next.completed).toEqual(before.completed); expect(next.levelScore).toBe(0);
    expect(next.turn).toBe(0); expect(next.retries).toBe(before.retries + 1);
    await expect(page.getByRole('heading', { name: 'Choose your animal' })).toHaveCount(0);
  });
}
