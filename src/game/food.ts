import type { FoodKind, Level } from './types';

// Historical values remain the default for authored and v1–v6 maps.
export const RABBIT_FORAGE_VALUES = {shoots:3,clover:4,dandelion:6} as const;
export const foodPoints = (kind:FoodKind,level?:Level):number => level?.foodValues?.[kind] ?? VALUES[kind];
export const VALUES = { berry: 10, seed: 5, beetle: 25, egg: 10, mouse: 30, lizard: 20, acorn: 10, mushroom: 20, squirrel: 30, snake: 25, shoots: 2, clover: 3, dandelion: 5, rabbit: 45, leaves: 6, earthworm: 10, caterpillar: 15, hedgehog: 35, twigs: 4, deer:60, moose:90, fox:45, bobcat:60, raccoon:45, owl:60 } as const;
export const FOOD_KINDS = ['berry', 'seed', 'beetle', 'egg', 'mouse', 'lizard', 'acorn', 'mushroom', 'squirrel', 'snake', 'shoots', 'clover', 'dandelion', 'rabbit', 'leaves', 'earthworm', 'caterpillar', 'hedgehog', 'twigs', 'deer', 'moose', 'fox', 'bobcat', 'raccoon', 'owl'] as const;
