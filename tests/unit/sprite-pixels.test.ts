import { describe, expect, it } from 'vitest';
import { cleanSpritePixels } from '../../src/sprite-pixels';

const width = 17, height = 17;
const pixel = (data: Uint8ClampedArray, x: number, y: number) => [...data.slice((y * width + x) * 4, (y * width + x) * 4 + 4)];
function put(data: Uint8ClampedArray, x: number, y: number, rgba: number[]): void { data.set(rgba, (y * width + x) * 4); }
function body(data: Uint8ClampedArray, rgba: number[]): void {
  for (let y = 5; y <= 11; y++) for (let x = 5; x <= 11; x++) put(data, x, y, rgba);
}

describe('sprite alpha preparation', () => {
  it('removes exterior white and recovers antialiased edge color and coverage', () => {
    const data = new Uint8ClampedArray(width * height * 4).fill(255), foreground = [120, 80, 30];
    body(data, [...foreground, 255]);
    put(data, 4, 8, [...foreground.map(c => Math.round(.5 * c + .5 * 255)), 255]);
    cleanSpritePixels(data, width, height, true);
    expect(pixel(data, 0, 0)).toEqual([0, 0, 0, 0]);
    const edge = pixel(data, 4, 8);
    expect(Math.abs(edge[3] - 128)).toBeLessThanOrEqual(2);
    foreground.forEach((c, i) => expect(Math.abs(edge[i] - c)).toBeLessThanOrEqual(2));
    expect(pixel(data, 8, 8)).toEqual([...foreground, 255]);
  });
  it('preserves enclosed white highlights and pale cream instead of globally keying them', () => {
    const data = new Uint8ClampedArray(width * height * 4).fill(255);
    body(data, [220, 180, 80, 255]);
    put(data, 8, 8, [255, 255, 255, 255]); put(data, 9, 8, [253, 248, 225, 255]);
    cleanSpritePixels(data, width, height, true);
    expect(pixel(data, 8, 8)).toEqual([255, 255, 255, 255]);
    expect(pixel(data, 9, 8)).toEqual([253, 248, 225, 255]);
  });
  it('removes detached extraction dust but preserves soft alpha and attached details', () => {
    const data = new Uint8ClampedArray(width * height * 4);
    body(data, [180, 140, 100, 255]);
    put(data, 1, 1, [255, 255, 255, 200]); put(data, 2, 1, [255, 255, 255, 20]);
    put(data, 4, 8, [180, 140, 100, 24]);
    for (let x = 2; x < 5; x++) put(data, x, 7, [180, 140, 100, 128]);
    cleanSpritePixels(data, width, height, false);
    expect(pixel(data, 1, 1)).toEqual([0, 0, 0, 0]);
    expect(pixel(data, 2, 1)).toEqual([0, 0, 0, 0]);
    expect(pixel(data, 4, 8)).toEqual([180, 140, 100, 24]);
    expect(pixel(data, 2, 7)).toEqual([180, 140, 100, 128]);
  });
  it('handles empty art without inventing pixels', () => {
    for (const white of [false, true]) {
      const data = new Uint8ClampedArray(width * height * 4);
      cleanSpritePixels(data, width, height, white);
      expect(data.some(Boolean)).toBe(false);
    }
  });
  it('rejects mismatched pixel dimensions', () => {
    expect(() => cleanSpritePixels(new Uint8ClampedArray(4), 2, 2, true)).toThrow(RangeError);
  });
});
