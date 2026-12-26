import type { GameState } from './game/types';

/** One crunch per accepted food-pickup turn; never for retries, sightings or endings. */
export function collectedFood(before: GameState, after: GameState): boolean {
  return before !== after && before.status === 'playing' && after.status === 'playing'
    && before.levelIndex === after.levelIndex
    && (['berry', 'seed', 'beetle'] as const).some(kind => after.tally[kind] > before.tally[kind]);
}

/** Only the supplied WAV. A single reusable element avoids overlap and Web Audio startup. */
export class CrunchSound {
  private clip: HTMLAudioElement | null = null;
  constructor(private url: string, private create: (url: string) => HTMLAudioElement = url => new Audio(url)) {}
  prepare(): void {
    try {
      if (!this.clip) { this.clip = this.create(this.url); this.clip.preload = 'auto'; this.clip.loop = false; }
    } catch { /* Audio is optional; gameplay must still work. */ }
  }
  play(): void {
    this.prepare();
    if (!this.clip) return;
    try {
      this.clip.pause(); this.clip.currentTime = 0;
      void this.clip.play().catch(() => { /* Browser policy/device failure must not interrupt a turn. */ });
    } catch { /* Unsupported media/seek. */ }
  }
  cancelPending(): void {
    if (this.clip && this.clip.readyState < 2) this.stop();
  }
  stop(): void {
    if (!this.clip) return;
    try { this.clip.pause(); this.clip.currentTime = 0; } catch { /* No metadata yet. */ }
  }
}
