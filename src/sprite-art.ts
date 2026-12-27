// Supplied source art. Crops include complete silhouettes, with padding for soft edges.
export interface SpriteArt {
  file: string;
  crop: readonly [number, number, number, number];
  whiteBackground?: boolean;
  turnLeft?: boolean;
  keepParts?: boolean;
}
export const SPRITE_ART = {
  mouse: { file: 'mouse.webp', crop: [80, 250, 880, 560] },
  snake: { file: 'snake.webp', crop: [235, 240, 600, 575], whiteBackground: true },
  raccoon: { file: 'raccoon.webp', crop: [110, 255, 840, 530] },
  lizard: { file: 'lizard.webp', crop: [110, 300, 810, 480] },
  beetle: { file: 'beetle.webp', crop: [240, 210, 545, 600], turnLeft: true },
  'rock-1': { file: 'rock-1.png', crop: [0, 0, 400, 350], keepParts: true },
  'rock-2': { file: 'rock-2.png', crop: [0, 0, 465, 290], keepParts: true },
  'rock-3': { file: 'rock-3.png', crop: [0, 0, 435, 305], keepParts: true },
} as const satisfies Record<string, SpriteArt>;
export type Sprite = keyof typeof SPRITE_ART;

export const ROCK_SPRITES = ['rock-1', 'rock-2', 'rock-3'] as const;
/** Decorative, coordinate-stable variation only: never changes terrain, turns or saved state. */
export function rockSprite(levelId: string, x: number, y: number): typeof ROCK_SPRITES[number] {
  let seed = 0;
  for (const letter of levelId) seed = (Math.imul(seed, 31) + letter.charCodeAt(0)) | 0;
  const mixed = Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663) ^ seed;
  return ROCK_SPRITES[((mixed ^ (mixed >>> 16)) >>> 0) % 3];
}
