import type { Facing } from './game/types';
import { cleanSpritePixels } from './sprite-pixels';

import { SPRITE_ART } from './sprite-art';
import type { Sprite, SpriteArt } from './sprite-art';

// Keep supplied originals unchanged; prepare and cache all sizes once.
const kinds = Object.keys(SPRITE_ART) as Sprite[];
const sprites = Object.fromEntries(kinds.map(kind => [kind, { ...SPRITE_ART[kind], levels: [] as HTMLCanvasElement[] }])) as Record<Sprite, SpriteArt & { levels: HTMLCanvasElement[] }>;

function surface(kind: Sprite, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas'); canvas.dataset.sprite = kind;
  canvas.width = width; canvas.height = height; return canvas;
}
function smooth(ctx: CanvasRenderingContext2D): void {
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
}
export const spritesReady = Promise.all(kinds.map(kind => new Promise<void>(resolve => {
  if (typeof Image === 'undefined') { resolve(); return; }
  const image = new Image(), sprite = sprites[kind];
  image.onload = () => {
    try {
      const [sx, sy, sw, sh] = sprite.crop;
      const canvas = surface(kind, sprite.turnLeft ? sh : sw, sprite.turnLeft ? sw : sh);
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.save();
      if (sprite.turnLeft) { ctx.translate(0, sw); ctx.rotate(-Math.PI / 2); }
      if (sprite.flipLeft) { ctx.translate(sw,0); ctx.scale(-1,1); }
      ctx.drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh); ctx.restore();
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      cleanSpritePixels(pixels.data, canvas.width, canvas.height, !!sprite.whiteBackground, sprite.keepParts);
      ctx.putImageData(pixels, 0, 0);
      const levels = [canvas];
      // Repeated half-size filtering retains coverage instead of skipping source pixels in a huge reduction.
      // Canvas filters premultiplied alpha, avoiding white/black halos around transparent edges.
      while (levels.at(-1)!.width > 4 && levels.at(-1)!.height > 4) {
        const previous = levels.at(-1)!;
        const next = surface(kind, Math.ceil(previous.width / 2), Math.ceil(previous.height / 2));
        const nextCtx = next.getContext('2d')!; smooth(nextCtx);
        nextCtx.drawImage(previous, 0, 0, next.width, next.height); levels.push(next);
      }
      sprite.levels = levels;
    } catch { sprite.levels = []; } finally { resolve(); }
  };
  image.onerror = () => resolve();
  image.src = import.meta.env.BASE_URL + 'sprites/' + sprite.file;
})));

export function drawSprite(kind: Sprite, ctx: CanvasRenderingContext2D, x: number, y: number, size: number, hidden = false, facing: Facing = 'left'): boolean {
  const sprite = sprites[kind]; if (!sprite.levels.length) return false;
  const ratio = sprite.levels[0].height / sprite.levels[0].width;
  const width = size * .92 / (sprite.contain ? Math.max(1,ratio) : 1), height = width * ratio;
  const transform = ctx.getTransform(), physicalWidth = width * Math.hypot(transform.a, transform.b);
  let source = sprite.levels[0];
  for (let i = 1; i < sprite.levels.length; i++) {
    const level = sprite.levels[i];
    if (level.width < physicalWidth) break;
    source = level;
  }
  ctx.save(); smooth(ctx); ctx.globalAlpha *= hidden ? .62 : 1;
  ctx.translate(x, y); ctx.scale(facing === 'right' ? -1 : 1, 1); // Prepared animal art faces left; beetle is rotated once during loading.
  ctx.drawImage(source, 0, 0, source.width, source.height, -width / 2, -height / 2, width, height);
  ctx.restore(); return true;
}
