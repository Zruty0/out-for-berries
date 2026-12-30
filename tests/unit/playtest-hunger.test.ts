import routes from '../../calibration/playtest-v14/hungry-start-75.json' with {type:'json'};
import { expect,it } from 'vitest';
import { createEngine,act,newGame,levelOf,visibleTiles } from '../../src/game/engine';
import { decodeSave } from '../../src/game/storage';
import { freshHunger,hungerProfile,hungerLabel,hungerGauge,NUTRITION,refill,validHunger } from '../../src/game/hunger';
import { apexScene } from '../apex-scenes';
import { foodPoints } from '../../src/game/food';
import { settlement } from '../../src/game/scoring';
import type { Action,FoodKind,GeneratedTrip } from '../../src/game/types';
const seeds=[835111,835222,835333];
function scene(species:'wolf'|'bear'){
 const s=apexScene(species);s.trip!.version=14;s.turn=0;s.hunger=freshHunger(75);return s;
}
for(const species of ['wolf','bear']as const)it(species+' v14 initial/nutrition/drain are independent of gross score, with strict cap overflow and legacy preservation',()=>{
 const s=newGame(species,{version:14,difficulty:1,seeds}),p=hungerProfile(s);expect(p).toEqual({initial:75,capacity:200,sated:100,drain:3});
 expect(s.hunger).toEqual(freshHunger(75));expect(hungerLabel(s)).toBe('Hungry');expect(s.levelScore).toBe(0);expect(decodeSave(JSON.stringify(s))).toEqual(s);
 const full=structuredClone(s);refill(full,300);expect(full.hunger).toEqual({entry:75,reserve:200,expense:0,overflow:175});expect(full.levelScore).toBe(0);
 expect(decodeSave(JSON.stringify(full))).toBeNull(); // Invented nutrition is not a tally.
 const n=act(s,{type:'wait'}).state;expect(n.hunger).toEqual({entry:75,reserve:75-p.drain,expense:1,overflow:0});expect(decodeSave(JSON.stringify(n))).toEqual(n);
 const old=newGame(species,{version:13,difficulty:1,seeds});expect(old.hunger).toEqual(freshHunger());expect(act(old,{type:'wait'}).state.hunger!.reserve).toBe(359);expect(decodeSave(JSON.stringify(old))).toEqual(old);
});
for(const species of ['wolf','bear']as const)it(species+' food tallies derive nutrition, not raw points; pickup precedes drain and round-trip conserves the exact ledger',()=>{
 const s=scene(species),l=levelOf(s),direction=species==='wolf'?{dx:1,dy:1}:{dx:1,dy:0};
 expect(decodeSave(JSON.stringify(s))).toEqual(s);const n=act(s,{type:'move',...direction}).state;
 const intake=Object.entries(NUTRITION[species]).reduce((sum,[k,v])=>sum+(n.tally[k as FoodKind]??0)*v!,0);
 const gross=Object.entries(n.tally).reduce((sum,[k,v])=>sum+v*foodPoints(k as keyof typeof NUTRITION.wolf,l),0);
 expect(gross).toBe(n.levelScore);expect(intake).not.toBe(gross);expect(n.hunger!.reserve).toBe(Math.min(200,75+intake)-hungerProfile(s).drain);
 expect(n.hunger!.overflow).toBe(Math.max(0,75+intake-200));expect(n.hunger!.expense).toBe(1);expect(decodeSave(JSON.stringify(n))).toEqual(n);
 const forged=structuredClone(n);forged.hunger!.reserve+=gross-intake;expect(decodeSave(JSON.stringify(forged))).toBeNull();
 const low=structuredClone(s);low.hunger!.reserve=1;expect(act(low,{type:'move',...direction}).state.status).toBe('playing');
});
for(const species of ['wolf','bear']as const)it(species+' empty is immediate even on exit, while invalid/free input and reload do not drain',()=>{
 let s=newGame(species,{version:14,difficulty:1,seeds});const p=hungerProfile(s);
 expect(act(s,{type:'daze',id:'absent',actor:'prey'})).toEqual({accepted:false,state:s});expect(act(s,{type:'move',dx:99,dy:0})).toEqual({accepted:false,state:s});
 while(s.status==='playing')s=act(s,{type:'wait'}).state;
 expect(s.turn).toBe(Math.ceil(75/p.drain));expect(s.hunger!.reserve).toBe(0);expect(s.deathCause).toBe('starvation');expect(decodeSave(JSON.stringify(s))).toEqual(s);
 expect(act(s,{type:'wait'}).accepted).toBe(false);expect(act(s,{type:'retry'}).state.hunger).toEqual(freshHunger(75));
 const low=newGame(species,{version:14,difficulty:1,seeds}),l=levelOf(low),exit=l.exits[0],near=[{x:exit.x,y:exit.y-1},{x:exit.x,y:exit.y+1},{x:exit.x-1,y:exit.y},{x:exit.x+1,y:exit.y}].find(q=>l.tiles[q.y]?.[q.x]&&l.tiles[q.y][q.x]!=='rock')!;
 low.mouse=near;low.food=[];low.prey=[];low.hunger!.reserve=p.drain;low.seen=[...new Set([...low.seen,...visibleTiles(low)])].sort();
 const end=act(low,{type:'move',dx:exit.x-near.x,dy:exit.y-near.y}).state;expect(end.deathCause).toBe('starvation');expect(end.completed).toEqual([]);
});
for(const proof of routes.results)it(proof.species+' Hungry-start fixed route at level '+proof.trip.difficulty+' replays with valid reserve and receipts',()=>{
 const {act,newGame}=createEngine(undefined,{historicalPlaytest:true});
 const species=proof.species as 'wolf'|'bear';let s=newGame(species,proof.trip as GeneratedTrip);
 expect(proof.profile.initial).toBe(75);expect(s.hunger!.reserve).toBe(75);expect(hungerLabel(s)).toBe('Hungry');
 for(const action of proof.actions){const next=act(s,action as Action);expect(next.accepted).toBe(true);s=next.state;}
 expect(proof.status).toBe('survived');expect(proof.hungryTurns).toBeGreaterThan(0);
 expect(s.status).toBe('won');expect(hungerLabel(s)).toBe('Sated');expect(s.hunger!.reserve).toBe(proof.reserve);
 expect(settlement(s)).toEqual(proof.score);expect(decodeSave(JSON.stringify(s))).toEqual(s);
},60000);
it('legacy display normalization never rewrites reserve; v14 boundaries are exactly 0/100/200',()=>{
 const s=newGame('wolf',{version:14,difficulty:1,seeds});for(const r of [0,1,99,100,199,200]){s.hunger!.reserve=r;expect(hungerGauge(s)).toBe(r);expect(hungerLabel(s)).toBe(r===0?'Empty':r<100?'Hungry':'Sated');}
 s.trip!.version=13;for(const [r,v] of [[0,0],[60,50],[120,100],[300,150],[480,200]]){s.hunger!.reserve=r;expect(hungerGauge(s)).toBe(v);expect(s.hunger!.reserve).toBe(r);}
});
it('nutrition overflow cannot be forged, and metabolic score expense is independent and deducted once',()=>{
 const s=scene('bear'),n=act(s,{type:'move',dx:1,dy:0}).state;expect(validHunger(n)).toBe(true);
 for(const field of ['reserve','entry','expense','overflow']as const){const bad=structuredClone(n);bad.hunger![field]++;expect(decodeSave(JSON.stringify(bad))).toBeNull();}
 const result=settlement(n);expect(result.expense).toBe(1);expect(result.exact).toBe(result.grossExact-1);expect(n.hunger!.reserve).not.toBe(n.hunger!.entry+n.levelScore-1-n.hunger!.overflow);
 const retry=act({...n,status:'caught',deathCause:'starvation',hunger:{...n.hunger!,reserve:0}},{type:'retry'}).state;expect(retry.hunger).toEqual(freshHunger(75));expect(retry.levelScore).toBe(0);
});
