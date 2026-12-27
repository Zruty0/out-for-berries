import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { test, startNewTrip } from './fixtures';
import { act, newGame, totalScore } from '../../src/game/engine';
import { decodeSave, SAVE_KEY, difficultyBestKey } from '../../src/game/storage';
import { completionStar, maximumScore, formatScore, starLabel, starGlyphs } from '../../src/game/awards';
import { POOL_KEY } from '../../src/trail-pool';
import { TRAIL_PRESETS } from '../../src/game/trail-presets';
import type { Action, GameState, Species } from '../../src/game/types';
const evidence = JSON.parse(readFileSync(new URL('../../calibration/training.json', import.meta.url), 'utf8')) as {
  maps: { species: Species; difficulty: number; seed: number; fullClearWitness: { actions: Action[] } }[];
};
const saved = (page: Page): Promise<GameState> => page.evaluate(k => JSON.parse(localStorage.getItem(k)!), SAVE_KEY);
async function seed(page: Page, state: GameState): Promise<void> {
  await page.addInitScript(({ key, raw }) => { if (!localStorage.getItem(key)) localStorage.setItem(key, raw); }, { key: SAVE_KEY, raw: JSON.stringify(state) });
}
function completed(species: Species, difficulty: number): GameState {
  const maps = evidence.maps.filter(m => m.species === species && m.difficulty === difficulty);
  let s = newGame(species, { version: 1, difficulty, seeds: maps.map(m => m.seed) });
  for (let i = 0; i < 3; i++) {
    for (const action of maps[i].fullClearWitness.actions) s = act(s, action).state;
    if (i < 2) s = act(s, { type: 'continue' }).state;
  }
  expect(s.status).toBe('won'); return s;
}
for (const species of ['mouse', 'snake'] as const) {
  test(species + ' difficulty selection creates a generated trip and reload/cancel preserve it', async ({ page }, info) => {
    await page.goto('./'); await page.getByRole('button', { name: 'New trail' }).click();
    await page.getByRole('button', { name: species === 'mouse' ? 'Mouse' : 'Snake', exact: true }).click();
    for (let d = 1; d <= 5; d++) {
      await page.locator('[data-level="' + d + '"]').click();
      await expect(page.locator('[data-level="' + d + '"]')).toHaveAttribute('aria-pressed', 'true');
      expect(await page.evaluate(k => localStorage.getItem(k), SAVE_KEY)).toBeNull();
    }
    await expect(page.locator('.animal-choice')).not.toContainText(/fresh trails|Ready to go|Choose an icon|Choose an animal and difficulty|%|multiplier/i);
    await expect(page.locator('.choice-summary, .difficulty-summary')).toHaveCount(0);
    await expect(page.getByRole('button', { name: species === 'mouse' ? 'Mouse' : 'Snake', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.setViewportSize({ width: 320, height: 568 });
    const go = (await page.getByRole('button', { name: 'Go', exact: true }).boundingBox())!;
    expect(go.y + go.height).toBeLessThanOrEqual(568);
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath(species + '-difficulty-selector.png'), fullPage: true });
    await page.getByRole('button', { name: 'Go', exact: true }).click();
    const before = await saved(page);
    expect(before.trip?.difficulty).toBe(5); expect(before.trip?.seeds).toHaveLength(3);
    expect(maximumScore(before)).toBeCloseTo(480 * 1.025 ** 4, 10);
    await expect(page.locator('#trail-number')).toHaveText('Difficulty 5 · Trail 1 / 3');
    await page.getByRole('button', { name: /^Wait/ }).click();
    const after = await saved(page); expect(after.turn).toBe(1);
    await page.reload(); await page.getByRole('button', { name: 'Continue trip' }).click();
    expect(await saved(page)).toEqual(after);
    await page.getByRole('button', { name: 'Out for Berries home' }).click();
    await page.getByRole('button', { name: 'New trail' }).click();
    await page.getByRole('button', { name: species === 'mouse' ? 'Mouse' : 'Snake', exact: true }).click();
    await page.locator('[data-level="2"]').click();
    await page.getByRole('button', { name: 'Go', exact: true }).click();
    await page.getByRole('button', { name: 'Keep this trip' }).click();
    expect(await saved(page)).toEqual(after);
  });

  for (const star of ['bronze', 'silver', 'gold'] as const) test(species + ' earns and retains a ' + star + ' completion star', async ({ page }, info) => {
    const state = completed(species, 2);
    // Past completed receipts represent valid lower-yield trails; the current ending is a real full clear.
    for (let i = 0; i < (star === 'bronze' ? 2 : star === 'silver' ? 1 : 0); i++) {
      state.completed[i].score = 0;
      state.completed[i].food = { berry: 0, seed: 0, beetle: 0, egg: 0, mouse: 0, lizard: 0 };
    }
    expect(decodeSave(JSON.stringify(state))).toEqual(state);
    expect(completionStar(state)).toBe(star);
    await seed(page, state); await page.goto('./');
    await page.getByRole('button', { name: 'View homecoming' }).click();
    const name = starLabel(star);
    await expect(page.getByRole('img', { name, exact: true })).toBeVisible();
    await expect(page.getByTestId('final-score')).toHaveText(formatScore(totalScore(state)));
    await expect(page.locator('.homecoming')).not.toContainText(/possible points|multiplier|Foraged points|Death penalties|%/i);
    await expect(page.locator('.score-breakdown, [data-testid="score-multiplier"], [data-testid="raw-score"]')).toHaveCount(0);
    await expect(page.locator('.completion-award > span')).toHaveText(starGlyphs(star));
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([]);
    if (star === 'gold') await page.screenshot({ path: info.outputPath(species + '-gold-homecoming.png'), fullPage: true });
    await page.reload(); await page.getByRole('button', { name: 'View homecoming' }).click();
    await expect(page.getByRole('img', { name, exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'New trail' }).click();
    await page.getByRole('button', { name: species === 'mouse' ? 'Mouse' : 'Snake', exact: true }).click();
    await expect(page.locator('[data-level="2"] .level-star')).toHaveClass(new RegExp(star));
    await expect(page.locator('[data-level="2"] .level-star')).toHaveText(starGlyphs(star));
    await page.setViewportSize({ width: 320, height: 568 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const stars = (await page.locator('[data-level="2"] .level-star').boundingBox())!;
    const button = (await page.locator('[data-level="2"]').boundingBox())!;
    expect(stars.width).toBeLessThanOrEqual(button.width - 4);
    await expect(page.locator('[data-level="1"] .level-star')).toHaveClass(/unearned/);
    expect(await page.evaluate(k => Number(localStorage.getItem(k)), difficultyBestKey(species, 2))).toBe(totalScore(state));
  });

  test(species + ' completes all three generated trails through actual controls', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Full generated input journey once per animal; other engines cover generated saves/endings and native workers.');
    test.setTimeout(120000);
    const maps = evidence.maps.filter(m => m.species === species && m.difficulty === 2);
    await page.addInitScript(({ key, id, seeds }) => { if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ [id]: { ready: seeds, used: [] } })); },
      { key: POOL_KEY, id: species + ':2', seeds: maps.map(m => m.seed) });
    await page.goto('./');
    await page.getByRole('button', { name: 'New trail' }).click();
    await page.getByRole('button', { name: species === 'mouse' ? 'Mouse' : 'Snake', exact: true }).click();
    await page.locator('[data-level="2"]').click(); await page.getByRole('button', { name: 'Go', exact: true }).click();
    for (let i = 0; i < 3; i++) {
      for (const a of maps[i].fullClearWitness.actions) {
        if (a.type === 'wait' || a.type === 'hide') await page.locator('[data-action="' + a.type + '"]').click();
        else if (a.type === 'move') await page.keyboard.press(a.dy < 0 ? 'ArrowUp' : a.dy > 0 ? 'ArrowDown' : a.dx < 0 ? 'ArrowLeft' : 'ArrowRight');
        else if (a.type === 'pounce') {
          const key = a.dx && a.dy ? a.dy < 0 ? a.dx < 0 ? 'q' : 'e' : a.dx < 0 ? 'z' : 'c'
            : 'Shift+' + (a.dy < 0 ? 'ArrowUp' : a.dy > 0 ? 'ArrowDown' : a.dx < 0 ? 'ArrowLeft' : 'ArrowRight');
          await page.keyboard.press(key);
        }
      }
      if (i < 2) {
        await expect(page.getByRole('heading', { name: 'A little closer.' })).toBeVisible();
        await expect(page.getByRole('img', { name: /stars?$/ })).toHaveCount(0);
        await page.getByRole('button', { name: 'On to the next trail' }).click();
        await expect(page.locator('#score')).toHaveText(String(160 * (i + 1)));
        await expect(page.getByTestId('score-multiplier')).toHaveCount(0);
      }
    }
    await expect(page.getByRole('heading', { name: 'Home, at last.' })).toBeVisible();
    await expect(page.getByRole('img', { name: '3 gold stars', exact: true })).toBeVisible();
    await expect(page.getByTestId('final-score')).toHaveText('492');
  });
}

test('pending generation can fail or be cancelled without replacing a saved trip', async ({ page }) => {
  const old = newGame(), stock = TRAIL_PRESETS[0].seeds;
  await seed(page, old);
  await page.addInitScript(({ key, seeds }) => {
    localStorage.setItem(key, JSON.stringify({ 'mouse:1': { ready: [], used: seeds } }));
    window.Worker = class {
      onmessage: ((e: { data: unknown }) => void) | null = null;
      onerror = null;
      postMessage() { queueMicrotask(() => this.onmessage?.({ data: { type: 'error', message: 'Test generation unavailable' } })); }
      terminate() {}
    } as unknown as typeof Worker;
  }, { key: POOL_KEY, seeds: [...stock] });
  await page.goto('./'); await startNewTrip(page);
  await page.getByRole('button', { name: 'Start fresh', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Finding fresh trails…' })).toBeVisible();
  await expect(page.locator('#generation-status')).toHaveText('Test generation unavailable');
  expect(await saved(page)).toEqual(old);
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  expect(await saved(page)).toEqual(old);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Choose your animal' })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Continue trip' }).click();
  expect(await saved(page)).toEqual(old);
});

test('fresh trips consume unused maps instead of cycling the calibration stock', async ({ page }) => {
  await page.addInitScript(() => {
    let next = 123456789;
    window.Worker = class {
      onmessage: ((e: { data: unknown }) => void) | null = null;
      onerror = null; stopped = false;
      postMessage() { queueMicrotask(() => { if (!this.stopped) this.onmessage?.({ data: { type: 'ready', seed: next++ } }); }); }
      terminate() { this.stopped = true; }
    } as unknown as typeof Worker;
  });
  await page.goto('./'); await startNewTrip(page);
  const first = await saved(page);
  await page.getByRole('button', { name: 'Out for Berries home' }).click();
  await startNewTrip(page); await page.getByRole('button', { name: 'Start fresh', exact: true }).click();
  const second = await saved(page);
  expect(second.trip!.seeds.some(s => first.trip!.seeds.includes(s))).toBe(false);
  expect(second.trip!.seeds).toContain(123456789);
  await page.reload(); await page.getByRole('button', { name: 'Continue trip' }).click();
  expect(await saved(page)).toEqual(second);
});

test('the shipped native worker simulates and certifies a map without blocking the page', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('./');
  const workerEvent = page.waitForEvent('worker');
  await startNewTrip(page);
  const worker = await workerEvent, url = worker.url();
  await page.getByRole('button', { name: 'Out for Berries home' }).click(); // stop background work before the controlled native run
  const result = await page.evaluate(async url => {
    return new Promise<{ seed: number; ticks: number }>((resolve, reject) => {
      const worker = new Worker(url, { type: 'module' }); let ticks = 0;
      const timer = setInterval(() => ticks++, 20);
      const timeout = setTimeout(() => { worker.terminate(); clearInterval(timer); reject(Error('Worker budget exceeded')); }, 100000);
      const stop = () => { worker.terminate(); clearInterval(timer); clearTimeout(timeout); };
      worker.onerror = () => { stop(); reject(Error('Worker failed')); };
      worker.onmessage = ({ data }) => {
        if (data.type === 'ready') { stop(); resolve({ seed: data.seed, ticks }); }
        if (data.type === 'error') { stop(); reject(Error(data.message)); }
      };
      worker.postMessage({ species: 'mouse', difficulty: 1, baseSeed: 20261226, exclude: [] });
    });
  }, url);
  expect(result.seed).toBeGreaterThan(0); expect(result.ticks).toBeGreaterThan(5);
  await expect(page.getByRole('heading', { name: 'Out for Berries' })).toBeVisible();
});

test('another tab cannot be overwritten by a late generation result', async ({ page, context }) => {
  const old = newGame(); await seed(page, old);
  await page.addInitScript(key => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ 'mouse:1': { ready: [101, 102], used: [] } }));
    window.Worker = class {
      onmessage: ((event: { data: unknown }) => void) | null = null; onerror = null;
      postMessage() {
        (window as unknown as { lateTrail: () => void }).lateTrail = () => this.onmessage?.({ data: { type: 'ready', seed: 103 } });
      }
      terminate() {}
    } as unknown as typeof Worker;
  }, POOL_KEY);
  await page.goto('./'); await startNewTrip(page);
  await page.getByRole('button', { name: 'Start fresh', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Finding fresh trails…' })).toBeVisible();
  expect(await saved(page)).toEqual(old);
  const other = await context.newPage(); await other.goto('./');
  const replacement = newGame('snake');
  await other.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key: SAVE_KEY, raw: JSON.stringify(replacement) });
  await expect(page.locator('.storage-warning')).toContainText('Play is paused');
  await page.evaluate(() => (window as unknown as { lateTrail: () => void }).lateTrail());
  expect(await saved(page)).toEqual(replacement);
  await page.getByRole('button', { name: 'Reload saved trip' }).click();
  await page.getByRole('button', { name: 'Continue trip' }).click();
  await expect(page.locator('#pounce')).toBeVisible();
  await other.close();
});
