import {expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import {test} from './fixtures';
import {competitorScene,permanentPredatorScene} from '../competitor-scenes';
import {act,newGame,levelOf,planCompetitors,key} from '../../src/game/engine';
import {decodeSave,SAVE_KEY} from '../../src/game/storage';
import type {GameState,Species} from '../../src/game/types';
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!) as GameState,SAVE_KEY);
async function resume(page:Page,s:GameState){
 expect(decodeSave(JSON.stringify(s))).toEqual(s);
 await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(s)});
 await page.goto('./');await page.locator('[data-action="resume"]').click();
}
declare global{interface Window{competitorArt:{sprites:string[];marks:string[]}}}
async function probe(page:Page){await page.addInitScript(()=>{
 window.competitorArt={sprites:[],marks:[]};const p=CanvasRenderingContext2D.prototype,draw=p.drawImage,set=p.setTransform,text=p.fillText;
 p.setTransform=function(...args:unknown[]){if(this.canvas.id==='board')window.competitorArt={sprites:[],marks:[]};Reflect.apply(set,this,args);};
 p.drawImage=function(...args:unknown[]){const s=args[0];if(this.canvas.id==='board'&&s instanceof HTMLCanvasElement&&s.dataset.sprite)window.competitorArt.sprites.push(s.dataset.sprite);Reflect.apply(draw,this,args);};
 p.fillText=function(...args:unknown[]){if(this.canvas.id==='board'&&['!','?'].includes(String(args[0])))window.competitorArt.marks.push(String(args[0]));Reflect.apply(text,this,args);};
});}
test('competitor supplied art, normal intent, no awareness badge, blocked touch/keyboard and 320px layout',async({page},info)=>{
 await probe(page);await page.setViewportSize({width:320,height:568});const s=competitorScene();await resume(page,s);
 await expect(page.locator('#observations')).toContainText('raccoon competitor');
 await expect(page.getByRole('button',{name:'Move east',exact:true})).toHaveCount(0);
 await page.keyboard.press('ArrowRight');expect(await saved(page)).toEqual(s);
 await expect.poll(()=>page.evaluate(()=>window.competitorArt.sprites.includes('raccoon'))).toBe(true);
 expect(await page.evaluate(()=>window.competitorArt.marks)).toEqual([]);
 const label=await page.locator('#observations').textContent();expect(label).not.toMatch(/competitor[^;]*sees you/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:info.outputPath('competitor-320.png'),fullPage:true});
});
for(const input of ['pointer','keyboard']as const)test('competitor Distract '+input+' saves its role and deterministic override without a world turn',async({page},info)=>{
 const s=competitorScene(),c=s.competitors![0],before=planCompetitors(s);await resume(page,s);
 await page.getByRole('button',{name:/^Distract/}).click();const target=page.locator('.distract-target[data-actor="competitor"]');await expect(target).toBeVisible();
 if(input==='keyboard'){await target.focus();await page.keyboard.press('Enter');}else if(info.project.use.hasTouch)await target.tap();else await target.click();
 const expected=act(s,{type:'distract',actor:'competitor',id:c.id}).state;expect(await saved(page)).toEqual(expected);expect(expected.turn).toBe(0);expect(planCompetitors(expected)[0].to).not.toEqual(before[0].to);
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);
 await page.getByRole('button',{name:/^Wait/}).click();expect(await saved(page)).toEqual(act(expected,{type:'wait'}).state);
});
test('competitor meal is silent and unrewarded; original food returns after three accepted turns and reload',async({page},info)=>{
 const s=competitorScene();await resume(page,s);await page.getByRole('button',{name:/^Wait/}).click();let expected=act(s,{type:'wait'}).state;
 expect(await saved(page)).toEqual(expected);expect(expected.foodReturns).toHaveLength(1);expect(expected.levelScore).toBe(s.levelScore);expect(expected.food).toEqual([]);
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);
 for(let i=0;i<3;i++){await page.getByRole('button',{name:/^Wait/}).click();expected=act(expected,{type:'wait'}).state;expect(await saved(page)).toEqual(expected);}
 expect(expected.foodReturns).toBeUndefined();expect(expected.food.map(p=>p.id)).toEqual(s.food.map(p=>p.id));expect(expected.levelScore).toBe(s.levelScore);
 await page.screenshot({path:info.outputPath('competitor-food-return.png'),fullPage:true});
});
test('Rabbit Wolf eats Fox permanently, saves its removed-predator ledger and retry restores the original population',async({page})=>{
 const {before,after}=permanentPredatorScene();await resume(page,before);await page.getByRole('button',{name:/^Wait/}).click();expect(await saved(page)).toEqual(after);
 expect(after.removedPredators).toHaveLength(1);expect(after.levelScore).toBe(before.levelScore);expect(after.foodReturns).toBeUndefined();
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(after);
 const caught={...after,status:'caught' as const};await page.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:JSON.stringify(caught)});
 await page.reload();await page.locator('[data-action="resume"]').click();await page.getByRole('button',{name:/Retry map/}).click();
 const retry=await saved(page);expect(retry).toEqual(act(caught,{type:'retry'}).state);expect(retry.snakes).toHaveLength(levelOf(before).snakes.length);expect(retry.removedPredators).toBeUndefined();
});
for(const species of ['mouse','snake','squirrel','rabbit','fox','owl','raccoon','deer','bobcat']as Species[])test(species+' native worker uses v11, only map difficulty 1 is peaceful and reload/retry keep species draws',async({page})=>{
 await page.goto('./');await page.getByRole('button',{name:'New game',exact:false}).click();await page.getByRole('button',{name:species[0].toUpperCase()+species.slice(1),exact:true}).click();await page.locator('[data-level="1"]').click();await page.locator('[data-action="start-game"]').click();await expect(page.locator('#board')).toBeVisible();
 const s=await saved(page);expect(s.trip!.version).toBe(17);expect(s.snakes).toHaveLength(0);expect(s.competitors).toEqual([]);expect(decodeSave(JSON.stringify(s))).toEqual(s);
 const maps=[0,1,2].map(levelIndex=>levelOf({...s,levelIndex}));expect(maps.map(l=>l.snakes.length)).toEqual([0,1,1]);expect(maps.map(l=>l.competitors!.length)).toEqual([0,0,1]);
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(s);
 const fresh=newGame(species,s.trip);expect(fresh.snakes).toEqual(s.snakes);expect(fresh.competitors).toEqual(s.competitors);
 expect(maps.map(l=>l.competitors!.map(p=>[p.id,p.kind,key(p)]))).toEqual([0,1,2].map(levelIndex=>levelOf({...fresh,levelIndex}).competitors!.map(p=>[p.id,p.kind,key(p)])));
});
