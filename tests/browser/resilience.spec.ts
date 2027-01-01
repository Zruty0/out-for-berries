import { expect } from '@playwright/test';
import { test, previewNewGame, startNewTrip, resumeLegacyTrip } from './fixtures';
import AxeBuilder from '@axe-core/playwright';
import { newGame } from '../../src/game/engine';
import { SAVE_KEY } from '../../src/game/storage';

test('title, board, confirmation and nest pass automated WCAG A/AA checks', async ({ page }) => {
  const check = async () => {
    const report = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(report.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) }))).toEqual([]);
  };
  await page.goto('./'); await check();
  await resumeLegacyTrip(page); await check();
  await page.getByRole('button', { name: 'Out for Berries home', exact: true }).click();
  await previewNewGame(page); await check();
  await expect(page.locator('[data-action="start-game"]')).toBeEnabled();
  await page.locator('[data-action="animals"]').click();await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Continue game' }).click();
  for (let level = 0; level < 3; level++) {
    for (let step = 0; step < 14; step++) await page.getByRole('button', { name: 'Move north', exact: true }).click();
    if (level < 2) await page.getByRole('button', { name: 'Next map' }).click();
  }
  await check();
});

test('saved alert text is rendered as text, never markup or script', async ({ page }) => {
  const state = newGame();
  state.message = 'A <img src=x onerror="window.badSave=true"> stops short.';
  await page.addInitScript(({ key, raw }) => localStorage.setItem(key, raw), { key: SAVE_KEY, raw: JSON.stringify(state) });
  await page.goto('./'); await page.getByRole('button', { name: 'Continue game' }).click();
  await expect(page.locator('#message')).toHaveText(state.message);
  expect(await page.evaluate(() => 'badSave' in window)).toBe(false);
  await expect(page.locator('#message img')).toHaveCount(0);
});

test('another tab pauses a stale trip instead of overwriting its progress', async ({ page, context }) => {
  await page.goto('./'); await resumeLegacyTrip(page);
  const other = await context.newPage(); await other.goto('./');
  await other.getByRole('button', { name: 'Continue game' }).click();
  await other.getByRole('button', { name: 'Move north', exact: true }).click();
  await expect(page.locator('.storage-warning')).toContainText('Play is paused');
  await page.getByRole('button', { name: 'Move east', exact: true }).click();
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).mouse, SAVE_KEY)).toEqual({ x: 2, y: 13 });
  await page.getByRole('button', { name: 'Reload saved game' }).click();
  await page.getByRole('button', { name: 'Continue game' }).click();
  await expect(page.locator('#turn')).toHaveText('1');
  await other.close();
});

test('cancelled touch gesture does not accidentally move the mouse', async ({ page }) => {
  await page.goto('./'); await startNewTrip(page);
  const box = (await page.locator('#board').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.locator('.map-stage').evaluate(stage => {
    stage.addEventListener('pointerdown', e => { stage.setAttribute('data-test-pointer', String((e as PointerEvent).pointerId)); }, { once: true });
  });
  await page.mouse.down();
  const id = Number(await page.locator('.map-stage').getAttribute('data-test-pointer'));
  await page.locator('.map-stage').dispatchEvent('pointercancel', { pointerId: id });
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 60);
  await page.mouse.up();
  await expect(page.locator('#turn')).toHaveText('0');
});
