import { expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, startNewTrip } from './fixtures';
import { newGame, visibleTiles } from '../../src/game/engine';
import { LEVELS } from '../../src/game/levels';
import { SAVE_KEY } from '../../src/game/storage';
import { boardLayout } from '../../src/view';
import type { GameState } from '../../src/game/types';

declare global {
  interface Window {
    muteTestGains: GainNode[];
    audioTest: {
      supported: boolean; buffers: AudioBuffer[]; contexts: AudioContext[];
      plays: { cue: string; when: number; synchronous: boolean; delayMs: number; supplied: boolean }[];
      media: number; oscillators: number; inInput: boolean; inputAt: number; order: string[]; slowSave: boolean;
    };
  }
}
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const Base = window.AudioContext, Offline = window.OfflineAudioContext;
    const stats: Window['audioTest'] = window.audioTest = {
      supported: !!Base && !!Offline, buffers: [] as AudioBuffer[], contexts: [] as AudioContext[],
      plays: [] as Window['audioTest']['plays'], media: 0, oscillators: 0, inInput: false, inputAt: 0, order: [] as string[], slowSave: false,
    };
    HTMLMediaElement.prototype.play = () => { stats.media++; return Promise.reject(new Error('No slow media playback')); };
    for (const name of ['pointerup', 'keydown', 'click']) {
      document.addEventListener(name, () => { stats.inInput = true; stats.inputAt = performance.now(); }, true);
      document.addEventListener(name, () => { stats.inInput = false; });
    }
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'out-for-berries:run:v1') {
        stats.order.push('save');
        if (stats.slowSave) { const until = performance.now() + 40; while (performance.now() < until) { /* Deliberately slow storage. */ } }
      }
      save.call(this, key, value);
    };
    localStorage.setItem('out-for-berries:sound:v1', 'muted');
    if (!stats.supported) return;
    const decode = Offline.prototype.decodeAudioData;
    Offline.prototype.decodeAudioData = function (bytes: ArrayBuffer) {
      return decode.call(this, bytes).then(buffer => { stats.buffers.push(buffer); return buffer; });
    };
    window.AudioContext = class extends Base {
      constructor(options?: AudioContextOptions) { super(options); stats.contexts.push(this); }
      createOscillator(): OscillatorNode { stats.oscillators++; throw new Error('No synthesized sounds'); }
      createBufferSource(): AudioBufferSourceNode {
        const voice = super.createBufferSource(), start = voice.start.bind(voice);
        voice.start = (...args: Parameters<AudioBufferSourceNode['start']>) => {
          const cue = (voice.buffer?.duration ?? 0) > .1 ? 'crunch' : 'footstep';
          stats.plays.push({ cue, when: args[0] ?? 0, synchronous: stats.inInput, delayMs: performance.now() - stats.inputAt, supplied: !!voice.buffer && stats.buffers.includes(voice.buffer) });
          stats.order.push('play:' + cue); start(...args);
        };
        return voice;
      }
    };
  });
});
test.afterEach(async ({ page }) => {
  if (!page.isClosed()) {
    const result = await page.evaluate(() => ({ media: window.audioTest.media, oscillators: window.audioTest.oscillators, supplied: window.audioTest.plays.every(p => p.supplied) }));
    expect(result).toEqual({ media: 0, oscillators: 0, supplied: true });
    await expect(page.locator('[data-action="sound"]')).toHaveCount(0);
  }
});
async function enter(page: Page, resume: boolean, audio = true): Promise<void> {
  if (audio) {
    test.skip(!(await page.evaluate(() => window.audioTest.supported)), 'Windows WebKit omits Web Audio; native phone WebKit is exercised by Linux CI.');
    await expect.poll(() => page.evaluate(() => window.audioTest.buffers.length)).toBe(2);
  }
  if (resume) {
    const button = page.getByRole('button', { name: 'Continue trip' });
    if (test.info().project.use.hasTouch) await button.tap(); else await button.click();
  } else await startNewTrip(page);
  if (audio) await expect.poll(() => page.evaluate(() => window.audioTest.contexts[0]?.state), { timeout: 10000 }).toBe('running');
}
async function start(page: Page, state?: GameState, audio = true): Promise<void> {
  if (state) {
    state.seen = [...visibleTiles(state)];
    await page.addInitScript(({ key, raw }) => localStorage.setItem(key, raw), { key: SAVE_KEY, raw: JSON.stringify(state) });
  }
  await page.goto('./'); await enter(page, !!state, audio);
}
async function save(page: Page): Promise<GameState> { return page.evaluate(key => JSON.parse(localStorage.getItem(key)!), SAVE_KEY); }
async function playCount(page: Page, cue?: string): Promise<number> {
  return page.evaluate(cue => window.audioTest.plays.filter(p => !cue || p.cue === cue).length, cue);
}
test('full trip plays exactly one cue per move: crunch replaces footsteps on food', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'How to play' }).click();
  await expect(page.getByText('Food pickups crunch instead of playing a footstep', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Back to the woodland' }).click();
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await page.getByRole('button', { name: 'Fit mouse sight' }).click();
  expect(await playCount(page)).toBe(0);
  for (let level = 0; level < 3; level++) {
    for (let step = 0; step < 14; step++) await page.getByRole('button', { name: 'Move north', exact: true }).click();
    expect(await playCount(page, 'crunch')).toBe((level + 1) * 4);
    expect(await playCount(page, 'footstep')).toBe((level + 1) * 10);
    if (level < 2) await page.getByRole('button', { name: 'On to the next trail', exact: false }).click();
  }
  await expect(page.getByRole('heading', { name: 'Home, at last.' })).toBeVisible();
  await expect(page.getByTestId('final-score')).toHaveText('60');
  await page.reload(); await page.getByRole('button', { name: 'View homecoming' }).click();
  expect(await playCount(page)).toBe(0);
});
test('all foods replace the step; sightings, loss and retry add no extra sound', async ({ page, hasTouch }) => {
  for (const [mouse, status, food] of [
    [{ x: 5, y: 13 }, 'playing', 'berry'],
    [{ x: 1, y: 12 }, 'playing', 'seed'],
    [{ x: 7, y: 12 }, 'playing', 'beetle'],
    [{ x: 4, y: 4 }, 'playing', null],
    [{ x: 7, y: 4 }, 'caught', null],
  ] as const) {
    const state = newGame(); state.mouse = mouse; state.seen = [...visibleTiles(state)];
    await page.goto('./');
    await page.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key: SAVE_KEY, raw: JSON.stringify(state) });
    await page.reload(); await enter(page, true);
    expect(await playCount(page)).toBe(0);
    const east = page.getByRole('button', { name: 'Move east', exact: true });
    if (hasTouch) await east.tap(); else await east.click();
    const current = await save(page); expect(current.status).toBe(status);
    if (food) expect(current.tally[food]).toBe(1);
    if (status === 'caught') {
      await page.getByRole('button', { name: 'Try this trail again', exact: false }).click();
      expect((await save(page)).turn).toBe(0);
    }
    expect(await playCount(page, 'crunch')).toBe(food ? 1 : 0);
    expect(await playCount(page, 'footstep')).toBe(status === 'caught' || food ? 0 : 1);
  }
});
test('native touch/click schedules sound inside the input event, before slow saves or drawing', async ({ page, hasTouch }) => {
  await page.goto('./');
  test.skip(!(await page.evaluate(() => window.audioTest.supported)), 'This build omits Web Audio.');
  await expect.poll(() => page.evaluate(() => window.audioTest.buffers.length)).toBe(2);
  expect(await page.evaluate(() => window.audioTest.contexts.length)).toBe(0); // offline preload, no autoplay
  await enter(page, false);
  await page.evaluate(() => {
    window.muteTestGains = [];
    const context = window.audioTest.contexts[0], create = context.createGain.bind(context);
    context.createGain = () => { const gain = create(); window.muteTestGains.push(gain); return gain; };
  });
  for (const cue of ['footstep', 'crunch']) {
    await page.evaluate(() => { window.audioTest.order = []; window.audioTest.slowSave = true; });
    const north = page.getByRole('button', { name: 'Move north', exact: true });
    if (hasTouch) await north.tap(); else await north.click();
    const result = await page.evaluate(() => ({ last: window.audioTest.plays.at(-1)!, order: window.audioTest.order, decoded: window.audioTest.buffers.length }));
    expect(result.last).toMatchObject({ cue, when: 0, synchronous: true, supplied: true });
    expect(result.last.delayMs).toBeLessThan(50);
    expect(result.order).toEqual(['play:' + cue, 'save']);
    expect(result.decoded).toBe(2); // no decoding during the input event
  }
  expect(await playCount(page)).toBe(2);
  // Native sources really start, but the shared test fixture routes them through a silent master output.
  const outputs = await page.evaluate(() => window.muteTestGains.map(gain => gain.gain.value));
  // WebKit can expose distinct destination wrappers across starts; every output must still be silent.
  expect(outputs.length).toBeGreaterThan(0);
  expect(outputs.every(gain => gain === 0)).toBe(true);
});
test('walls, wait and hide never create a footstep', async ({ page }) => {
  await start(page);
  await page.keyboard.press('ArrowDown');
  await page.getByRole('button', { name: 'Wait', exact: false }).click();
  expect(await playCount(page)).toBe(0);
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  expect(await playCount(page, 'footstep')).toBe(1);
  await page.locator('#hide').click();
  await page.getByRole('button', { name: 'Wait', exact: false }).click();
  expect(await playCount(page)).toBe(1);
});
for (const [name, size, seconds, hash] of [
  ['crunch', 19440, 9698 / 48000, '67bad052176ca0b63cbf2157dfa2fc6f2c902c0fc0af605ba51b6ce938a51c68'],
  ['footstep', 13388, 3336 / 48000, '9d1b8e7338e7f2d1b504be1418d01f7973eaab3ba2998393f6868200228bc0f3'],
] as const) {
  test(name + ' WAV is unchanged and decoded before playback', async ({ page, request }) => {
    const response = await request.get('audio/' + name + '.wav');
    expect(response.ok()).toBe(true);
    const bytes = await response.body();
    expect(bytes.length).toBe(size); expect(createHash('sha256').update(bytes).digest('hex')).toBe(hash);
    await start(page);
    const durations = await page.evaluate(() => window.audioTest.buffers.map(b => b.duration));
    expect(durations.some(duration => Math.abs(duration - seconds) < .0001)).toBe(true);
  });
}
test('unavailable Web Audio leaves gameplay, food scoring and saves usable without slow fallback', async ({ page }) => {
  await page.addInitScript(() => { window.AudioContext = class { constructor() { throw new Error('Audio disabled'); } } as unknown as typeof AudioContext; });
  await start(page, undefined, false);
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  expect((await save(page)).tally.seed).toBe(1);
  await expect(page.locator('#score')).toHaveText('5');
  expect(await playCount(page)).toBe(0);
});

test('snake pounce pickup plays a single supplied crunch instead of a footstep', async ({ page, hasTouch }) => {
  const s = newGame('snake'); s.turn = 2; s.stillTurns = 2; s.mouse = { x: 4, y: 17 };
  await start(page, s);
  expect(await playCount(page)).toBe(0);
  const target = page.getByRole('button', { name: 'Pounce north', exact: true });
  if (hasTouch) await target.tap(); else await target.click();
  expect((await save(page)).tally.egg).toBe(1);
  expect(await playCount(page, 'crunch')).toBe(1); expect(await playCount(page, 'footstep')).toBe(0);
});
test('snake full journey retains exclusive supplied audio and no ending effect', async ({ page }) => {
  await start(page, newGame('snake'));
  for (let level = 0; level < 3; level++) {
    for (let step = 0; step < 18; step++) await page.getByRole('button', { name: 'Move north', exact: true }).click();
    if (level < 2) await page.getByRole('button', { name: 'On to the next trail', exact: false }).click();
  }
  await expect(page.getByRole('heading', { name: 'Home, at last.' })).toBeVisible();
  expect(await playCount(page)).toBe(54);
});
test('rock neighbors have neither movement targets nor painted glow/arrows', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page, undefined, false);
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
