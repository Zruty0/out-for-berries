// Supplied source art. Crops include complete silhouettes, with padding for soft edges.
export interface SpriteArt {
  file: string;
  crop: readonly [number, number, number, number];
  whiteBackground?: boolean;
  turnLeft?: boolean;
  flipLeft?: boolean;
  contain?: boolean;
  keepParts?: boolean;
}
export const SPRITE_ART = {
  bear: { file:'bear.webp', crop:[150,250,710,565], contain:true },
  hedgehog: { file:'hedgehog.webp', crop:[85,115,595,490], contain:true },
  curled: { file:'hedgehog.webp', crop:[785,120,540,485], contain:true },
  badger: { file:'badger.webp', crop:[150,300,725,485], contain:true },
  moose: { file:'moose.webp', crop:[100,135,680,750], contain:true },
  earthworm: { file:'hedgehog-foods.webp', crop:[680,145,365,290], contain:true },
  caterpillar: { file:'hedgehog-foods.webp', crop:[1250,155,375,265], contain:true },
  'hedgehog-beetle': { file:'hedgehog-foods.webp', crop:[140,130,295,320], contain:true, turnLeft:true },
  twigs: { file:'woodland-foods.webp', crop:[110,110,355,360], contain:true },
  deer: { file:'deer.webp', crop:[175,150,610,730], contain:true },
  bobcat: { file:'bobcat.webp', crop:[165,205,670,665], contain:true },
  leaves: { file:'woodland-foods.webp', crop:[110,110,355,360], contain:true },
  egg: { file:'woodland-foods.webp', crop:[710,100,310,370], contain:true },
  seed: { file:'woodland-foods.webp', crop:[1280,100,320,370], contain:true },
  rabbit: { file: 'rabbit.webp', crop: [140,240,670,550], contain: true },
  shoots: { file: 'rabbit-foods.webp', crop: [100,80,380,410], contain: true },
  clover: { file: 'rabbit-foods.webp', crop: [670,80,380,410], contain: true },
  dandelion: { file: 'rabbit-foods.webp', crop: [1240,80,390,410], contain: true },
  mushroom: { file: 'squirrel-foods.webp', crop: [100,80,380,410], contain: true },
  acorn: { file: 'squirrel-foods.webp', crop: [670,80,380,410], contain: true },
  berry: { file: 'squirrel-foods.webp', crop: [1240,80,390,410], contain: true },
  wolf: { file: 'wolf.webp', crop: [110, 210, 830, 620] },
  falcon: { file: 'falcon.webp', crop: [190, 185, 710, 690], contain: true },
  oak: { file: 'trees.webp', crop: [55, 35, 460, 510], contain: true },
  pine: { file: 'trees.webp', crop: [675, 35, 365, 510], contain: true },
  birch: { file: 'trees.webp', crop: [1280, 35, 320, 510], contain: true },
  squirrel: { file: 'squirrel.webp', crop: [140, 155, 790, 630] },
  fox: { file: 'fox.webp', crop: [115, 210, 840, 620] },
  owl: { file: 'owl.webp', crop: [225, 205, 540, 660], whiteBackground: true, flipLeft: true, contain: true },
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
