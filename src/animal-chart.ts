import { ANIMAL_ROWS,children,parents,unlockedAnimals,haloStars,pendingRewards,runKey,victoryKey } from './game/unlocks';
import type { UnlockProfile } from './game/unlocks';
import type { GameState,Species } from './game/types';
const name=(s:Species)=>s[0].toUpperCase()+s.slice(1);
const portrait=(s:Species)=>`<canvas width="240" height="240" data-animal="${s}" aria-hidden="true"></canvas>`;
export function animalChart(p:UnlockProfile,inspected:Species|null):string{
 const open=unlockedAnimals(p),positions=new Map<Species,{x:number;y:number}>();
 ANIMAL_ROWS.forEach((row,r)=>row.forEach((s,c)=>positions.set(s,{x:(5-row.length)*50+50+c*100,y:50+r*100})));
 const paths=[...positions].flatMap(([s,from])=>children(s).map(child=>{
  const to=positions.get(child)!;
  return `<path class="${open.has(child)&&open.has(s)?'open':open.has(s)?'reachable':'locked'} ${inspected===child&&open.has(s)?'highlight':''}" d="M ${from.x} ${from.y} C ${from.x} ${from.y+55}, ${to.x} ${to.y-55}, ${to.x} ${to.y}"/>`;
 })).join('');
 const nodes=[...positions].map(([s,pos])=>{
  const reachable=parents(s).some(parent=>open.has(parent));
  const stars=haloStars(p,s),halo=stars.map((star,i)=>{const angle=(-150+i*60)*Math.PI/180;return `<span class="halo-star ${star}" style="left:${50+49*Math.cos(angle)}%;top:${50+49*Math.sin(angle)}%" aria-hidden="true">★</span>`;}).join('');
  return `<button class="animal-node ${open.has(s)?'unlocked':reachable?'locked reachable':'locked silhouette'}" data-action="choose-${s}" data-inspected="${inspected===s}" aria-label="${name(s)}${open.has(s)?'':', locked'}" data-locked="${!open.has(s)}" style="left:${pos.x/5}%;top:${pos.y/5}%"><span class="node-art">${portrait(s)}${halo}${open.has(s)?'':'<span class="node-lock" aria-hidden="true">🔒</span>'}</span>${stars.length?`<span class="sr-only">Best medals: ${stars.join(', ')}</span>`:''}</button>`;
 }).join('');
 return `<div class="animal-chart species-picker" role="group" aria-label="Animal paths"><svg viewBox="0 0 500 500" preserveAspectRatio="none" aria-hidden="true">${paths}</svg>${nodes}</div><p class="chart-detail" role="status">${inspected&&!open.has(inspected)?name(inspected)+(parents(inspected).some(parent=>open.has(parent))?' is locked':''):''}</p>`;
}
export function rewardMarkup(p:UnlockProfile,state?:GameState):string{
 if(state&&state.status!=='won')return '';
 const pending=pendingRewards(p).find(r=>!state||r.species===(state.species??'mouse'));
 if(pending)return `<section class="unlock-reward" aria-label="Animal unlock"><h2>Choose a new animal</h2><div class="reward-choices">${pending.choices.map(s=>`<button data-action="claim-animal" data-receipt="${pending.id}" data-child="${s}" aria-label="Unlock ${name(s)}">${portrait(s)}<strong>${name(s)}</strong></button>`).join('')}</div></section>`;
 const receipt=state&&p.wins[victoryKey(state)];
 return receipt&&receipt.run===runKey(state!)&&receipt.choice?`<section class="unlock-reward unlocked-announcement" aria-label="Animal unlocked"><h2>${name(receipt.choice)} unlocked</h2>${portrait(receipt.choice)}</section>`:'';
}
