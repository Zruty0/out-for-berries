import type {Store} from './storage';
import type {Species} from './types';
import {DATA_PREFIX} from './progress-epoch';
import {namingSeed} from './map-names';
import {FALCON_ENERGY_VERSION} from './falcon-energy';
export const PREVIEW_KEY=DATA_PREFIX+'game-previews:v1';
interface Entry { attempt:number;seeds?:number[];profile?:number;failedProfile?:number }
interface Cache { version:1;epoch:number;items:Record<string,Entry> }
const validSeeds=(seeds:unknown):seeds is number[]=>Array.isArray(seeds)&&seeds.length===3&&new Set(seeds).size===3&&seeds.every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff);
function cache(store:Store,epoch:number):Cache{
 const raw=store.getItem(PREVIEW_KEY);if(!raw)return {version:1,epoch,items:{}};
 try{const c=JSON.parse(raw) as Cache;
  if(raw.length>350000||c.version!==1||!Number.isSafeInteger(c.epoch)||c.epoch<0||!c.items||typeof c.items!=='object'||Array.isArray(c.items)||Object.keys(c.items).length>1470)throw Error();
  for(const [key,e]of Object.entries(c.items))if(!/^(mouse|snake|rabbit|squirrel|deer|bobcat|raccoon|moose|fox|hedgehog|owl|bear|wolf|badger|falcon):([1-9]|[1-8][0-9]|9[0-8])$/.test(key)||!e||!Number.isSafeInteger(e.attempt)||e.attempt<0||e.attempt>1000000||e.seeds!==undefined&&!validSeeds(e.seeds)||e.profile!==undefined&&(!key.startsWith('falcon:')||!e.seeds||![17,18,FALCON_ENERGY_VERSION].includes(e.profile))||e.failedProfile!==undefined&&(!key.startsWith('falcon:')||!e.seeds||e.profile===FALCON_ENERGY_VERSION||e.failedProfile!==FALCON_ENERGY_VERSION))throw Error();
  return c.epoch===epoch?c:{version:1,epoch,items:{}};
 }catch{throw Error('New game previews could not be read. Reload before continuing.');}
}
/** Called under the shared lock. Only an explicit retry of a failed, unpinned preview advances attempts. */
export function previewRequest(store:Store,species:Species,difficulty:number,epoch:number,retry=false):Entry&{baseSeed:number}{
 const c=cache(store,epoch),id=species+':'+difficulty,e={...(c.items[id]??{attempt:0})};
 if(retry&&(!e.seeds||species==='falcon'&&e.failedProfile===FALCON_ENERGY_VERSION)){if(e.attempt>=1000000)throw Error('Preparation history is full.');e.attempt++;delete e.seeds;delete e.profile;delete e.failedProfile;c.items[id]=e;store.setItem(PREVIEW_KEY,JSON.stringify(c));}
 return {...e,baseSeed:(namingSeed(species,difficulty,epoch)+Math.imul(e.attempt,2654435761))>>>0};
}
/** A stale Falcon pin stays intact until its explicit failed-preview retry. Shared lock required. */
export function failFalconPreview(store:Store,difficulty:number,epoch:number,attempt:number,seeds:number[]):void{
 const c=cache(store,epoch),e=c.items['falcon:'+difficulty];
 if(!e||e.attempt!==attempt||JSON.stringify(e.seeds)!==JSON.stringify(seeds))throw Error('The preview changed. Select the level again.');
 if(e.profile===FALCON_ENERGY_VERSION)return;
 e.failedProfile=FALCON_ENERGY_VERSION;store.setItem(PREVIEW_KEY,JSON.stringify(c));
}
/** First accepted result wins. Other tabs reuse it; reload/Back cannot reroll displayed names or terrain. */
export function pinPreview(store:Store,species:Species,difficulty:number,epoch:number,attempt:number,seeds:number[],profile?:number):number[]{
 if(!validSeeds(seeds)||species==='falcon'&&profile!==FALCON_ENERGY_VERSION)throw Error('Invalid game preview.');
 const c=cache(store,epoch),id=species+':'+difficulty,e=c.items[id]??{attempt:0};
 if(e.attempt!==attempt)throw Error('The preview changed. Select the level again.');
 if(e.seeds){
  if(species==='falcon'&&e.profile!==FALCON_ENERGY_VERSION){
   if(JSON.stringify(e.seeds)!==JSON.stringify(seeds))throw Error('The preview changed. Select the level again.');
   e.profile=FALCON_ENERGY_VERSION;delete e.failedProfile;store.setItem(PREVIEW_KEY,JSON.stringify(c));
  }
  return [...e.seeds];
 }
 c.items[id]={attempt,seeds:[...seeds],...(species==='falcon'?{profile:FALCON_ENERGY_VERSION}:{})};store.setItem(PREVIEW_KEY,JSON.stringify(c));return [...seeds];
}
