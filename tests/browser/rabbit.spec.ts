import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { createHash } from 'node:crypto';
import { test,startNewTrip } from './fixtures';
import { rabbitBoundScene,visibleFoodScene } from '../rabbit-scenes';
import { act,VALUES,levelOf,visibleTiles,newGame } from '../../src/game/engine';
import { decodeSave,SAVE_KEY } from '../../src/game/storage';
import { generateMeadowTrip } from '../../src/game/rabbit-generator';
import { certifyTrip } from '../../src/calibration/direct-viability';
import type { GameState } from '../../src/game/types';

declare global {interface Window {
  rabbitSources:Record<string,HTMLCanvasElement>;
  rabbitFrame:{kind:string;direction:number;x:number}[];
}}
async function artProbe(page:Page){
  await page.addInitScript(()=>{
    window.rabbitSources={};window.rabbitFrame=[];
    const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage,transform=proto.setTransform,clear=proto.clearRect;
    proto.setTransform=function(...args:unknown[]):void {if(this.canvas.id==='board')window.rabbitFrame=[];Reflect.apply(transform,this,args);};
    proto.clearRect=function(...args:unknown[]):void {if(this.canvas.id==='story-art')window.rabbitFrame=[];Reflect.apply(clear,this,args);};
    proto.drawImage=function(...args:unknown[]):void {
      const source=args[0];if(source instanceof HTMLCanvasElement&&source.dataset.sprite){
        const kind=source.dataset.sprite;if(!window.rabbitSources[kind]||source.width>window.rabbitSources[kind].width)window.rabbitSources[kind]=source;
        if(this.canvas.id==='board'||this.canvas.id==='story-art'){const m=this.getTransform();window.rabbitFrame.push({kind,direction:Math.sign(m.a),x:m.e});}
      }Reflect.apply(draw,this,args);
    };
  });
}
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!)as GameState,SAVE_KEY);
async function resume(page:Page,state:GameState){
  expect(decodeSave(JSON.stringify(state))).toEqual(state);
  await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(state)});
  await page.goto('./');await page.getByRole('button',{name:'Continue trip'}).click();
}
const direction=(dx:number,dy:number)=>dx>0?'east':dx<0?'west':dy>0?'south':'north';

test('six explicit animal choices, native Rabbit worker, finite forage and 320px accessibility',async({page},info)=>{
  await artProbe(page);await page.setViewportSize({width:320,height:568});await page.goto('./');await page.getByRole('button',{name:'New trail'}).click();
  await expect(page.locator('.species-picker button')).toHaveCount(6);await expect(page.locator('.species-picker [aria-pressed="true"]')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Go',exact:true})).toBeDisabled();
  await page.getByRole('button',{name:'Rabbit',exact:true}).click();await page.screenshot({path:info.outputPath('rabbit-chooser-320.png'),fullPage:true});
  await page.getByRole('button',{name:'Go',exact:true}).click();await expect(page.locator('#board')).toBeVisible();
  const state=await saved(page);expect(state.species).toBe('rabbit');expect(state.trip!.version).toBe(6);expect(state.boundRest).toBe(false);
  expect(state.food).toHaveLength(58);expect(state.food.every(f=>levelOf(state).tiles[f.y][f.x]==='grass')).toBe(true);
  await expect(page.getByRole('button',{name:/^(Hide|Climb|Pounce|Swoop|Graze)/})).toHaveCount(0);
  await expect(page.locator('.bound-target:visible')).not.toHaveCount(0);await expect(page.locator('#map-hint')).toContainText('Bound');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
  await page.screenshot({path:info.outputPath('rabbit-meadow-320.png'),fullPage:true});
  await page.reload();await page.getByRole('button',{name:'Continue trip'}).click();expect(await saved(page)).toEqual(state);
});
for(const input of ['pointer','Enter','Space','shift-arrow'] as const)test('Bound via '+input+' collects both cells once and preserves cooldown/facing on reload',async({page},info)=>{
  await artProbe(page);const {state,action}=rabbitBoundScene();await resume(page,state);
  const target=page.getByRole('button',{name:'Bound east',exact:true});await expect(target).toBeVisible();
  const before=state.levelScore,expected=act(state,action).state;
  expect(expected.food.length).toBe(state.food.length-2);expect(expected.levelScore-before).toBe(state.food.filter(f=>f.y===state.mouse.y&&f.x>state.mouse.x&&f.x<=state.mouse.x+2).reduce((n,f)=>n+VALUES[f.kind],0));
  if(input==='pointer'){if(info.project.use.hasTouch)await target.tap();else await target.click();}
  else if(input==='shift-arrow')await page.keyboard.press('Shift+ArrowRight');
  else {await target.focus();await page.keyboard.press(input==='Space'?'Space':'Enter');}
  expect(await saved(page)).toEqual(expected);expect(expected.turn).toBe(state.turn+1);expect(expected.boundRest).toBe(true);expect(expected.facing).toBe('right');
  await expect(page.locator('.bound-target:visible')).toHaveCount(0);
  expect(await page.evaluate(()=>window.rabbitFrame.filter(x=>x.kind==='rabbit').at(-1)?.direction)).toBe(-1);
  await page.keyboard.press('Shift+ArrowLeft');expect(await saved(page)).toEqual(expected);
  await page.reload();await page.getByRole('button',{name:'Continue trip'}).click();expect(await saved(page)).toEqual(expected);
  await expect(page.locator('.bound-target:visible')).toHaveCount(0);
  await page.getByRole('button',{name:/^Wait/}).click();const recovered=act(expected,{type:'wait'}).state;expect(await saved(page)).toEqual(recovered);expect(recovered.boundRest).toBe(false);
  await expect(page.getByRole('button',{name:'Bound west',exact:true})).toBeVisible();
  if(input==='pointer')await page.screenshot({path:info.outputPath('rabbit-bound-food.png'),fullPage:true});
});
test('a known fox blocks the first Bound cell; fatal tap cannot auto-retry and retry restores the map',async({page},info)=>{
  const {state,action}=rabbitBoundScene();Object.assign(state.snakes[0],{x:state.mouse.x+1,y:state.mouse.y});
  state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();await resume(page,state);
  const target=page.getByRole('button',{name:'Bound east',exact:true});
  if(info.project.use.hasTouch)await target.tap();else await target.click();
  const caught=act(state,action).state;expect(caught.status).toBe('caught');expect(caught.levelScore).toBe(0);
  expect(await saved(page)).toEqual(caught);await expect(page.getByRole('button',{name:/Try this trail again/})).toBeVisible();
  await page.reload();await page.getByRole('button',{name:'Continue trip'}).click();expect(await saved(page)).toEqual(caught);
  await page.getByRole('button',{name:/Try this trail again/}).click();const retry=act(caught,{type:'retry'}).state;expect(await saved(page)).toEqual(retry);expect(retry.boundRest).toBe(false);expect(retry.retries).toBe(1);
});
test('supplied Rabbit and both food sheets are served intact; all six crops are visible and clean',async({page,request},info)=>{
  const hashes={'rabbit.webp':'f60977a583cf9d86276bdb9f0dd3a3e284cf95d009446c861813d596fbd38539','rabbit-foods.webp':'eb8c13cbbdf609d774293974112331ade255245a6364564412705395a2b58453','squirrel-foods.webp':'529978ae5d3b4f27f333c2fe1e2e921203a148b1e5edc84abfcff76029e142ad'};
  for(const[file,hash]of Object.entries(hashes)){const response=await request.get('sprites/'+file);expect(response.ok()).toBe(true);expect(createHash('sha256').update(await response.body()).digest('hex')).toBe(hash);}
  await artProbe(page);await resume(page,visibleFoodScene('rabbit',['shoots','clover','dandelion']));
  const check=async(kinds:string[])=>{
    for(const kind of kinds)await expect.poll(()=>page.evaluate(k=>window.rabbitFrame.some(s=>s.kind===k),kind)).toBe(true);
    const stats=await page.evaluate(names=>names.map(kind=>{const canvas=window.rabbitSources[kind],data=canvas.getContext('2d')!.getImageData(0,0,canvas.width,canvas.height).data;
      let opaque=0,edge=0;for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){const a=data[(y*canvas.width+x)*4+3];if(a>=128)opaque++;if((x===0||y===0||x===canvas.width-1||y===canvas.height-1)&&a>=32)edge++;}
      return {kind,width:canvas.width,height:canvas.height,opaque,edge};}),kinds);
    for(const s of stats){expect(s.opaque).toBeGreaterThan(2000);expect(s.edge,'No clipped '+s.kind+' silhouette').toBe(0);}
  };
  await check(['rabbit','shoots','clover','dandelion']);await page.screenshot({path:info.outputPath('rabbit-forage-art.png'),fullPage:true});
  const squirrel=visibleFoodScene('squirrel',['mushroom','acorn','berry']);
  await page.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:JSON.stringify(squirrel)});await page.reload();await page.getByRole('button',{name:'Continue trip'}).click();
  await check(['mushroom','acorn','berry']);await page.screenshot({path:info.outputPath('squirrel-food-art.png'),fullPage:true});
  for(const species of ['mouse','fox'] as const){
    const s=visibleFoodScene(species,['berry']);await page.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:JSON.stringify(s)});
    await page.reload();await page.getByRole('button',{name:'Continue trip'}).click();await check(['berry']);
  }
});
test('Rabbit three-map real-input journey, homecoming artwork, receipts and independent progression',async({page},info)=>{
  test.skip(info.project.name!=='phone-chromium','One native touch journey; other engines cover every Rabbit input and save.');test.setTimeout(120000);
  await artProbe(page);await page.goto('./');await startNewTrip(page,'Rabbit');let expected=await saved(page);
  const proof=certifyTrip(generateMeadowTrip('rabbit',expected.trip!.difficulty,expected.trip!.seeds),expected.trip);expect(proof.status).toBe('survived');
  for(const action of proof.actions){
    if(action.type==='continue')await page.locator('[data-action="continue"]').click();
    else if(action.type==='bound')await page.getByRole('button',{name:'Bound '+direction(action.dx,action.dy),exact:true}).tap();
    else if(action.type==='move')await page.getByRole('button',{name:'Move '+direction(action.dx,action.dy),exact:true}).tap();
    else throw Error('Unexpected Rabbit certificate action '+action.type);
    expected=act(expected,action).state;expect(await saved(page)).toEqual(expected);
    if(expected.status==='between')expect(expected.completed).toHaveLength(expected.levelIndex+1);
  }
  expect(expected.status).toBe('won');expect(expected.completed).toHaveLength(3);await expect(page.locator('.food-receipt')).toContainText('shoot');await expect(page.locator('.food-receipt')).toContainText('dandelion');
  const family=await page.evaluate(()=>window.rabbitFrame.filter(s=>s.kind==='rabbit'));
  expect(family.filter(s=>s.direction===-1).length).toBeGreaterThan(0);expect(family.filter(s=>s.direction===1).length).toBeGreaterThanOrEqual(3);
  await page.screenshot({path:info.outputPath('rabbit-family.png'),fullPage:true});
  await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);
  await page.getByRole('button',{name:'New trail',exact:false}).click();await page.getByRole('button',{name:'Rabbit',exact:true}).click();await expect(page.locator('[data-level="2"]')).toBeEnabled();
  await page.getByRole('button',{name:'Mouse',exact:true}).click();await expect(page.locator('[data-level="2"]')).toBeDisabled();
});
test('choosing Rabbit can be cancelled without touching an existing save',async({page})=>{
  const old=newGame('mouse');await resume(page,old);await page.locator('[data-action="home"]').click();await page.getByRole('button',{name:'New trail',exact:false}).click();
  await page.getByRole('button',{name:'Rabbit',exact:true}).click();await page.getByRole('button',{name:'Go',exact:true}).click();
  await page.locator('[data-action="cancel-new"]').click();expect(await saved(page)).toEqual(old);
  await page.locator('[data-action="cancel-choice"]').click();await page.getByRole('button',{name:'Continue trip'}).click();await expect(page.locator('#board')).toBeVisible();expect(await saved(page)).toEqual(old);
});
