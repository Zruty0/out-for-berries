import { expect } from '@playwright/test';
import { test, startNewTrip } from './fixtures';

declare global { interface Window {
  qualityDraws: { source: number; physical: number; smoothing: boolean; quality: string; id: number; kind: string }[];
} }

for (const animal of ['Mouse', 'Snake'] as const) test(animal + ' uses cached, smoothed, DPI-aware sprite sizes through zoom', async ({ page }, info) => {
  await page.addInitScript(() => {
    window.qualityDraws = [];
    const ids = new WeakMap<HTMLCanvasElement, number>(); let nextId = 0;
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...args: unknown[]): void {
      const source = args[0];
      if (this.canvas.id === 'board' && source instanceof HTMLCanvasElement && source.dataset.sprite) {
        if (!ids.has(source)) ids.set(source, ++nextId);
        const m = this.getTransform();
        window.qualityDraws.push({ source: source.width, physical: Number(args[7]) * Math.hypot(m.a, m.b),
          smoothing: this.imageSmoothingEnabled, quality: this.imageSmoothingQuality, id: ids.get(source)!, kind: source.dataset.sprite });
      }
      Reflect.apply(draw, this, args);
    };
  });
  await page.goto('./'); await startNewTrip(page, animal);
  const first = await page.evaluate(() => window.qualityDraws.at(-1)!);
  expect(first.kind).toBe(animal.toLowerCase());
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Zoom out', exact: true }).click();
  for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await page.getByRole('button', { name: /^Fit (mouse|snake) sight$/ }).click();
  const samples = await page.evaluate(() => window.qualityDraws);
  expect(samples.length).toBeGreaterThan(10);
  for (const sample of samples) {
    expect(sample.smoothing).toBe(true); expect(sample.quality).toBe('high');
    expect(sample.source / sample.physical).toBeLessThanOrEqual(2.2);
  }
  expect(samples.at(-1)!.id).toBe(first.id); // Returning to the same scale reuses the same prepared canvas.
  await page.screenshot({ path: info.outputPath(animal.toLowerCase() + '-smooth-edges.png'), fullPage: true });
});
