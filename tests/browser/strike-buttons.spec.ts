import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { test } from './fixtures';
import { act, levelOf, newGame, passable, playerPassable, same, strikePath, strikeTargets, visibleTiles } from '../../src/game/engine';
import { decodeSave, SAVE_KEY } from '../../src/game/storage';
import type { GameState } from '../../src/game/types';
const saved=(page:Page):Promise<GameState>=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY);
function initial(species:'snake'|'owl'){
  return newGame(species,species==='owl'?{version:4,difficulty:1,seeds:[734111,734222,734333]}:undefined);
}
async function resume(page:Page,state:GameState){
  expect(decodeSave(JSON.stringify(state))).toEqual(state);
  await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(state)});
  await page.goto('./');await page.getByRole('button',{name:'Continue game'}).click();
}
function multipleTargets(species:'snake'|'owl'):GameState{
  const original=initial(species),level=levelOf(original);
  const ids=original.prey!.filter(p=>p.kind==='mouse').slice(0,2).map(p=>p.id);
  for(let y=1;y<level.height-1;y++)for(let x=1;x<level.width-1;x++){
    const s=structuredClone(original);s.mouse={x,y};
    if(!playerPassable(s,s.mouse)||[...s.food,...s.prey!,...s.snakes].some(p=>same(p,s.mouse)))continue;
    if(species==='snake'){s.stillTurns=2;s.turn=2;}
    let placed=0;
    for(const [dx,dy] of [[0,-2],[2,0],[0,2],[-2,0]]){
      if(placed===ids.length)break;
      const target={x:x+dx,y:y+dy};
      if(!passable(level,target)||level.tiles[target.y][target.x]==='exit'||[...s.food,...s.prey!,...s.snakes].some(p=>same(p,target)))continue;
      const prey=s.prey!.find(p=>p.id===ids[placed])!,before={x:prey.x,y:prey.y};Object.assign(prey,target);
      if(strikePath(s,dx,dy))placed++;else Object.assign(prey,before);
    }
    s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();
    const targets=strikeTargets(s),t=targets[0];
    if(targets.length>=2&&decodeSave(JSON.stringify(s))&&act(s,{type:species==='snake'?'pounce':'swoop',dx:t.x-x,dy:t.y-y}).state.status==='playing')return s;
  }
  throw Error('Missing valid multiple-target fixture for '+species);
}
for(const species of ['snake','owl'] as const){
  const action=species==='snake'?'pounce':'swoop',selector=species==='snake'?'#pounce':'#hide';
  for(const method of ['pointer','Enter','Space'] as const)test(`${species} ${action} button immediately chooses one available target through ${method}`,async({page},info)=>{
    const state=multipleTargets(species),target=strikeTargets(state)[0];expect(strikeTargets(state).length).toBeGreaterThanOrEqual(2);
    await resume(page,state);const button=page.locator(selector);await expect(button).toBeEnabled();
    await expect(button).toHaveAttribute('data-action',action);
    if(method==='pointer'){if(info.project.use.hasTouch)await button.tap();else await button.click();}
    else{await button.focus();await page.keyboard.press(method);}
    const expected=act(state,{type:action,dx:target.x-state.mouse.x,dy:target.y-state.mouse.y}).state;
    expect(expected.turn).toBe(state.turn+1);expect(expected.levelScore).toBeGreaterThan(state.levelScore);
    expect(await saved(page)).toEqual(expected);
    if(strikeTargets(expected).length)await expect(button).toBeEnabled();else await expect(button).toBeDisabled();
    await page.reload();await page.getByRole('button',{name:'Continue game'}).click();expect(await saved(page)).toEqual(expected);
  });
  test(`${species} unavailable ${action} button cannot spend a turn without a legal target`,async({page})=>{
    let state=initial(species);await resume(page,state);const button=page.locator(selector);
    await expect(button).toBeDisabled();await button.dispatchEvent('click');expect(await saved(page)).toEqual(state);
    if(species==='snake'){
      for(let i=0;i<2;i++){await page.getByRole('button',{name:/^Wait/}).click();state=act(state,{type:'wait'}).state;}
      expect(state.stillTurns).toBe(2);expect(strikeTargets(state)).toEqual([]);
      await expect(button).toContainText('No target');await expect(button).toBeDisabled();
      await button.dispatchEvent('click');expect(await saved(page)).toEqual(state);
    }
  });
}
