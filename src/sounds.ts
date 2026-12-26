import type { Action, GameState } from './game/types';

/** One crunch per accepted food-pickup turn; never for retries, sightings or endings. */
export function collectedFood(before: GameState, after: GameState): boolean {
  return before !== after && before.status === 'playing' && after.status === 'playing'
    && before.levelIndex === after.levelIndex
    && (['berry', 'seed', 'beetle'] as const).some(kind => after.tally[kind] > before.tally[kind]);
}

/** Actual successful movement only: no walls, waiting, hiding, retries or fatal moves. */
export function tookStep(before: GameState, after: GameState, action: Action): boolean {
  return action.type === 'move' && before !== after && before.status === 'playing' && after.status !== 'caught'
    && before.levelIndex === after.levelIndex && (before.mouse.x !== after.mouse.x || before.mouse.y !== after.mouse.y);
}

/** Supplied WAV playback. One reusable element per clip avoids overlap and Web Audio startup. */
export class SoundClip {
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
