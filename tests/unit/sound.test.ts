import { describe, expect, it, vi } from 'vitest';
import { CUE_SECONDS, synthesizeCue, transitionSounds } from '../../src/sound-cues';
import type { SoundCue } from '../../src/sound-cues';
import { act, newGame } from '../../src/game/engine';
import { SoundEffects, SOUND_KEY } from '../../src/audio';

describe('sound transition semantics', () => {
  it('only accepted steps tap; blocked moves, waiting, hide and redraws do not', () => {
    const s = newGame();
    const blocked = act(s, { type: 'move', dx: 0, dy: 1 }).state;
    expect(transitionSounds(s, blocked, { type: 'move', dx: 0, dy: 1 })).toEqual([]);
    const moved = act(s, { type: 'move', dx: 0, dy: -1 }).state;
    expect(transitionSounds(s, moved, { type: 'move', dx: 0, dy: -1 })).toEqual(['step']);
    expect(transitionSounds(moved, act(moved, { type: 'hide' }).state, { type: 'hide' })).toEqual([]);
    expect(transitionSounds(s, act(s, { type: 'wait' }).state, { type: 'wait' })).toEqual([]);
  });
  it.each(['berry', 'seed', 'beetle'] as const)('uses the %s munch only for a new pickup', kind => {
    const s = newGame(), after = structuredClone(s); after.tally[kind]++; after.turn++;
    expect(transitionSounds(s, after, { type: 'wait' })).toEqual([kind]);
    expect(transitionSounds(after, structuredClone(after), { type: 'wait' })).toEqual([]);
  });
  it('warns when the mouse first sees a snake, not when the snake first sees the mouse', () => {
    const before = newGame(); before.mouse = { x: 4, y: 4 };
    before.snakes[0].alert = true; // predator can already see further than the mouse
    const after = structuredClone(before); after.mouse = { x: 5, y: 4 };
    expect(transitionSounds(before, after, { type: 'move', dx: 1, dy: 0 })).toEqual(['step', 'snake-spotted']);
    const stillVisible = structuredClone(after); stillVisible.snakes[0].alert = false;
    expect(transitionSounds(after, stillVisible, { type: 'wait' })).toEqual([]);
    // Losing sight for a turn and seeing it again retriggers, even though explored terrain is remembered.
    expect(transitionSounds(before, after, { type: 'wait' })).toEqual(['snake-spotted']);
  });
  it('one warning covers simultaneous new snakes, and camera redraws cannot trigger it', () => {
    const before = newGame(); before.mouse = { x: 4, y: 4 };
    const after = structuredClone(before); after.mouse = { x: 5, y: 4 };
    after.snakes.push({ ...after.snakes[0], id: 'second', x: 8, y: 5 });
    expect(transitionSounds(before, after, { type: 'wait' })).toEqual(['snake-spotted']);
    expect(transitionSounds(after, after, { type: 'wait' })).toEqual([]);
  });
  it('terminal effects have priority and do not replay on reload/resume', () => {
    const before = newGame(), won = structuredClone(before), lost = structuredClone(before);
    won.status = 'won'; lost.status = 'caught';
    expect(transitionSounds(before, won, { type: 'move', dx: 0, dy: -1 })).toEqual(['win']);
    expect(transitionSounds(before, lost, { type: 'move', dx: 1, dy: 0 })).toEqual(['loss']);
    expect(transitionSounds(won, structuredClone(won), { type: 'wait' })).toEqual([]);
    expect(transitionSounds(lost, structuredClone(lost), { type: 'wait' })).toEqual([]);
  });
  it('retries and next-level entries cannot replay the previous food haul', () => {
    const before = newGame(); before.status = 'caught'; before.tally.berry = 3;
    expect(transitionSounds(before, newGame(), { type: 'retry' })).toEqual([]);
  });
});
function energy(samples: Float32Array): number { let sum = 0; for (const s of samples) sum += s * s; return sum / samples.length; }
describe('original Foley buffers', () => {
  it.each(Object.keys(CUE_SECONDS) as SoundCue[])('%s is finite, non-silent, bounded, and fades to silence', cue => {
    for (const rate of [22050, 44100, 48000]) {
      const samples = synthesizeCue(cue, rate);
      expect(samples.length).toBe(Math.ceil(CUE_SECONDS[cue] * rate));
      expect(energy(samples)).toBeGreaterThan(0);
      for (const sample of samples) { expect(Number.isFinite(sample)).toBe(true); expect(Math.abs(sample)).toBeLessThanOrEqual(.851); }
      expect(Math.abs(samples[0])).toBe(0); expect(Math.abs(samples.at(-1)!)).toBe(0);
    }
  });
  it('keeps the tap much quieter and shorter than the food/ending effects', () => {
    const tap = synthesizeCue('step', 44100);
    for (const cue of ['berry', 'seed', 'beetle', 'win', 'loss'] as const) {
      expect(energy(tap)).toBeLessThan(energy(synthesizeCue(cue, 44100)) / 5);
      expect(CUE_SECONDS.step).toBeLessThan(CUE_SECONDS[cue]);
    }
  });
  it('food textures are distinct and reproducible', () => {
    expect(synthesizeCue('berry', 44100)).toEqual(synthesizeCue('berry', 44100));
    expect(energy(synthesizeCue('berry', 44100))).not.toBe(energy(synthesizeCue('seed', 44100)));
    expect(energy(synthesizeCue('seed', 44100))).not.toBe(energy(synthesizeCue('beetle', 44100)));
  });
  it('rejects invalid allocation sizes', () => {
    for (const rate of [0, NaN, Infinity, -1, 1e9]) expect(() => synthesizeCue('step', rate)).toThrow();
  });
});
function harness() {
  const store = new Map<string, string>();
  const voices: { buffer: AudioBuffer | null; onended: (() => void) | null; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
  const gain = { gain: { value: 0 }, connect: vi.fn() };
  const fake = {
    state: 'running', sampleRate: 8000, currentTime: 0, destination: {},
    resume: vi.fn(async () => { fake.state = 'running'; }),
    createGain: vi.fn(() => gain),
    createBuffer: vi.fn((_channels: number, length: number) => { const data = new Float32Array(length); return { getChannelData: () => data }; }),
    createBufferSource: vi.fn(() => {
      const source = { buffer: null, onended: null, connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn() };
      voices.push(source); return source;
    }),
  };
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } };
  const factory = vi.fn(() => fake as unknown as AudioContext);
  return { store, storage, fake, voices, gain, factory };
}
describe('optional browser playback', () => {
  it('does not construct an audio context before interaction; mute persists and stops current voices', () => {
    const h = harness(), fx = new SoundEffects(h.storage, h.factory);
    expect(h.factory).not.toHaveBeenCalled();
    fx.play(['berry']); expect(h.voices).toHaveLength(1);
    fx.setMuted(true); expect(h.voices[0].stop).toHaveBeenCalled(); expect(h.store.get(SOUND_KEY)).toBe('muted');
    fx.play(['step']); expect(h.voices).toHaveLength(1);
    expect(new SoundEffects(h.storage, h.factory).muted).toBe(true);
  });
  it('caches buffers, limits polyphony and cleans up ended voices', () => {
    const h = harness(), fx = new SoundEffects(h.storage, h.factory);
    for (let i = 0; i < 20; i++) fx.play(['step']);
    expect(h.fake.createBuffer).toHaveBeenCalledTimes(1);
    expect(h.voices.filter(v => v.stop.mock.calls.length === 0)).toHaveLength(12);
    h.voices.at(-1)!.onended!(); expect(h.voices.at(-1)!.disconnect).toHaveBeenCalled();
  });
  it('terminal effects stop older overlapping sounds', () => {
    const h = harness(), fx = new SoundEffects(h.storage, h.factory);
    fx.play(['seed']); fx.play(['loss']);
    expect(h.voices[0].stop).toHaveBeenCalled(); expect(h.voices).toHaveLength(2);
  });
  it('does not replay queued audio after mute, backgrounding, or a failed resume', async () => {
    const h = harness(); h.fake.state = 'suspended';
    let resolve!: () => void;
    h.fake.resume.mockImplementation(() => new Promise<void>(done => { resolve = () => { h.fake.state = 'running'; done(); }; }));
    const fx = new SoundEffects(h.storage, h.factory);
    fx.play(['berry']); fx.stop(); resolve();
    await new Promise(done => setTimeout(done, 0));
    expect(h.voices).toHaveLength(0);
    h.fake.state = 'suspended'; h.fake.resume.mockRejectedValue(new Error('not allowed'));
    fx.play(['step']); await new Promise(done => setTimeout(done, 0));
    expect(h.voices).toHaveLength(0);
  });
  it.each(['loss', 'win', 'snake-spotted', 'berry'] as const)('keeps the current %s cue through slow native device startup', async cue => {
    vi.useFakeTimers();
    try {
      const h = harness(); h.fake.state = 'suspended';
      h.fake.resume.mockImplementation(() => new Promise<void>(done => setTimeout(() => { h.fake.state = 'running'; done(); }, 1800)));
      const fx = new SoundEffects(h.storage, h.factory);
      fx.play([cue]); expect(h.voices).toHaveLength(0);
      await vi.advanceTimersByTimeAsync(1800);
      expect(h.voices).toHaveLength(1); expect(h.voices[0].start).toHaveBeenCalledOnce();
    } finally { vi.useRealTimers(); }
  });
  it('retains only the latest turn during startup, and a silent turn cancels an older warning', async () => {
    const h = harness(); h.fake.state = 'suspended';
    let resolve!: () => void;
    h.fake.resume.mockImplementation(() => new Promise<void>(done => { resolve = () => { h.fake.state = 'running'; done(); }; }));
    const fx = new SoundEffects(h.storage, h.factory);
    fx.play(['seed']); fx.play(['berry']); fx.play(['win']); resolve();
    await new Promise(done => setTimeout(done, 0));
    expect(h.voices).toHaveLength(1);
    expect(h.voices[0].buffer!.getChannelData(0).length).toBe(10800); // only win, not earlier munches
    h.fake.state = 'suspended';
    fx.play(['snake-spotted']); fx.play([]); resolve();
    await new Promise(done => setTimeout(done, 0));
    expect(h.voices).toHaveLength(1);
  });
  it('missing audio, failing storage and node failures never throw into gameplay', () => {
    const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('quota'); } };
    const fx = new SoundEffects(blocked, () => { throw new Error('unsupported'); });
    expect(() => { fx.play(['win']); fx.setMuted(true); fx.setMuted(false); fx.stop(); }).not.toThrow();
    const h = harness(); h.fake.createBufferSource.mockImplementation(() => { throw new Error('node unavailable'); });
    expect(() => new SoundEffects(h.storage, h.factory).play(['berry'])).not.toThrow();
  });
});
