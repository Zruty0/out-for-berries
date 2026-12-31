import type { Action, GameState } from './game/types';
import { FOOD_KINDS } from './game/engine';

/** One crunch per accepted food-pickup turn; never for retries, sightings or endings. */
export function collectedFood(before: GameState, after: GameState): boolean {
  return before !== after && before.status === 'playing' && after.status === 'playing'
    && before.levelIndex === after.levelIndex
    && FOOD_KINDS.some(kind => (after.tally[kind] ?? 0) > (before.tally[kind] ?? 0));
}

/** Actual successful movement only: no walls, waiting, hiding, retries or fatal moves. */
export function tookStep(before: GameState, after: GameState, action: Action): boolean {
  return (action.type === 'move' || action.type === 'fly' || action.type === 'pounce' || action.type === 'bound' || action.type === 'vault' || action.type === 'charge') && before !== after && before.status === 'playing' && after.status !== 'caught'
    && before.levelIndex === after.levelIndex && (before.mouse.x !== after.mouse.x || before.mouse.y !== after.mouse.y);
}

export type SoundCue = 'crunch' | 'footstep';
export function soundForAction(before: GameState, after: GameState, action: Action): SoundCue | null {
  return collectedFood(before, after) ? 'crunch' : tookStep(before, after, action) ? 'footstep' : null;
}

function browserContext(): AudioContext | null {
  const Constructor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return Constructor ? new Constructor({ latencyHint: 'interactive', sampleRate: 48000 }) : null;
}
async function loadWave(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Sound unavailable');
  return response.arrayBuffer();
}
async function decodeWave(bytes: ArrayBuffer): Promise<AudioBuffer> {
  const Constructor = window.OfflineAudioContext ?? (window as Window & { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  if (!Constructor) throw new Error('Audio decoding unavailable');
  // Offline decoding preloads samples without opening the speaker or requiring a gesture.
  return new Constructor(2, 1, 48000).decodeAudioData(bytes);
}

/** Predecoded supplied samples, one voice, immediate scheduling, and NO delayed-cue queue. */
export class GameSounds {
  readonly ready: Promise<void>;
  private buffers = new Map<SoundCue, AudioBuffer>();
  private context: AudioContext | null = null;
  private voice: AudioBufferSourceNode | null = null;
  constructor(
    base: string,
    private createContext: () => AudioContext | null = browserContext,
    load: (url: string) => Promise<ArrayBuffer> = loadWave,
    decode: (bytes: ArrayBuffer) => Promise<AudioBuffer> = decodeWave,
  ) {
    this.ready = Promise.all((['crunch', 'footstep'] as const).map(async cue => {
      try { this.buffers.set(cue, await decode(await load(base + 'audio/' + cue + '.wav'))); }
      catch { /* Missing/unsupported audio never blocks the game. */ }
    })).then(() => undefined);
  }
  /** Warm the output at pointer-down / key-down, before a move is accepted. Never plays a cue. */
  unlock(): void {
    try {
      if (!this.context) {
        this.context = this.createContext();
        const context = this.context;
        context?.addEventListener('statechange', () => { if (context.state !== 'running') this.stop(); });
      }
      const context = this.context;
      if (!context || context.state === 'closed' || context.state === 'running') return;
      // Touch-down may precede browser activation. Retry on touch-up/click even if an earlier resume is pending.
      void context.resume().catch(() => {});
    } catch { /* Unavailable device: stay silent, never hold up input. */ }
  }
  play(cue: SoundCue | null): boolean {
    if (!cue) return false;
    this.stop(); // A crunch replaces even a still-playing footstep from the preceding turn.
    const context = this.context, buffer = this.buffers.get(cue);
    // Drop cold/interrupted cues instead of making an old click sound later.
    if (!context || context.state !== 'running' || !buffer) return false;
    try {
      const voice = context.createBufferSource();
      this.voice = voice; voice.buffer = buffer; voice.connect(context.destination);
      voice.onended = () => { if (this.voice === voice) this.voice = null; voice.disconnect(); };
      voice.start(); // Now: no seek, media-element startup, promise, timer or scheduling offset.
      return true;
    } catch { this.stop(); return false; }
  }
  stop(): void {
    const voice = this.voice; this.voice = null;
    if (!voice) return;
    voice.onended = null;
    try { voice.stop(); } catch { /* Already ended. */ }
    try { voice.disconnect(); } catch { /* Already disconnected. */ }
  }
}
