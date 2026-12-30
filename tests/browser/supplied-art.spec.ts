import { expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { test } from './fixtures';
import { newGame, levelOf, key, visibleTiles } from '../../src/game/engine';
import { SAVE_KEY } from '../../src/game/storage';

declare global { interface Window {
  artFrame: { kind: string; alpha: number; direction: number; x: number; y: number }[];
  artSources: Record<string, HTMLCanvasElement>;
} }
test('new supplied files and three independent rock sprites are served intact', async ({ request }) => {
  const hashes = {
    'raccoon.webp': '302ae73bc9f7ab6e7bda249bd8307dfd99f7d20925e6112279ba73dbb18b3631',
    'lizard.webp': 'efa87fc5ab7635d8d319b0e4b9df7a85bd6044898875232e27ad7d686760b5fc',
    'beetle.webp': 'f53b21b784c99e9b5e23072575f4e62a6d570a83b08dd4141a1ec0d2d1bb1e82',
    'rock-1.png': '434858ab37ceaa1528d6d001e65f932b7c36859dc873d4c1f077bf7689ed379e',
    'rock-2.png': '03965e5a0bf05fe5e987f2ee0f0aeb5c451e00882ac7f58115c0a580e76ce4b0',
    'rock-3.png': '586db124f1570483535496421ccc95bee9b8e995ee85d6237a889d7ab9a7680f',
  };
  for (const [file, hash] of Object.entries(hashes)) {
    const response = await request.get('sprites/' + file); expect(response.ok()).toBe(true);
    expect(createHash('sha256').update(await response.body()).digest('hex')).toBe(hash);
  }
});
for (const species of ['mouse', 'snake'] as const) test(species + ' supplied animals face movement and stable rock variants respect fog', async ({ page }, info) => {
  const s = newGame(species);
  if (species === 'mouse') {
    s.mouse = { x: 3, y: 13 }; s.turn = 2;
    Object.assign(s.beetles[0], { x: 4, y: 12, facing: 'right' });
  } else {
    s.mouse = { x: 3, y: 17 }; s.hidden = true; s.turn = 11;
    Object.assign(s.snakes[0], { x: 4, y: 17, facing: 'right' });
    Object.assign(s.prey!.find(p => p.kind === 'lizard')!, { x: 4, y: 16, facing: 'right' });
    Object.assign(s.prey!.filter(p => p.kind === 'mouse').at(-1)!, { x: 11, y: 4 });
  }
  const level = levelOf(s);
  s.seen = level.tiles.flatMap((row, y) => row.map((_, x) => key({ x, y })));
  await page.addInitScript(({ key, value }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, value);
    window.artFrame = []; window.artSources = {};
    const proto = CanvasRenderingContext2D.prototype, transform = proto.setTransform, draw = proto.drawImage;
    proto.setTransform = function (...args: unknown[]): void {
      if (this.canvas.id === 'board') window.artFrame = [];
      Reflect.apply(transform, this, args);
    };
    proto.drawImage = function (...args: unknown[]): void {
      const source = args[0];
      if (source instanceof HTMLCanvasElement && source.dataset.sprite) {
        const kind = source.dataset.sprite;
        if (!window.artSources[kind] || source.width > window.artSources[kind].width) window.artSources[kind] = source;
        if (this.canvas.id === 'board') {
          const m = this.getTransform();
          window.artFrame.push({ kind, alpha: this.globalAlpha, direction: Math.sign(m.a), x: m.e, y: m.f });
        }
      }
      Reflect.apply(draw, this, args);
    };
  }, { key: SAVE_KEY, value: JSON.stringify(s) });
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('./');
  await page.getByRole('button', { name: 'Continue trip' }).click();
  const expected = species === 'mouse' ? ['beetle'] : ['raccoon', 'lizard'];
  for (const kind of expected)
    expect(await page.evaluate(k => window.artFrame.find(a => a.kind === k)?.direction, kind)).toBe(-1);
  if (species === 'mouse') {
    const visible = visibleTiles(s), seeds = s.food.filter(f => f.kind === 'seed' && visible.has(key(f))).length;
    expect(seeds).toBeGreaterThan(0);
    expect(s.food.filter(f => f.kind === 'seed').length).toBeGreaterThan(seeds);
    await expect.poll(() => page.evaluate(() => window.artFrame.filter(a => a.kind === 'seed').length)).toBe(seeds);
    expect(await page.evaluate(() => ({width:window.artSources.seed.width,height:window.artSources.seed.height}))).toEqual({width:320,height:370});
  }
  await page.screenshot({ path: info.outputPath(species + '-supplied-art.png'), fullPage: true });
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Zoom out', exact: true }).click();
  const rocks = () => page.evaluate(() => window.artFrame.filter(a => a.kind.startsWith('rock-')));
  const initial = await rocks();
  expect(new Set(initial.map(a => a.kind)).size).toBe(3);
  expect(initial.some(a => Math.abs(a.alpha - .32) < .001)).toBe(true);
  await page.getByRole('button', { name: /^Wait/ }).click();
  expect(await rocks()).toEqual(initial);
  await page.reload(); await page.getByRole('button', { name: 'Continue trip' }).click();
  expect(await rocks()).toEqual(initial);
  await page.screenshot({ path: info.outputPath(species + '-three-rock-variants.png'), fullPage: true });
  const gallery = await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 360;
    const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#334d3b'; ctx.fillRect(0, 0, 640, 360);
    const kinds = ['mouse', 'snake', 'raccoon', 'lizard', 'beetle', 'rock-1', 'rock-2', 'rock-3'];
    for (let i = 0; i < kinds.length; i++) {
      const image = window.artSources[kinds[i]], x = i % 4 * 160, y = Math.floor(i / 4) * 180;
      if (!image) throw Error('Missing prepared sprite ' + kinds[i]);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, x + 16, y + 14, 128, 128 * image.height / image.width);
      ctx.fillStyle = '#e9e9ce'; ctx.font = '16px sans-serif'; ctx.fillText(kinds[i], x + 16, y + 164);
    }
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await info.attach('supplied-art-gallery', { body: Buffer.from(gallery, 'base64'), contentType: 'image/png' });
});
