import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect } from '@playwright/test';
import { test } from '../tests/browser/fixtures';

// Authoring-only utility. Does not change supplied source or overwrite published assets.
// Run: npx playwright test --config tools/art.config.ts
test('split the supplied sheet into three independent, padded rock sprites', async ({ page }) => {
  const source = (await readFile(resolve('art-source/rocks.webp'))).toString('base64');
  const crops = [[88, 115, 400, 350], [630, 150, 465, 290], [1220, 140, 435, 305]];
  const images = await page.evaluate(async ({ source, crops }) => {
    const image = new Image(); image.src = 'data:image/webp;base64,' + source; await image.decode();
    return crops.map(([x, y, w, h]) => {
      const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d')!; ctx.drawImage(image, x, y, w, h, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data, bounds = [w, h, 0, 0];
      for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) if (data[(py * w + px) * 4 + 3] >= 200) {
        bounds[0] = Math.min(bounds[0], px); bounds[1] = Math.min(bounds[1], py);
        bounds[2] = Math.max(bounds[2], px); bounds[3] = Math.max(bounds[3], py);
      }
      return { png: canvas.toDataURL('image/png').split(',')[1], bounds, w, h };
    });
  }, { source, crops });
  await mkdir(resolve('.local/rock-splits'), { recursive: true });
  for (const [i, image] of images.entries()) {
    expect(image.bounds[0]).toBeGreaterThan(2); expect(image.bounds[1]).toBeGreaterThan(2);
    expect(image.bounds[2]).toBeLessThan(image.w - 3); expect(image.bounds[3]).toBeLessThan(image.h - 3);
    await writeFile(resolve('.local/rock-splits/rock-' + (i + 1) + '.png'), Buffer.from(image.png, 'base64'));
    console.log('Rock', i + 1, image.w, image.h, 'opaque bounds', image.bounds);
  }
});
