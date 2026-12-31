import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { createHash } from 'node:crypto';
import { test,startNewTrip } from './fixtures';
import { rabbitBoundScene,visibleFoodScene } from '../rabbit-scenes';
import { act,levelOf,visibleTiles,newGame } from '../../src/game/engine';
import { decodeSave,SAVE_KEY } from '../../src/game/storage';
import { generateEncounterTrip as generateMeadowTrip } from '../../src/game/encounter-generator';
import { foodPoints } from '../../src/game/food';
import { certifyTrip } from '../../src/calibration/direct-viability';
import type { GameState } from '../../src/game/types';

declare global {interface Window {
  rabbitSources:Record<string,HTMLCanvasElement>;
  rabbitPaint:{type:'fill'|'stroke';color:string}[];
  rabbitFrame:{kind:string;direction:number;x:number}[];
}}
async function artProbe(page:Page){
  await page.addInitScript(()=>{
    window.rabbitSources={};window.rabbitFrame=[];window.rabbitPaint=[];
    const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage,transform=proto.setTransform,clear=proto.clearRect;
    for(const type of ['fill','stroke']as const){const original=proto[type];proto[type]=function(...args:unknown[]):void {
      if(this.canvas.id==='board')window.rabbitPaint.push({type,color:String(type==='fill'?this.fillStyle:this.strokeStyle).replace(/\s/g,'')});Reflect.apply(original,this,args);
    };}
    proto.setTransform=function(...args:unknown[]):void {if(this.canvas.id==='board'){window.rabbitFrame=[];window.rabbitPaint=[];}Reflect.apply(transform,this,args);};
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
  await page.goto('./');await page.getByRole('button',{name:'Continue game'}).click();
}
const direction=(dx:number,dy:number)=>dx>0?'east':dx<0?'west':dy>0?'south':'north';

test('nine explicit animal choices, native Rabbit worker, finite forage and 320px accessibility',async({page},info)=>{
  await artProbe(page);await page.setViewportSize({width:320,height:568});await page.goto('./');await page.getByRole('button',{name:'New game'}).click();
  await expect(page.locator('.species-picker button')).toHaveCount(15);await expect(page.locator('.species-picker [aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator('[data-level="1"]')).toHaveCount(0);
  await page.getByRole('button',{name:'Rabbit',exact:true}).click();await page.screenshot({path:info.outputPath('rabbit-chooser-320.png'),fullPage:true});
  await page.locator('[data-level="1"]').click();await page.locator('[data-action="start-game"]').click();await expect(page.locator('#board')).toBeVisible();
  const state=await saved(page);expect(state.species).toBe('rabbit');expect(state.trip!.version).toBe(17);expect(state.boundRest).toBe(false);
  expect(state.food).toHaveLength(42);expect(state.food.every(f=>levelOf(state).tiles[f.y][f.x]==='grass')).toBe(true);
  await expect(page.getByRole('button',{name:/^(Hide|Climb|Pounce|Swoop|Graze)/})).toHaveCount(0);
  await expect(page.locator('.bound-target:visible')).not.toHaveCount(0);
  await page.locator('[data-action="bound-toggle"]').click();expect(await saved(page)).toEqual(state);
  await expect(page.locator('.map-step:not(.bound-target):visible')).toHaveCount(0);
  await expect(page.locator('.bound-target:visible')).not.toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
  await page.screenshot({path:info.outputPath('rabbit-meadow-320.png'),fullPage:true});
  await page.reload();await page.getByRole('button',{name:'Continue game'}).click();expect(await saved(page)).toEqual(state);
});
for(const filtered of [false,true])for(const input of ['pointer','Enter','Space','shift-arrow'] as const)test('Bound via '+input+(filtered?' filtered':' default')+' collects both cells once and preserves cooldown/facing on reload',async({page},info)=>{
  await artProbe(page);const {state,action}=rabbitBoundScene();await resume(page,state);
  if(filtered)await page.locator('[data-action="bound-toggle"]').click();
  const target=page.getByRole('button',{name:'Bound east',exact:true});if(input!=='shift-arrow')await expect(target).toBeVisible();
  const before=state.levelScore,expected=act(state,action).state;
  expect(expected.food.length).toBe(state.food.length-2);expect(expected.levelScore-before).toBe(state.food.filter(f=>f.y===state.mouse.y&&f.x>state.mouse.x&&f.x<=state.mouse.x+2).reduce((n,f)=>n+foodPoints(f.kind,levelOf(state)),0));
  if(input==='pointer'){if(info.project.use.hasTouch)await target.tap();else await target.click();}
  else if(input==='shift-arrow')await page.keyboard.press('Shift+ArrowRight');
  else {await target.focus();await page.keyboard.press(input==='Space'?'Space':'Enter');}
  expect(await saved(page)).toEqual(expected);expect(expected.turn).toBe(state.turn+1);expect(expected.boundRest).toBe(true);expect(expected.facing).toBe('right');
  await expect(page.locator('.bound-target:visible')).toHaveCount(0);
  expect(await page.evaluate(()=>window.rabbitFrame.filter(x=>x.kind==='rabbit').at(-1)?.direction)).toBe(-1);
  await page.keyboard.press('Shift+ArrowLeft');expect(await saved(page)).toEqual(expected);
  await page.reload();await page.getByRole('button',{name:'Continue game'}).click();expect(await saved(page)).toEqual(expected);
  await expect(page.locator('.bound-target:visible')).toHaveCount(0);
  await page.getByRole('button',{name:/^Wait/}).click();const recovered=act(expected,{type:'wait'}).state;expect(await saved(page)).toEqual(recovered);expect(recovered.boundRest).toBe(false);
  await expect(page.locator('[data-action="bound-toggle"]')).toContainText('1/1');
  await expect(page.getByRole('button',{name:'Bound west',exact:true})).toBeVisible();
  await expect(page.locator('.map-step:not(.bound-target):visible')).not.toHaveCount(0);
  await page.locator('[data-action="bound-toggle"]').click();
  await expect(page.getByRole('button',{name:'Bound west',exact:true})).toBeVisible();
  if(input==='pointer')await page.screenshot({path:info.outputPath('rabbit-bound-food.png'),fullPage:true});
});
test('a known fox blocks the first Bound cell; fatal tap cannot auto-retry and retry restores the map',async({page},info)=>{
  const {state,action}=rabbitBoundScene();Object.assign(state.snakes[0],{x:state.mouse.x+1,y:state.mouse.y});
  state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();await resume(page,state);
  await page.locator('[data-action="bound-toggle"]').click();
  const target=page.getByRole('button',{name:'Bound east',exact:true});
  if(info.project.use.hasTouch)await target.tap();else await target.click();
  const caught=act(state,action).state;expect(caught.status).toBe('caught');expect(caught.levelScore).toBe(0);
  expect(await saved(page)).toEqual(caught);await expect(page.getByRole('button',{name:/Retry map/})).toBeVisible();
  await page.reload();await page.getByRole('button',{name:'Continue game'}).click();expect(await saved(page)).toEqual(caught);
  await page.getByRole('button',{name:/Retry map/}).click();const retry=act(caught,{type:'retry'}).state;expect(await saved(page)).toEqual(retry);expect(retry.boundRest).toBe(false);expect(retry.retries).toBe(1);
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
  await page.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:JSON.stringify(squirrel)});await page.reload();await page.getByRole('button',{name:'Continue game'}).click();
  await check(['mushroom','acorn','berry']);await page.screenshot({path:info.outputPath('squirrel-food-art.png'),fullPage:true});
  for(const species of ['mouse','fox'] as const){
    const s=visibleFoodScene(species,['berry']);await page.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:JSON.stringify(s)});
    await page.reload();await page.getByRole('button',{name:'Continue game'}).click();await check(['berry']);
  }
});
test('Rabbit three-map real-input journey, homecoming artwork, receipts and independent progression',async({page},info)=>{
  test.skip(info.project.name!=='phone-chromium','One native touch journey; other engines cover every Rabbit input and save.');test.setTimeout(120000);
  await artProbe(page);await page.goto('./');await startNewTrip(page,'Rabbit');let expected=await saved(page);
  const proof=certifyTrip(generateMeadowTrip('rabbit',expected.trip!.difficulty,expected.trip!.seeds),expected.trip);expect(proof.status).toBe('survived');
  for(const action of proof.actions){
    if(action.type==='continue')await page.locator('[data-action="continue"]').click();
    else if(action.type==='bound'){await page.locator('[data-action="bound-toggle"]').tap();await page.getByRole('button',{name:'Bound '+direction(action.dx,action.dy),exact:true}).tap();}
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
  await page.getByRole('button',{name:'New game',exact:false}).click();await page.getByRole('button',{name:'Rabbit',exact:true}).click();await expect(page.locator('[data-level="2"]')).toBeEnabled();
  await page.locator('[data-action="animals"]').click();await page.getByRole('button',{name:'Mouse',exact:true}).click();await expect(page.locator('[data-level="2"]')).toBeDisabled();
});

for(const version of [6,7]as const)for(const kind of ['fox','owl']as const)test('Rabbit v'+version+' renders visible '+kind+' correctly, not a snake',async({page},info)=>{
  const state=newGame('rabbit',{version,difficulty:4,seeds:[734111,734222,734333]}),level=levelOf(state);
  const predator=state.snakes.find(p=>level.snakes.find(d=>d.id===p.id)!.kind===kind)!;predator.facing='right';
  let found=false;
  for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){
    const p={x:predator.x+dx,y:predator.y+dy};if(!['ground','grass'].includes(level.tiles[p.y]?.[p.x])||state.snakes.some(s=>s.x===p.x&&s.y===p.y))continue;
    state.mouse=p;state.seen=[...new Set([...state.seen,...visibleTiles(state)])].sort();
    if(decodeSave(JSON.stringify(state))){found=true;break;}
  }
  expect(found).toBe(true);await artProbe(page);await resume(page,state);
  for(let pass=0;pass<2;pass++){
    await expect.poll(()=>page.evaluate(k=>window.rabbitFrame.some(s=>s.kind===k&&s.direction===-1),kind)).toBe(true);
    expect(await page.evaluate(()=>window.rabbitFrame.some(s=>s.kind==='snake'))).toBe(false);
    await expect(page.locator('#observations')).toContainText(kind+':');expect(await saved(page)).toEqual(state);
    if(!pass){await page.screenshot({path:info.outputPath('rabbit-v'+version+'-'+kind+'.png'),fullPage:true});await page.reload();await page.getByRole('button',{name:'Continue game'}).click();}
  }
});
test('Bound filters to gold two-hop targets; default arrows stay clickable without target outlines or spending a turn',async({page},info)=>{
  await page.emulateMedia({reducedMotion:'reduce'});await artProbe(page);const {state}=rabbitBoundScene();await resume(page,state);
  const button=page.locator('[data-action="bound-toggle"]');
  await expect(button).toHaveText('Bound 1/1');await expect(button).toHaveAttribute('aria-pressed','false');
  const bounds=await page.locator('.bound-target:visible').count(),walks=await page.locator('.map-step:not(.bound-target):visible').count();
  expect(bounds).toBeGreaterThan(0);expect(walks).toBeGreaterThan(0);
  const walkPosition=await page.getByRole('button',{name:'Move east',exact:true}).boundingBox();
  const paint=()=>page.evaluate(()=>({gold:window.rabbitPaint.filter(p=>p.type==='fill'&&p.color==='rgba(219,231,153,0.2)').length,highlight:window.rabbitPaint.filter(p=>p.type==='fill'&&p.color==='rgba(239,239,198,0.1)').length,
    arrows:window.rabbitPaint.filter(p=>p.type==='fill'&&p.color==='#f2efd1').length,strokes:window.rabbitPaint.filter(p=>p.type==='stroke').length}));
  const before=await paint();if(info.project.use.hasTouch)await button.tap();else await button.click();
  await expect(button).toHaveAttribute('aria-pressed','true');const count=await page.locator('.bound-target:visible').count();expect(count).toBeGreaterThan(0);
  expect(count).toBe(bounds);await expect(page.locator('.map-step:not(.bound-target):visible')).toHaveCount(0);
  const after=await paint();expect(before.highlight).toBe(walks+bounds);expect(before.gold).toBe(0);expect(after.highlight).toBe(0);expect(after.gold).toBe(bounds);
  expect(after.arrows-before.arrows).toBe(-walks);expect(after.strokes).toBe(before.strokes);
  const x=walkPosition!.x+walkPosition!.width/2,y=walkPosition!.y+walkPosition!.height/2;
  if(info.project.use.hasTouch)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
  expect(await saved(page)).toEqual(state);await expect(button).toHaveAttribute('aria-pressed','true');
  expect(await saved(page)).toEqual(state);await page.keyboard.press('h');expect(await saved(page)).toEqual(state);await expect(button).toHaveAttribute('aria-pressed','true');
  await page.screenshot({path:info.outputPath('bound-selected-regular-arrows.png'),fullPage:true});
  await page.getByRole('button',{name:'Zoom out',exact:true}).click();await expect(button).toHaveAttribute('aria-pressed','true');
  await page.keyboard.press('Escape');await expect(button).toHaveAttribute('aria-pressed','false');await expect(page.locator('.bound-target:visible')).toHaveCount(bounds);
  await expect(page.locator('.map-step:not(.bound-target):visible')).toHaveCount(walks);
  await button.focus();await page.keyboard.press('Enter');await expect(button).toHaveAttribute('aria-pressed','true');
  await page.keyboard.press('Space');await expect(button).toHaveAttribute('aria-pressed','false');expect(await saved(page)).toEqual(state);
  await button.click();await page.reload();await page.getByRole('button',{name:'Continue game'}).click();
  await expect(button).toHaveAttribute('aria-pressed','false');await expect(page.locator('.bound-target:visible')).toHaveCount(bounds);
  await expect(page.locator('.map-step:not(.bound-target):visible')).toHaveCount(walks);expect(await saved(page)).toEqual(state);
});
test('default and selected Bound targets both use legacy save prices and charge',async({page},info)=>{
  const {state,action}=rabbitBoundScene(6);await resume(page,state);
  const position=await page.locator('.bound-target[data-dx="2"][data-dy="0"]').evaluate(el=>{
    const b=el as HTMLElement,r=b.parentElement!.getBoundingClientRect();
    return {x:r.left+parseFloat(b.style.left)+parseFloat(b.style.width)/2,y:r.top+parseFloat(b.style.top)+parseFloat(b.style.height)/2};
  });
  if(info.project.use.hasTouch)await page.touchscreen.tap(position.x,position.y);else await page.mouse.click(position.x,position.y);
  expect(await saved(page)).toEqual(act(state,action).state);
  await page.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:JSON.stringify(state)});await page.reload();await page.getByRole('button',{name:'Continue game'}).click();
  await page.locator('[data-action="bound-toggle"]').click();await page.getByRole('button',{name:'Bound east',exact:true}).click();
  const expected=act(state,action).state;expect(await saved(page)).toEqual(expected);
  expect(expected.levelScore).toBe(state.food.filter(f=>f.y===state.mouse.y&&f.x>state.mouse.x&&f.x<=state.mouse.x+2).reduce((n,f)=>n+({shoots:2,clover:3,dandelion:5}[f.kind as 'shoots']),0));
  await expect(page.locator('[data-action="bound-toggle"]')).toHaveText('Bound 0/1');await expect(page.locator('[data-action="bound-toggle"]')).toBeDisabled();
  await expect(page.locator('[data-action="bound-toggle"]')).toHaveAttribute('aria-pressed','false');
});
test('choosing Rabbit can be cancelled without touching an existing save',async({page})=>{
  const old=newGame('mouse');await resume(page,old);await page.locator('[data-action="home"]').click();await page.getByRole('button',{name:'New game',exact:false}).click();
  await page.getByRole('button',{name:'Rabbit',exact:true}).click();await page.locator('[data-level="1"]').click();
  await expect(page.locator('[data-action="start-game"]')).toBeEnabled();expect(await saved(page)).toEqual(old);
  await page.locator('[data-action="animals"]').click();await page.locator('[data-action="cancel-choice"]').click();await page.getByRole('button',{name:'Continue game'}).click();await expect(page.locator('#board')).toBeVisible();expect(await saved(page)).toEqual(old);
});
