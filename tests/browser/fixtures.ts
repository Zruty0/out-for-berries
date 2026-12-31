import { test as base, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { newGame } from '../../src/game/engine';
import { PROFILE_KEY } from '../../src/game/unlocks';
import { allAnimalsProfile } from '../unlock-scenes';
import { SAVE_KEY } from '../../src/game/storage';

// Mechanics fixtures retain authored geometry in the NEW progress epoch; public old progress is wiped.
// generated-trips.spec.ts and unlocks.spec.ts cover actual new-game generation/access separately.
export async function resumeLegacyTrip(page: Page, animal: 'Mouse' | 'Snake' = 'Mouse'): Promise<void> {
  await page.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key: SAVE_KEY, raw: JSON.stringify(newGame(animal === 'Snake' ? 'snake' : 'mouse')) });
  await page.reload();
  await page.getByRole('button', { name: 'Continue game' }).click();
}

export async function previewNewGame(page: Page, animal: 'Mouse' | 'Snake' | 'Squirrel' | 'Fox' | 'Owl' | 'Rabbit' = 'Mouse'): Promise<void> {
  const press = async (selector: ReturnType<Page['getByRole']>) => {
    if (test.info().project.use.hasTouch) await selector.tap(); else await selector.click();
  };
  await press(page.getByRole('button', { name: 'New game', exact: false }));
  await expect(page.locator('.animal-chart')).toBeVisible();
  await press(page.getByRole('button', { name: animal, exact: true }).locator('canvas'));
  await press(page.locator('.difficulty-picker button:not([disabled])').last());
  await expect(page.locator('.game-preview')).toBeVisible();
}
export async function startNewTrip(page:Page,animal:Parameters<typeof previewNewGame>[1]='Mouse'):Promise<void>{
  await previewNewGame(page,animal);const start=page.locator('[data-action="start-game"]');await expect(start).toBeEnabled();
  if(test.info().project.use.hasTouch)await start.tap();else await start.click();await expect(page.locator('#board')).toBeVisible();
}


export const test = base.extend<{allAnimals:boolean}>({
  allAnimals:[true,{option:true}],
  context: async ({ context,allAnimals }, use) => {
    // Existing mechanics suites isolate their subject with an explicit all-animal profile.
    // Unlock/reset acceptance uses allAnimals:false and tests the genuine Mouse-only start.
    if(allAnimals)await context.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:PROFILE_KEY,raw:JSON.stringify(allAnimalsProfile())});
    // Test-only output mute, installed before application code in EVERY tab/frame.
    // Keep native decoding, context startup and source scheduling real, but never send audible samples to Pete's speakers.
    await context.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () { this.muted = true; this.volume = 0; return play.call(this); };
      if (typeof AudioNode === 'undefined' || typeof AudioDestinationNode === 'undefined') return;
      const connect = AudioNode.prototype.connect;
      const outputs = new WeakMap<AudioDestinationNode, GainNode>();
      AudioNode.prototype.connect = function (...args: unknown[]): AudioNode {
        const destination = args[0];
        if (destination instanceof AudioDestinationNode) {
          let silent = outputs.get(destination);
          if (!silent) {
            silent = this.context.createGain(); silent.gain.value = 0;
            Reflect.apply(connect, silent, [destination]); outputs.set(destination, silent);
          }
          Reflect.apply(connect, this, [silent, ...args.slice(1)]);
          return destination;
        }
        return Reflect.apply(connect, this, args) as AudioNode;
      };
    });
    await use(context);
  },
  page: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await use(page);
    expect(errors, 'No uncaught errors or failed asset requests').toEqual([]);
  },
});
