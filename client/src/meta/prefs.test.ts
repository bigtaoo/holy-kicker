import { describe, expect, it } from 'vitest';
import { MAX_BINDS } from '../game/input/bindings';
import { mergePrefs, newPrefs, parsePrefs } from './prefs';

describe('parsePrefs', () => {
  it('reads missing or broken prefs as the defaults', () => {
    for (const v of [undefined, null, 3, 'x', [], {}]) expect(parsePrefs(v)).toEqual(newPrefs());
    expect(parsePrefs({ vision: 'purple', motion: 1, stick: null, hand: 'both', at: -5 })).toEqual(newPrefs());
    expect(parsePrefs({ at: 1.5 }).at).toBe(0);
  });

  it('keeps valid choices', () => {
    const p = { vision: 'blueYellow', motion: 'full', stick: 'fixed', hand: 'left', keys: { pause: ['KeyQ'] }, pad: { kick: [3] },
      at: 1796000000000 };
    expect(parsePrefs(p)).toEqual(p);
  });

  it('keeps only valid, distinct bindings of known actions, at most MAX_BINDS each', () => {
    const p = parsePrefs({
      keys: { pause: ['KeyQ', 'KeyQ', 'Key Q', 5, 'KeyO', 'KeyZ'], fly: ['KeyF'], up: [] },
      pad: { ok: [0, -1, 32, 1.5, 31], back: 'x' },
    });
    expect(p.keys).toEqual({ pause: ['KeyQ', 'KeyO'].slice(0, MAX_BINDS) });
    expect(p.pad).toEqual({ ok: [0, 31] });
  });
});

describe('mergePrefs', () => {
  it('keeps the later-changed side, the leading one on a tie', () => {
    const a = { ...newPrefs(), vision: 'redGreen' as const, at: 10 };
    const b = { ...newPrefs(), hand: 'left' as const, at: 20 };
    expect(mergePrefs(a, b)).toBe(b);
    expect(mergePrefs(b, a)).toBe(b);
    expect(mergePrefs(a, { ...b, at: 10 })).toBe(a);
  });
});
