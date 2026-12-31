import { DATA_PREFIX } from '../../src/game/progress-epoch';
import { PROFILE_KEY } from '../../src/game/unlocks';
import { allAnimalsProfile } from '../unlock-scenes';
import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { test, startNewTrip } from './fixtures';
import { createEngine, act, newGame, totalScore } from '../../src/game/engine';
import { decodeSave, SAVE_KEY, difficultyBestKey } from '../../src/game/storage';
import { completionStar, maximumScore, formatScore, starLabel, starGlyphs } from '../../src/game/awards';
import { directScoreCeiling } from '../../src/game/scoring';
import { prepareTrip } from '../../src/game/prepare-trip';
import { generateEncounterTrip as generateWoodlandTrip } from '../../src/game/encounter-generator';
import { certifyTrip } from '../../src/calibration/direct-viability';
import type { Action, GameState, Species } from '../../src/game/types';
const evidence = JSON.parse(readFileSync(new URL('../../calibration/training.json', import.meta.url), 'utf8')) as {
  maps: { species: Species; difficulty: number; seed: number; fullClearWitness: { actions: Action[] } }[];
};
const saved = (page: Page): Promise<GameState> => page.evaluate(k => JSON.parse(localStorage.getItem(k)!), SAVE_KEY);
async function seed(page: Page, state: GameState): Promise<void> {
  await page.addInitScript(({ key, raw }) => { if (!localStorage.getItem(key)) localStorage.setItem(key, raw); }, { key: SAVE_KEY, raw: JSON.stringify(state) });
}
async function credit(page: Page, species: Species, level: number): Promise<void> {
  await page.addInitScript(({key,initial,species,level})=>{const p=JSON.parse(localStorage.getItem(key)??initial);p.wins[species+':'+level]??={run:'fixture',star:'bronze',choice:null};localStorage.setItem(key,JSON.stringify(p));},{key:PROFILE_KEY,initial:JSON.stringify(allAnimalsProfile()),species,level});
}
function completed(species: Species, difficulty: number): GameState {
  // Restore historical v1 awards without pretending their old foraging scripts describe the new AI.
  const historical=createEngine(undefined,{historicalNpcSnakes:true});
  const maps = evidence.maps.filter(m => m.species === species && m.difficulty === difficulty);
  let s = newGame(species, { version: 1, difficulty, seeds: maps.map(m => m.seed) });
  for (let i = 0; i < 3; i++) {
    for (const action of maps[i].fullClearWitness.actions) s = historical.act(s, action).state;
    if (i < 2) s = act(s, { type: 'continue' }).state;
  }
  expect(s.status).toBe('won'); return s;
}
for (const species of ['mouse', 'snake'] as const) {
  test(species + ' level selection creates an ascending trip and reload/cancel preserve it', async ({ page }, info) => {
    await credit(page,species,4); // Explicit current-epoch completion: levels through five are selectable.
    await page.goto('./'); await page.getByRole('button', { name: 'New trail' }).click();
    await page.getByRole('button', { name: species === 'mouse' ? 'Mouse' : 'Snake', exact: true }).click();
    for (let d = 1; d <= 5; d++) await expect(page.locator('[data-level="' + d + '"]')).toBeEnabled();
    expect(await page.evaluate(k => localStorage.getItem(k), SAVE_KEY)).toBeNull();
    await expect(page.locator('[data-level="6"]')).toBeDisabled();
    await expect(page.locator('.level-choice')).not.toContainText(/fresh trails|Ready to go|Choose an icon|%|multiplier/i);
    await expect(page.locator('.choice-summary, .difficulty-summary')).toHaveCount(0);
    await page.setViewportSize({ width: 320, height: 568 });
    const go = (await page.locator('[data-level="5"]').boundingBox())!;
    expect(go.y + go.height).toBeLessThanOrEqual(568);
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath(species + '-level-selector.png'), fullPage: true });
    await page.locator('[data-level="5"]').click();
    await expect(page.locator('#board')).toBeVisible();
    const before = await saved(page);
    expect(before.trip?.version).toBe(17); expect(before.trip?.difficulty).toBe(5); expect(before.trip?.seeds).toHaveLength(3);
    expect(maximumScore(before)).toBeCloseTo(directScoreCeiling(species,5), 10);
    await expect(page.locator('#trail-number')).toHaveText('Level 5 · Trail 1 / 3');
    await expect(page.locator('#trail-name')).toHaveText('Woodland 5');
    await page.getByRole('button', { name: /^Wait/ }).click();
    const after = await saved(page); expect(after.turn).toBe(1);
    await page.reload(); await page.getByRole('button', { name: 'Continue trip' }).click();
    expect(await saved(page)).toEqual(after);
    await page.getByRole('button', { name: 'Out for Berries home' }).click();
    await page.getByRole('button', { name: 'New trail' }).click();
    await page.getByRole('button', { name: species === 'mouse' ? 'Mouse' : 'Snake', exact: true }).click();
    await page.locator('[data-level="2"]').click();
    await page.getByRole('button', { name: 'Keep this trip' }).click();
    expect(await saved(page)).toEqual(after);
  });

  for (const star of ['bronze', 'silver', 'gold'] as const) test(species + ' earns and retains a ' + star + ' completion star', async ({ page }, info) => {
    const state = completed(species, 2);
    // Past completed receipts represent valid lower-yield trails; the current ending is a real full clear.
    for (let i = 0; i < (star === 'bronze' ? 2 : star === 'silver' ? 1 : 0); i++) {
      state.completed[i].score = 0;
      state.completed[i].food = { berry: 0, seed: 0, beetle: 0, egg: 0, mouse: 0, lizard: 0 };
    }
    expect(decodeSave(JSON.stringify(state))).toEqual(state);
    expect(completionStar(state)).toBe(star);
    await seed(page, state); await page.goto('./');
    await page.getByRole('button', { name: 'View homecoming' }).click();
    const name = starLabel(star);
    await expect(page.getByRole('img', { name, exact: true })).toBeVisible();
    await expect(page.getByTestId('final-score')).toHaveText(formatScore(totalScore(state)));
    await expect(page.locator('.homecoming')).not.toContainText(/possible points|multiplier|Foraged points|Death penalties|%/i);
    await expect(page.locator('.score-breakdown, [data-testid="score-multiplier"], [data-testid="raw-score"]')).toHaveCount(0);
    await expect(page.locator('.completion-award > span')).toHaveText(starGlyphs(star));
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([]);
    if (star === 'gold') await page.screenshot({ path: info.outputPath(species + '-gold-homecoming.png'), fullPage: true });
    await page.reload(); await page.getByRole('button', { name: 'View homecoming' }).click();
    await expect(page.getByRole('img', { name, exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'New trail' }).click();
    await page.getByRole('button', { name: species === 'mouse' ? 'Mouse' : 'Snake', exact: true }).click();
    await expect(page.locator('[data-level="2"] .level-star')).toHaveClass(new RegExp(star));
    await expect(page.locator('[data-level="2"] .level-star')).toHaveText(starGlyphs(star));
    await page.setViewportSize({ width: 320, height: 568 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const stars = (await page.locator('[data-level="2"] .level-star').boundingBox())!;
    const button = (await page.locator('[data-level="2"]').boundingBox())!;
    expect(stars.width).toBeLessThanOrEqual(button.width - 4);
    await expect(page.locator('[data-level="1"] .level-star')).toHaveClass(/unearned/);
    expect(await page.evaluate(k => Number(localStorage.getItem(k)), difficultyBestKey(species, 2))).toBe(totalScore(state));
  });


  test(species + ' completes maps 2 3 4 through actual controls and unlocks only level 3', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'One real-input journey per animal; every engine covers selection, saves, awards and native workers.');
    const trip = prepareTrip({ species, difficulty:2, baseSeed:90261227, exclude:[] });
    const maps = generateWoodlandTrip(species,2,trip.seeds), proof = certifyTrip(maps,trip);
    expect(proof.status).toBe('survived');
    await credit(page,species,1);
    await page.addInitScript(seeds => {
      window.Worker = class {
        onmessage: ((e:{data:unknown})=>void)|null=null; onerror=null;
        postMessage(){ queueMicrotask(()=>this.onmessage?.({data:{type:'ready',seeds}})); } terminate(){}
      } as unknown as typeof Worker;
    },trip.seeds);
    await page.goto('./'); await startNewTrip(page,species === 'mouse' ? 'Mouse' : 'Snake');
    let expected = newGame(species,trip);
    for (const action of proof.actions) {
      if (action.type === 'continue') {
        await expect(page.getByRole('heading',{name:'A little closer.'})).toBeVisible();
        await expect(page.getByRole('img',{name:/stars?$/})).toHaveCount(0);
        expect(await page.evaluate(k=>localStorage.getItem(k),DATA_PREFIX+'best:'+species+':d2:v1:star')).toBeNull();
        await page.getByRole('button',{name:'On to the next trail'}).click();
      } else if (action.type === 'move') await page.keyboard.press(action.dy < 0 ? 'ArrowUp' : action.dy > 0 ? 'ArrowDown' : action.dx < 0 ? 'ArrowLeft' : 'ArrowRight');
      else throw Error('Escape proof should only walk and continue');
      expected = act(expected,action).state;
      if (action.type === 'continue') {
        await expect(page.locator('#trail-name')).toHaveText('Woodland '+(2+expected.levelIndex));
        await expect(page.locator('#score')).toHaveText(formatScore(totalScore(expected)));
      }
    }
    await expect(page.getByRole('heading',{name:'Home, at last.'})).toBeVisible();
    expect(await saved(page)).toEqual(expected);
    await expect(page.getByTestId('final-score')).toHaveText(formatScore(totalScore(expected)));
    await page.getByRole('button',{name:'New trail'}).click();
    await page.getByRole('button',{name:species === 'mouse' ? 'Mouse' : 'Snake',exact:true}).click();
    await expect(page.locator('[data-level="2"] .level-star')).toHaveText(starGlyphs(completionStar(expected)));
    await expect(page.locator('[data-level="3"]')).toBeEnabled();
    await expect(page.locator('[data-level="3"]')).toHaveAccessibleName('Level 3');
    await expect(page.locator('[data-level="4"]')).toBeDisabled();
    await page.locator('[data-action="animals"]').click();await page.getByRole('button',{name:species === 'mouse' ? 'Snake' : 'Mouse',exact:true}).click();
    await expect(page.locator('[data-level="1"]')).toBeEnabled();
    await expect(page.locator('[data-level="2"]')).toBeDisabled();
  });
}
test('each explicitly unlocked animal starts at level one and cannot activate locked levels', async ({page})=>{
  await page.goto('./'); await page.getByRole('button',{name:'New trail'}).click();
  await expect(page.locator('[data-level="1"]')).toHaveCount(0);
  for(const name of ['Mouse','Snake','Squirrel','Fox','Owl']) {
    await page.getByRole('button',{name,exact:true}).click();
    await expect(page.locator('[data-level="1"]')).toBeEnabled();
    await expect(page.locator('[data-level="2"]')).toBeDisabled();
    await expect(page.locator('[data-level="2"]')).toHaveAccessibleName('Level 2, locked');
    await page.locator('[data-action="animals"]').click();
  }
});
test('many earned levels stay reachable without overflowing the small-screen chooser',async({page})=>{
  await credit(page,'mouse',97); await page.goto('./'); await page.getByRole('button',{name:'New trail'}).click();
  await page.getByRole('button',{name:'Mouse',exact:true}).click();
  await page.setViewportSize({width:320,height:568});
  await expect(page.locator('[data-level="98"]')).toBeEnabled();
  await page.locator('[data-level="98"]').evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  await expect.poll(async()=>{const b=(await page.locator('[data-level="98"]').boundingBox())!;return b.y+b.height;}).toBeLessThanOrEqual(568);
  await page.locator('[data-level="1"]').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-level="1"]')).toBeEnabled();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()).violations).toEqual([]);
});
test('pending generation can fail or be cancelled without replacing a saved trip', async ({ page }) => {
  const old = newGame(); await seed(page,old);
  await page.addInitScript(() => {
    window.Worker = class {
      onmessage: ((e: { data: unknown }) => void) | null = null; onerror = null;
      postMessage() { queueMicrotask(() => this.onmessage?.({ data: { type: 'error', message: 'Test generation unavailable' } })); } terminate() {}
    } as unknown as typeof Worker;
  });
  await page.goto('./'); await startNewTrip(page);
  await page.getByRole('button', { name: 'Start fresh', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Finding fresh trails…' })).toBeVisible();
  await expect(page.locator('#generation-status')).toHaveText('Test generation unavailable');
  expect(await saved(page)).toEqual(old);
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  expect(await saved(page)).toEqual(old);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.locator('.level-choice')).toBeVisible();await page.locator('[data-action="animals"]').click();
  await expect(page.getByRole('heading', { name: 'Choose your animal' })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Continue trip' }).click();
  expect(await saved(page)).toEqual(old);
});
test('fresh trips never reuse consumed seeds across starts and reloads', async ({ page }) => {
  await page.addInitScript(() => {
    let next = 123456789;
    window.Worker = class {
      onmessage: ((e: { data: unknown }) => void) | null = null; onerror = null; stopped = false;
      postMessage(request:{exclude:number[]}) {
        const seeds:number[]=[]; while(seeds.length<3) { const seed=next++; if(!request.exclude.includes(seed)) seeds.push(seed); }
        queueMicrotask(() => { if (!this.stopped) this.onmessage?.({ data: { type: 'ready', seeds } }); });
      }
      terminate() { this.stopped = true; }
    } as unknown as typeof Worker;
  });
  await page.goto('./'); await startNewTrip(page);
  const first = await saved(page);
  await page.getByRole('button', { name: 'Out for Berries home' }).click();
  await startNewTrip(page); await page.getByRole('button', { name: 'Start fresh', exact: true }).click();
  await expect(page.locator('#board')).toBeVisible();
  const second = await saved(page);
  expect(second.trip!.seeds.some(s => first.trip!.seeds.includes(s))).toBe(false);
  await page.reload(); await page.getByRole('button', { name: 'Continue trip' }).click();
  expect(await saved(page)).toEqual(second);
  await page.getByRole('button',{name:'Out for Berries home'}).click();
  await startNewTrip(page); await page.getByRole('button',{name:'Start fresh',exact:true}).click();
  await expect(page.locator('#board')).toBeVisible();
  const third=await saved(page);
  expect(third.trip!.seeds.some(s=>[...first.trip!.seeds,...second.trip!.seeds].includes(s))).toBe(false);
});
test('the shipped direct worker prepares a high-level trip without blocking the page', async ({ page }) => {
  test.setTimeout(90000); await page.goto('./');
  const workerEvent=page.waitForEvent('worker'); await startNewTrip(page);
  const url=(await workerEvent).url();
  expect(url).toContain('direct.worker');
  await page.getByRole('button',{name:'Out for Berries home'}).click();
  const result=await page.evaluate(async url=>new Promise<{seeds:number[];ticks:number}>((resolve,reject)=>{
    const worker=new Worker(url,{type:'module'}); let ticks=0;
    const timer=setInterval(()=>ticks++,10);
    const timeout=setTimeout(()=>{stop();reject(Error('Worker budget exceeded'));},45000);
    const stop=()=>{worker.terminate();clearInterval(timer);clearTimeout(timeout);};
    worker.onerror=()=>{stop();reject(Error('Worker failed'));};
    worker.onmessage=({data})=>{
      if(data.type==='ready'){stop();resolve({seeds:data.seeds,ticks});}
      if(data.type==='error'){stop();reject(Error(data.message));}
    };
    worker.postMessage({species:'mouse',difficulty:98,baseSeed:20261227,exclude:[]});
  }),url);
  expect(result.seeds).toHaveLength(3); expect(result.ticks).toBeGreaterThan(0);
  await expect(page.getByRole('heading',{name:'Out for Berries'})).toBeVisible();
});
test('another tab cannot be overwritten by a late generation result', async ({ page, context }) => {
  const old = newGame(); await seed(page, old);
  await page.addInitScript(() => {
    window.Worker = class {
      onmessage: ((event: { data: unknown }) => void) | null = null; onerror = null;
      postMessage() {
        (window as unknown as { lateTrail: () => void }).lateTrail = () => this.onmessage?.({ data: { type: 'ready', seeds: [101,102,103] } });
      }
      terminate() {}
    } as unknown as typeof Worker;
  });
  await page.goto('./'); await startNewTrip(page);
  await page.getByRole('button', { name: 'Start fresh', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Finding fresh trails…' })).toBeVisible();
  expect(await saved(page)).toEqual(old);
  const other = await context.newPage(); await other.goto('./');
  const replacement = newGame('snake');
  await other.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key: SAVE_KEY, raw: JSON.stringify(replacement) });
  await expect(page.locator('.storage-warning')).toContainText('Play is paused');
  await page.evaluate(() => (window as unknown as { lateTrail: () => void }).lateTrail());
  expect(await saved(page)).toEqual(replacement);
  await page.getByRole('button', { name: 'Reload saved trip' }).click();
  await page.getByRole('button', { name: 'Continue trip' }).click();
  await expect(page.locator('#pounce')).toBeVisible(); await other.close();
});
