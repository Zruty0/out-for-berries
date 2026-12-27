import type { Facing } from './game/types';

// Local art registry: keep supplied originals unchanged and prepare each image once.
const sprites = {
  mouse: { crop: [80, 250, 880, 560], whiteBackground: false, source: null as HTMLImageElement | HTMLCanvasElement | null },
  snake: { crop: [235, 240, 600, 575], whiteBackground: true, source: null as HTMLImageElement | HTMLCanvasElement | null },
};
type Sprite = keyof typeof sprites;
export const spritesReady = Promise.all((Object.keys(sprites) as Sprite[]).map(kind => new Promise<void>(resolve => {
  if (typeof Image === 'undefined') { resolve(); return; }
  const image = new Image(), sprite = sprites[kind];
  image.onload = () => {
    try {
      if (!sprite.whiteBackground) sprite.source = image;
      else {
        // This supplied snake has a white matte. Remove it once, including near-white edge pixels.
        const canvas = document.createElement('canvas'); canvas.dataset.sprite = kind;
        canvas.width = image.width; canvas.height = image.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(image, 0, 0);
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height), data = pixels.data;
        for (let i = 0; i < data.length; i += 4) {
          const alpha = Math.min(1, (255 - Math.min(data[i], data[i + 1], data[i + 2])) / 32);
          data[i + 3] = Math.round(data[i + 3] * alpha);
          if (alpha > 0 && alpha < 1) for (let c = 0; c < 3; c++)
            data[i + c] = Math.round((data[i + c] - 255 * (1 - alpha)) / alpha);
        }
        ctx.putImageData(pixels, 0, 0); sprite.source = canvas;
      }
    } catch { sprite.source = null; } finally { resolve(); }
  };
  image.onerror = () => resolve();
  image.src = import.meta.env.BASE_URL + 'sprites/' + kind + '.webp';
})));

export function drawSprite(kind: Sprite, ctx: CanvasRenderingContext2D, x: number, y: number, size: number, hidden = false, facing: Facing = 'left'): boolean {
  const sprite = sprites[kind]; if (!sprite.source) return false;
  const [sx, sy, sw, sh] = sprite.crop;
  const width = size * .92, height = width * sh / sw;
  ctx.save(); ctx.globalAlpha = hidden ? .62 : 1;
  ctx.translate(x, y); ctx.scale(facing === 'right' ? -1 : 1, 1); // Both supplied originals face left.
  ctx.drawImage(sprite.source, sx, sy, sw, sh, -width / 2, -height / 2, width, height);
  ctx.restore(); return true;
}
