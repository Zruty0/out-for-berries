import { describe, expect, it, vi } from 'vitest';
import { act, newGame } from '../../src/game/engine';
import { collectedFood, GameSounds, soundForAction, tookStep } from '../../src/sounds';

describe('crunch pickup trigger', () => {
  it.each(['berry', 'seed', 'beetle'] as const)('plays only for newly collected %s', kind => {
    const before = newGame(), after = structuredClone(before); after.tally[kind]++;
    expect(collectedFood(before, after)).toBe(true);
    expect(collectedFood(after, structuredClone(after))).toBe(false);
    expect(collectedFood(after, after)).toBe(false);
  });
  it('stays silent on normal steps, waiting, blocked actions, retries and endings', () => {
    const s = newGame();
    for (const action of [{ type: 'wait' }, { type: 'move', dx: 0, dy: -1 }, { type: 'move', dx: 0, dy: 1 }] as const) {
      expect(collectedFood(s, act(s, action).state)).toBe(false);
    }
    for (const status of ['caught', 'won', 'between'] as const) {
      const after = structuredClone(s); after.status = status; after.tally.berry++;
      expect(collectedFood(s, after)).toBe(false);
      expect(collectedFood(after, s)).toBe(false);
    }
    const next = structuredClone(s); next.levelIndex++; next.tally.seed++;
    expect(collectedFood(s, next)).toBe(false);
  });
});
describe('successful step trigger', () => {
  it('only taps for accepted movement, including exit steps', () => {
    const s = newGame();
    for (const action of [{ type: 'wait' }, { type: 'hide' }, { type: 'move', dx: 0, dy: 1 }] as const) {
      expect(tookStep(s, act(s, action).state, action)).toBe(false);
    }
    const north = { type: 'move', dx: 0, dy: -1 } as const;
    let before = s;
    for (let i = 0; i < 14; i++) {
      const after = act(before, north).state;
      expect(tookStep(before, after, north)).toBe(true); before = after;
    }
    expect(before.status).toBe('between');
    expect(tookStep(before, act(before, { type: 'continue' }).state, { type: 'continue' })).toBe(false);
  });
  it('does not tap for getting caught, retrying or redrawing', () => {
    const before = newGame(); before.mouse = { x: 7, y: 4 };
    const move = { type: 'move', dx: 1, dy: 0 } as const;
    const caught = act(before, move).state;
    expect(caught.status).toBe('caught'); expect(tookStep(before, caught, move)).toBe(false);
    expect(tookStep(caught, act(caught, { type: 'retry' }).state, { type: 'retry' })).toBe(false);
    expect(tookStep(before, before, move)).toBe(false);
  });
});
describe('exclusive action cue', () => {
  it.each(['berry', 'seed', 'beetle'] as const)('a %s pickup replaces the footstep', kind => {
    const before = newGame(), after = structuredClone(before);
    after.mouse.y--; after.tally[kind]++;
    expect(tookStep(before, after, { type: 'move', dx: 0, dy: -1 })).toBe(true);
    expect(soundForAction(before, after, { type: 'move', dx: 0, dy: -1 })).toBe('crunch');
  });
  it('chooses a step for ordinary movement, and nothing for waiting or blocked movement', () => {
    const s = newGame(), north = { type: 'move', dx: 0, dy: -1 } as const;
    expect(soundForAction(s, act(s, north).state, north)).toBe('footstep');
    expect(soundForAction(s, act(s, { type: 'wait' }).state, { type: 'wait' })).toBeNull();
    expect(soundForAction(s, s, north)).toBeNull();
  });
});
function setup() {
  const voices: { buffer: AudioBuffer | null; onended: (() => void) | null; connect: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }[] = [];
  const context = {
    state: 'running', destination: {}, addEventListener: vi.fn(),
    resume: vi.fn(async () => { context.state = 'running'; }),
    createBufferSource: vi.fn(() => {
      const voice = { buffer: null, onended: null, connect: vi.fn(), start: vi.fn(), stop: vi.fn(), disconnect: vi.fn() };
      voices.push(voice); return voice;
    }),
  };
  const factory = vi.fn(() => context as unknown as AudioContext);
  const load = vi.fn(async (_url: string) => new ArrayBuffer(1));
  const decode = vi.fn(async (_data: ArrayBuffer) => ({ duration: .2 }) as AudioBuffer);
  const sounds = new GameSounds('/out-for-berries/', factory, load, decode);
  return { voices, context, factory, load, decode, sounds };
}
describe('low-latency sample playback', () => {
  it('fetches/decodes both samples before a gesture, without opening the output or autoplaying', async () => {
    const h = setup(); await h.sounds.ready;
    expect(h.load.mock.calls.map(call => call[0])).toEqual(['/out-for-berries/audio/crunch.wav', '/out-for-berries/audio/footstep.wav']);
    expect(h.decode).toHaveBeenCalledTimes(2);
    expect(h.factory).not.toHaveBeenCalled(); expect(h.voices).toHaveLength(0);
  });
  it('starts cached samples synchronously at time zero, without any future scheduling', async () => {
    const h = setup(); await h.sounds.ready; h.sounds.unlock();
    expect(h.sounds.play('footstep')).toBe(true);
    expect(h.voices[0].start).toHaveBeenCalledExactlyOnceWith();
    expect(h.decode).toHaveBeenCalledTimes(2); expect(h.load).toHaveBeenCalledTimes(2);
  });
  it('replaces the previous voice rather than overlapping a footstep with a crunch', async () => {
    const h = setup(); await h.sounds.ready; h.sounds.unlock();
    h.sounds.play('footstep'); h.sounds.play('crunch');
    expect(h.voices[0].stop).toHaveBeenCalledOnce(); expect(h.voices[0].disconnect).toHaveBeenCalledOnce();
    expect(h.voices[1].start).toHaveBeenCalledOnce();
    h.sounds.stop(); expect(h.voices[1].stop).toHaveBeenCalledOnce();
  });
  it('never replays a cold click when slow output startup finally completes', async () => {
    const h = setup(); await h.sounds.ready; h.context.state = 'suspended';
    let resume!: () => void;
    h.context.resume.mockImplementation(() => new Promise<void>(done => { resume = () => { h.context.state = 'running'; done(); }; }));
    h.sounds.unlock();
    expect(h.sounds.play('crunch')).toBe(false); expect(h.voices).toHaveLength(0);
    h.sounds.unlock(); expect(h.context.resume).toHaveBeenCalledTimes(2); // eligible touch-up retries a blocked touch-down
    resume(); await new Promise(done => setTimeout(done, 0));
    expect(h.voices).toHaveLength(0); // no queued/belated cue
    expect(h.sounds.play('footstep')).toBe(true);
  });
  it('does not replay clicks after a slow download/decode or a stop', async () => {
    const h = setup();
    expect(h.sounds.play('crunch')).toBe(false);
    h.sounds.stop(); await h.sounds.ready; h.sounds.unlock();
    expect(h.voices).toHaveLength(0);
    expect(h.sounds.play(null)).toBe(false);
  });
  it('missing assets, failed decode, denied devices and source errors never interrupt gameplay', async () => {
    const h = setup();
    const missing = new GameSounds('/', h.factory, async () => { throw new Error('offline'); }, h.decode);
    await missing.ready; missing.unlock(); expect(missing.play('crunch')).toBe(false);
    const broken = new GameSounds('/', () => { throw new Error('blocked'); }, h.load, h.decode);
    await broken.ready; expect(() => { broken.unlock(); broken.play('footstep'); broken.stop(); }).not.toThrow();
    await h.sounds.ready; h.sounds.unlock();
    h.context.createBufferSource.mockImplementation(() => { throw new Error('device'); });
    expect(() => h.sounds.play('crunch')).not.toThrow();
  });
});
