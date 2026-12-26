import { key, visibleTiles } from './game/engine';
import type { Action, GameState } from './game/types';

export type SoundCue = 'step' | 'berry' | 'seed' | 'beetle' | 'snake-spotted' | 'win' | 'loss';
export const CUE_SECONDS: Record<SoundCue, number> = {
  step: .045, berry: .27, seed: .24, beetle: .32, 'snake-spotted': .42, win: 1.35, loss: .85,
};

/** Edge-triggered from accepted game transitions, never renders, zoom or enemy alert flags. */
export function transitionSounds(before: GameState, after: GameState, action: Action): SoundCue[] {
  if (before === after) return [];
  if (after.status === 'caught') return before.status !== 'caught' ? ['loss'] : [];
  if (after.status === 'won') return before.status !== 'won' ? ['win'] : [];
  const cues: SoundCue[] = [];
  const sameAttempt = before.levelIndex === after.levelIndex && before.status === 'playing';
  if (sameAttempt && action.type === 'move' && (before.mouse.x !== after.mouse.x || before.mouse.y !== after.mouse.y)) cues.push('step');
  if (sameAttempt) {
    for (const kind of ['berry', 'seed', 'beetle'] as const) if (after.tally[kind] > before.tally[kind]) cues.push(kind);
  }
  if (after.status === 'playing') {
    const previousSight = visibleTiles(before);
    const previous = new Set(sameAttempt ? before.snakes.filter(s => previousSight.has(key(s))).map(s => s.id) : []);
    const sight = visibleTiles(after);
    if (after.snakes.some(s => sight.has(key(s)) && !previous.has(s.id))) cues.push('snake-spotted');
  }
  return cues;
}

/** Original non-musical Foley: filtered noise and impacts, no tunes, samples or oscillators. */
export function synthesizeCue(cue: SoundCue, sampleRate: number): Float32Array {
  if (!Number.isFinite(sampleRate) || sampleRate < 8000 || sampleRate > 192000) throw new Error('Unsupported sample rate');
  const out = new Float32Array(Math.ceil(CUE_SECONDS[cue] * sampleRate));
  let seed = 173 + Object.keys(CUE_SECONDS).indexOf(cue) * 1013;
  const noise = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2147483648 - 1; };
  const burst = (start: number, duration: number, volume: number, low: number, high: number, attack = .003, decay = 1.8, endHigh = high) => {
    let lp = 0, dc = 0;
    const begin = Math.floor(start * sampleRate), count = Math.ceil(duration * sampleRate);
    const highpass = 1 - Math.exp(-2 * Math.PI * low / sampleRate);
    for (let i = 0; i < count && begin + i < out.length; i++) {
      const t = i / sampleRate, progress = i / count;
      const cutoff = Math.min(sampleRate * .45, high + (endHigh - high) * progress);
      lp += (1 - Math.exp(-2 * Math.PI * cutoff / sampleRate)) * (noise() - lp);
      dc += highpass * (lp - dc);
      const envelope = Math.min(1, t / attack) * Math.pow(1 - progress, decay);
      out[begin + i] += (lp - dc) * envelope * volume;
    }
  };
  switch (cue) {
    case 'step': // a very quiet, soft paw tap
      burst(0, .038, .10, 120, 1300, .002, 3);
      break;
    case 'berry': // moist squish with a small skin pop
      burst(0, .12, .8, 90, 1000, .008, 1.4, 420);
      burst(.065, .055, .34, 650, 4700, .002, 2.5);
      burst(.15, .10, .53, 100, 750, .006, 2);
      break;
    case 'seed': // several tiny dry crunches
      for (const t of [0, .035, .082, .14, .19]) burst(t, .035, .40, 1300, 7600, .0015, 2.3);
      break;
    case 'beetle': // heavier brittle shell crack, then chewing
      burst(0, .065, .85, 450, 7800, .001, 2.7);
      burst(.08, .09, .64, 250, 4300, .002, 2);
      burst(.20, .095, .48, 350, 2900, .004, 2.2);
      break;
    case 'snake-spotted': // quick alarming intake/rustle and a dry hiss
      burst(0, .065, .7, 800, 6200, .002, 2.2);
      burst(.045, .34, .62, 2200, 8600, .045, 1.7, 3500);
      break;
    case 'win': // a broad celebratory woodland whoosh and delighted rustly chatter, not a fanfare
      burst(0, .95, 1.2, 240, 900, .24, .9, 6800);
      burst(.62, .65, .48, 1600, 8800, .035, 1.4, 3800);
      for (const t of [.20, .36, .59, .83]) burst(t, .09, .7, 600, 5200, .004, 2);
      break;
    case 'loss': // abrupt thump and a collapsing gust, no melodic sting
      burst(0, .20, 2.1, 35, 200, .002, 1.4, 90);
      burst(0, .07, .7, 900, 5000, .001, 2.7);
      burst(.04, .76, 1.1, 90, 4600, .018, 1.3, 220);
      break;
  }
  // Headroom for overlaps; remove any residual DC and end smoothly at silence.
  let mean = 0; for (const sample of out) mean += sample; mean /= out.length;
  for (let i = 0; i < out.length; i++) {
    const fade = Math.min(1, i / (sampleRate * .001), (out.length - 1 - i) / (sampleRate * .004));
    out[i] = Math.max(-.85, Math.min(.85, out[i] - mean)) * Math.max(0, fade);
  }
  return out;
}
