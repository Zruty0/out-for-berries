import { describe, expect, it, vi } from 'vitest';
import { act, newGame } from '../../src/game/engine';
import { collectedFood, SoundClip, tookStep } from '../../src/sounds';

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
describe('supplied WAV playback', () => {
  function setup() {
    const clip = { preload: '', loop: true, readyState: 4, currentTime: .1, pause: vi.fn(), play: vi.fn(() => Promise.resolve()) };
    const create = vi.fn(() => clip as unknown as HTMLAudioElement);
    return { clip, create, sound: new SoundClip('/out-for-berries/audio/crunch.wav', create) };
  }
  it('preloads without autoplay and reuses a single non-looping element', () => {
    const { clip, create, sound } = setup();
    expect(create).not.toHaveBeenCalled(); sound.prepare();
    expect(clip.play).not.toHaveBeenCalled(); expect(clip.loop).toBe(false);
    sound.play(); clip.currentTime = .15; sound.play();
    expect(create).toHaveBeenCalledExactlyOnceWith('/out-for-berries/audio/crunch.wav');
    expect(clip.currentTime).toBe(0); expect(clip.play).toHaveBeenCalledTimes(2);
    sound.stop(); expect(clip.pause).toHaveBeenCalledTimes(3);
  });
  it('cancels delayed loading on a later silent turn, without cutting a ready crunch', () => {
    const { clip, sound } = setup(); sound.prepare();
    sound.cancelPending(); expect(clip.pause).not.toHaveBeenCalled();
    clip.readyState = 0; sound.cancelPending(); expect(clip.pause).toHaveBeenCalledOnce();
  });
  it('tolerates rejected playback and unavailable media without breaking gameplay', async () => {
    const { clip, sound } = setup(); clip.play.mockRejectedValue(new Error('NotAllowedError'));
    expect(() => sound.play()).not.toThrow(); await Promise.resolve();
    const unsupported = new SoundClip('crunch.wav', () => { throw new Error('Unsupported'); });
    expect(() => { unsupported.play(); unsupported.stop(); }).not.toThrow();
  });
});
