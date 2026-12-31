import { expect,type Page } from '@playwright/test';
import { test } from './fixtures';
import { apexFoodScene,hiddenSnakeScene } from '../followup-scenes';
import { newGame,act,canMove,snakeSeesMouse } from '../../src/game/engine';
import { decodeSave,SAVE_KEY } from '../../src/game/storage';
import type { GameState } from '../../src/game/types';
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)!) as GameState,SAVE_KEY);
test('v15 Hungry Wolf skips the shared NPC phase, including apex rivals, without extra player movement',async({page})=>{
 const s=newGame('wolf',{version:15,difficulty:3,seeds:[835111,835222,835333]});
 expect(s.competitors!.length).toBeGreaterThan(0);expect(s.competitors!.every(p=>p.kind==='wolf'||p.kind==='bear')).toBe(true);
 await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(s)});
 await page.goto('./');await page.locator('[data-action="resume"]').click();await page.getByRole('button',{name:/^Wait/}).click();
 const first=act(s,{type:'wait'}).state;expect(await saved(page)).toEqual(first);await page.getByRole('button',{name:/^Wait/}).click();
 const second=act(first,{type:'wait'}).state;expect(await saved(page)).toEqual(second);expect(second.npcTurn).toBe(1);expect(second.hunger!.reserve).toBe(69);
 for(const field of ['prey','competitors','beetles','snakes'] as const)expect(second[field]).toEqual(first[field]);
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(second);
});
test('v15 Snake Hide breaks already-observed sight at distance three and survives reload',async({page},info)=>{
 const {state:s,name,hunter}=hiddenSnakeScene();expect(snakeSeesMouse(s,hunter)).toBe(false);expect(snakeSeesMouse({...s,hidden:false},hunter)).toBe(true);
 await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(s)});
 await page.goto('./');await page.locator('[data-action="resume"]').click();
 const observation=new RegExp(name+': cannot see you[^;]* at column '+(hunter.x+1)+', row '+(hunter.y+1));
 await expect(page.locator('#observations')).toContainText(observation);await expect(page.locator('#board')).toHaveAccessibleName(/Hidden/);
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(s);await expect(page.locator('#observations')).toContainText(observation);
 await page.screenshot({path:info.outputPath('snake-hidden-from-observed-predator.png'),fullPage:true});
});
for(const [species,climbed] of [['wolf',false],['bear',false],['bear',true]] as const)test(`v15 ${species} supplied ${species==='wolf'?'Fox':climbed?'climbed Squirrel':'grounded Squirrel'} prey matches real pointer pickup and saved nutrition`,async({page},info)=>{
 const {state:s,target}=apexFoodScene(species,climbed);expect(decodeSave(JSON.stringify(s))).toEqual(s);
 await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(s)});
 await page.goto('./');await page.locator('[data-action="resume"]').click();await expect(page.locator('#observations')).toContainText(species==='wolf'?'fox':'squirrel');
 await page.screenshot({path:info.outputPath(species+'-'+(climbed?'sheltered':'edible')+'-prey.png'),fullPage:true});
 const button=page.getByRole('button',{name:'Move east',exact:false});if(info.project.use.hasTouch)await button.tap();else await button.click();
 const expected=act(s,{type:'move',dx:1,dy:0}).state;expect(await saved(page)).toEqual(expected);expect(expected.prey!.some(p=>p.id===target)).toBe(climbed);
 expect(expected.tally[species==='wolf'?'fox':'squirrel']??0).toBe(climbed?0:1);if(climbed)expect(canMove(expected,1,0)).toBe(false);
 expect(decodeSave(JSON.stringify(expected))).toEqual(expected);await page.reload();await page.locator('[data-action="resume"]').click();expect(await saved(page)).toEqual(expected);
});
