import { expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { test, resumeLegacyTrip } from './fixtures';

declare global { interface Window { spriteDraws: { kind: string; canvas: string; direction: number; transparent: boolean }[] } }

for (const animal of ['Mouse', 'Snake'] as const) test(animal + ' sprite follows movement, not vertical steps, waiting or reload', async ({ page, request }, info) => {
  if (animal === 'Snake') {
    const response = await request.get('sprites/snake.webp'); expect(response.ok()).toBe(true);
    expect(createHash('sha256').update(await response.body()).digest('hex')).toBe('f6bd35b13e146ee3aafb62c35e18f56e1ba2d191276b62309bbe9c96ae056b67');
  }
  await page.addInitScript(() => {
    window.spriteDraws = [];
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...args: unknown[]): void {
      const source = args[0];
      const kind = source instanceof HTMLCanvasElement ? source.dataset.sprite
        : source instanceof HTMLImageElement ? /sprites\/(mouse|snake)\.webp$/.exec(source.src)?.[1] : undefined;
      if (kind) {
        const transparent = source instanceof HTMLCanvasElement
          ? source.getContext('2d')!.getImageData(0, 0, 1, 1).data[3] === 0 : true;
        window.spriteDraws.push({ kind, canvas: this.canvas.id, direction: Math.sign(this.getTransform().a), transparent });
      }
      Reflect.apply(draw, this, args);
    };
  });
  await page.goto('./'); await resumeLegacyTrip(page, animal);
  const last = () => page.evaluate(() => window.spriteDraws.filter(d => d.canvas === 'board').at(-1)!);
  expect(await last()).toMatchObject({ kind: animal.toLowerCase(), direction: 1, transparent: true });
  await page.getByRole('button', { name: 'Move east', exact: true }).click();
  expect((await last()).direction).toBe(-1);
  await page.screenshot({ path: info.outputPath(animal.toLowerCase() + '-facing-right.png'), fullPage: true });
  await page.getByRole('button', { name: 'Move north', exact: true }).click();
  expect((await last()).direction).toBe(-1);
  await page.getByRole('button', { name: /^Wait/ }).click();
  expect((await last()).direction).toBe(-1);
  await page.reload(); await page.getByRole('button', { name: /Continue/ }).click();
  expect((await last()).direction).toBe(-1);
  await page.getByRole('button', { name: 'Move west', exact: true }).click();
  expect((await last()).direction).toBe(1);
  await page.screenshot({ path: info.outputPath(animal.toLowerCase() + '-facing-left.png'), fullPage: true });
});
