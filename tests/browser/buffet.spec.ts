import { expect } from '@playwright/test';
import { test } from './fixtures';
import { buffetScene } from '../buffet-scenes';
import { act,levelOf } from '../../src/game/engine';
import { generateFollowupTrip } from '../../src/game/followup-generator';
import { decodeSave,SAVE_KEY } from '../../src/game/storage';
import { NUTRITION } from '../../src/game/hunger';
test('Bear buffet v16 keeps food count and gathers a real forage cluster in one move with exact reload',async({page},info)=>{
 const {state,foods,dx,dy,direction}=buffetScene(),level=levelOf(state),old=generateFollowupTrip('bear',1,state.trip!.seeds)[0].level;
 expect(level.food.length+level.prey!.length).toBe(old.food.length+old.prey!.length);expect(level.food.length).toBeGreaterThan(old.food.length);
 await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:JSON.stringify(state)});
 await page.goto('./');await page.locator('[data-action="resume"]').click();
 await page.screenshot({path:info.outputPath('bear-buffet.png'),fullPage:true});
 const move=page.getByRole('button',{name:'Move '+direction,exact:true});if(info.project.use.hasTouch)await move.tap();else await move.click();
 const next=act(state,{type:'move',dx,dy}).state;expect(next.hunger!.reserve).toBe(75+foods.reduce((n,f)=>n+NUTRITION.bear[f.kind]!,0)-3);
 for(const food of foods)expect(next.food.some(p=>p.id===food.id)).toBe(false);
 expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(next);expect(decodeSave(JSON.stringify(next))).toEqual(next);
 await page.reload();await page.locator('[data-action="resume"]').click();expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),SAVE_KEY)).toEqual(next);
});
