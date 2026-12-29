import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { test } from './fixtures';
import { newGame,levelOf,act,visibleTiles,visibleAnimal,key,canMove } from '../../src/game/engine';
import { decodeSave,SAVE_KEY } from '../../src/game/storage';
import type { GameState } from '../../src/game/types';

declare global {interface Window {climbedPreyProbe:{squirrels:number;bars:number;aware:number}}}
async function probe(page:Page){await page.addInitScript(()=>{
  window.climbedPreyProbe={squirrels:0,bars:0,aware:0};const p=CanvasRenderingContext2D.prototype,draw=p.drawImage,stroke=p.stroke,fillText=p.fillText,transform=p.setTransform;
  p.setTransform=function(...args:unknown[]):void{if(this.canvas.id==='board')window.climbedPreyProbe={squirrels:0,bars:0,aware:0};Reflect.apply(transform,this,args);};
  p.drawImage=function(...args:unknown[]):void{const source=args[0];if(this.canvas.id==='board'&&source instanceof HTMLCanvasElement&&source.dataset.sprite==='squirrel')window.climbedPreyProbe.squirrels++;Reflect.apply(draw,this,args);};
  p.stroke=function(...args:unknown[]):void{if(this.canvas.id==='board'&&this.strokeStyle==='#f5df9f')window.climbedPreyProbe.bars++;Reflect.apply(stroke,this,args);};
  p.fillText=function(...args:unknown[]):void{if(this.canvas.id==='board'&&args[0]==='!'&&this.fillStyle==='#c0ddf5')window.climbedPreyProbe.aware++;Reflect.apply(fillText,this,args);};
});}
const refreshFog=(s:GameState)=>{s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();};
function scene(version:7|8){
  const original=newGame('fox',{version,difficulty:1,seeds:[734111,734222,734333]}),level=levelOf(original),id=original.prey!.find(p=>p.kind==='squirrel')!.id;
  for(const location of Object.keys(level.treeKinds!)){
    const [x,y]=location.split(',').map(Number),s=structuredClone(original);s.mouse={x:x-1,y};
    if(!['ground','grass'].includes(level.tiles[y]?.[x-1])||s.prey!.some(p=>p.id!==id&&(key(p)===location||key(p)===key(s.mouse))))continue;
    Object.assign(s.prey!.find(p=>p.id===id)!,{x,y,climbed:false});refreshFog(s);
    const next=act(s,{type:'wait'}).state;if(decodeSave(JSON.stringify(s))&&next.prey!.find(p=>p.id===id)?.climbed&&visibleTiles(next).has(location))return {state:s,id};
  }throw Error('No Fox / climbing squirrel scene');
}
function farState(state:GameState,id:string){
  const squirrel=state.prey!.find(p=>p.id===id)!,level=levelOf(state);
  for(let y=1;y<level.height-1;y++)for(let x=1;x<level.width-1;x++){
    if(!['ground','grass'].includes(level.tiles[y][x])||Math.max(Math.abs(x-squirrel.x),Math.abs(y-squirrel.y))!==6||state.prey!.some(p=>p.x===x&&p.y===y))continue;
    const s=structuredClone(state);s.mouse={x,y};refreshFog(s);if(decodeSave(JSON.stringify(s)))return s;
  }throw Error('No out-of-sight saved scene');
}
async function resume(page:Page,s:GameState){expect(decodeSave(JSON.stringify(s))).toEqual(s);await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(s)});await page.goto('./');await page.locator('[data-action="resume"]').click();}
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!)as GameState,SAVE_KEY);
async function painting(page:Page,s:GameState){
  const visible=s.prey!.filter(p=>p.kind==='squirrel'&&visibleAnimal(s,p));
  await expect.poll(()=>page.evaluate(()=>window.climbedPreyProbe.squirrels)).toBe(visible.length);
  await expect.poll(()=>page.evaluate(()=>window.climbedPreyProbe.bars)).toBe(visible.filter(p=>p.climbed).length);
}
for(const version of [7,8]as const){
  test('Fox v'+version+' sees squirrel climb with tree/awareness indicators, cannot catch it, and retains it after redraw/reload',async({page},info)=>{
    await probe(page);const {state,id}=scene(version);await resume(page,state);await painting(page,state);
    const target=page.getByRole('button',{name:'Move east',exact:true,includeHidden:true}),box=(await target.boundingBox())!;await expect(target).toBeVisible();
    await page.getByRole('button',{name:/^Wait/}).click();const expected=act(state,{type:'wait'}).state;
    expect(expected.prey!.find(p=>p.id===id)!.climbed).toBe(true);expect(await saved(page)).toEqual(expected);await painting(page,expected);
    await expect(page.locator('#observations')).toContainText('squirrel (climbed): sees you');expect(await page.evaluate(()=>window.climbedPreyProbe.aware)).toBeGreaterThan(0);
    expect(canMove(expected,1,0)).toBe(false);await expect(target).toBeHidden();await page.keyboard.press('ArrowRight');expect(await saved(page)).toEqual(expected);
    const x=box.x+box.width/2,y=box.y+box.height/2;if(info.project.use.hasTouch)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);expect(await saved(page)).toEqual(expected);
    await page.getByRole('button',{name:'Zoom out',exact:true}).click();await painting(page,expected);
    await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);await painting(page,expected);
    await page.screenshot({path:info.outputPath('fox-climbed-squirrel-v'+version+'.png'),fullPage:true});
    await page.getByRole('button',{name:/^Wait/}).click();const waiting=act(expected,{type:'wait'}).state;expect(waiting.prey!.find(p=>p.id===id)!.climbed).toBe(true);expect(await saved(page)).toEqual(waiting);await painting(page,waiting);
  });
  test('Fox v'+version+' does not reveal climbed prey or its marker on remembered out-of-sight terrain',async({page})=>{
    await probe(page);const {state,id}=scene(version),climbed=act(state,{type:'wait'}).state,s=farState(climbed,id),prey=s.prey!.find(p=>p.id===id)!;
    expect(prey.climbed).toBe(true);expect(s.seen).toContain(key(prey));expect(visibleTiles(s).has(key(prey))).toBe(false);
    await resume(page,s);await painting(page,s);expect(await page.evaluate(()=>window.climbedPreyProbe.bars)).toBe(0);await expect(page.locator('#observations')).not.toContainText('squirrel (climbed)');
    expect(await saved(page)).toEqual(s);
  });
  test('Fox v'+version+' can catch a descended squirrel and its tree marker disappears',async({page})=>{
    await probe(page);const {state,id}=scene(version),far=farState(act(state,{type:'wait'}).state,id);
    await resume(page,far);await page.getByRole('button',{name:/^Wait/}).click();const down=act(far,{type:'wait'}).state;
    expect(down.prey!.find(p=>p.id===id)!.climbed).toBe(false);expect(await saved(page)).toEqual(down);
    // Controlled saved-state visibility fixture; not a route or difficulty certificate.
    down.mouse={...state.mouse};refreshFog(down);expect(decodeSave(JSON.stringify(down))).toEqual(down);
    await page.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:JSON.stringify(down)});await page.reload();await page.locator('[data-action="resume"]').click();await painting(page,down);
    expect(await page.evaluate(()=>window.climbedPreyProbe.bars)).toBe(0);await expect(page.getByRole('button',{name:'Move east',exact:true})).toBeVisible();
    await page.keyboard.press('ArrowRight');const caught=act(down,{type:'move',dx:1,dy:0}).state;expect(await saved(page)).toEqual(caught);expect(caught.prey!.some(p=>p.id===id)).toBe(false);expect(caught.tally.squirrel).toBe((down.tally.squirrel??0)+1);expect(caught.levelScore-down.levelScore).toBe(30);
  });
}
