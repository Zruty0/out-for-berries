import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { test } from './fixtures';
import { act, newGame, visibleTiles } from '../../src/game/engine';
import { LEVELS } from '../../src/game/levels';
import { SAVE_KEY } from '../../src/game/storage';
import { SOUND_KEY } from '../../src/audio';
import { boardLayout } from '../../src/view';
import type { GameState } from '../../src/game/types';

declare global { interface Window { audioTest: { contexts: number; starts: number[]; stops: number; events: string[] } } }
async function watchAudio(page: Page): Promise<void> {
  test.skip(!(await page.evaluate(() => typeof AudioContext === 'function')), 'This browser build omits Web Audio (Windows WebKit); Linux CI exercises native WebKit audio.');
  await page.addInitScript(() => {
    window.audioTest = { contexts: 0, starts: [], stops: 0, events: [] };
    const note = (message: string) => window.audioTest.events.push(Math.round(performance.now()) + ': ' + message);
    for (const name of ['click', 'pointerup', 'visibilitychange', 'storage']) document.addEventListener(name, () => note(name + ', hidden=' + document.hidden));
    const Base = window.AudioContext;
    if (!Base) return;
    window.AudioContext = class extends Base {
      constructor(options?: AudioContextOptions) {
        super(options); window.audioTest.contexts++; note('context ' + this.state + ', rate=' + this.sampleRate);
        this.addEventListener('statechange', () => note('state ' + this.state));
      }
      resume(): Promise<void> {
        note('resume requested ' + this.state);
        return super.resume().then(() => { note('resume resolved ' + this.state); }, error => { note('resume rejected ' + String(error)); throw error; });
      }
      createBuffer(channels: number, length: number, rate: number): AudioBuffer {
        note('buffer ' + length + '/' + rate);
        try { return super.createBuffer(channels, length, rate); } catch (error) { note('buffer error ' + String(error)); throw error; }
      }
      createBufferSource(): AudioBufferSourceNode {
        note('source created');
        const source = super.createBufferSource(), start = source.start.bind(source), stop = source.stop.bind(source);
        source.start = (...args: Parameters<AudioBufferSourceNode['start']>) => { window.audioTest.starts.push(source.buffer?.duration ?? 0); start(...args); };
        source.stop = (...args: Parameters<AudioBufferSourceNode['stop']>) => { window.audioTest.stops++; stop(...args); };
        return source;
      }
    };
  });
}
test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus && !page.isClosed()) console.log('Native audio diagnostics:', await page.evaluate(() => window.audioTest));
});
async function start(page: Page, state?: GameState): Promise<void> {
  if (state) {
    state.seen = [...visibleTiles(state)];
    await page.addInitScript(({ key, raw }) => localStorage.setItem(key, raw), { key: SAVE_KEY, raw: JSON.stringify(state) });
  }
  await page.goto('./'); await page.getByRole('button', { name: state ? 'Continue trip' : 'Out we go' }).click();
}
async function durations(page: Page): Promise<number[]> { return page.evaluate(() => window.audioTest.starts.map(n => Math.round(n * 1000))); }
async function save(page: Page): Promise<GameState> { return page.evaluate(key => JSON.parse(localStorage.getItem(key)!), SAVE_KEY); }

test('audio is gesture-unlocked; mute persists and view-only changes remain silent', async ({ page }) => {
  await watchAudio(page); await page.goto('./');
  expect(await page.evaluate(() => window.audioTest.contexts)).toBe(0);
  await page.getByRole('button', { name: 'Mute sound effects' }).click();
  await page.getByRole('button', { name: 'Out we go' }).click();
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  expect(await durations(page)).toEqual([]);
  const before = await save(page);
  await page.getByRole('button', { name: 'Enable sound effects' }).click();
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await page.getByRole('button', { name: 'Fit mouse sight' }).click();
  expect(await save(page)).toEqual(before); expect(await durations(page)).toEqual([]);
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  await expect.poll(() => durations(page)).toEqual([45, 240]);
  await page.getByRole('button', { name: 'Mute sound effects' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Enable sound effects' })).toBeVisible();
  expect(await page.evaluate(key => localStorage.getItem(key), SOUND_KEY)).toBe('muted');
});
test('each food produces its distinct buffer and a quiet footstep through real touch/click input', async ({ page, hasTouch }) => {
  await watchAudio(page);
  for (const [kind, mouse, duration] of [
    ['berry', { x: 5, y: 13 }, 270], ['seed', { x: 1, y: 12 }, 240], ['beetle', { x: 7, y: 12 }, 320],
  ] as const) {
    const s = newGame(); s.mouse = mouse; s.seen = [...visibleTiles(s)];
    await page.goto('./');
    await page.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key: SAVE_KEY, raw: JSON.stringify(s) });
    await page.reload(); await page.getByRole('button', { name: 'Continue trip' }).click();
    const east = page.getByRole('button', { name: 'Move east', exact: true });
    if (hasTouch) await east.tap(); else await east.click();
    expect((await save(page)).tally[kind]).toBe(1);
    await expect.poll(() => durations(page)).toEqual([45, duration]);
  }
});
test('snake warning fires on entering mouse sight, not on repeated visible turns', async ({ page }) => {
  await watchAudio(page);
  const s = newGame(); s.mouse = { x: 4, y: 4 };
  await start(page, s);
  await page.getByRole('button', { name: 'Move east', exact: true }).click();
  await expect.poll(() => durations(page)).toEqual([45, 420]);
  await page.getByRole('button', { name: 'Wait', exact: false }).click();
  expect(await durations(page)).toEqual([45, 420]);
  await page.getByRole('button', { name: 'Zoom out', exact: true }).click();
  expect(await durations(page)).toEqual([45, 420]);
});
test('loss plays once, takes priority, and stops immediately on mute', async ({ page }) => {
  await watchAudio(page);
  const s = newGame(); s.mouse = { x: 7, y: 4 };
  await start(page, s);
  await page.getByRole('button', { name: 'Move east', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Caught in the open.' })).toBeVisible();
  await expect.poll(() => durations(page)).toEqual([850]);
  await page.getByRole('button', { name: 'Mute sound effects' }).click();
  expect(await page.evaluate(() => window.audioTest.stops)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Enable sound effects' }).click();
  expect(await durations(page)).toEqual([850]);
});
test('the final exit plays the win effect once, not on reviewing the ending', async ({ page }) => {
  await watchAudio(page);
  let s = newGame();
  for (let level = 0; level < 3; level++) {
    for (let i = 0; i < (level === 2 ? 13 : 14); i++) s = act(s, { type: 'move', dx: 0, dy: -1 }).state;
    if (level < 2) s = act(s, { type: 'continue' }).state;
  }
  await start(page, s);
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Home, at last.' })).toBeVisible();
  await expect.poll(() => durations(page)).toEqual([1350]);
  await page.getByRole('button', { name: 'Out for Berries home' }).click();
  await page.getByRole('button', { name: 'View homecoming' }).click();
  expect(await durations(page)).toEqual([1350]);
});
test('missing or denied Web Audio does not break turns, saves or persisted mute', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'AudioContext', { value: class { constructor() { throw new Error('Audio disabled'); } } }); });
  await start(page);
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  await expect(page.locator('#score')).toHaveText('5');
  await page.getByRole('button', { name: 'Mute sound effects' }).click();
  expect((await save(page)).turn).toBe(2);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Enable sound effects' })).toBeVisible();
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
