import type { Level,Species } from './types';
/** Separate presentation RNG: never consumes the gameplay generator's random stream. */
export function namingSeed(species:Species,difficulty:number,epoch:number):number {
 let hash=2166136261;for(const c of `names-v1:${species}:${difficulty}:${epoch}`)hash=Math.imul(hash^c.charCodeAt(0),16777619);return hash>>>0;
}
export function adjectivePool(difficulty:number):readonly string[]{
 return difficulty<=3?['Peaceful','Serene','Quiet','Gentle','Sunny','Calm','Mellow','Bright','Sleepy','Tranquil','Golden','Sheltered']
  :difficulty<=12?['Rustling','Breezy','Lively','Winding','Dappled','Whispering','Shimmering','Swaying','Murmuring','Wandering','Fluttering','Dancing']
  :difficulty<=30?['Noisy','Restless','Shadowy','Tangled','Shifting','Twisting','Shrouded','Thorny','Dusky','Bristling','Misty','Echoing']
  :difficulty<=60?['Wild','Rugged','Hidden','Windswept','Brambly','Craggy','Rocky','Gloomy','Weathered','Gnarled','Trackless','Steep']
  :['Fierce','Untamed','Stormy','Deep','Savage','Howling','Jagged','Raging','Forbidding','Perilous','Rough','Daunting'];
}
export function nounWeights(level:Level):[string,number][]{
 const tiles=level.tiles.slice(1,-1).flatMap(row=>row.slice(1,-1)),size=Math.max(1,tiles.length);
 const cover=(kind:string)=>tiles.filter(t=>t===kind).length/size;
 const tree=cover('tree'),grass=cover('grass'),rock=cover('rock'),open=cover('ground')+cover('exit');
 return [['Glade',1+open*8],['Clearing',1+open*7],['Meadows',.2+grass*15],['Fields',.2+grass*10],['Forest',.2+tree*20],['Grove',.2+tree*15],['Woods',.2+tree*12],['Hollow',1+tree*4+rock*4],['Ridge',.2+rock*15],['Slopes',.2+rock*12],['Glen',1+open*4+tree*4],['Valley',1+open*5+grass*4],['Grassland',.2+grass*12],['Thicket',.2+tree*10],['Wilds',.2+tree*6+grass*6],['Hills',.2+rock*10],['Heights',.2+rock*10],['Lowlands',.2+open*5+grass*5]];
}
export function mapNames(species:Species,difficulty:number,epoch:number,levels:readonly Level[]):string[]{
 let seed=namingSeed(species,difficulty,epoch);const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const used=new Set<string>(),usedAdjectives=new Set<string>();return levels.map((level,i)=>{
  const nouns=nounWeights(level).filter(([n])=>!used.has(n));let draw=random()*nouns.reduce((sum,[,weight])=>sum+weight,0);
  let noun=nouns.at(-1)![0];for(const [name,weight] of nouns){draw-=weight;if(draw<0){noun=name;break;}}used.add(noun);
  const adjectives=adjectivePool(difficulty+i).filter(a=>!usedAdjectives.has(a)),adjective=adjectives[Math.floor(random()*adjectives.length)];
  usedAdjectives.add(adjective);return adjective+' '+noun;
 });
}
