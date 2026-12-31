import { expect } from '@playwright/test';
import { test } from './fixtures';
import { act, newGame, levelOf, visibleTiles, planSnakes, passable, key } from '../../src/game/engine';
import { decodeSave, SAVE_KEY } from '../../src/game/storage';

function forestEncounter(){
  const original=newGame('squirrel',{version:4,difficulty:1,seeds:[734111,734222,734333]}),level=levelOf(original);
  for(const cell of Object.keys(level.treeKinds!))for(const [dx,dy,direction] of [[1,0,'east'],[-1,0,'west'],[0,1,'south'],[0,-1,'north']] as const){
    const [x,y]=cell.split(',').map(Number),from={x:x-dx,y:y-dy},hunter={x:x+dx,y:y+dy};
    if(!passable(level,from)||!passable(level,hunter)||level.exits.some(p=>key(p)===key(from)||key(p)===key(hunter)))continue;
    const state=structuredClone(original);state.mouse=from;
    Object.assign(state.snakes[0],hunter,{lastSeen:{...from},searchTurns:4,alert:true});
    // Even previously explored terrain must not authorize capture by an occluded animal.
    state.seen=level.tiles.flatMap((row,y)=>row.map((_,x)=>key({x,y}))).sort();
    if(visibleTiles(state).has(key(hunter))||key(planSnakes(state)[0].to!)!==cell||!decodeSave(JSON.stringify(state)))continue;
    return {state,dx,dy,direction};
  }
  throw Error('No hidden forest encounter fixture');
}
for(const response of ['wait','climb'] as const)test(`unseen forest predator stops short; after reload the player can ${response}`,async({page},info)=>{
  const {state,dx,dy,direction}=forestEncounter();
  await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(state)});
  await page.goto('./');await page.getByRole('button',{name:'Continue game'}).click();
  await expect(page.locator('#observations')).not.toContainText('fox:');
  const move=page.getByRole('button',{name:'Move '+direction,exact:true});
  if(info.project.use.hasTouch)await move.tap();else await move.click();
  let expected=act(state,{type:'move',dx,dy}).state;
  expect(expected.status).toBe('playing');expect(expected.snakes[0]).toMatchObject({x:state.snakes[0].x,y:state.snakes[0].y});
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
  await expect(page.locator('#observations')).toContainText('fox:');
  await expect(page.locator('#message')).toContainText('stops short');
  await page.screenshot({path:info.outputPath('forest-warning-turn.png'),fullPage:true});
  await page.reload();await page.getByRole('button',{name:'Continue game'}).click();
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
  await page.getByRole('button',{name:response==='climb'?/^Climb/:/^Wait/}).click();
  expected=act(expected,{type:response}).state;
  expect(expected.status).toBe(response==='climb'?'playing':'caught');
  expect(decodeSave(JSON.stringify(expected))).toEqual(expected);
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
});
