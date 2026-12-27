import { test as base, expect } from '@playwright/test';

export const test = base.extend({
  context: async ({ context }, use) => {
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
