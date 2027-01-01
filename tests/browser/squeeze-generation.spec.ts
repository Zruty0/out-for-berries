import { expect } from '@playwright/test';
import { test, startNewTrip } from './fixtures';
import { act, canMove, key, levelOf, levelsFor, neighbors, newGame, passable } from '../../src/game/engine';
import { squeezeGaps, groundDistances, squeezeGapCount, OPENING_GAP_STEPS } from '../../src/game/squeeze-generator';
import { prepareTrip } from '../../src/game/prepare-trip';
import { SAVE_KEY, decodeSave } from '../../src/game/storage';
import type { Action, GameState, Point } from '../../src/game/types';
const saved=(page:import('@playwright/test').Page):Promise<GameState>=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY);

test('a fresh native-worker Mouse trip deliberately contains reachable squeeze gaps on all three maps',async({page})=>{
  await page.goto('./');await startNewTrip(page,'Mouse');
  const state=await saved(page);expect(state.trip!.version).toBe(19);
  for(const level of levelsFor('mouse',state.trip)){
    const dist=groundDistances(level),gaps=squeezeGaps(level).filter(g=>dist.has(key(g.a))&&dist.has(key(g.b)));
    expect(gaps.length).toBeGreaterThanOrEqual(squeezeGapCount(level));
    expect(Math.min(...gaps.flatMap(g=>[dist.get(key(g.a))!,dist.get(key(g.b))!]))).toBeLessThanOrEqual(OPENING_GAP_STEPS);
  }
  expect(decodeSave(JSON.stringify(state))).toEqual(state);
});
function openingRoute(state:GameState){
  const level=levelOf(state),queue:{point:Point;actions:Action[]}[]=[{point:state.mouse,actions:[]}],seen=new Set([key(state.mouse)]);
  for(let i=0;i<queue.length;i++){
    const {point,actions}=queue[i],at={...state,mouse:point};
    for(const [dx,dy,name] of [[-1,-1,'northwest'],[1,-1,'northeast'],[-1,1,'southwest'],[1,1,'southeast']] as const)
      if(canMove(at,dx,dy))return {actions,dx,dy,name};
    for(const p of neighbors(point))if(passable(level,p)&&!seen.has(key(p))){seen.add(key(p));queue.push({point:p,actions:[...actions,{type:'move',dx:p.x-point.x,dy:p.y-point.y}]});}
  }
  throw Error('Missing opening squeeze');
}
test('the first v5 Mouse squeeze can be reached from the untouched spawn and used through real map controls',async({page},info)=>{
  let state=newGame('mouse',prepareTrip({species:'mouse',difficulty:1,baseSeed:1,exclude:[]}));
  const route=openingRoute(state);expect(route.actions.length).toBeLessThanOrEqual(OPENING_GAP_STEPS);
  await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(state)});
  await page.goto('./');await page.getByRole('button',{name:'Continue game'}).click();
  for(const action of route.actions){
    if(action.type!=='move')throw Error('Expected step');
    const direction=action.dx? action.dx>0?'east':'west':action.dy>0?'south':'north';
    await page.getByRole('button',{name:'Move '+direction,exact:true}).click();state=act(state,action).state;expect(state.status).toBe('playing');
  }
  const squeeze=page.getByRole('button',{name:'Squeeze '+route.name,exact:true});await expect(squeeze).toBeVisible();
  await page.screenshot({path:info.outputPath('opening-squeeze.png'),fullPage:true});
  if(info.project.use.hasTouch)await squeeze.tap();else await squeeze.click();
  state=act(state,{type:'move',dx:route.dx,dy:route.dy}).state;expect(state.status).toBe('playing');
  expect(await saved(page)).toEqual(state);expect(decodeSave(JSON.stringify(state))).toEqual(state);
  await page.reload();await page.getByRole('button',{name:'Continue game'}).click();expect(await saved(page)).toEqual(state);
});
