import { expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { test, startNewTrip } from './fixtures';

declare global { interface Window { suppliedMouseDraws: { canvas: string; width: number; alpha: number }[] } }
test('supplied mouse sprite loads unchanged and renders on the chooser, map and in cover', async ({ page, request }, info) => {
  const response = await request.get('sprites/mouse.webp');
  expect(response.ok()).toBe(true);
  expect(createHash('sha256').update(await response.body()).digest('hex')).toBe('e191fb79630da659f168b6dbb76d52393e7558f60bc154697bd84e5e6df214b9');
  await page.addInitScript(() => {
    window.suppliedMouseDraws = [];
    const original = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...args: unknown[]): void {
      if ((args[0] instanceof HTMLImageElement && args[0].src.endsWith('/sprites/mouse.webp'))
        || (args[0] instanceof HTMLCanvasElement && args[0].dataset.sprite === 'mouse'))
        window.suppliedMouseDraws.push({ canvas: this.canvas.id || this.canvas.dataset.animal || '', width: Number(args[7]), alpha: this.globalAlpha });
      Reflect.apply(original, this, args);
    };
  });
  await page.goto('./');
  await expect(page.getByRole('button', { name: 'New trail' })).toBeVisible();
  await page.getByRole('button', { name: 'New trail' }).click();
  await expect.poll(() => page.evaluate(() => window.suppliedMouseDraws.some(d => d.canvas === 'mouse'))).toBe(true);
  await page.screenshot({ path: info.outputPath('mouse-sprite-chooser.png'), fullPage: true });
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await startNewTrip(page);
  await expect.poll(() => page.evaluate(() => window.suppliedMouseDraws.some(d => d.canvas === 'board'))).toBe(true);
  await page.screenshot({ path: info.outputPath('mouse-sprite-map.png'), fullPage: true });
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  await page.locator('#hide').click();
  expect(await page.evaluate(() => window.suppliedMouseDraws.some(d => d.canvas === 'board' && Math.abs(d.alpha - .62) < .001))).toBe(true);
  const pixels = await page.evaluate(async () => {
    const image = new Image(); image.src = new URL('sprites/mouse.webp', location.href).href; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
    const ctx = canvas.getContext('2d')!; ctx.drawImage(image, 0, 0);
    const data = ctx.getImageData(0, 0, image.width, image.height).data;
    let transparent = 0; const bounds = [image.width, image.height, 0, 0];
    for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
      const alpha = data[(y * image.width + x) * 4 + 3];
      if (alpha === 0) transparent++;
      if (alpha >= 200) { bounds[0] = Math.min(bounds[0], x); bounds[1] = Math.min(bounds[1], y); bounds[2] = Math.max(bounds[2], x); bounds[3] = Math.max(bounds[3], y); }
    }
    return { width: image.width, height: image.height, transparent, opaqueBounds: bounds };
  });
  expect(pixels.width).toBe(1024); expect(pixels.height).toBe(1024);
  expect(pixels.transparent).toBeGreaterThan(100_000);
  expect(pixels.opaqueBounds[0]).toBeGreaterThanOrEqual(80);
  expect(pixels.opaqueBounds[1]).toBeGreaterThanOrEqual(250);
  expect(pixels.opaqueBounds[2]).toBeLessThan(960);
  expect(pixels.opaqueBounds[3]).toBeLessThan(810);
});
