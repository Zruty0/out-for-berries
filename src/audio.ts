import { synthesizeCue } from './sound-cues';
import type { SoundCue } from './sound-cues';
import type { Store } from './game/storage';

export const SOUND_KEY = 'out-for-berries:sound:v1';
const MAX_VOICES = 12;
function browserContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Constructor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return Constructor ? new Constructor({ latencyHint: 'interactive' }) : null;
}
/** Optional, bounded, gesture-unlocked audio. No game state depends on successful playback. */
export class SoundEffects {
  muted = false;
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<SoundCue, AudioBuffer>();
  private voices = new Set<AudioBufferSourceNode>();
  private unavailable = false;
  private resuming: Promise<boolean> | null = null;
  private epoch = 0;
  private request = 0;
  private pending: (() => void) | null = null;
  private awaitingResume = false;
  constructor(private storage: Pick<Store, 'getItem' | 'setItem'>, private factory: () => AudioContext | null = browserContext) {
    try { this.muted = storage.getItem(SOUND_KEY) === 'muted'; } catch { /* In-memory preference still works. */ }
  }
  private ensureContext(): AudioContext | null {
    if (this.muted || this.unavailable) return null;
    if (this.context) return this.context;
    try {
      this.context = this.factory();
      if (!this.context) { this.unavailable = true; return null; }
      this.master = this.context.createGain(); this.master.gain.value = .38;
      this.master.connect(this.context.destination);
      return this.context;
    } catch { this.unavailable = true; return null; }
  }
  /** Call directly inside a user gesture, including Safari's resume/interruption path. */
  unlock(): Promise<boolean> {
    const context = this.ensureContext();
    if (!context || context.state === 'closed') return Promise.resolve(false);
    if (context.state === 'running') return Promise.resolve(true);
    if (this.resuming) return this.resuming;
    try {
      this.resuming = context.resume().then(() => context.state === 'running', () => false).finally(() => { this.resuming = null; });
      return this.resuming;
    } catch { return Promise.resolve(false); }
  }
  setMuted(muted: boolean): void {
    this.muted = muted;
    try { this.storage.setItem(SOUND_KEY, muted ? 'muted' : 'on'); } catch { /* Preference persistence is optional. */ }
    if (this.master) this.master.gain.value = muted ? 0 : .38;
    if (muted) this.stop();
    else void this.unlock();
  }
  stop(): void {
    this.epoch++; this.request++; this.pending = null;
    for (const voice of [...this.voices]) {
      try { voice.stop(); } catch { /* Already ended. */ }
      try { voice.disconnect(); } catch { /* Already disconnected. */ }
    }
    this.voices.clear();
  }
  play(cues: readonly SoundCue[]): void {
    if (cues.includes('win') || cues.includes('loss')) this.stop();
    const ticket = ++this.request;
    this.pending = null; // Even a silent accepted turn invalidates the preceding turn's queued cue.
    if (!cues.length || this.muted) return;
    const context = this.ensureContext();
    if (!context || context.state === 'closed') return;
    const epoch = this.epoch;
    const schedule = () => {
      if (this.muted || epoch !== this.epoch || ticket !== this.request || context.state !== 'running') return;
      try {
        cues.forEach((cue, index) => {
          if (this.voices.size >= MAX_VOICES) {
            const oldest = this.voices.values().next().value!;
            oldest.stop(); oldest.disconnect(); this.voices.delete(oldest);
          }
          let buffer = this.buffers.get(cue);
          if (!buffer) {
            const samples = synthesizeCue(cue, context.sampleRate);
            buffer = context.createBuffer(1, samples.length, context.sampleRate);
            buffer.getChannelData(0).set(samples); this.buffers.set(cue, buffer);
          }
          const voice = context.createBufferSource();
          voice.buffer = buffer; voice.connect(this.master!);
          voice.onended = () => { voice.disconnect(); this.voices.delete(voice); };
          this.voices.add(voice); voice.start(context.currentTime + .005 + index * .055);
        });
      } catch { this.stop(); /* Audio failures must never interrupt a turn or an ending. */ }
    };
    if (context.state === 'running') schedule();
    else {
      // Native device startup can take seconds. Keep only the still-current turn, not a timed backlog.
      this.pending = schedule;
      if (this.awaitingResume) return;
      this.awaitingResume = true;
      void this.unlock().then(ready => {
        this.awaitingResume = false;
        const pending = this.pending; this.pending = null;
        if (ready) pending?.();
      });
    }
  }
}
