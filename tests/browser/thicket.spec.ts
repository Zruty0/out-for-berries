import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { test } from './fixtures';
import { reachableFoodCells } from '../../src/game/food-return';
import { thicketScene,toward } from '../thicket-scenes';
import { act,levelOf,newGame,planSnakes,canCurl,key,visibleTiles } from '../../src/game/engine';
import { decodeSave,SAVE_KEY } from '../../src/game/storage';
import { certifyTrip } from '../../src/calibration/direct-viability';
import { generatePlaytestTrip } from '../../src/game/playtest-generator';
import { prepareTrip } from '../../src/game/prepare-trip';
import type { GameState } from '../../src/game/types';
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!)as GameState,SAVE_KEY);
async function resume(page:Page,s:GameState){
 expect(decodeSave(JSON.stringify(s))).toEqual(s);
 await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(s)});
 await page.goto('./');await page.locator('[data-action="resume"]').click();
}
declare global {interface Window {thicketArt:Record<string,number>;thicketFamily:{sprite:string;scale:number}[]}}
async function artProbe(page:Page){await page.addInitScript(()=>{
 window.thicketArt={};window.thicketFamily=[];const p=CanvasRenderingContext2D.prototype,draw=p.drawImage,reset=p.setTransform;
 p.setTransform=function(...args:unknown[]):void{if(this.canvas.id==='board')window.thicketArt={};Reflect.apply(reset,this,args);};
 p.drawImage=function(...args:unknown[]):void{const s=args[0];if(s instanceof HTMLCanvasElement&&s.dataset.sprite){if(this.canvas.id==='board')window.thicketArt[s.dataset.sprite]=(window.thicketArt[s.dataset.sprite]??0)+1;if(this.canvas.id==='story-art')window.thicketFamily.push({sprite:s.dataset.sprite,scale:this.getTransform().a});}Reflect.apply(draw,this,args);};
});}
for(const species of ['hedgehog','badger','moose']as const)test(species+' native worker, fifteen supplied-art choices and independent level at 320px',async({page},info)=>{
 await artProbe(page);await page.setViewportSize({width:320,height:568});await page.goto('./');await page.getByRole('button',{name:'New game',exact:true}).click();
 await expect(page.locator('.species-picker button')).toHaveCount(15);await expect(page.locator('.species-picker [aria-pressed="true"]')).toHaveCount(0);await expect(page.locator('[data-level="1"]')).toHaveCount(0);
 await page.getByRole('button',{name:species[0].toUpperCase()+species.slice(1),exact:true}).click();await expect(page.getByRole('button',{name:'Level 2, locked',exact:true})).toBeDisabled();
 const go=page.locator('[data-level="1"]'),box=(await go.boundingBox())!;expect(box.y+box.height).toBeLessThanOrEqual(568);expect(box.height).toBeGreaterThanOrEqual(44);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:info.outputPath('chooser-'+species+'-320.png'),fullPage:true});await go.click();await page.locator('[data-action="start-game"]').click();await expect(page.locator('#board')).toBeVisible({timeout:45000});
 const s=await saved(page);expect(s.species).toBe(species);expect(s.trip?.version).toBe(18);expect(s.snakes).toEqual([]);expect(s.competitors).toEqual([]);expect(decodeSave(JSON.stringify(s))).toEqual(s);
 await expect.poll(()=>page.evaluate(k=>window.thicketArt[k]??0,species)).toBeGreaterThan(0);await page.screenshot({path:info.outputPath('native-'+species+'-320.png'),fullPage:true});
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(s);
});
test('Hedgehog supplied beetle/worm/caterpillar sheet renders distinct pickups at phone size',async({page},info)=>{
 await artProbe(page);await page.setViewportSize({width:320,height:568});const s=newGame('hedgehog',{version:12,difficulty:1,seeds:[734111,734222,734333]}),l=levelOf(s),worm=s.food.find(p=>p.kind==='earthworm')!,caterpillar=s.food.find(p=>p.kind==='caterpillar')!,beetle=s.beetles[0];
 const selected=[worm,caterpillar,beetle],occupied=new Set([s.mouse,...s.food.filter(p=>!selected.includes(p)),...s.beetles.filter(p=>p!==beetle)].map(key)),visible=visibleTiles(s),sites=reachableFoodCells(l).filter(p=>visible.has(key(p))&&!occupied.has(key(p)));
 expect(sites.length).toBeGreaterThanOrEqual(3);selected.forEach((p,i)=>Object.assign(p,sites[i]));await resume(page,s);
 for(const sprite of ['earthworm','caterpillar','hedgehog-beetle'])await expect.poll(()=>page.evaluate(k=>window.thicketArt[k]??0,sprite)).toBeGreaterThan(0);
 await expect(page.locator('#observations')).toContainText('earthworm');await expect(page.locator('#observations')).toContainText('caterpillar');await page.screenshot({path:info.outputPath('hedgehog-foods-320.png'),fullPage:true});
});
for(const input of ['pointer','Enter','Space','c']as const)test('Hedgehog '+input+' Curl blocks committed Fox, persists timers, prevents moving and exposes recovery',async({page},info)=>{
 await artProbe(page);await page.setViewportSize({width:320,height:568});const {state}=thicketScene('hedgehog');await resume(page,state);
 const button=page.getByRole('button',{name:/^Curl/});if(input==='pointer'){if(info.project.use.hasTouch)await button.tap();else await button.click();}else if(input==='c')await page.keyboard.press('c');else{await button.focus();await page.keyboard.press(input);}
 let expected=act(state,{type:'curl'}).state;expect(await saved(page)).toEqual(expected);expect(expected.status).toBe('playing');await expect(page.locator('#cover')).toHaveText('Curled');await expect(page.locator('#board')).toHaveAccessibleName(/Hedgehog.*Curled/);
 await expect.poll(()=>page.evaluate(()=>window.thicketArt.curled??0)).toBeGreaterThan(0);await expect(page.getByRole('button',{name:/^Move /})).toHaveCount(0);
 for(const key of ['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'])await page.keyboard.press(key);expect(await saved(page)).toEqual(expected);
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);expect(planSnakes(await saved(page))).toEqual(planSnakes(expected));
 if(input==='pointer'){await page.screenshot({path:info.outputPath('curled-320.png'),fullPage:true});expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);}
 for(let i=0;i<5;i++){await page.getByRole('button',{name:/^Wait/}).click();expected=act(expected,{type:'wait'}).state;expect(await saved(page)).toEqual(expected);expect(expected.status).toBe('playing');}
 expect(canCurl(expected)).toBe(false);await expect(page.getByRole('button',{name:'Uncurl 0/5',exact:true})).toBeEnabled();await expect(page.locator('#cover')).toHaveText('Curled');
});
for(const input of ['pointer','Enter','Space']as const)test('Badger '+input+' default Daze is immediate, optional filter is free, unroll/reload permits next-move capture exactly once',async({page},info)=>{
 await artProbe(page);await page.setViewportSize({width:320,height:568});const scene=thicketScene('badger'),{state,target,at}=scene;await resume(page,state);
 await page.keyboard.press('f');expect(await saved(page)).toEqual(state);await page.keyboard.press('Escape');expect(await saved(page)).toEqual(state);await expect(page.locator('.distract-target[data-id="'+target.id+'"]')).toBeVisible();
 const t=page.getByRole('button',{name:/^Daze hedgehog at/});if(input==='pointer'){if(info.project.use.hasTouch)await t.tap();else await t.click();}else{await t.focus();await page.keyboard.press(input);}
 let expected=act(state,{type:'daze',...target}).state;expect(await saved(page)).toEqual(expected);expect(expected.turn).toBe(state.turn);expect(expected.prey!.find(p=>p.id===target.id)?.curlUntil).toBeUndefined();
 await expect(page.locator('#hide')).toBeDisabled();await expect(page.locator('#observations')).toContainText('stunned; skips next turn');
 await expect(page.getByRole('button',{name:'Move east',exact:true})).toBeVisible();
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);expect(decodeSave(JSON.stringify(expected))).toEqual(expected);
 if(input==='pointer')await page.screenshot({path:info.outputPath('badger-daze-320.png'),fullPage:true});
 await page.keyboard.press('ArrowRight');expected=act(expected,toward(expected.mouse,at)).state;expect(await saved(page)).toEqual(expected);expect(expected.tally.hedgehog).toBe(1);expect(expected.prey!.some(p=>p.id===target.id)).toBe(false);
});
for(const blocked of [false,true])for(const role of ['competitor','predator']as const)test('Moose Charge '+role+' '+(blocked?'blocked':'free')+' pushes safely, saves next-turn stun and recovery, no food reward or role badges',async({page},info)=>{
 await artProbe(page);await page.setViewportSize({width:320,height:568});const {state,target,at,behind}=thicketScene('moose',role,blocked);await resume(page,state);
 await page.keyboard.press('f');expect(await saved(page)).toEqual(state);await page.keyboard.press('Escape');expect(await saved(page)).toEqual(state);
 const button=page.locator('.distract-target[data-id="'+target.id+'"]');if(role==='competitor'){if(info.project.use.hasTouch)await button.tap();else await button.click();}else{await button.focus();await page.keyboard.press('Enter');}const expected=act(state,{type:'charge',...target}).state;expect(await saved(page)).toEqual(expected);expect(expected.turn).toBe(state.turn+1);expect(expected.levelScore).toBe(state.levelScore);
 const a=role==='competitor'?expected.competitors![0]:expected.snakes[0];expect({x:a.x,y:a.y}).toEqual(blocked?at:behind);expect(expected.mouse).toEqual(blocked?state.mouse:at);expect(a.stunUntil).toBe(state.turn+2);expect(a.recoverUntil).toBe(state.turn+3);
 await expect(page.locator('#hide')).toBeDisabled();await expect(page.locator('#observations')).toContainText('stunned; skips next turn');await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);
 if(role==='competitor'){await expect(page.locator('#observations')).toContainText('competitor');await page.screenshot({path:info.outputPath('moose-'+(blocked?'blocked':'push')+'-320.png'),fullPage:true});}
 await page.getByRole('button',{name:/^Wait/}).click();const next=act(expected,{type:'wait'}).state;expect(await saved(page)).toEqual(next);
 const held=role==='competitor'?next.competitors![0]:next.snakes[0];expect({x:held.x,y:held.y}).toEqual({x:a.x,y:a.y});await expect(page.locator('#observations')).not.toContainText('stunned; skips next turn');
});
for(const species of ['hedgehog','badger','moose']as const)test(species+' supplied family homecoming and level progress survive reload without changing other animals',async({page},info)=>{
 await artProbe(page);const trip=prepareTrip({species,difficulty:1,baseSeed:734111,exclude:[]}),proof=certifyTrip(generatePlaytestTrip(species,1,trip.seeds),trip);expect(proof.status).toBe('survived');let won=newGame(species,trip);for(const a of proof.actions)won=act(won,a).state;expect(won.status).toBe('won');await resume(page,won);
 await expect(page.locator('#story-art')).toBeVisible();await expect.poll(()=>page.evaluate(k=>window.thicketFamily.filter(p=>p.sprite===k).length,species)).toBeGreaterThanOrEqual(4);
 const family=await page.evaluate(k=>window.thicketFamily.filter(p=>p.sprite===k).slice(-4),species);expect(family.map(p=>Math.sign(p.scale))).toEqual([1,1,1,-1]);
 const foods=species==='hedgehog'?['beetle','earthworm','caterpillar']as const:species==='badger'?['earthworm','beetle','berry','mouse','hedgehog']as const:['shoots','leaves','twigs']as const;
 for(const kind of foods){const total=won.completed.reduce((n,r)=>n+(r.food[kind]??0),0),name=kind==='berry'?'berries':kind==='mouse'?'mice':kind==='twigs'?'budding twigs':kind==='shoots'||kind==='leaves'?kind:kind+'s';await expect(page.locator('.food-receipt')).toContainText(total+' '+name);}
 await expect(page.locator('.food-receipt')).not.toContainText('seed piles');
 await page.screenshot({path:info.outputPath(species+'-family.png'),fullPage:true});await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(won);
 await page.locator('[data-action="new"]').click();await page.getByRole('button',{name:species[0].toUpperCase()+species.slice(1),exact:true}).click();await expect(page.getByRole('button',{name:'Level 2',exact:true})).toBeEnabled();await page.locator('[data-action="animals"]').click();await page.getByRole('button',{name:'Mouse',exact:true}).click();await expect(page.getByRole('button',{name:'Level 2, locked',exact:true})).toBeDisabled();
});
for(const species of ['badger','moose']as const)test(species+' targeted ability obeys concurrent-tab save protection',async({page})=>{
 const {state}=thicketScene(species);await resume(page,state);await page.evaluate(k=>dispatchEvent(new StorageEvent('storage',{key:k,newValue:'external'})),SAVE_KEY);await page.locator('#hide').click();expect(await saved(page)).toEqual(state);await expect(page.locator('#storage-warning-text')).toContainText('Another tab changed');
});
