import type { FoodKind, PredatorKind, Species } from './types';

/** Mode-relative roles are explicit, never inferred from temporary food/refuge availability. */
export type Weighted<T extends string> = readonly (readonly [T, number])[];
export const PREDATOR_POOLS: Record<Species, Weighted<PredatorKind>> = {
  falcon:[], wolf:[], bear:[],
  hedgehog:[['fox',65],['badger',35]], badger:[['wolf',100]], moose:[['wolf',100]],
  mouse:[['snake',35],['raccoon',25],['fox',25],['owl',15]],
  snake:[['raccoon',40],['fox',35],['owl',25]],
  squirrel:[['fox',40],['owl',35],['falcon',25]],
  rabbit:[['fox',35],['wolf',25],['owl',20],['falcon',20]],
  fox:[['wolf',100]], owl:[['falcon',100]], raccoon:[['wolf',100]], deer:[['wolf',100]], bobcat:[['wolf',100]],
};
export const COMPETITOR_POOLS: Record<Species, Weighted<Species>> = {
  falcon:[['bobcat',100]],
  wolf:[['bobcat',45],['fox',35],['wolf',20]], bear:[['raccoon',45],['squirrel',30],['bear',25]],
  hedgehog:[['mouse',70],['hedgehog',30]], badger:[['raccoon',40],['fox',30],['badger',30]], moose:[['deer',60],['moose',40]],
  mouse:[['squirrel',65],['mouse',35]], snake:[['bobcat',55],['snake',45]],
  squirrel:[['mouse',55],['raccoon',25],['squirrel',20]], rabbit:[['deer',60],['rabbit',40]],
  fox:[['bobcat',45],['raccoon',35],['owl',20]], owl:[['fox',40],['bobcat',35],['owl',25]],
  raccoon:[['fox',45],['owl',25],['raccoon',30]], deer:[['rabbit',65],['deer',35]],
  bobcat:[['fox',45],['owl',30],['bobcat',25]],
};
export const NPC_DIETS: Record<Species, readonly FoodKind[]> = {
  falcon:['mouse','squirrel','rabbit','snake','owl'],
  wolf:['rabbit','deer','moose','fox','bobcat','raccoon','squirrel'], bear:['berry','acorn','mushroom','rabbit','deer','squirrel','raccoon','fox','bobcat'],
  hedgehog:['beetle','earthworm','caterpillar'], badger:['earthworm','beetle','berry','mouse','hedgehog'], moose:['shoots','leaves','twigs'],
  mouse:['berry','seed','beetle'], snake:['egg','mouse','lizard'], squirrel:['acorn','berry','mushroom'],
  rabbit:['shoots','clover','dandelion'], deer:['shoots','clover','leaves'],
  fox:['berry','mouse','squirrel','rabbit','snake','lizard'], owl:['mouse','squirrel','rabbit','snake','lizard'],
  raccoon:['berry','egg','beetle','mouse','snake'], bobcat:['mouse','squirrel','rabbit'],
};
/** Adjacent Bear reach is deliberately an allowlist, never every present/future animal. */
export const bearGrabbable=(kind:string):boolean=>['berry','acorn','mushroom','rabbit','squirrel'].includes(kind);
const QUARRY: Record<PredatorKind, readonly string[]> = {
  bear:['rabbit','deer','moose'],
  badger:['mouse','hedgehog'],
  snake:['mouse','lizard'], raccoon:['mouse','snake'], fox:['mouse','squirrel','rabbit','snake','lizard','hedgehog'],
  owl:['mouse','squirrel','rabbit','snake','lizard'], falcon:['mouse','squirrel','rabbit','snake','lizard','owl'],
  wolf:['rabbit','deer','fox','raccoon','bobcat','badger','moose','hedgehog'],
};
export const predatorEats = (hunter:PredatorKind, victim:string):boolean => QUARRY[hunter].includes(victim);
export function weighted<T extends string>(pool:Weighted<T>,rng:()=>number):T {
  let n=rng()*pool.reduce((sum,p)=>sum+p[1],0);
  for(const [kind,weight] of pool){n-=weight;if(n<0)return kind;}
  return pool[pool.length-1][0];
}
export const competitorCount=(difficulty:number):number=>difficulty<3?0:difficulty<8?1:difficulty<13?2:3;
