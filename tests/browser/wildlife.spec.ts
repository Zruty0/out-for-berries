import { PROFILE_KEY } from '../../src/game/unlocks';
import { allAnimalsProfile } from '../unlock-scenes';
import { expect } from '@playwright/test';
import { PREDATOR_POOLS } from '../../src/game/encounter-rules';
import { generateBearTrip,BEAR_PREDATOR_POOLS } from '../../src/game/bear-generator';
import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { test } from './fixtures';
import { predatorScene,rabbitPreyScene,falconScene } from '../wildlife-scenes';
import { newGame,act,levelOf,planPrey,planSnakes,visibleTiles,FOOD_KINDS } from '../../src/game/engine';
import { decodeSave,SAVE_KEY } from '../../src/game/storage';
import { foodValue } from '../../src/calibration/generator';
import type { GameState,Species,PredatorKind } from '../../src/game/types';
declare global {interface Window {wildlifeSprites:{kind:string;direction:number}[]}}
async function probe(page:Page){await page.addInitScript(()=>{
  window.wildlifeSprites=[];const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage,transform=proto.setTransform;
  proto.setTransform=function(...args:unknown[]):void{if(this.canvas.id==='board')window.wildlifeSprites=[];Reflect.apply(transform,this,args);};
  proto.drawImage=function(...args:unknown[]):void{const source=args[0];if(this.canvas.id==='board'&&source instanceof HTMLCanvasElement&&source.dataset.sprite)window.wildlifeSprites.push({kind:source.dataset.sprite,direction:Math.sign(this.getTransform().a)});Reflect.apply(draw,this,args);};
});}
async function resume(page:Page,s:GameState){expect(decodeSave(JSON.stringify(s))).toEqual(s);await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(s)});await page.goto('./');await page.locator('[data-action="resume"]').click();}
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!)as GameState,SAVE_KEY);
for(const [species,kind]of [['mouse','raccoon'],['mouse','fox'],['mouse','owl'],['snake','fox'],['snake','owl'],['squirrel','falcon'],['rabbit','falcon']]as [Species,PredatorKind][])test(species+' shows the actual '+kind+' sprite and awareness before and after reload',async({page},info)=>{
  await probe(page);const s=predatorScene(species,kind);await resume(page,s);
  for(let i=0;i<2;i++){
    await expect.poll(()=>page.evaluate(k=>window.wildlifeSprites.some(p=>p.kind===k&&p.direction===-1),kind)).toBe(true);
    await expect(page.locator('#observations')).toContainText(kind+':');expect(await saved(page)).toEqual(s);
    if(!i){await page.screenshot({path:info.outputPath(species+'-'+kind+'.png'),fullPage:true});await page.reload();await page.locator('[data-action="resume"]').click();}
  }
});
for(const species of ['fox','owl']as const)test(species+' rabbit prey uses supplied art, committed Bound, recovery and reload',async({page},info)=>{
  await probe(page);let s=rabbitPreyScene(species);await resume(page,s);const id=s.prey!.find(p=>p.kind==='rabbit')!.id,plan=planPrey(s).find(p=>p.id===id)!;
  await expect.poll(()=>page.evaluate(()=>window.wildlifeSprites.some(p=>p.kind==='rabbit'))).toBe(true);
  await expect(page.locator('#observations')).toContainText('rabbit:');expect(plan.path).toHaveLength(2);
  await page.screenshot({path:info.outputPath(species+'-rabbit-prey.png'),fullPage:true});await page.getByRole('button',{name:/^Wait/}).click();s=act(s,{type:'wait'}).state;
  expect(await saved(page)).toEqual(s);expect(s.prey!.find(p=>p.id===id)).toMatchObject({...plan.to,boundRest:true});
  await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(s);
  expect(planPrey(s).find(p=>p.id===id)!.path!.length).toBeLessThanOrEqual(1);
  await page.getByRole('button',{name:/^Wait/}).click();s=act(s,{type:'wait'}).state;expect(await saved(page)).toEqual(s);expect(s.prey!.find(p=>p.id===id)!.boundRest).toBe(false);
});
test('Squirrel climbing defeats a visible committed Falcon sweep and remains safe on reload',async({page},info)=>{
  await probe(page);let s=falconScene('squirrel');const id=levelOf(s).snakes.find(p=>p.kind==='falcon')!.id;await resume(page,s);
  expect(planSnakes(s).find(p=>p.id===id)!.arc).toContainEqual(s.mouse);await expect(page.locator('#observations')).toContainText('falcon: sees you');
  const climb=page.getByRole('button',{name:/^Climb/});if(info.project.use.hasTouch)await climb.tap();else await climb.click();s=act(s,{type:'climb'}).state;
  expect(s).toMatchObject({status:'playing',climbed:true});expect(await saved(page)).toEqual(s);await expect(page.locator('#observations')).toContainText('falcon: cannot see you');
  await page.screenshot({path:info.outputPath('squirrel-safe-from-falcon.png'),fullPage:true});await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(s);
  await page.getByRole('button',{name:/^Wait/}).click();s=act(s,{type:'wait'}).state;expect(s.status).toBe('playing');expect(await saved(page)).toEqual(s);
});
test('Rabbit remains vulnerable to a visible committed Falcon arc; retry preserves its population',async({page})=>{
  const s=falconScene('rabbit');await resume(page,s);await expect(page.locator('#observations')).toContainText('falcon: sees you');
  await page.getByRole('button',{name:/^Wait/}).click();const caught=act(s,{type:'wait'}).state;expect(caught.status).toBe('caught');expect(await saved(page)).toEqual(caught);
  await page.getByRole('button',{name:/Retry map/}).click();expect(await saved(page)).toEqual(act(caught,{type:'retry'}).state);
});
for(const species of ['fox','owl']as const)test(species+' new prey accounting appears in saved homecoming receipts',async({page})=>{
  // Accounting fixture, not a full-clear or difficulty claim.
  const s=newGame(species,{version:8,difficulty:1,seeds:[734111,734222,734333]});s.levelIndex=2;s.status='won';s.turn=20;
  for(let i=0;i<3;i++){const stage={...s,levelIndex:i},level=levelOf(stage),food={berry:0,seed:0,beetle:0};
    for(const kind of FOOD_KINDS)Object.assign(food,{[kind]:level.food.filter(p=>p.kind===kind).length+(level.prey??[]).filter(p=>p.kind===kind).length});
    s.completed.push({levelId:level.id,score:foodValue(level),food,turns:20});
  }
  s.snakes=levelOf(s).snakes.map(p=>({...p.start,id:p.id,patrolIndex:1%p.patrol.length,lastSeen:null,searchTurns:0,alert:false}));
  s.mouse={...levelOf(s).exits[0]};s.food=[];s.prey=[];s.tally={...s.completed[2].food};s.levelScore=s.completed[2].score;s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();
  await resume(page,s);await expect(page.locator('.food-receipt')).toContainText('3 rabbits');await expect(page.locator('.food-receipt')).toContainText('3 lizards');
  await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(s);
});
for(const species of ['mouse','snake','squirrel','rabbit','fox','owl']as const)test(species+' native v19 worker samples the approved weighted roster without changing food or predator counts',async({page})=>{
  await page.addInitScript(({s,k,initial})=>{const p=JSON.parse(localStorage.getItem(k)??initial);p.wins[s+':9']??={run:'fixture',star:'bronze',choice:null};localStorage.setItem(k,JSON.stringify(p));},{s:species,k:PROFILE_KEY,initial:JSON.stringify(allAnimalsProfile())});
  await page.goto('./');await page.getByRole('button',{name:'New game',exact:false}).click();await page.getByRole('button',{name:species[0].toUpperCase()+species.slice(1),exact:true}).click();await page.locator('[data-level="10"]').click();await page.locator('[data-action="start-game"]').click();await expect(page.locator('#board')).toBeVisible();
  const s=await saved(page),level=levelOf(s);expect(s.trip!.version).toBe(19);expect(s.trip!.difficulty).toBe(10);expect(decodeSave(JSON.stringify(s))).toEqual(s);
  const kinds=new Set(level.snakes.map(p=>p.kind));
  expect([...kinds].every(k=>(BEAR_PREDATOR_POOLS[species]??PREDATOR_POOLS[species]).some(([kind])=>kind===k))).toBe(true);
  expect(level.snakes).toEqual(generateBearTrip(species,10,s.trip!.seeds)[0].level.snakes);
  expect(level.snakes).toHaveLength(['mouse','squirrel','rabbit'].includes(species)?4:3);
  expect(level.competitors).toHaveLength(2);
  if(species==='fox'||species==='owl')for(const k of ['rabbit','snake','lizard','mouse','squirrel'])expect(s.prey!.some(p=>p.kind===k)).toBe(true);
  if(species==='mouse'||species==='squirrel')expect(s.food.some(p=>p.kind==='egg')).toBe(false);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
});
