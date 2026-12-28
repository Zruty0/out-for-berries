import { expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { test,startNewTrip } from './fixtures';
import { act,newGame,levelOf,visibleTiles,swoopPath,planSnakes } from '../../src/game/engine';
import { decodeSave,SAVE_KEY } from '../../src/game/storage';
import { prepareTrip } from '../../src/game/prepare-trip';
import { generateCurrentWoodlandTrip as generateWoodlandTrip } from '../../src/game/woodland-population';
import { certifyTrip } from '../../src/calibration/direct-viability';
import type { GameState } from '../../src/game/types';

async function resume(page: import('@playwright/test').Page, state:GameState):Promise<void>{
  expect(decodeSave(JSON.stringify(state))).toEqual(state);
  await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(state)});
  await page.goto('./');await page.getByRole('button',{name:'Continue trip'}).click();
}
test('climbing cancels an adjacent fox capture through actual touch controls',async({page},info)=>{
  const state=newGame('squirrel',prepareTrip({species:'squirrel',difficulty:1,baseSeed:9271227,exclude:[]}));
  const level=levelOf(state),fox=state.snakes.find(s=>level.snakes.find(d=>d.id===s.id)?.kind==='fox')!;
  const near=[[1,0],[-1,0],[0,-1],[0,1]].map(([dx,dy])=>({x:state.mouse.x+dx,y:state.mouse.y+dy}))
    .find(p=>level.tiles[p.y]?.[p.x]&&level.tiles[p.y][p.x]!=='rock'&&!state.snakes.some(s=>s.x===p.x&&s.y===p.y))!;
  Object.assign(fox,near,{lastSeen:{...state.mouse},searchTurns:4,alert:true});
  expect(planSnakes(state).find(p=>p.id===fox.id)!.to).toEqual(state.mouse);
  await resume(page,state);
  if(info.project.use.hasTouch)await page.getByRole('button',{name:/^Climb/}).tap();else await page.getByRole('button',{name:/^Climb/}).click();
  const expected=act(state,{type:'climb'}).state;expect(expected.status).toBe('playing');
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
  await page.screenshot({path:info.outputPath('fox-tree-refuge.png'),fullPage:true});
});
test('Listen gives temporary markers without revealing hidden terrain',async({page})=>{
  const state=newGame('fox',prepareTrip({species:'fox',difficulty:1,baseSeed:9271227,exclude:[]}));
  await page.setViewportSize({width:320,height:568});
  await resume(page,state);
  await expect(page.getByRole('button',{name:/^Hide/})).toHaveCount(0);
  await expect(page.locator('.abilities button')).toHaveCount(2);
  await expect(page.locator('.abilities button').first()).toHaveText('Listen Nearby prey');
  await page.keyboard.press('h');
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(state);
  const beforeWidth=(await page.locator('.map-step:not([hidden])').first().boundingBox())!.width;
  await page.getByRole('button',{name:/^Listen/}).click();
  const expected=act(state,{type:'listen'}).state;expect(expected.heard!.length).toBeGreaterThan(0);
  await expect(page.locator('#observations')).toContainText('heard movement');
  expect((await page.locator('.map-step:not([hidden])').first().boundingBox())!.width).toBeLessThan(beforeWidth);
  expect(expected.seen).toEqual(state.seen);
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
  await page.getByRole('button',{name:/^Wait/}).click();
  expect((await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).heard).toBeUndefined();
});
test('a previously hidden Fox resumes its old map with Listen instead of Hide',async({page})=>{
  const state=newGame('fox',{version:3,difficulty:1,seeds:[734111,734222,734333]}),level=levelOf(state);
  const occupied=[...state.snakes,...state.prey!];
  const grass=level.tiles.flatMap((row,y)=>row.map((tile,x)=>({tile,x,y}))).find(p=>p.tile==='grass'&&!occupied.some(a=>a.x===p.x&&a.y===p.y))!;
  state.mouse={x:grass.x,y:grass.y};state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();state.hidden=true;
  const restored=decodeSave(JSON.stringify(state))!;expect(restored.hidden).toBe(false);
  await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(state)});
  await page.goto('./');await page.getByRole('button',{name:'Continue trip'}).click();
  await expect(page.getByRole('button',{name:/^Hide/})).toHaveCount(0);
  await expect(page.locator('.abilities button').first()).toHaveText('Listen Nearby prey');
  await expect(page.locator('#cover')).not.toContainText('Hidden');
  await page.keyboard.press('l');
  const expected=act(restored,{type:'listen'}).state;
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
  expect(expected.trip!.version).toBe(3);
  await page.reload();await page.getByRole('button',{name:'Continue trip'}).click();
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
});
test('unseen owl Swoop uses a gold target and survives reload with its catch',async({page},info)=>{
  const original=newGame('owl',prepareTrip({species:'owl',difficulty:1,baseSeed:9271227,exclude:[]}));
  const level=levelOf(original);let chosen:{state:GameState,dx:number,dy:number}|undefined;
  for(const prey of original.prey!)for(const [dx,dy] of [[2,0],[-2,0],[0,2],[0,-2]]){
    const state=structuredClone(original);state.mouse={x:prey.x-dx,y:prey.y-dy};
    if(state.mouse.x<=0||state.mouse.y<=0||state.mouse.x>=level.width-1||state.mouse.y>=level.height-1)continue;
    if([...state.prey!,...state.snakes].some(a=>a.x===state.mouse.x&&a.y===state.mouse.y))continue;
    state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();
    if(swoopPath(state,dx,dy)&&act(state,{type:'swoop',dx,dy}).state.status==='playing'&&decodeSave(JSON.stringify(state)))chosen={state,dx,dy};
  }
  expect(chosen).toBeDefined();const {state,dx,dy}=chosen!;
  await resume(page,state);
  const target=page.locator('[data-action="pounce-target"][data-dx="'+dx+'"][data-dy="'+dy+'"]');
  await expect(target).toBeVisible();await expect(target).toHaveAccessibleName(/^Swoop /);await page.screenshot({path:info.outputPath('owl-swoop.png'),fullPage:true});
  if(info.project.use.hasTouch)await target.tap();else await target.click();
  const expected=act(state,{type:'swoop',dx,dy}).state;
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
  await page.reload();await page.getByRole('button',{name:'Continue trip'}).click();
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
});
test('falcon meals and delayed same-species replacements survive actual waits and reload',async({page})=>{
  const original=newGame('owl',{version:4,difficulty:2,seeds:[734111,734222,734333]}),level=levelOf(original);
  let chosen:{state:GameState,id:string}|undefined;
  for(const prey of original.prey!)for(const tree of Object.keys(level.treeKinds!)){
    if(prey.x<4||prey.x>=level.width-3||level.tiles[prey.y][prey.x]==='tree')continue;
    const [x,y]=tree.split(',').map(Number),state=structuredClone(original),from={x:prey.x-2,y:prey.y};
    if(level.tiles[from.y][from.x]==='tree'||state.prey!.some(p=>p.x===x&&p.y===y||p.x===from.x&&p.y===from.y))continue;
    state.mouse={x,y};Object.assign(state.snakes[0],from,{heading:{x:1,y:0},flightSteps:1});
    state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();
    if(!decodeSave(JSON.stringify(state)))continue;
    const next=act(state,{type:'wait'}).state;
    if(next.status==='playing'&&next.preyReturns?.some(p=>p.id===prey.id)) {chosen={state,id:prey.id};break;}
  }
  expect(chosen).toBeDefined();let expected=chosen!.state;const id=chosen!.id,kind=expected.prey!.find(p=>p.id===id)!.kind;
  await resume(page,expected);
  for(let turn=1;turn<=4;turn++){
    await page.getByRole('button',{name:/^Wait/}).click();expected=act(expected,{type:'wait'}).state;
    expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
    expect(expected.levelScore).toBe(0);expect(expected.status).toBe('playing');
    if(turn===1){expect(expected.preyReturns!.some(p=>p.id===id)).toBe(true);await page.reload();await page.getByRole('button',{name:'Continue trip'}).click();}
    if(turn<4)expect(expected.prey!.some(p=>p.id===id)).toBe(false);
  }
  const returned=expected.prey!.find(p=>p.id===id)!;expect(returned.kind).toBe(kind);expect(visibleTiles(expected).has(returned.x+','+returned.y)).toBe(false);
  expect(decodeSave(JSON.stringify(expected))).toEqual(expected);
});
for(const species of ['squirrel','fox','owl'] as const){
  const name=species[0].toUpperCase()+species.slice(1) as 'Squirrel'|'Fox'|'Owl';
  test(species+' native worker, ability controls, art, storage and small phone accessibility',async({page},info)=>{
    const failed:string[]=[];page.on('response',r=>{if(r.status()>=400)failed.push(r.url());});
    await page.setViewportSize({width:320,height:568});
    await page.goto('./');await page.getByRole('button',{name:'New trail'}).click();
    await expect(page.locator('.species-picker button')).toHaveCount(5);
    for(const animal of ['Mouse','Snake','Squirrel','Fox','Owl'])await expect(page.getByRole('button',{name:animal,exact:true})).toBeVisible();
    await page.getByRole('button',{name,exact:true}).click();
    const go=(await page.getByRole('button',{name:'Go',exact:true}).boundingBox())!;expect(go.y+go.height).toBeLessThanOrEqual(568);
    await page.screenshot({path:info.outputPath('chooser-'+species+'.png'),fullPage:true});
    await page.getByRole('button',{name:'Go',exact:true}).click();await expect(page.locator('#board')).toBeVisible();
    let s=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!) as GameState,SAVE_KEY);
    expect(s.species).toBe(species);expect(s.trip!.version).toBe(4);
    expect(s.snakes).toHaveLength(species==='squirrel'?1:0);
    if(species==='squirrel'){
      await page.getByRole('button',{name:/^Climb/}).click();await expect(page.locator('#cover')).toHaveText('↑ In the tree');
      await expect(page.getByRole('button',{name:'Move north',exact:true})).toBeHidden();
      await page.keyboard.press('ArrowUp');
      s=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY);expect(s.turn).toBe(1);
    }else if(species==='fox')await page.getByRole('button',{name:/^Listen/}).click();
    else {await expect(page.getByRole('button',{name:/^Swoop/})).toBeDisabled();await page.getByRole('button',{name:/^Wait/}).click();}
    s=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY);expect(decodeSave(JSON.stringify(s))).toEqual(s);
    expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
    await page.screenshot({path:info.outputPath(species+'-woodland.png'),fullPage:true});
    await page.reload();await page.getByRole('button',{name:'Continue trip'}).click();
    expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(s);
    if(species==='squirrel'){await page.getByRole('button',{name:/^Descend/}).click();await expect(page.locator('#cover')).not.toHaveText('↑ In the tree');}
    expect(failed).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
  test(species+' ascending real-input homecoming, stars and independent progression',async({page,browserName},info)=>{
    test.skip(browserName!=='chromium','One full new-species journey; every engine covers native workers, saves and controls.');
    const trip=prepareTrip({species,difficulty:1,baseSeed:48261227,exclude:[]});
    const maps=generateWoodlandTrip(species,1,trip.seeds),proof=certifyTrip(maps,trip);expect(proof.status).toBe('survived');
    await page.addInitScript(seeds=>{window.Worker=class{onmessage:((e:{data:unknown})=>void)|null=null;onerror=null;
      postMessage(){queueMicrotask(()=>this.onmessage?.({data:{type:'ready',seeds}}));}terminate(){}
    } as unknown as typeof Worker;},trip.seeds);
    await page.goto('./');await startNewTrip(page,name);let expected=newGame(species,trip);
    for(const action of proof.actions){
      if(action.type==='continue')await page.getByRole('button',{name:'On to the next trail'}).click();
      else if(action.type==='wait')await page.getByRole('button',{name:/^Wait/}).click();
      else if(action.type==='move')await page.keyboard.press(action.dy<0?'ArrowUp':action.dy>0?'ArrowDown':action.dx<0?'ArrowLeft':'ArrowRight');
      expected=act(expected,action).state;
    }
    await expect(page.getByRole('heading',{name:'Home, at last.'})).toBeVisible();
    expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(expected);
    await page.screenshot({path:info.outputPath(species+'-family.png'),fullPage:true});
    await page.getByRole('button',{name:'New trail'}).click();await page.getByRole('button',{name,exact:true}).click();
    await expect(page.locator('[data-level="1"] .level-star')).toHaveClass(/bronze|silver|gold/);
    await expect(page.locator('[data-level="2"]')).toBeEnabled();await expect(page.locator('[data-level="3"]')).toBeDisabled();
    await page.getByRole('button',{name:'Mouse',exact:true}).click();await expect(page.locator('[data-level="2"]')).toBeDisabled();
  });
}
