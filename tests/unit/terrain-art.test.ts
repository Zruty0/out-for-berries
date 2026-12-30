import { expect, it } from 'vitest';
import { levelsFor } from '../../src/game/engine';
import { rockSprite, ROCK_SPRITES, SPRITE_ART } from '../../src/sprite-art';
import { cleanSpritePixels } from '../../src/sprite-pixels';

it('assigns all three rock variants deterministically on every trail without changing terrain', () => {
  for (const species of ['mouse', 'snake'] as const) for (const level of levelsFor(species)) {
    const before = structuredClone(level), choices: string[] = [];
    level.tiles.forEach((row, y) => row.forEach((terrain, x) => {
      if (terrain === 'rock') {
        const variant = rockSprite(level.id, x, y); choices.push(variant);
        expect(rockSprite(level.id, x, y)).toBe(variant);
      }
    }));
    expect(new Set(choices)).toEqual(new Set(ROCK_SPRITES));
    for (const name of ROCK_SPRITES) expect(choices.filter(x => x === name).length).toBeGreaterThan(choices.length * .15);
    expect(level).toEqual(before);
  }
});
it('uses distinct image files for the three rock sprites and rotates beetle artwork once', () => {
  expect(new Set(ROCK_SPRITES.map(s => SPRITE_ART[s].file)).size).toBe(3);
  expect(SPRITE_ART.beetle.turnLeft).toBe(true);
});
it('uses the complete supplied grain crop for Mouse seed food without changing its identity', () => {
  expect(SPRITE_ART.seed).toEqual({file:'woodland-foods.webp',crop:[1280,100,320,370],contain:true});
});
it('keeps intentional detached pebbles while removing isolated extraction specks', () => {
  const w = 50, h = 50, data = new Uint8ClampedArray(w * h * 4);
  const fill = (x: number, y: number, size: number) => {
    for (let yy = y; yy < y + size; yy++) for (let xx = x; xx < x + size; xx++)
      data.set([150, 150, 150, 255], (yy * w + xx) * 4);
  };
  fill(15, 15, 20); fill(4, 35, 4); fill(45, 3, 1);
  cleanSpritePixels(data, w, h, false, true);
  expect(data[(36 * w + 5) * 4 + 3]).toBe(255);
  expect(data[(3 * w + 45) * 4 + 3]).toBe(0);
});
